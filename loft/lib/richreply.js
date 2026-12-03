'use strict';
// Sends an answer as an AIRich card (rich WhatsApp AI-style message). When the installed
// WhatsApp library cannot send rich messages, it silently falls back to normal text.
const { AIRich } = require('./airich');

const enabled = () => String(process.env.AIRICH || 'on').toLowerCase() !== 'off';

async function rich(client, from, mek, { title, body, footer = 'LOFT-XMD', reply }) {
    const plain = () => reply(`*${title}*\n\n${body}\n\n> ${footer}`);
    if (!enabled()) return plain();
    try {
        await new AIRich(client)
            .setTitle(String(title).slice(0, 80))
            .setSubtitle('Powered by LOFT-XMD')
            .addText(String(body).slice(0, 6000))
            .setFooter(`🛍️ ${footer} • ✅ Verified`)
            .send(from, { quoted: mek });
    } catch (e) {
        console.error('[AIRICH] fallback to text:', e.code || e.message);
        return plain();
    }
}

module.exports = { rich };
