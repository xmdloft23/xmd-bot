// commands/game/selfdestruct.js
// Sends a message that disappears a few seconds after it has been read.
//   .selfdestruct <text>            -> disappears 5 seconds after reading
//   .selfdestruct 10 <text>         -> disappears 10 seconds after reading
//   (reply to a message with .selfdestruct [seconds] to re-send its text)
//
// Put this file in:  loft/commands/game/selfdestruct.js   (loaded automatically by quantum/loft-bridge.js)
'use strict';

const crypto = require('crypto');

const DEFAULT_SECONDS = 5;
const MIN_SECONDS = 1;
const MAX_SECONDS = 60;

module.exports = {
    name: 'selfdestruct',
    aliases: ['disappear', 'disp', 'burn'],
    category: 'fun',
    permissions: {
        coin: 0
    },
    description: '💣 Send a message that disappears a few seconds after it is read',
    usage: '.selfdestruct [seconds] <text>',
    code: async (ctx) => {
        const prefix = ctx.used?.prefix || '.';
        let input = String(ctx.text || '').trim();
        let seconds = DEFAULT_SECONDS;

        // optional first word = number of seconds ("10" or "10s")
        const first = input.split(/\s+/)[0] || '';
        if (/^\d{1,3}s?$/i.test(first)) {
            seconds = parseInt(first, 10);
            input = input.slice(first.length).trim();
        }
        // no text typed -> use the replied message
        if (!input) input = String(ctx.quoted?.body || '').trim();

        if (!input) {
            return ctx.reply(
                '💣 *Self-destruct message*\n\n' +
                'Usage:\n' +
                '├ ' + prefix + 'selfdestruct <text>\n' +
                '└ ' + prefix + 'selfdestruct 10 <text>\n\n' +
                'The message disappears ' + DEFAULT_SECONDS + ' seconds after it is read (or the seconds you set, ' +
                MIN_SECONDS + '-' + MAX_SECONDS + ').'
            );
        }

        seconds = Math.min(MAX_SECONDS, Math.max(MIN_SECONDS, seconds));

        try {
            await ctx.core.relayMessage(
                ctx.id,
                {
                    extendedTextMessage: {
                        text: input,
                        previewType: 0,
                        contextInfo: {
                            expiration: 0,
                            ephemeralSettingTimestamp: Date.now(),
                            disappearingMode: {
                                initiator: 0,
                                trigger: 1
                            },
                            afterReadDuration: seconds // seconds
                        },
                        inviteLinkGroupTypeV2: 0
                    }
                },
                // own message id so the bot's outbox can resend it if WhatsApp asks for a retry
                { messageId: '3EB0' + crypto.randomBytes(18).toString('hex').toUpperCase() }
            );
        } catch (error) {
            console.error('[SELFDESTRUCT] Error:', error?.stack || error);
            await ctx.reply('❌ Could not send the self-destruct message. Please try again.');
        }
    }
};
