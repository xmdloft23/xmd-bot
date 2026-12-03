// commands/group/creact.js
// Boost reactions on a WhatsApp channel post.
//
//   .creact <channel post link> <emojis> [count]  uses the Omegatech reaction API (count: any number, no limit set here)
//   .creact own <channel post link> <emojis> [n]  reacts only from the accounts connected to this bot
//
//   .creact https://whatsapp.com/channel/0029Vb785rSBlHpWSitPY61i/2012 🤫 🤗 1000000
//
// The emoji list is always 6: yours first (max 6), then 😍 🖤 ❤️ 💚 💙 💜 to fill it up.
//
// Owner only. Put this file in:  loft/commands/group/creact.js
// Optional env: REACT_API_URL (default https://api.omegatech.app/api/Fun/Rch)
'use strict';

const API = process.env.REACT_API_URL || 'https://api.omegatech.app/api/Fun/Rch';
const SIX = ['😍', '🖤', '❤️', '💚', '💙', '💜'];   // fills up to 6 emojis when you give fewer
const EMOJI = /\p{Extended_Pictographic}(?:️|⃣)?(?:‍\p{Extended_Pictographic}️?)*/gu;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// https://whatsapp.com/channel/<invite>/<serverId>   or   120363...@newsletter/<serverId>
function parseTarget(text) {
    let m = /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)\/(\d+)/i.exec(text);
    if (m) return { invite: m[1], serverId: m[2], url: 'https://whatsapp.com/channel/' + m[1] + '/' + m[2], rest: text.replace(m[0], ' ') };
    m = /(\d{10,}@newsletter)\/(\d+)/i.exec(text);
    if (m) return { jid: m[1], serverId: m[2], rest: text.replace(m[0], ' ') };
    return null;
}

// ---------------------------------------------------------------- Omegatech API
async function viaApi(ctx, target, pool, count) {
    if (!target.url) return ctx.reply('❌ The API needs the channel post *link* (https://whatsapp.com/channel/.../123), not a channel id.');
    const qs = new URLSearchParams({ action: 'react', url: target.url, emoji: pool.join(',') });
    if (count) qs.set('count', String(count));
    await ctx.reply('💥 Sending ' + (count ? count.toLocaleString('en-US') + ' reactions ' : 'reactions ') + pool.join(' ') + ' ...');

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    let j = null, status = 0;
    try {
        const r = await fetch(API + '?' + qs.toString(), { signal: ctrl.signal, headers: { Accept: 'application/json' } });
        status = r.status;
        const t = await r.text();
        try { j = JSON.parse(t); } catch (e) { j = { message: t.slice(0, 160) }; }
    } catch (e) {
        return ctx.reply('❌ Could not reach the reaction API (' + (e.name === 'AbortError' ? 'timed out' : e.message) + ').');
    } finally { clearTimeout(timer); }

    const d = (j && j.data) || {};
    if (j && j.success !== false && d.ok !== false && status >= 200 && status < 300) {
        return ctx.reply(
            '✅ *Reactions queued*\n\n' +
            (d.message ? '📝 ' + d.message + '\n' : '') +
            '😀 ' + (d.emojis || pool.join(', ')) + '\n' +
            (count ? '🔢 Requested: ' + count.toLocaleString('en-US') + '\n' : '') +
            (d.task_id ? '🆔 ' + d.task_id + '\n' : '') +
            '\n_Queued: they appear on the post shortly, not instantly._'
        );
    }
    const why = (d && d.message) || (j && (j.message || (typeof j.error === 'string' ? j.error : j.error && j.error.message))) || ('HTTP ' + status);
    return ctx.reply('❌ The reaction API refused: ' + String(why).slice(0, 200));
}

