'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const config = require('../../lib/config');
const { AIRich, richSupported } = require('../../lib/airich');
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

async function getThumbnailBuffer() {
    const eventThumbnailUrl = 'https://cdn.ornzora.eu.cc/4d4f3591-1c3e-4e1b-b1c2-45faeb91b781-FIORA.jpg';
    try {
        const response = await fetch(eventThumbnailUrl);
        if (!response.ok) throw new Error('Event thumbnail request failed: ' + response.status);
        return Buffer.from(await response.arrayBuffer());
    } catch (error) {
        console.error('[MENU] Event thumbnail download failed:', error.message);
    }
    const thumbnail = getThumbnail();
    if (Buffer.isBuffer(thumbnail)) return thumbnail;
    if (thumbnail?.url) {
        try {
            const response = await fetch(thumbnail.url);
            if (!response.ok) throw new Error('Thumbnail request failed: ' + response.status);
            return Buffer.from(await response.arrayBuffer());
        } catch (error) {
            console.error('[MENU] Thumbnail download failed:', error.message);
        }
    }
    return null;
}

async function sendAndroidRichMenu(ctx, caption) {
    if (!richSupported()) throw new Error('Installed Baileys build does not support AIRich messages.');
    const rich = new AIRich(ctx.core).addText(caption);
    const message = await rich.build(ctx.id, { quoted: ctx._msg });
    await ctx.core.relayMessage(message.key.remoteJid, message.message, { messageId: message.key.id });
    await rich.sendEdit(ctx.id, message.key.id, { msg: message.message });
}

async function sendAndroidEventHeader(ctx) {
    const thumbnail = await getThumbnailBuffer();
    try {
        await ctx.core.relayMessage(
            ctx.id,
            {
                eventInviteMessage: {
                    eventId: crypto.randomUUID(),
                    eventTitle: 'LOFT XMD',
                    ...(thumbnail ? { jpegThumbnail: thumbnail } : {}),
                    startTime: Math.floor(Date.now() / 1000)
                }
            },
            {
                additionalNodes: [{
                    tag: 'meta',
                    attrs: { context_source: 'event_invitation' }
                }]
            }
        );
        return true;
    } catch (error) {
        console.error('[MENU] Event invite menu header failed:', error?.stack || error);
        return false;
    }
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

        await sendAndroidEventHeader(ctx);

        try {
            await sendAndroidRichMenu(ctx, pageCaption);
            return ctx.reply({
                text: '⚡ LOFT XMD • Select a category',
                footer: 'Choose a category below',
                buttons
            });
        } catch (error) {
            console.error('[MENU] AIRich menu failed:', error?.stack || error);
            return ctx.reply(pageCaption + '\n\n' + visible.map(category =>
                '> ' + prefix + 'menu ' + category.key + ' — ' + label(category.key)
            ).join('\n'));
        }
    }
};
