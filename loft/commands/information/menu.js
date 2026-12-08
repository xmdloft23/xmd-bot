'use strict';

const fs = require('node:fs');
const path = require('node:path');
const config = require('../../lib/config');
const { commands } = require('../../../xmd/commandHandler');

const ICONS = {
    ai: '🤖', game: '🎮', general: '⚙️', owner: '👑', group: '👥', fun: '😂',
    tools: '🛠️', tool: '🛠️', download: '⬇️', downloader: '⬇️', search: '🔎',
    sticker: '🖼️', audio: '🎵', music: '🎵', video: '🎬', image: '🖼️',
    maker: '🎨', logo: '🎨', information: 'ℹ️', info: 'ℹ️', profile: '👤',
    settings: '🔧', system: '💻', anime: '🌸', sports: '⚽', stalk: '🕵️',
    text: '✍️', media: '📺', movie: '🎥', religion: '📚', economy: '💰',
    utility: '🧰', converter: '🔄', news: '📰', education: '📚'
};

function label(value) {
    return String(value).replace(/[_-]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function getCategories() {
    const grouped = new Map();
    const seen = new Set();

    for (const command of commands) {
        if (!command?.pattern || command.dontAddCommandList === true) continue;
        const category = String(command.category || 'general').trim().toLowerCase();
        const pattern = String(command.pattern).trim().toLowerCase();
        const key = category + '|' + pattern;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!grouped.has(category)) grouped.set(category, []);
        grouped.get(category).push(pattern);
    }

    return [...grouped.entries()]
        .map(([key, items]) => ({ key, items: items.sort() }))
        .sort((a, b) => a.key.localeCompare(b.key));
}

function getThumbnail() {
    const local = path.join(__dirname, '..', '..', '..', 'xmd', 'public', 'bot-image.jpg');
    try {
        if (fs.existsSync(local)) return fs.readFileSync(local);
    } catch (_) {}

    const url = config.bot?.thumbnail;
    return typeof url === 'string' && /^https?:\/\//i.test(url) ? { url } : null;
}

function quoteMenu() {
    return [
        '╭━━〔 ⚡ LOFT XMD 〕━━╮',
        '> Welcome to LOFT XMD',
        '> Your intelligent WhatsApp assistant.',
        '> Built for speed, power and smart automation.',
        '> Explore the categories below.',
        '╰━━━━━━━━━━━━━━━━━━━━╯'
    ].join('\n');
}

module.exports = {
    name: 'menu',
    aliases: ['commands', 'help'],
    category: 'information',
    description: '⚡ LOFT XMD interactive category menu',
    usage: '.menu',
    code: async (ctx) => {
        const prefix = ctx.used?.prefix || '.';
        const iphoneMode = String(process.env.DEVICE_MODE || 'Android').toLowerCase() === 'iphone';
        const categories = getCategories();
        const selected = String(ctx.args?.[0] || '').trim().toLowerCase();

        if (selected) {
            const category = categories.find(item => item.key === selected);
            if (!category) {
                return ctx.reply('❌ Unknown category. Please open the menu and choose a category.');
            }

            const lines = [
                '╭━━〔 ' + (ICONS[selected] || '📂') + ' ' + label(selected).toUpperCase() + ' 〕━━╮',
                ...category.items.map(command => '> ' + prefix + command),
                '╰━━━━━━━━━━━━━━━━━━━━╯',
                '',
                '> Select another category with ' + prefix + 'menu'
            ];
            if (iphoneMode) {
                const image = getThumbnail();
                if (image) await ctx.reply({ image, caption: lines.join('\n') });
                else await ctx.reply(lines.join('\n'));
                return ctx.core.sendMessage(ctx.id, {
                    text: 'Choose a command from ' + label(selected) + ':',
                    footer: '⚡ LOFT XMD',
                    title: 'Available commands',
                    buttonText: 'VIEW COMMANDS',
                    sections: [{ title: label(selected), rows: category.items.map(command => ({
                        title: (prefix + command).slice(0, 24),
                        rowId: prefix + command,
                        description: 'Run ' + prefix + command
                    })) }]
                }, { quoted: ctx._msg });
            }
            return ctx.reply({
                text: lines.join('\n'),
                buttons: [{ text: '⬅️ MAIN MENU', id: prefix + 'menu' }]
            });
        }

        if (!categories.length) return ctx.reply('⚠️ No commands are currently available.');

        if (iphoneMode) {
            const image = getThumbnail();
            if (image) await ctx.reply({ image, caption: quoteMenu() });
            else await ctx.reply(quoteMenu());
            return ctx.core.sendMessage(ctx.id, {
                text: 'Select a category:',
                footer: '⚡ LOFT XMD',
                title: 'LOFT XMD CATEGORIES',
                buttonText: 'OPEN CATEGORIES',
                sections: [{ title: 'Categories', rows: categories.map(category => ({
                    title: ((ICONS[category.key] || '📂') + ' ' + label(category.key)).slice(0, 24),
                    rowId: prefix + 'menu ' + category.key,
                    description: category.items.length + ' commands'
                })) }]
            }, { quoted: ctx._msg });
        }

        const buttons = categories.map(category => ({
            text: ((ICONS[category.key] || '📂') + ' ' + label(category.key)).slice(0, 25),
            id: prefix + 'menu ' + category.key
        }));
        const image = getThumbnail();
        const payload = {
            text: quoteMenu(),
            footer: '⚡ LOFT XMD • Select a category',
            buttons
        };
        if (image) payload.image = image;

        try {
            return await ctx.reply(payload);
        } catch (error) {
            console.error('[MENU] Interactive menu failed:', error?.stack || error);
            return ctx.reply(quoteMenu() + '\n\n' + categories.map(category =>
                '> ' + prefix + 'menu ' + category.key + ' — ' + label(category.key)
            ).join('\n'));
        }
    }
};
