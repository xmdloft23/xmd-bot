// Minimal global `config` expected by the ported LOFT commands.
'use strict';
const botCfg = (() => { try { return require('../../config'); } catch { return {}; } })();

if (!global.config) {
    const owner = String(process.env.OWNER_NUMBER || '').split(',').map(n => n.replace(/\D/g, '')).filter(Boolean);
    global.config = {
        bot: {
            name: process.env.BOT_NAME || 'LOFT-XMD',
            author: 'LOFT-XMD',
            thumbnail: (Array.isArray(botCfg.BOT_URL) && botCfg.BOT_URL[0]) || 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg',
            phoneNumber: owner[0] || '',
            groupJid: ''
        },
        owner: {
            name: 'LOFT-XMD',
            organization: 'LOFT-XMD',
            id: owner[0] || '',
            report: true,
            co: owner.slice(1).map(id => ({ id, name: 'LOFT-XMD', report: false }))
        },
        msg: {
            admin: 'This command can only be used by group admins!',
            botAdmin: 'Bot must be a group admin!',
            coin: 'Insufficient coins!',
            cooldown: 'Command is on cooldown, please wait...',
            group: 'This command can only be used in groups!',
            owner: 'This command can only be used by the owner!',
            premium: 'You must be a premium user!',
            private: 'This command can only be used in private chats!',
            wait: 'Please wait a moment...',
            notFound: 'Nothing found! Try again later.',
            error: 'An error occurred while processing the request! Try again later or contact the owner if the problem persists.',
            invalidUrl: 'Invalid URL!',
            footer: '⚡ LOFT-XMD ⚡'
        },
        sticker: { packname: 'LOFT-XMD', author: 'LOFT-XMD' },
        system: {
            restrict: false,
            useCoin: true,
            cooldown: 3000,
            timeZone: process.env.TZ || 'Africa/Dar_es_Salaam',
            autoTypingOnCmd: false
        }
    };
}
module.exports = global.config;
