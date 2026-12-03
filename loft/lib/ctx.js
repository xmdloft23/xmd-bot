// Builds the source-bot style `ctx` object on top of the Bwm-style command arguments.
'use strict';

require('./config');
const axios = require('axios');
const FormData = require('form-data');
const Baileys = require('@whiskeysockets/baileys');
const api = require('./api');
const format = require('./format');
const helper = require('./helper');
const list = require('./list');
const db = require('./db');
const { ButtonV2 } = require('./airich');

const READY_AT = Date.now();

// Text-AI commands that may fall back to the shared AI pool when their own API is down.
const AI_TEXT_COMMANDS = new Set(['chatgpt', 'gemini', 'deepseek', 'qwen', 'claude', 'perplexity', 'felo', 'notrack', 'venice']);

const MEDIA_TYPES = {
    audio: ['audioMessage'],
    document: ['documentMessage', 'documentWithCaptionMessage'],
    image: ['imageMessage'],
    sticker: ['stickerMessage'],
    text: ['conversation', 'extendedTextMessage'],
    video: ['videoMessage']
};

const msgType = (message) => message ? Object.keys(message).find(k => k !== 'messageContextInfo' && k !== 'senderKeyDistributionMessage') : undefined;

async function download(message) {
    try {
        return await Baileys.downloadMediaMessage({ message }, 'buffer', {}, {
            logger: { info() {}, error() {}, warn() {}, debug() {}, trace() {}, child() { return this; }, level: 'silent' }
        });
    } catch {
        return null;
    }
}

async function upload(message) {
    const buffer = await download(message);
    if (!Buffer.isBuffer(buffer)) return null;
    try {
        const form = new FormData();
        form.append('files[]', buffer, { filename: 'file.bin' });
        const res = await axios.post('https://uguu.se/upload.php', form, { headers: form.getHeaders(), timeout: 60000 });
        return res.data?.files?.[0]?.url || null;
    } catch {
        return null;
    }
}

function makeMedia(message) {
    return { download: () => download(message), upload: () => upload(message) };
}

function makeCtx({ from, client, conText, cmd }) {
    const mek = conText.mek;
    const senderJid = conText.sender || mek?.key?.participant || from;
    const isGroupChat = String(from).endsWith('@g.us');
    const pushName = conText.pushName || mek?.pushName || 'User';
    const isOwner = !!(conText.isSuperUser || mek?.key?.fromMe);

    const message = Baileys.extractMessageContent ? (Baileys.extractMessageContent(mek?.message) || {}) : (mek?.message || {});
    const type = msgType(message);
    const context = message?.[type]?.contextInfo || {};

    let quoted = null;
    if (context.quotedMessage) {
        const qm = Baileys.extractMessageContent ? (Baileys.extractMessageContent(context.quotedMessage) || {}) : context.quotedMessage;
        const qtype = msgType(qm);
        const qbody = qm.conversation || qm.extendedTextMessage?.text || qm[qtype]?.caption || '';
        quoted = {
            body: qbody,
            message: qm,
            messageType: qtype,
            key: { remoteJid: from, id: context.stanzaId, fromMe: false, participant: isGroupChat ? context.participant : undefined },
            id: from,
            sender: context.participant || from,
            pushName: '',
            media: makeMedia(qm)
        };
    }

    const ctx = {
        core: client,
        id: from,
        _msg: mek,
        body: conText.q,
        used: { prefix: conText.prefix || '.', command: conText.command || cmd.name },
        args: conText.arg || [],
        text: conText.q || '',
        sender: { jid: senderJid, lid: senderJid, pushName, name: pushName, isOwner: () => isOwner },
        me: { ...(client.user || {}), readyAt: global._loftReadyAt || READY_AT },
        api, format, helper, list,
        aiFallback: AI_TEXT_COMMANDS.has(cmd.name) ? String(conText.q || quoted?.body || '').trim().slice(0, 1500) : '',
        request: axios,
        quoted,
        msg: { ...mek, message, messageType: type, media: makeMedia(message) },
        bot: { cmd: new Map() },

        get db() {
            return {
                user: db.getUser(senderJid, pushName),
                users: { getAll: () => db.getAll() },
                bot: {},
                group: null
            };
        },

        isGroup: () => isGroupChat,
        isPrivate: () => !isGroupChat && !String(from).endsWith('@newsletter'),
        isMedia(types, sources = ['primary', 'quoted']) {
            for (const src of sources) {
                const t = src === 'primary' ? type : quoted?.messageType;
                if (!t) continue;
                for (const m of types) if ((MEDIA_TYPES[m] || []).includes(t)) return m;
            }
            return false;
        },
        async simulateTyping() { try { await client.sendPresenceUpdate('composing', from); } catch {} },
        async getMentioned() { return context.mentionedJid || []; },
        async target(priority = ['quoted', 'mentioned', 'text']) {
            for (const p of priority) {
                if (p === 'quoted' && quoted?.sender) return { jid: quoted.sender, source: 'quoted' };
                if (p === 'mentioned') {
                    const m = await ctx.getMentioned();
                    if (m.length) return { jid: m[0], source: 'mentioned' };
                }
                if (p === 'text') {
                    const n = (ctx.args[0] || '').replace(/[^\d]/g, '');
                    if (n) return { jid: n + '@s.whatsapp.net', source: 'text' };
                }
            }
            return { jid: null, source: null };
        },
        getId: helper.getId,
        getPushName: (jid) => db.getUser(jid)?.pushName || helper.getId(jid),
        checkOwner: (jid) => String(process.env.OWNER_NUMBER || '').split(',').some(n => helper.areJidsSameUser(n, jid)),
        getDb: (_collection, jid) => db.getUser(jid),

        async sendMessage(jid, content, options = {}) {
            return client.sendMessage(jid, content, options);
        },
        async reply(content, options = {}) {
            if (typeof content === 'string') content = { text: content };
            const buttons = Array.isArray(content?.buttons) ? content.buttons : null;
            if (buttons && buttons.length) {
                try {
                    const bb = new ButtonV2(client)
                        .setBody(content.text || content.caption || ' ')
                        .setFooter(config.bot.name || 'LOFT-XMD');
                    if (content.image) bb.setMedia({ image: content.image });
                    for (const b of buttons) bb.addButton(String(b.text).slice(0, 25), String(b.id));
                    return await bb.send(from, { quoted: mek });
                } catch (e) {
                    console.error('[LOFT] button send failed, falling back to plain:', e.message);
                }
            }
            const { buttons: _drop, ...plain } = content || {};
            return client.sendMessage(from, plain, { ...options, quoted: mek });
        },
        async replyReact(emoji) {
            return client.sendMessage(from, { react: { text: emoji, key: mek.key } });
        },
        async react(jid, emoji, key) {
            return client.sendMessage(jid, { react: { text: emoji, key: key || mek.key } });
        },
        async editMessage(jid, key, newText) {
            return client.sendMessage(jid, { text: newText, edit: key });
        },
        async deleteMessage(jid, key) {
            return client.sendMessage(jid, { delete: key });
        }
    };
    return ctx;
}

module.exports = { makeCtx };
