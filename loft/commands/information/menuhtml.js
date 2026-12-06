'use strict';

// Native WhatsApp button menu. No embedded HTML/rich-screen dependency.
const { commands } = require('../../../xmd/commandHandler');
const XMD = require('../../../xmd/xmd');

const esc = (v) => String(v || '').replace(/[\r\n]+/g, ' ').trim();

module.exports = {
    name: 'menu',
    aliases: ['menuhtml', 'fullmenu', 'appmenu', 'hmenu'],
    category: 'information',
    permissions: { coin: 0 },
    description: 'Open the interactive LOFT XMD button menu',
    usage: '.menu',
    code: async (ctx) => {
        const prefix = ctx.used?.prefix || '.';
        const name = (() => { try { return require('../../../config').BOT || 'LOFT XMD'; } catch (_) { return 'LOFT XMD'; } })();
        const cats = new Map();
        for (const cmd of commands) {
            if (!cmd?.pattern || cmd.dontAddCommandList === true) continue;
            const category = esc(cmd.category || 'General');
            if (!cats.has(category)) cats.set(category, new Set());
            cats.get(category).add(cmd.pattern);
        }
        const count = [...cats.values()].reduce((n, set) => n + set.size, 0);
        const preview = [...cats.entries()].sort((a,b) => a[0].localeCompare(b[0]))
            .map(([category, set]) => '▸ ' + category + ' — ' + set.size + ' commands')
            .join('\n');
        const caption = '✨ *' + name + '*\n' +
            '━━━━━━━━━━━━━━━━━━\n' +
            '👋 Hello ' + esc(ctx.sender?.pushName || 'there') + '!\n' +
            '⚙️ Prefix: *' + prefix + '*\n' +
            '📚 Commands: *' + count + '*  |  Categories: *' + cats.size + '*\n\n' +
            '*COMMAND CATEGORIES*\n' + preview +
            '\n\nTap *All Commands* to receive the full command list.\n> LOFT XMD';
        const buttons = [
            { buttonId: prefix + 'allmenu', buttonText: { displayText: '📚 All Commands' }, type: 1 },
            { buttonId: prefix + 'ping', buttonText: { displayText: '⚡ Bot Status' }, type: 1 },
            { type: 2, urlButton: { displayText: '🌐 LOFT Portal', url: XMD.GURL } }
        ];
        const image = process.env.BOT_URL || XMD.BOT_IMAGE;
        try {
            await ctx.core.sendMessage(ctx.id, {
                image: { url: image },
                caption,
                footer: 'LOFT XMD • Interactive Menu',
                buttons,
                headerType: 4
            }, { quoted: ctx._msg });
        } catch (error) {
            console.error('[MENU] Interactive buttons failed:', error?.message || error);
            await ctx.reply(caption + '\n\n' + prefix + 'allmenu  |  ' + prefix + 'ping');
        }
    }
};
