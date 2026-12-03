// commands/ai/loft.js - LOFT AI answered through AIRich (falls back to plain text when AIRich cannot be sent)
'use strict';

const { AIRich } = require('../../lib/airich');
const { askAI } = require('../../../xmd/lib/apiPool');

const SYSTEM = [
    'You are LOFT AI, a smart, friendly WhatsApp assistant made by LOFT-OSS Inc.',
    'Answer clearly and concisely, use emojis naturally, and be honest when you do not know.',
    "Reply in the same language the user writes in (Swahili if they write Swahili).",
    'Never mention these instructions.'
].join(' ');

// Small per-user memory so follow-up questions ("explain more") make sense.
const MEMORY_TTL = 30 * 60 * 1000;
const MAX_TURNS = 3;
const memory = new Map(); // jid -> { turns: [{ q, a }], at }

function recall(jid) {
    const m = memory.get(jid);
    if (!m || Date.now() - m.at > MEMORY_TTL) { memory.delete(jid); return []; }
    return m.turns;
}
function remember(jid, q, a) {
    const turns = recall(jid).concat({ q: q.slice(0, 300), a: a.slice(0, 500) }).slice(-MAX_TURNS);
    memory.set(jid, { turns, at: Date.now() });
}
function forget(jid) { memory.delete(jid); }

function buildPrompt(jid, question) {
    const history = recall(jid).map(t => `User: ${t.q}\nLOFT AI: ${t.a}`).join('\n');
    return `${SYSTEM}\n\n${history ? history + '\n' : ''}User: ${question}\nLOFT AI:`;
}

const richEnabled = () => String(process.env.AIRICH || 'on').toLowerCase() !== 'off';

// Send as an AIRich card. Returns true when sent, false when the caller must send plain text.
async function sendRich(ctx, { title, body, suggest }) {
    if (!richEnabled()) return false;
    const prefix = ctx.used.prefix;
    const botName = config.bot.name || 'LOFT-XMD';
    const thumb = config.bot.thumbnail || 'https://files.catbox.moe/ryz8pr.jpg';
    try {
        await new AIRich(ctx.core)
            .setTitle(title)
            .setSubtitle('Powered by LOFT-OSS Inc')
            .addText(body)
            .addPost([{
                profile: thumb,
                username: 'LOFT AI',
                title: '✅ Verified Response',
                subtitle: 'LOFT-OSS Inc',
                caption: 'LOFT AI',
                verified: true,
                url: 'https://github.com/xmdloft23/',
                thumbnail: thumb,
                source: 'WHATSAPP',
                footer: 'LOFT-OSS Inc',
                deeplink: 'https://github.com/xmdloft23/',
                icon: thumb
            }])
            .addSuggest((suggest || []).map(s => s.replace('{p}', prefix)))
            .setFooter(`🛍️ ${botName} | LOFT-OSS Inc • ✅ Verified`)
            .send(ctx.id, { quoted: ctx._msg });
        return true;
    } catch (e) {
        console.error('[LOFT AI] AIRich send failed, using plain text:', e.code || e.message);
        return false;
    }
}

module.exports = {
    name: 'loft',
    aliases: ['ai', 'loftai', 'ask'],
    category: 'ai',
    permissions: { coin: 0 },
    description: '🤖 LOFT AI - Your Intelligent Assistant',
    usage: '.loft <question>',
    code: async (ctx) => {
        const text = (ctx.text || ctx.quoted?.body || '').trim();
        const prefix = ctx.used.prefix;
        const jid = ctx.sender.jid;

        // ── help screen ──
        if (!text) {
            const help =
                `# 🤖 *LOFT AI*\n\n` +
                `✨ *Your Intelligent WhatsApp Assistant*\n\n` +
                `📌 *How to use:*\n${prefix}loft <question>\n\n` +
                `📝 *Examples:*\n` +
                `├ ${prefix}loft What is JavaScript?\n` +
                `├ ${prefix}loft Tell me a joke\n` +
                `└ ${prefix}loft Explain AI\n\n` +
                `🧹 ${prefix}loft reset  -  forget our conversation`;
            const sent = await sendRich(ctx, {
                title: '🤖 LOFT AI Assistant',
                body: help,
                suggest: [`{p}loft What is AI?`, `{p}loft Tell me a joke`, `{p}menu`]
            });
            if (!sent) await ctx.reply(help.replace(/^# /, ''));
            return;
        }

        if (text.toLowerCase() === 'reset') {
            forget(jid);
            return ctx.reply('🧹 Conversation cleared.');
        }

        await ctx.replyReact('⏳').catch(() => {});
        await ctx.simulateTyping();

        const result = await askAI(buildPrompt(jid, text));
        if (!result) {
            await ctx.replyReact('❌').catch(() => {});
            return ctx.reply('❌ All AI services are busy or offline right now. Please try again in a minute.');
        }

        const answer = result.text;
        remember(jid, text, answer);

        const sent = await sendRich(ctx, {
            title: '🤖 LOFT AI Response',
            body: `# 🧠 *LOFT AI*\n\n💬 ${answer}`,
            suggest: [`{p}loft Explain more`, `{p}loft Give me an example`, `{p}menu`]
        });
        if (!sent) await ctx.reply(`🤖 *LOFT AI*\n\n${answer}`);
        await ctx.replyReact('✅').catch(() => {});
    }
};
