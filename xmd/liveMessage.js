'use strict';
// The one short message every bot sends to its owner right after it connects.
const XMD = require('./xmd');
const BOT_NAME = () => process.env.BOT_NAME || 'LOFT XMD';
const IMAGE = () => process.env.BOT_IMAGE || XMD.BOT_IMAGE || '';

function liveText(prefix = '.') {
    return `╭─❖ *YOUR BOT IS LIVE* 🥳\n` +
        `│\n` +
        `│ ⚡ *${BOT_NAME()}* is online\n` +
        `│ 💬 Send *${prefix}menu* to start\n` +
        `╰───────────────❖`;
}

// Image + caption; if the image cannot be fetched, the same text is sent on its own.
async function sendLive(client, jid, prefix = '.') {
    const caption = liveText(prefix);
    const img = IMAGE();
    if (img) {
        try {
            await client.sendMessage(jid, { image: { url: img }, caption });
            return;
        } catch (_) { /* image unreachable: send the text alone */ }
    }
    await client.sendMessage(jid, { text: caption });
}

module.exports = { liveText, sendLive };
