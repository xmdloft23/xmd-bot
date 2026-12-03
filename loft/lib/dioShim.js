// loft/lib/dioShim.js
// Adapter that lets "Kaguya" rich-card plugins (dioRegister / dioRun / oneCommand, embedded libs)
// run inside LOFT-XMD. Cards are sent through loft/lib/htmlsend.js (AIRich) like the other loft games.
'use strict';

const { sendHtml } = require('./htmlsend');

const registry = new Map();

function makeRequire(libs, cache) {
    const keys = Object.keys(libs);
    const resolveKey = (name) => {
        if (!name.startsWith('.')) return keys.includes(name) ? name : null;
        const n = name.replace(/^(\.\.?\/)+/, '').replace(/^lib\//, '');
        return keys.includes(n) ? n : null;
    };
    const req = (name) => {
        const k = resolveKey(name);
        if (!k) return require(name);                       // node builtin / npm package
        if (cache[k]) return cache[k].exports;
        const module = { exports: {} };
        cache[k] = module;
        libs[k](module, module.exports, req);
        if (k === 'htmlcard') patchHtmlCard(module.exports);
        return module.exports;
    };
    return req;
}

// Send cards with LOFT's own rich sender instead of the original relayMessage payload.
function patchHtmlCard(ex) {
    ex.sendHtmlCard = async (sock, m, html, title, emoji = '✨') => {
        try {
            await sendHtml(sock, m.chat, html, {});
            try { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }); } catch (_) {}
            return true;
        } catch (err) {
            console.error(`[RICH:${title}] send failed:`, err.message);
            try { await sock.sendMessage(m.chat, { text: '❌ Card could not be sent. This feature needs a WhatsApp build that supports rich messages.' }, { quoted: m._raw }); } catch (_) {}
            return false;
        }
    };
}

function dioRegister(id, feature, libs) {
    registry.set(id, { feature, libs, cache: {}, mod: null });
}

async function dioRun(id, m, ctx) {
    const e = registry.get(id);
    if (!e) throw new Error('rich plugin not registered: ' + id);
    if (!e.mod) {
        const module = { exports: {} };
        e.feature(module, module.exports, makeRequire(e.libs, e.cache));
        e.mod = module.exports;
    }
    return e.mod.run({ ...ctx, m });
}

const oneCommand = (handler, name) => ({ __one: true, handler, name });

function toLoft(x, category = 'rich') {
    const handler = x.__one ? x.handler : x;
    const name = String((x.__one ? x.name : (handler.command || [])[0]) || '').toLowerCase();
    const aliases = (handler.command || []).map(c => String(c).toLowerCase()).filter(c => c !== name);
    return [{
        name,
        aliases,
        category,
        description: '🎴 ' + String((handler.help || [name])[0] || name) + ' (rich card)',
        permissions: handler.group ? { group: true } : {},
        code: async (ctx) => {
            const mek = ctx._msg || {};
            const m = {
                chat: ctx.id,
                key: mek.key,
                sender: ctx.sender.jid,
                isGroup: ctx.isGroup(),
                pushName: ctx.sender.pushName,
                message: mek.message,
                quoted: ctx.quoted,
                messageTimestamp: mek.messageTimestamp,
                text: ctx.text,
                _raw: mek,
            };
            const dctx = {
                sock: ctx.core,
                conn: ctx.core,
                reply: (t) => ctx.reply(t),
                text: ctx.text,
                args: ctx.args,
                prefix: ctx.used.prefix,
                usedPrefix: ctx.used.prefix,
                command: ctx.used.command,
                pushname: ctx.sender.pushName,
                isOwner: ctx.sender.isOwner(),
                isPremium: false,
            };
            return handler(m, dctx);
        },
    }];
}

module.exports = { dioRegister, dioRun, oneCommand, toLoft };
