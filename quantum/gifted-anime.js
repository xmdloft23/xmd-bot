const axios = require('axios');
const { loft } = require('../xmd/commandHandler');
const XMD = require('../xmd/xmd');

// Fetch from Gifted Anime API
async function getAnime(urlFn) {
    const res = await axios.get(urlFn(), { timeout: 20000 });
    const d = res.data;
    if (!d?.success && d?.success !== undefined) throw new Error('API returned failure');
    if (!d?.result) throw new Error('No result');
    return d.result;
}

// Send a random image from an anime endpoint
async function animeImgCmd(from, client, conText, urlFn, caption) {
    const { mek, reply } = conText;
    try {
        await client.sendMessage(from, { react: { text: '⏳', key: mek.key } });
        const url = await getAnime(urlFn);
        await client.sendMessage(from, { image: { url }, caption }, { quoted: mek });
        await client.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[LOFT Anime]', caption, e.message);
        await client.sendMessage(from, { react: { text: '❌', key: mek.key } });
        reply(`❌ Failed to fetch anime image. Try again.`);
    }
}

// ─── SFW IMAGE COMMANDS ───────────────────────────────────────────────────────

loft({
    pattern: 'neko', aliases: ['nekocat', 'nekopic'],
    category: 'Anime', description: 'Get a random neko (cat-girl) SFW image',
    emoji: '🐱'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.NEKO, '🐱 *Random Neko*'));

loft({
    pattern: 'waifu', aliases: ['waifupic', 'randwaifu'],
    category: 'Anime', description: 'Get a random waifu SFW image',
    emoji: '💗'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.WAIFU, '💗 *Random Waifu*'));

loft({
    pattern: 'konachan', aliases: ['kona', 'konachanpic'],
    category: 'Anime', description: 'Get a random Konachan SFW anime image',
    emoji: '🎌'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.KONACHAN, '🎌 *Konachan Anime Pic*'));

// ─── ANIME INFO ───────────────────────────────────────────────────────────────

loft({
    pattern: 'animerandom', aliases: ['randanime', 'animex'],
    category: 'Anime', description: 'Get random anime info (title, episodes, status)',
    emoji: '📺'
}, async (from, client, conText) => {
    const { mek, reply } = conText;
    try {
        await client.sendMessage(from, { react: { text: '⏳', key: mek.key } });
        const data = await getAnime(XMD.GIFTED.ANIME.RANDOM);
        const thumb = data.thumbnail || data.image || data.cover || null;
        const cap = `📺 *Random Anime*\n\n` +
            `🎌 *Title:* ${data.title || 'Unknown'}\n` +
            `📡 *Episodes:* ${data.episodes || 'N/A'}\n` +
            `✅ *Status:* ${data.status || 'N/A'}\n` +
            (data.genre ? `🏷️ *Genre:* ${Array.isArray(data.genre) ? data.genre.join(', ') : data.genre}\n` : '') +
            (data.score ? `⭐ *Score:* ${data.score}\n` : '') +
            (data.synopsis ? `\n📝 ${data.synopsis.slice(0, 300)}...` : '');
        if (thumb) {
            await client.sendMessage(from, { image: { url: thumb }, caption: cap }, { quoted: mek });
        } else {
            await client.sendMessage(from, { text: cap }, { quoted: mek });
        }
        await client.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[LOFT Anime] animerandom:', e.message);
        await client.sendMessage(from, { react: { text: '❌', key: mek.key } });
        reply('❌ Could not fetch anime info. Try again.');
    }
});

// ─── ANIME QUOTES ─────────────────────────────────────────────────────────────

loft({
    pattern: 'animequote', aliases: ['aquote', 'animesay'],
    category: 'Anime', description: 'Get a random anime quote',
    emoji: '💬'
}, async (from, client, conText) => {
    const { mek, reply } = conText;
    try {
        await client.sendMessage(from, { react: { text: '⏳', key: mek.key } });
        const data = await getAnime(XMD.GIFTED.ANIME.QUOTES);
        const text = `💬 *Anime Quote*\n\n` +
            `_"${data.quote || data}"_\n\n` +
            `— *${data.character || 'Unknown'}*` +
            (data.show ? ` _(${data.show})_` : '');
        await client.sendMessage(from, { text }, { quoted: mek });
        await client.sendMessage(from, { react: { text: '✅', key: mek.key } });
    } catch (e) {
        console.error('[LOFT Anime] animequote:', e.message);
        await client.sendMessage(from, { react: { text: '❌', key: mek.key } });
        reply('❌ Could not fetch anime quote. Try again.');
    }
});

// ─── NSFW IMAGE COMMANDS ──────────────────────────────────────────────────────

loft({
    pattern: 'animeloli', aliases: ['loli', 'loliimg'],
    category: 'Anime', description: 'Get a random loli NSFW anime image',
    emoji: '🔞'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.LOLI, '🔞 *Random Loli*'));

loft({
    pattern: 'animemilf', aliases: ['milf', 'milfpic'],
    category: 'Anime', description: 'Get a random milf NSFW anime image',
    emoji: '🔞'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.MILF, '🔞 *Random Milf*'));

loft({
    pattern: 'hwaifu', aliases: ['nsfwwaifu', 'waifunsfw'],
    category: 'Anime', description: 'Get a random waifu NSFW anime image',
    emoji: '🔞'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.HWAIFU, '🔞 *NSFW Waifu*'));

loft({
    pattern: 'hneko', aliases: ['nsfwneko', 'nekonsfw'],
    category: 'Anime', description: 'Get a random neko NSFW anime image',
    emoji: '🔞'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.HNEKO, '🔞 *NSFW Neko*'));

loft({
    pattern: 'megumin', aliases: ['meguminpic', 'megu'],
    category: 'Anime', description: 'Get a random Megumin NSFW anime image',
    emoji: '💥'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.MEGUMIN, '💥 *Random Megumin*'));

loft({
    pattern: 'awoo', aliases: ['awoopic', 'awooimg'],
    category: 'Anime', description: 'Get a random Awoo NSFW anime image',
    emoji: '🐺'
}, async (from, client, conText) =>
    animeImgCmd(from, client, conText, XMD.GIFTED.ANIME.AWOO, '🐺 *Random Awoo*'));
