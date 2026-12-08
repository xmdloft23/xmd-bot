'use strict';

const fs = require('node:fs');
const path = require('node:path');
const config = require('../../lib/config');
const { AIRich, richSupported } = require('../../lib/airich');

const THUMBNAIL_URL = 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg';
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
    // Prefer the exact GitHub thumbnail supplied by the bot owner.
    return { url: THUMBNAIL_URL };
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

async function sendAndroidRichMenu(ctx, { title, subtitle, caption, suggestions = [] }) {
    if (!richSupported()) throw new Error('Installed Baileys build does not support AIRich messages.');

    const rich = new AIRich(ctx.core)
        .setTitle(title || '⚡ LOFT XMD')
        .setSubtitle(subtitle || 'Smart WhatsApp Assistant')
        .addImage(THUMBNAIL_URL)
        .addText(caption)
        .addSuggest(suggestions.slice(0, 8))
        .setFooter('⚡ LOFT XMD • Fast • Smart • Powerful');

    // Match menuhtml's send/edit flow. This prevents WhatsApp treating the rich
    // response as a downloadable attachment on clients that need the follow-up edit.
    const message = await rich.build(ctx.id, { quoted: ctx._msg });
    await ctx.core.relayMessage(message.key.remoteJid, message.message, { messageId: message.key.id });
    await rich.sendEdit(ctx.id, message.key.id, { msg: message.message });
    return message;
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
        let selected = String(ctx.args?.[0] || '').trim().toLowerCase();
        const pageArg = Number.parseInt(ctx.args?.[1] || '1', 10);
        const page = Number.isFinite(pageArg) && pageArg > 0 ? pageArg : 1;
        const PAGE_SIZE = 2; // leave the third standard WhatsApp reply button for navigation

        if (selected === 'page') selected = '';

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
                '> Use the suggestions below to run a command or return to the main menu.'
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

        const pageCount = Math.max(1, Math.ceil(categories.length / PAGE_SIZE));
        const safePage = Math.min(page, pageCount);
        const visible = categories.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
        const buttons = visible.map(category => ({
            text: ((ICONS[category.key] || '📂') + ' ' + label(category.key)).slice(0, 20),
            id: prefix + 'menu ' + category.key
        }));
        if (safePage < pageCount) buttons.push({ text: '➡️ NEXT', id: prefix + 'menu page ' + (safePage + 1) });
        else if (safePage > 1) buttons.push({ text: '⬅️ PREVIOUS', id: prefix + 'menu page ' + (safePage - 1) });
        const pageCaption = quoteMenu() + '\n\n> Page ' + safePage + ' of ' + pageCount;

        try {
            const categoryLines = visible.map(category =>
                (ICONS[category.key] || '📂') + ' *' + label(category.key) + '*  ·  ' + category.items.length + ' commands'
            );
            const navigation = safePage < pageCount
                ? [prefix + 'menu page ' + (safePage + 1)]
                : safePage > 1 ? [prefix + 'menu page ' + (safePage - 1)] : [];
            return await sendAndroidRichMenu(ctx, {
                title: '⚡ LOFT XMD MENU',
                subtitle: 'Page ' + safePage + ' of ' + pageCount + ' • ' + categories.length + ' categories',
                caption: pageCaption + '\\n\\n' + categoryLines.join('\\n') +
                    '\\n\\n> Tap a suggestion below to open a category.',
                suggestions: [
                    ...visible.map(category => prefix + 'menu ' + category.key),
                    ...navigation
                ]
            });
        } catch (error) {
            console.error('[MENU] AIRich menu failed:', error?.stack || error);
            return ctx.reply(pageCaption + '\\n\\n' + visible.map(category =>
                '> ' + prefix + 'menu ' + category.key + ' — ' + label(category.key)
            ).join('\\n'));
        }
    }
};
