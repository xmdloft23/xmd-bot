'use strict';
const crypto = require('crypto');

const num = (jid) => String(jid || '').split('@')[0].split(':')[0];
const areJidsSameUser = (a, b) => !!a && !!b && num(a) === num(b);

function checkOwner(jid, owners = [], fromMe = false) {
    if (fromMe) return true;
    return owners.some(o => areJidsSameUser(o, jid));
}

async function handleError(ctx, error, useAxios = false) {
    console.error('[LOFT]', error?.stack || error?.message || error);

    // Text-AI commands: if their own provider is down, answer through the shared AI pool instead
    // of leaving the user with an error (the pool tries many providers and skips dead ones).
    if (ctx && ctx.aiFallback) {
        try {
            const { askAI } = require('../../xmd/lib/apiPool');
            const r = await askAI(`Reply in the same language as the user, clearly and concisely.\n\nUser: ${ctx.aiFallback}\nAssistant:`);
            if (r && r.text) return await ctx.reply(r.text);
        } catch (e) {
            console.error('[LOFT] AI fallback failed:', e?.message || e);
        }
    }
    const msg = useAxios && error?.response?.status && error.response.status !== 200
        ? config.msg.notFound
        : config.msg.error;
    await ctx.reply(ctx.format.info(msg));
}

module.exports = {
    areJidsSameUser,
    checkOwner,
    handleError,
    randomUUID: () => crypto.randomUUID(),
    getId: num
};