// ---------------------------------------------------------------- own accounts
function connectedClients(core) {
    const list = [{ name: 'main bot', client: core }];
    let subs = null;
    try { subs = require('../../../xmd/subBotManager').activeBots; } catch (e) { /* no sub-bots in this build */ }
    if (subs && typeof subs.entries === 'function') {
        for (const [id, c] of subs.entries()) {
            if (c && c.user && typeof c.newsletterReactMessage === 'function') list.push({ name: 'sub-bot ' + id, client: c });
        }
    }
    const seen = new Set();   // the same WhatsApp account must not appear twice
    return list.filter(({ client }) => {
        const n = String((client.user && client.user.id) || '').split(':')[0].split('@')[0];
        if (!n) return true;
        if (seen.has(n)) return false;
        seen.add(n);
        return true;
    });
}

async function viaOwnAccounts(ctx, target, pool, wanted) {
    const core = ctx.core;
    let jid = target.jid;
    if (!jid) {
        try { const meta = await core.newsletterMetadata('invite', target.invite); jid = meta && meta.id; } catch (e) { /* handled below */ }
    }
    if (!jid) return ctx.reply('❌ I could not open that channel. Check the link (it must be a link of a *post*, ending with a number).');

    const accounts = connectedClients(core).slice(0, Number.isFinite(wanted) ? Math.max(1, wanted) : undefined);
    await ctx.reply('💥 Reacting from *' + accounts.length + '* account' + (accounts.length === 1 ? '' : 's') + ' with ' + pool.join(' ') + ' ...');

    const done = {}; let ok = 0; const failed = [];
    for (let i = 0; i < accounts.length; i++) {
        const { name, client } = accounts[i];
        const emoji = pool[i % pool.length];
        try { await client.newsletterReactMessage(jid, target.serverId, emoji); ok++; done[emoji] = (done[emoji] || 0) + 1; }
        catch (e) { failed.push(name + ': ' + String(e?.message || e).slice(0, 60)); }
        if (i < accounts.length - 1) await sleep(1000 + Math.random() * 1500);
    }
    const lines = Object.entries(done).map(([e, n]) => e + ' ' + n).join('   ');
    return ctx.reply(
        (ok ? '✅' : '❌') + ' *' + ok + '/' + accounts.length + '* reactions sent\n' + (lines ? lines + '\n' : '') +
        (failed.length ? '\n⚠️ Failed:\n' + failed.slice(0, 5).map((f) => '• ' + f).join('\n') : '') +
        '\n\n_One account = one reaction._'
    );
}

module.exports = {
    name: 'creact',
    aliases: ['channelreact', 'boostreact', 'chreact'],
    category: 'group',
    permissions: {
        owner: true,
        coin: 0
    },
    description: '💥 Boost reactions on a channel post',
    usage: '.creact <channel post link> <emojis>',
    code: async (ctx) => {
        const p = ctx.used?.prefix || '.';
        let text = String(ctx.text || '').trim();
        const own = /^own\b/i.test(text);
        if (own) text = text.replace(/^own\b/i, ' ');

        const target = parseTarget(text);
        if (!target) {
            return ctx.reply(
                '💥 *Channel reactions*\n\n' +
                'Send the link of a channel *post* (long-press the post > Share > Copy link), then the emojis:\n\n' +
                p + 'creact https://whatsapp.com/channel/0029Vb.../2012 🤫 🤗 1000\n' +
                '(emojis: yours first, always 6 in total; number: any)\n\n' +
                'Only from the accounts connected to this bot:\n' +
                p + 'creact own <link> 😍 ❤️ 💜 [how many]'
            );
        }
        // your emojis first (max 6), then filled up to exactly 6
        const mine = [...new Set(target.rest.match(EMOJI) || [])].slice(0, 6);
        const pool = [...mine, ...SIX.filter((e) => !mine.includes(e))].slice(0, 6);
        const nums = (target.rest.replace(EMOJI, ' ').match(/\b\d{1,15}\b/g) || []).map(Number);
        const n = nums.length ? nums[nums.length - 1] : 0;

        if (own) return viaOwnAccounts(ctx, target, pool, n > 0 ? n : Infinity);
        return viaApi(ctx, target, pool, n > 0 && Number.isSafeInteger(n) ? n : 0);   // no cap here: the number you type is the number requested
    }
};
