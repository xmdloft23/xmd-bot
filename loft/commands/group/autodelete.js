// commands/group/autodelete.js
// Switch auto-delete on/off for the current chat. Needs  xmd/lib/autoDeleteCore.js  and one line in index.js.
//
//   .autodelete on            delete every message others send here, immediately
//   .autodelete on 10         ...but only 10 seconds after it was sent
//   .autodelete off
//   .autodelete status
//   .autodelete list          every chat where it is on
//
// Put this file in:  loft/commands/group/autodelete.js   (loaded automatically by quantum/loft-bridge.js)
'use strict';

const autoDelete = require('../../../xmd/lib/autoDeleteCore');

const when = (s) => (s > 0 ? s + ' second' + (s === 1 ? '' : 's') + ' after it is sent' : 'immediately');

module.exports = {
    name: 'autodelete',
    aliases: ['autodel', 'autoremove'],
    category: 'group',
    permissions: {
        owner: true,
        coin: 0
    },
    description: '🗑️ Auto-delete every message other people send in this chat',
    usage: '.autodelete on [seconds] | off | status | list',
    code: async (ctx) => {
        const p = ctx.used?.prefix || '.';
        const jid = ctx.id;
        const isGroup = ctx.isGroup();
        const args = String(ctx.text || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
        const sub = args[0] || 'status';

        if (sub === 'on' || sub === 'enable') {
            let delay = 0;
            if (args[1] && /^\d{1,4}s?$/.test(args[1])) delay = Math.min(autoDelete.MAX_DELAY, parseInt(args[1], 10));
            autoDelete.set(jid, true, delay);
            return ctx.reply(
                '🗑️ *Auto-delete is ON* in this chat\n\n' +
                'Messages from other people are deleted ' + when(delay) + '.\n' +
                '• Owner, sudo users and group admins are never deleted\n' +
                (isGroup
                    ? '• Make the bot a *group admin* to delete for everyone. Without admin it only removes them on the bot account\'s side.'
                    : '• In a private chat messages can only be removed on the bot account\'s side.') +
                '\n\nTurn off: ' + p + 'autodelete off'
            );
        }

        if (sub === 'off' || sub === 'disable') {
            autoDelete.set(jid, false);
            return ctx.reply('✅ *Auto-delete is OFF* in this chat.');
        }

        if (sub === 'list') {
            const all = autoDelete.list();
            if (!all.length) return ctx.reply('🗑️ Auto-delete is not on in any chat.');
            return ctx.reply(
                '🗑️ *Auto-delete is on in ' + all.length + ' chat' + (all.length === 1 ? '' : 's') + ':*\n\n' +
                all.map((c) => '• ' + (c.jid.endsWith('@g.us') ? 'Group ' : '') + c.jid.split('@')[0] + ' - ' + when(c.delay)).join('\n')
            );
        }

        if (sub === 'status') {
            const cfg = autoDelete.get(jid);
            return ctx.reply(cfg
                ? '🗑️ Auto-delete is *ON* here - messages from others are deleted ' + when(cfg.delay) + '.\nTurn off: ' + p + 'autodelete off'
                : '🗑️ Auto-delete is *OFF* here.\nTurn on: ' + p + 'autodelete on  (or ' + p + 'autodelete on 10)');
        }

        return ctx.reply(
            '🗑️ *Auto-delete*\n\n' +
            '├ ' + p + 'autodelete on\n' +
            '├ ' + p + 'autodelete on 10  (after 10 seconds)\n' +
            '├ ' + p + 'autodelete off\n' +
            '├ ' + p + 'autodelete status\n' +
            '└ ' + p + 'autodelete list'
        );
    }
};
