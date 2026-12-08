'use strict';

const { ButtonV2 } = require('../../lib/airich');
const config = require('../../lib/config');
const { commands } = require('../../../xmd/commandHandler');

const THUMBNAIL_URL = 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg';

const TAG_LABELS = {
    ai: 'Artificial Intelligence',
    converter: 'Converter',
    download: 'Downloader',
    downloader: 'Downloader',
    game: 'Game',
    group: 'Group',
    maker: 'Maker',
    profile: 'Profile',
    search: 'Search',
    tool: 'Tool',
    tools: 'Tools',
    owner: 'Owner',
    information: 'Information',
    misc: 'Miscellaneous',
    general: 'General',
    fun: 'Fun',
    sticker: 'Sticker',
    audio: 'Audio',
    video: 'Video',
    image: 'Image',
    music: 'Music',
    economy: 'Economy',
    utility: 'Utility'
};

const ICONS = {
    ai: '🤖', converter: '🔄', download: '⬇️', downloader: '⬇️',
    game: '🎮', group: '👥', maker: '🎨', profile: '👤',
    search: '🔎', tool: '🛠️', tools: '🛠️', owner: '👑',
    information: 'ℹ️', misc: '📦', general: '⚙️', fun: '😂',
    sticker: '🖼️', audio: '🎵', video: '🎬', image: '🖼️',
    music: '🎵', economy: '💰', utility: '🧰'
};

function categoryLabel(key) {
    return TAG_LABELS[key] || String(key).replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function getCommandsByCategory() {
    const result = {};
    const seen = new Set();

    for (const command of commands) {
        if (!command?.pattern || command.dontAddCommandList === true) continue;
        const category = String(command.category || 'general').trim().toLowerCase();
        const name = String(command.pattern).trim().toLowerCase();
        const unique = category + '|' + name;
        if (seen.has(unique)) continue;
        seen.add(unique);
        if (!result[category]) result[category] = [];
        result[category].push({
            name,
            permissions: command.permissions || {}
        });
    }

    for (const list of Object.values(result)) {
        list.sort((a, b) => a.name.localeCompare(b.name));
    }
    return result;
}

function formatPerms(perms = {}) {
    let value = '';
    if (perms.coin) value += 'ⓒ';
    if (perms.group) value += 'Ⓖ';
    if (perms.owner) value += 'Ⓞ';
    if (perms.premium) value += 'Ⓟ';
    if (perms.private) value += 'ⓟ';
    return value;
}

async function getJpegThumbnail(ctx) {
    try {
        const response = await ctx.request.get(THUMBNAIL_URL, {
            responseType: 'arraybuffer',
            timeout: 10000,
            maxContentLength: 6 * 1024 * 1024
        });
        let buffer = Buffer.from(response.data);
        try {
            const sharp = require('sharp');
            buffer = await sharp(buffer)
                .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 65 })
                .toBuffer();
        } catch (_) {
            // The supplied file is already a JPG; use its bytes if sharp is unavailable.
        }
        return buffer;
    } catch (error) {
        console.error('[MENU] Could not load GitHub thumbnail:', error?.message || error);
        return null;
    }
}

async function sendCategoryList(ctx, namebot, prefix, selectedCats, commandsData) {
    const sections = Object.entries(commandsData);
    if (!sections.length) {
        return ctx.reply('❌ No commands found in the selected category.');
    }

    let text = '*' + namebot + ' COMMAND LIST*\n\n';
    for (const [key, list] of sections) {
        text += '*' + categoryLabel(key) + '*\n';
        for (const command of list) {
            text += '  • ' + prefix + command.name + ' ' + formatPerms(command.permissions) + '\n';
        }
        text += '\n';
    }
    text += '> LOFT - XMD 🚀';

    const thumbnail = await getJpegThumbnail(ctx);
    const buttons = [
        { text: 'Owner', id: prefix + 'owner' },
        { text: 'Support', id: prefix + 'donate' },
        { text: 'Main Menu', id: prefix + 'menu' }
    ];

    const payload = {
        caption: text,
        location: {
            degreesLatitude: 0,
            degreesLongitude: 0,
            name: namebot,
            address: 'LOFT-XMD Hub',
            ...(thumbnail ? { jpegThumbnail: thumbnail } : {})
        },
        buttons
    };
    return ctx.reply(payload);
}

