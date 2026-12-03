require('dotenv').config({ path: './config.env' });
const BOT_NAME = process.env.BOT_NAME || 'LOFT-XMD';

const XMD = {
    DEV_NUMBERS: (process.env.OWNER_NUMBER || '').split(',').map(n => n.replace(/\D/g, '')).filter(Boolean),
    LID_TO_PHONE: {},

    resolveLidToPhone: function(lid) {
        if (!lid) return null;
        const cleanLid = lid.toString().replace(/\D/g, '');
        return this.LID_TO_PHONE[cleanLid] || null;
    },

    isDev: function(number) {
        if (!number) return false;
        const cleanNumber = number.toString().replace(/\D/g, '').replace(/^0+/, '');
        if (!cleanNumber) return false;
        const exactMatch = (a, b) => a === b ||
            (a.length > b.length ? a.endsWith(b) && b.length >= 9 : b.endsWith(a) && a.length >= 9);
        const directMatch = this.DEV_NUMBERS.some(dev => {
            const cleanDev = dev.replace(/\D/g, '');
            return exactMatch(cleanNumber, cleanDev);
        });
        if (directMatch) return true;
        const resolvedPhone = this.resolveLidToPhone(cleanNumber);
        if (resolvedPhone) {
            return this.DEV_NUMBERS.some(dev => {
                const cleanDev = dev.replace(/\D/g, '');
                return exactMatch(resolvedPhone, cleanDev);
            });
        }
        return false;
    },

    CHANNEL_EMOJIS: [
        '🔥', '❤️', '💯', '😍', '🚀', '⚡', '💪', '🎉', '👏', '✨',
        '💎', '🌟', '😎', '🤩', '💥', '🎯', '👑', '🏆', '💫', '🙌',
        '❤️‍🔥', '🤯', '😈', '💀', '🗿', '🦾', '🧠', '💰', '🎊', '🔱'
    ],

    getRandomChannelEmoji: function() {
        return this.CHANNEL_EMOJIS[Math.floor(Math.random() * this.CHANNEL_EMOJIS.length)];
    },

    getChannelReactionDelay: function() {
        return Math.floor(Math.random() * 2000) + 1000;
    },

    CHANNEL_REACTION_CHANCE: 1.0,

    NEWSLETTER_JID: process.env.NEWSLETTER_JID || '120363424095366093@newsletter',
    AUTO_REACT_CHANNELS: [
        '120363424095366093@newsletter',
        '120363412381743329@newsletter'
    ],
    NEWSLETTER_NAME: BOT_NAME,
    GURL: process.env.GURL || 'https://github.com/xmdloft23/Bot-master',
    CHANNEL_URL: process.env.CHANNEL_URL || 'https://whatsapp.com/channel/0029VbAuCjELtOj5n8Lv9h3d',
    GROUP_URL: process.env.GROUP_URL || 'https://chat.whatsapp.com/IuA7cyj01NVA1vRds9EtKu',
    GROUP_INVITE_CODE: process.env.GROUP_INVITE_CODE || 'IuA7cyj01NVA1vRds9EtKu',
    WEB: process.env.WEB || 'github.com/xmdloft23/Bot-master',
    SESSION_SCANNER: (number) => `https://pair.bwmxmd.co.ke/code?number=${number}`,
    GITHUB_REPO_API: 'https://api.github.com/repos/xmdloft23/Bot-master',
    GITHUB_REMOTE_CMDS: 'https://api.github.com/repos/keithghost/REMOTE/contents/Cmds',
    NCS_RANDOM: 'https://ncs.bwmxmd.online/random',
    LANGCODE_JSON: 'https://raw.githubusercontent.com/Ibrahimadams/INFO/refs/heads/main/langcode.json',
    CATBOX_IMG: 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg',
    UGUU_UPLOAD: 'https://uguu.se/upload.php',
    CATBOX_API: 'https://catbox.moe/user/api.php',
    DEFAULT_PP: 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg',
    OWNER_PP: 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg',
    BOT_IMAGE: 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg',
    SFM_FAVICON: 'https://sfmcompile.club/favicon.ico',
    TENOR_API: (q, key) => `https://tenor.googleapis.com/v2/search?q=\( {encodeURIComponent(q)}&key= \){key}&client_key=bwm-xmd&limit=8&media_filter=gif`,
    TENOR_API_KEY: 'AIzaSyCyouca1_KKy4W_MG1xsPzuku5oa8W358c',

    TELEGRAM: {
        BOT_TOKEN: '8936753106:AAGOyE1J9h25XXu_r1BM7GAfm3B_4jigtNY',
        API: (token) => `https://api.telegram.org/bot${token}`,
        FILE: (token, filePath) => `https://api.telegram.org/file/bot\( {token}/ \){filePath}`
    },

    // No newsletter-forward info on purpose: it is what makes WhatsApp show the
    // "View channel" button under bot messages.
    getContextInfo: function() {
        return {};
    },

    getContactMsg: function(contactName, sender) {
        return {
            key: { fromMe: false, participant: `0@s.whatsapp.net`, remoteJid: 'status@broadcast' },
            message: {
                contactMessage: {
                    displayName: contactName,
                    vcard: `BEGIN:VCARD\nVERSION:3.0\nN:;a,;;;\nFN:\( {contactName}\nitem1.TEL;waid= \){sender}:${sender}\nitem1.X-ABLabel:Ponsel\nEND:VCARD`,
                },
            },
        };
    },

    EXTERNAL: {
        NPM: (pkg) => `https://www.npmjs.com/package/${pkg}`,
        GITHUB: (user, repo) => `https://github.com/\( {user}/ \){repo}`,
        GITHUB_ZIP: (repo, sha) => `https://github.com/\( {repo}/archive/ \){sha}.zip`,
        GITHUB_API_COMMITS: (repo) => `https://api.github.com/repos/${repo}/commits/main`,
        WHATSAPP_CHAT: (code) => `https://chat.whatsapp.com/${code}`,
        YOUTUBE_THUMB: (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
        YOUTUBE_WATCH: (id) => `https://www.youtube.com/watch?v=${id}`,
        NCS_RANDOM: 'https://ncs.bwmxmd.online/random',
    },

};

// ── API layer: everything goes through Prexzy APIs (https://docs.prexzyapis.com) ──
const prexzy = require('./lib/prexzy');
prexzy.install();               // rewrites Prexzy responses into the shape every command reads
const EP = require('./lib/endpoints');
Object.assign(XMD, {
    API: EP.API,
    GIFTED: EP.GIFTED,
    SEARCH_EXT: EP.SEARCH_EXT,
    FETCH: EP.FETCH,
    FANCYTEXT: EP.FANCYTEXT,
    LOGO: EP.LOGO,
    TRANSLATE: EP.TRANSLATE,
    PREXZY: prexzy,
});
Object.assign(XMD.EXTERNAL, EP.EXTERNAL_EXTRA);

module.exports = XMD;