module.exports = {
    name: 'menu',
    aliases: ['allmenu', 'help', 'commands'],
    category: 'information',
    description: '⚡ LOFT XMD interactive ButtonV2 command menu',
    usage: '.menu',
    code: async (ctx) => {
        const namebot = config.bot?.name || 'LOFT XMD';
        const prefix = ctx.used?.prefix || '.';
        const input = String(ctx.args?.[0] || '').trim().toLowerCase();
        const commandsData = getCommandsByCategory();
        const categories = Object.keys(commandsData).sort((a, b) => a.localeCompare(b));
        const isAllMenu = String(ctx.used?.command || '').toLowerCase() === 'allmenu';

        try {
            // Category view or full command list
            if (input || isAllMenu) {
                const selectedCats = input === 'all' || isAllMenu
                    ? categories
                    : (commandsData[input] ? [input] : []);

                if (!selectedCats.length) {
                    return ctx.reply('❌ Category ' + (input || 'requested') + ' not found!\nUse ' + prefix + 'menu to view categories.');
                }

                const selectedData = {};
                for (const category of selectedCats) {
                    selectedData[category] = commandsData[category];
                }
                return sendCategoryList(ctx, namebot, prefix, selectedCats, selectedData);
            }

            if (!categories.length) {
                return ctx.reply('⚠️ No commands are currently loaded.');
            }

            const userDb = ctx.db?.user || {};
            const statusUser = ctx.sender?.isOwner?.() ? 'Owner' : userDb.premium ? 'Premium' : 'Free';
            const userCoins = ctx.sender?.isOwner?.() || userDb.premium ? '∞' : (userDb.coin ?? 0);

            // iPhone stays on the native WhatsApp list; Android uses the requested ButtonV2 flow.
            const iphoneMode = String(process.env.DEVICE_MODE || 'Android').toLowerCase() === 'iphone';
            const sections = [
                {
                    title: 'All Commands',
                    highlight_label: 'Full List',
                    rows: [
                        {
                            header: 'All Commands',
                            title: 'All Menu',
                            description: 'Display all available commands',
                            id: prefix + 'menu all'
                        }
                    ]
                },
                ...categories.map(key => ({
                    title: categoryLabel(key),
                    highlight_label: key.toUpperCase(),
                    rows: [{
                        header: categoryLabel(key) + ' Commands',
                        title: categoryLabel(key),
                        description: 'View ' + categoryLabel(key) + ' category commands',
                        id: prefix + 'menu ' + key
                    }]
                }))
            ];

            if (iphoneMode) {
                return ctx.core.sendMessage(ctx.id, {
                    text:
                        '╭━━〔 ⚡ ' + namebot + ' 〕━━╮\n' +
                        'Hello ' + (ctx.sender?.name || 'User') + '! 👋\n\n' +
                        'Welcome to ' + namebot + ' — your personal AI assistant.\n\n' +
                        '👤 Status: ' + statusUser + '\n' +
                        '🪙 Coins: ' + userCoins + '\n' +
                        '📌 Prefix: [ ' + prefix + ' ]\n\nSelect a category below.',
                    footer: namebot,
                    title: 'Select a Category',
                    buttonText: 'OPEN MENU',
                    sections
                }, { quoted: ctx._msg });
            }

            if (!ButtonV2) {
                throw new Error('ButtonV2 is not available in the installed LOFT BAILEY package.');
            }

            return await new ButtonV2(ctx.core)
                .setTitle(namebot)
                .setSubtitle('Command Hub')
                .setBody(
                    '*Hello ' + (ctx.sender?.name || 'User') + '! *👋\n\n' +
                    'Welcome to *' + namebot + '* — your personal AI assistant.\n\n' +
                    '👤 *Status:* ' + statusUser + '\n' +
                    '🪙 *Coins:* ' + userCoins + '\n' +
                    '📌 *Prefix:* [ ' + prefix + ' ]\n\n' +
                    'Select a category below to explore the commands.'
                )
                .setFooter(namebot + ' | Powered by LOFT XMD')
                .setThumbnail(THUMBNAIL_URL)
                .addRawButton({
                    buttonText: { displayText: 'Open Interactive Menu' },
                    buttonId: 'LOFT_MENU',
                    type: 1,
                    nativeFlowInfo: {
                        name: 'single_select',
                        paramsJson: JSON.stringify({
                            title: 'Select a Category',
                            sections
                        })
                    }
                })
                .addButton('Owner', prefix + 'owner')
                .addButton('Support', prefix + 'donate')
                .send(ctx.id);
        } catch (error) {
            console.error('[MENU ERROR]', error?.stack || error);
            return ctx.reply('❌ Menu error: ' + (error?.message || error));
        }
    }
};
