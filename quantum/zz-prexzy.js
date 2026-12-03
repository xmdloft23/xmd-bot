'use strict';
// ─────────────────────────────────────────────────────────────────────────────
//  zz-prexzy.js  — loaded LAST. Re-registers every command whose old code depended on the
//  response shape of the dead Gifted/Keith APIs. All of them now run on Prexzy APIs
//  (https://docs.prexzyapis.com) through one robust engine that does not care how Prexzy
//  names its fields: it finds the media / text / list in whatever JSON comes back.
// ─────────────────────────────────────────────────────────────────────────────
const axios = require('axios');
const fs = require('fs-extra');
const path = require('path');
const FormData = require('form-data');
const mime = require('mime-types');
const { loft, commands } = require('../xmd/commandHandler');
const XMD = require('../xmd/xmd');
const s = require('../config');
const P = XMD.PREXZY;
const { rich } = require('../loft/lib/richreply');

const BOT = s.BOT || 'LOFT-XMD';
const isUrl = (t) => /^https?:\/\/\S+$/i.test(String(t || '').trim());

// ── registry helpers ─────────────────────────────────────────────────────────
const usedNames = () => {
    const set = new Set();
    for (const c of commands) { if (c.pattern) set.add(c.pattern); (c.aliases || []).forEach(a => set.add(a)); }
    return set;
};
function remove(pattern) {
    const old = [];
    for (let i = commands.length - 1; i >= 0; i--) {
        const c = commands[i];
        if (c.pattern === pattern) { old.push(c); commands.splice(i, 1); }
    }
    return old;
}
function def(pattern, aliases, category, description, fn) {
    const old = remove(pattern);
    const keep = new Set([...(aliases || []), ...old.flatMap(o => o.aliases || [])]);
    const taken = usedNames();
    const final = [...keep].filter(a => a !== pattern && !taken.has(a));
    loft({ pattern, aliases: final, category, description }, fn);
}
function disable(patterns, why = 'Prexzy APIs has no endpoint for this feature yet.') {
    for (const p of patterns) {
        for (const c of commands) {
            if (c.pattern === p) {
                c.dontAddCommandList = true;
                c.function = async (from, client, { reply }) => reply(`⚠️ *${p}* is unavailable.\n${why}`);
            }
        }
    }
}

// ── response engine ──────────────────────────────────────────────────────────
const VID = /\.(mp4|webm|mov|mkv|m4v)(\?|$)/i, AUD = /\.(mp3|m4a|opus|ogg|wav|aac|flac)(\?|$)/i, IMG = /\.(jpe?g|png|webp|gif)(\?|$)/i;
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function collect(d, out = { video: [], audio: [], image: [], other: [], thumb: [] }, hint = '', depth = 0) {
    if (d == null || depth > 7) return out;
    if (typeof d === 'string') {
        if (!/^https?:\/\//i.test(d)) return out;
        const h = hint.toLowerCase();
        if (/thumb|cover|avatar|poster|preview|icon|logo|profile/.test(h)) out.thumb.push(d);
        else if (VID.test(d) || /video|mp4|nowm|hd$|sd$|play/.test(h)) out.video.push(d);
        else if (AUD.test(d) || /audio|mp3|music|sound|ringtone/.test(h)) out.audio.push(d);
        else if (IMG.test(d) || /image|img|photo|pic|picture/.test(h)) out.image.push(d);
        else out.other.push(d);
        return out;
    }
    if (Array.isArray(d)) { d.forEach(x => collect(x, out, hint, depth + 1)); return out; }
    if (isObj(d)) for (const [k, v] of Object.entries(d)) collect(v, out, k, depth + 1);
    return out;
}
const uniq = (a) => [...new Set(a)];

function pickArray(r) {
    if (Array.isArray(r)) return r;
    if (!isObj(r)) return [];
    for (const k of ['results', 'items', 'list', 'videos', 'songs', 'tracks', 'repositories', 'repos', 'users', 'images', 'search', 'entries', 'matches', 'groups', 'apps', 'data', 'movies', 'episodes', 'chapters', 'comics']) {
        if (Array.isArray(r[k]) && r[k].length) return r[k];
    }
    for (const v of Object.values(r)) if (Array.isArray(v) && v.length && isObj(v[0])) return v;
    return [];
}
const pick = (o, keys) => { for (const k of keys) if (o?.[k] !== undefined && o[k] !== null && o[k] !== '' && typeof o[k] !== 'object') return String(o[k]); return ''; };
const clip = (t, n = 160) => (String(t).length > n ? String(t).slice(0, n - 1) + '…' : String(t));

function itemLine(it, i) {
    if (typeof it === 'string') return `${i + 1}. ${clip(it)}`;
    const title = pick(it, ['title', 'name', 'judul', 'full_name', 'login', 'username', 'trackName', 'artist', 'text']) || '(item)';
    const sub = pick(it, ['artist', 'author', 'channel', 'owner', 'uploader', 'description', 'desc', 'duration', 'year', 'rating', 'stars']);
    const link = pick(it, ['url', 'link', 'html_url', 'download_url', 'href', 'id']);
    return `*${i + 1}. ${clip(title, 80)}*` + (sub ? `\n   ${clip(sub, 100)}` : '') + (link ? `\n   ${clip(link, 120)}` : '');
}
function infoLines(o, depth = 0, out = []) {
    for (const [k, v] of Object.entries(o || {})) {
        if (v === null || v === undefined || v === '') continue;
        if (typeof v === 'object') { if (depth < 1 && isObj(v)) infoLines(v, depth + 1, out); continue; }
        if (/^(thumb|avatar|image|photo|cover|poster)/i.test(k) && /^https?:/.test(String(v))) continue;
        out.push(`• *${k.replace(/_/g, ' ')}:* ${clip(v, 200)}`);
        if (out.length >= 30) break;
    }
    return out;
}
// turn any result into readable text
function toText(r, { n = 10 } = {}) {
    if (r == null) return '';
    if (typeof r === 'string') return r.trim();
    const arr = pickArray(r);
    if (arr.length) return arr.slice(0, n).map(itemLine).join('\n\n');
    const t = P.firstText(isObj(r) && (r.response || r.text || r.lyrics || r.answer) ? (r.response || r.text || r.lyrics || r.answer) : null);
    if (t) return t;
    return infoLines(r).join('\n');
}

async function call(url, timeout = 45000) {
    const res = await axios.get(url, { timeout });
    const d = res.data;
    if (d && d.success === false) throw new Error(d.message || 'Prexzy API error');
    return d;
}
async function callAny(builders) {
    let err;
    for (const b of builders) {
        try { const d = await call(typeof b === 'function' ? b() : b); if (d && (d.result ?? d.data) !== undefined && (d.result ?? d.data) !== null) return d; }
        catch (e) { err = e; }
    }
    throw err || new Error('No answer from Prexzy');
}
const react = (client, from, mek, t) => client.sendMessage(from, { react: { text: t, key: mek.key } }).catch(() => {});

// send one of the candidate media urls (video > audio > image), retrying with buffers
async function sendBest(client, from, mek, cands, caption) {
    const order = [['video', cands.video], ['audio', cands.audio], ['image', cands.image], ['document', cands.other]];
    for (const [kind, list] of order) {
        for (const url of uniq(list).slice(0, 3)) {
            const make = (src) => kind === 'video' ? { video: src, caption, mimetype: 'video/mp4' }
                : kind === 'audio' ? { audio: src, mimetype: 'audio/mpeg' }
                : kind === 'image' ? { image: src, caption }
                : { document: src, fileName: path.basename(url.split('?')[0]) || 'file', mimetype: mime.lookup(url.split('?')[0]) || 'application/octet-stream', caption };
            try { await client.sendMessage(from, make({ url }), { quoted: mek }); return true; } catch (_) { /* try buffer */ }
            try {
                const r = await axios.get(url, { responseType: 'arraybuffer', timeout: 120000, maxContentLength: 95 * 1024 * 1024 });
                await client.sendMessage(from, make(Buffer.from(r.data)), { quoted: mek });
                return true;
            } catch (_) { /* next */ }
        }
    }
    return false;
}

// upload a quoted image/audio so Prexzy can read it by URL
async function uploadQuoted(client, quotedMsg) {
    for (const t of ['imageMessage', 'videoMessage', 'audioMessage', 'documentMessage', 'stickerMessage']) {
        if (!quotedMsg?.[t]) continue;
        const dir = path.join(__dirname, '..', 'tmp'); await fs.ensureDir(dir);
        const base = path.join(dir, `up-${Date.now()}`);
        const saved = await client.downloadAndSaveMediaMessage(quotedMsg[t], base);
        try {
            const form = new FormData();
            form.append('files[]', fs.createReadStream(saved), { filename: path.basename(saved), contentType: mime.lookup(saved) || 'application/octet-stream' });
            const r = await axios.post(XMD.API.EFFECTS.UGUU_UPLOAD, form, { headers: form.getHeaders(), timeout: 60000 });
            const url = r.data?.files?.[0]?.url;
            if (!url) throw new Error('upload failed');
            return url;
        } finally { fs.remove(saved).catch(() => {}); }
    }
    return null;
}

// ── command factories ────────────────────────────────────────────────────────
// downloader: url -> media
function dl(pattern, aliases, desc, builders, example) {
    def(pattern, aliases, 'downloader', desc, async (from, client, { q, mek, reply, prefix }) => {
        const link = (q || '').trim();
        if (!isUrl(link)) return reply(`📥 Send a link.\nExample: *${prefix || '.'}${pattern}* ${example || 'https://...'}`);
        await react(client, from, mek, '⏳');
        try {
            const d = await callAny(builders.map(b => () => b(link)));
            const r = d.result ?? d.data;
            const c = collect(r);
            const title = pick(isObj(r) ? r : {}, ['title', 'name', 'caption', 'desc']);
            const cap = `${title ? `*${clip(title, 120)}*\n` : ''}> ${BOT}`;
            if (!(await sendBest(client, from, mek, c, cap))) {
                // only a thumbnail? send it, else tell
                if (c.thumb.length) await client.sendMessage(from, { image: { url: c.thumb[0] }, caption: cap }, { quoted: mek });
                else throw new Error('no downloadable media in the answer');
            }
            await react(client, from, mek, '✅');
        } catch (e) {
            console.error(`[${pattern}]`, e.message);
            await react(client, from, mek, '❌');
            reply(`❌ ${pattern} failed: ${clip(e.message, 100)}`);
        }
    });
}

// query -> text (AI answers, info)
function txt(pattern, aliases, category, desc, builder, { ask, title, rich: useRich } = {}) {
    def(pattern, aliases, category, desc, async (from, client, conText) => {
        const { q, mek, reply, prefix } = conText;
        if (ask && !(q || '').trim()) return reply(`${title || pattern}: ${ask}\nExample: *${prefix || '.'}${pattern}* ...`);
        await react(client, from, mek, '⏳');
        try {
            const d = await callAny([() => builder((q || '').trim())]);
            const out = toText(d.result ?? d.data, { n: 8 });
            if (!out) throw new Error('empty answer');
            await react(client, from, mek, '✅');
            if (useRich) return rich(client, from, mek, { title: title || pattern, body: out, footer: BOT, reply });
            return reply(`*${title || pattern}*\n\n${out}\n\n> ${BOT}`);
        } catch (e) {
            console.error(`[${pattern}]`, e.message);
            await react(client, from, mek, '❌');
            reply(`❌ ${pattern} failed: ${clip(e.message, 100)}`);
        }
    });
}

// no-input text (jokes, facts …) — builder is a ready URL
const fun = (pattern, aliases, desc, url, emoji = '✨') => txt(pattern, aliases, 'fun', desc, () => url, { title: `${emoji} ${pattern}` });

// query -> images (pinterest style)
function imgs(pattern, aliases, category, desc, builder, n = 4) {
    def(pattern, aliases, category, desc, async (from, client, { q, mek, reply, prefix }) => {
        if (!(q || '').trim()) return reply(`🖼️ What should I look for?\nExample: *${prefix || '.'}${pattern}* anime wallpaper`);
        await react(client, from, mek, '⏳');
        try {
            const d = await callAny([() => builder(q.trim())]);
            const c = collect(d.result ?? d.data);
            const list = uniq([...c.image, ...c.other, ...c.thumb]).filter(u => IMG.test(u) || !VID.test(u)).sort(() => Math.random() - 0.5).slice(0, n);
            if (!list.length) throw new Error('no images found');
            let sent = 0;
            for (const url of list) {
                try { await client.sendMessage(from, { image: { url }, caption: sent === 0 ? `🖼️ *${clip(q, 60)}*\n> ${BOT}` : '' }, { quoted: mek }); sent++; } catch (_) {}
            }
            if (!sent) throw new Error('could not send images');
            await react(client, from, mek, '✅');
        } catch (e) { await react(client, from, mek, '❌'); reply(`❌ ${pattern} failed: ${clip(e.message, 100)}`); }
    });
}

// no-input random image
function rnd(pattern, aliases, caption, url) {
    def(pattern, aliases, 'anime', caption, async (from, client, { mek, reply }) => {
        await react(client, from, mek, '⏳');
        try {
            const m = await P.fetchMedia(url, { timeout: 45000 });
            await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `${caption}\n> ${BOT}` }, { quoted: mek });
            await react(client, from, mek, '✅');
        } catch (e) { await react(client, from, mek, '❌'); reply(`❌ ${pattern} failed: ${clip(e.message, 100)}`); }
    });
}

// query -> list (search / stalk / anime / movie / sports)
function list(pattern, aliases, category, desc, builder, { ask, title, n = 10, thumbs = false, rich: useRich = false } = {}) {
    def(pattern, aliases, category, desc, async (from, client, { q, mek, reply, prefix }) => {
        const query = (q || '').trim();
        if (ask && !query) return reply(`🔎 ${ask}\nExample: *${prefix || '.'}${pattern}* ...`);
        await react(client, from, mek, '⏳');
        try {
            const d = await callAny([() => builder(query)]);
            const r = d.result ?? d.data;
            const out = toText(r, { n });
            if (!out) throw new Error('nothing found');
            await react(client, from, mek, '✅');
            const head = `*${title || pattern}*${query ? ` — _${clip(query, 40)}_` : ''}`;
            if (thumbs) {
                const t = collect(r).thumb[0] || collect(r).image[0];
                if (t) { try { await client.sendMessage(from, { image: { url: t }, caption: `${head}\n\n${clip(out, 900)}\n\n> ${BOT}` }, { quoted: mek }); return; } catch (_) {} }
            }
            if (useRich) return rich(client, from, mek, { title: title || pattern, body: out, footer: BOT, reply });
            return reply(`${head}\n\n${out}\n\n> ${BOT}`);
        } catch (e) {
            console.error(`[${pattern}]`, e.message);
            await react(client, from, mek, '❌');
            reply(`❌ ${pattern} failed: ${clip(e.message, 100)}`);
        }
    });
}

// quoted image -> edited image (genigpt)
function edit(pattern, aliases, label, builder) {
    def(pattern, aliases, 'tools', label, async (from, client, { mek, reply, quotedMsg, q }) => {
        if (!quotedMsg?.imageMessage && !quotedMsg?.stickerMessage) return reply(`🖼️ Reply to an image with *${pattern}*.`);
        await react(client, from, mek, '⏳');
        try {
            const url = await uploadQuoted(client, quotedMsg);
            const m = await P.fetchMedia(builder(url, q), { timeout: 120000 });
            await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `✅ *${label}*\n> ${BOT}` }, { quoted: mek });
            await react(client, from, mek, '✅');
        } catch (e) { console.error(`[${pattern}]`, e.message); await react(client, from, mek, '❌'); reply(`❌ ${label} failed: ${clip(e.message, 100)}`); }
    });
}

// text -> image (text makers, flux, ttp …)
function maker(pattern, aliases, label, builder, { sticker = false } = {}) {
    def(pattern, aliases, 'effects', label, async (from, client, { q, mek, reply, prefix }) => {
        const text = (q || '').trim();
        if (!text) return reply(`✏️ Type some text.\nExample: *${prefix || '.'}${pattern}* ${BOT}`);
        await react(client, from, mek, '⏳');
        try {
            const m = await P.fetchMedia(builder(text), { timeout: 90000 });
            const buf = m.buffer || Buffer.from((await axios.get(m.url, { responseType: 'arraybuffer', timeout: 60000 })).data);
            if (sticker) {
                try {
                    const { Sticker } = require('wa-sticker-formatter');
                    const st = await new Sticker(buf, { pack: s.PACKNAME || BOT, author: BOT, type: 'full', quality: 60 }).toBuffer();
                    await client.sendMessage(from, { sticker: st }, { quoted: mek });
                    return react(client, from, mek, '✅');
                } catch (_) { /* fall back to image */ }
            }
            await client.sendMessage(from, { image: buf, caption: `🎨 *${label}*\n✏️ ${clip(text, 80)}\n> ${BOT}` }, { quoted: mek });
            await react(client, from, mek, '✅');
        } catch (e) { console.error(`[${pattern}]`, e.message); await react(client, from, mek, '❌'); reply(`❌ ${label} failed: ${clip(e.message, 100)}`); }
    });
}

// ═════════════════════════════════════════════════════════════════════════════
//  DOWNLOADERS
// ═════════════════════════════════════════════════════════════════════════════
const D = XMD.API.DOWNLOAD, G = XMD.GIFTED.DOWNLOAD;
dl('facebook', ['fb', 'fbdl'], 'Download Facebook videos', [D.FACEBOOK, D.BK9_FACEBOOK, D.AIO]);
dl('instagram', ['ig', 'igdl', 'insta'], 'Download Instagram reels/posts/stories', [D.INSTADL, D.BK9_INSTAGRAM, D.BK9_INSTAGRAM2, D.AIO]);
dl('tiktok', ['tt', 'ttdl', 'tiktokdl'], 'Download TikTok videos (no watermark)', [D.TIKTOKDL3, D.BK9_TIKTOK, G.TIKTOK_V2, D.BK9_TIKTOK2, D.BK9_TIKTOK3]);
dl('twitter', ['x', 'twdl', 'xdl'], 'Download Twitter/X videos', [D.TWITTER, D.BK9_TWITTER, D.BK9_TWITTER2]);
dl('mfire', ['mediafire', 'mf'], 'Download MediaFire files', [D.MFIRE]);
dl('spotify', ['spotifydl', 'spdl'], 'Download Spotify tracks', [D.SPOTIFY, D.AIO]);
dl('likee', ['likeedl'], 'Download Likee videos', [D.BK9_LIKEE, D.AIO]);
dl('snackdl', ['snack', 'snackvideo'], 'Download SnackVideo', [G.SNACKDL]);
dl('dailymotiondl', ['dailymotion', 'dmdl'], 'Download Dailymotion videos', [G.DAILYMOTION]);
dl('aio', ['alldl', 'download', 'dlall'], 'Download from any social site', [D.AIO, (u) => P.link('/download/aiov2', u), D.BK9_TWITTER2]);
dl('douyin', ['douyindl'], 'Download Douyin videos', [D.DOUYIN]);
dl('ytmp3', ['ytaudio', 'yturlmp3'], 'YouTube link to MP3', [D.YTMP3, D.AIO], 'https://youtu.be/...');
dl('ytmp4', ['ytvideo', 'yturlmp4'], 'YouTube link to MP4', [D.YTMP4, D.AIO], 'https://youtu.be/...');
dl('pinterestdl', ['pindl'], 'Download Pinterest media', [D.PINDL2]);
dl('web2zip', ['sitezip', 'savesite'], 'Save a website as ZIP', [XMD.API.DOWNLOAD.WEB2ZIP], 'https://example.com');

// pinterest: link -> download, text -> image search
def('pinterest', ['pin'], 'downloader', 'Pinterest: link downloads, text searches', async (from, client, { q, mek, reply, prefix }) => {
    const t = (q || '').trim();
    if (!t) return reply(`📌 Send a Pinterest link or a search word.\nExample: *${prefix || '.'}pinterest* cats`);
    await react(client, from, mek, '⏳');
    try {
        const d = await callAny([() => isUrl(t) ? D.PINDL2(t) : XMD.API.SEARCH.PINTEREST(t)]);
        const c = collect(d.result ?? d.data);
        if (isUrl(t)) { if (!(await sendBest(client, from, mek, c, `> ${BOT}`))) throw new Error('no media'); }
        else {
            const urls = uniq([...c.image, ...c.other, ...c.thumb]).filter(u => !VID.test(u)).slice(0, 4);
            if (!urls.length) throw new Error('no images found');
            for (const [i, url] of urls.entries()) await client.sendMessage(from, { image: { url }, caption: i === 0 ? `📌 *${clip(t, 50)}*\n> ${BOT}` : '' }, { quoted: mek }).catch(() => {});
        }
        await react(client, from, mek, '✅');
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ pinterest failed: ${clip(e.message, 100)}`); }
});

// soundcloud: link or name -> audio
def('soundcloud', ['scdl', 'sc'], 'downloader', 'Search or download SoundCloud audio', async (from, client, { q, mek, reply, prefix }) => {
    const t = (q || '').trim();
    if (!t) return reply(`🎧 Send a song name or SoundCloud link.\nExample: *${prefix || '.'}soundcloud* burna boy`);
    await react(client, from, mek, '⏳');
    try {
        let link = t;
        if (!isUrl(t)) {
            const sd = await callAny([() => XMD.API.SEARCH.SOUNDCLOUD(t)]);
            const first = pickArray(sd.result ?? sd.data)[0];
            link = pick(first || {}, ['url', 'link', 'permalink_url']) || collect(sd.result ?? sd.data).other[0];
            if (!link) throw new Error('no track found');
        }
        const d = await callAny([() => D.SOUNDCLOUD(link), () => D.BK9_TWITTER2(link)]);
        const c = collect(d.result ?? d.data);
        if (!(await sendBest(client, from, mek, { ...c, video: [] }, `🎧 > ${BOT}`))) throw new Error('no audio');
        await react(client, from, mek, '✅');
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ soundcloud failed: ${clip(e.message, 100)}`); }
});

// ringtone
def('ringtone', ['ringtones'], 'downloader', 'Search ringtones / sounds', async (from, client, { q, mek, reply, prefix }) => {
    const t = (q || '').trim();
    if (!t) return reply(`🔔 What ringtone?\nExample: *${prefix || '.'}ringtone* nokia`);
    await react(client, from, mek, '⏳');
    try {
        const sd = await callAny([() => D.BK9_RINGTONE(t)]);
        const first = pickArray(sd.result ?? sd.data)[0];
        const id = pick(first || {}, ['id', 'sound_id', 'url']);
        let c = collect(first || {});
        if (!c.audio.length && id) {
            const m = await P.fetchMedia(P.url('/sound/download', { id, q: id, url: id }), { timeout: 60000 });
            c = { video: [], audio: m.url ? [m.url] : [], image: [], other: [], thumb: [] };
            if (m.buffer) { await client.sendMessage(from, { audio: m.buffer, mimetype: 'audio/mpeg' }, { quoted: mek }); return react(client, from, mek, '✅'); }
        }
        if (!(await sendBest(client, from, mek, c, ''))) return reply(`🔔 *Results*\n\n${toText(sd.result ?? sd.data)}`);
        await react(client, from, mek, '✅');
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ ringtone failed: ${clip(e.message, 100)}`); }
});

// ═════════════════════════════════════════════════════════════════════════════
//  SEARCH  (rich = AIRich card when WhatsApp supports it, plain text otherwise)
// ═════════════════════════════════════════════════════════════════════════════
const S = XMD.API.SEARCH, GS = XMD.GIFTED.SEARCH;
for (const [pat, al] of [['lyrics', ['lyric', 'songlyrics']], ['lyricsv2', ['lyrics2']], ['spotifylyrics', ['splyrics']]]) {
    list(pat, al, 'search', 'Song lyrics', GS.LYRICS, { ask: 'Song name?', title: '🎤 Lyrics', n: 3, thumbs: true, rich: true });
}
list('playlist', ['applemusic'], 'search', 'Search songs / playlists', GS.SPOTIFY_PLAYLIST, { ask: 'Artist or song?', title: '🎶 Music', thumbs: true });
list('hearthis', ['hearthissearch'], 'search', 'Search tracks', GS.HEARTHIS, { ask: 'Track name?', title: '🎧 Tracks' });
txt('chord', ['chords'], 'search', 'Guitar chords for a song', GS.CHORD, { ask: 'Song name?', title: '🎸 Chords', rich: true });
txt('google', ['search', 'g'], 'search', 'Web search answer', GS.GOOGLE, { ask: 'What to search?', title: '🔍 Search', rich: true });
txt('brave', ['websearch'], 'search', 'Web search answer', XMD.SEARCH_EXT.BRAVE, { ask: 'What to search?', title: '🦁 Web', rich: true });
txt('news', ['latestnews'], 'search', 'Latest news on a topic', (q) => XMD.SEARCH_EXT.BRAVE(`${q} latest news today`), { ask: 'Which topic?', title: '📰 News', rich: true });
txt('wiki', ['wikipedia', 'wikimedia'], 'search', 'Wikipedia style summary', GS.WIKIMEDIA, { ask: 'Topic?', title: '📚 Wiki', rich: true });
txt('bible', ['verse'], 'search', 'Bible verse', GS.BIBLE, { ask: 'Verse? e.g. John 3:16', title: '✝️ Bible' });
txt('define', ['meaning'], 'search', 'Define a word', GS.DEFINE, { ask: 'Which word?', title: '📖 Define' });
txt('dictionary', ['dict'], 'search', 'Dictionary entry', GS.DICTIONARY, { ask: 'Which word?', title: '📘 Dictionary', rich: true });
txt('wattpad', ['stories'], 'search', 'Story suggestions', GS.WATTPAD, { ask: 'Topic?', title: '📚 Stories' });
list('weather', ['cuaca', 'forecast'], 'search', 'Weather of a place', GS.WEATHER, { ask: 'Which city?', title: '🌤️ Weather', rich: true });
for (const [pat, al] of [['playstore', ['ps']], ['happymod', ['hm']], ['apkmirror', ['apkm']], ['apk', ['app', 'modapk']]]) {
    list(pat, al, 'search', 'Search Android apps / mods', GS.PLAYSTORE, { ask: 'App name?', title: '📱 Apps', thumbs: true });
}
imgs('gimg', ['googleimage'], 'search', 'Image search', GS.GOOGLE_IMAGE);
imgs('unsplash', ['unsplashimg'], 'search', 'Photos', GS.UNSPLASH);
imgs('image', ['img', 'images'], 'search', 'Image search', XMD.SEARCH_EXT.IMAGES);
list('yts', ['ytsearch', 'youtubesearch'], 'search', 'Search YouTube', S.YOUTUBE, { ask: 'What to search on YouTube?', title: '▶️ YouTube', thumbs: true, rich: true });
list('wagroup', ['groupsearch'], 'search', 'Search WhatsApp groups', S.WAGROUP, { ask: 'Group topic?', title: '👥 WhatsApp groups' });
list('tggroup', ['telegramgroup'], 'search', 'Search Telegram groups', S.TGGROUP, { ask: 'Topic?', title: '✈️ Telegram groups' });
list('imdb', ['film', 'series'], 'search', 'IMDb search', S.IMDB, { ask: 'Movie or series name?', title: '🎬 IMDb', thumbs: true, rich: true });
list('ttsearch', ['tiktoksearch'], 'search', 'Search TikTok videos', S.TIKTOK, { ask: 'What to search?', title: '🎵 TikTok' });
list('github', ['gitrepo', 'repostalk'], 'search', 'Search GitHub repos', XMD.API.STALKER.GITHUB_REPO, { ask: 'Repo name?', title: '🐙 GitHub repos', rich: true });

// ═════════════════════════════════════════════════════════════════════════════
//  STALK
// ═════════════════════════════════════════════════════════════════════════════
const ST = XMD.API.STALKER;
list('igstalk', ['instastalk', 'igprofile'], 'stalk', 'Instagram profile info', ST.INSTAGRAM, { ask: 'Instagram username?', title: '📸 Instagram', thumbs: true, rich: true });
list('ytstalk', ['youtubestalk', 'ytchannel'], 'stalk', 'YouTube channel info', ST.YOUTUBE, { ask: 'Channel @username?', title: '▶️ YouTube channel', thumbs: true });
list('ffstalk', ['freefirestalk'], 'stalk', 'Free Fire account info', ST.FF, { ask: 'Free Fire ID?', title: '🔥 Free Fire' });
list('pintereststalk', ['pinsearch'], 'stalk', 'Pinterest results', ST.PINTEREST, { ask: 'Search word?', title: '📌 Pinterest' });
list('repostalk', [], 'stalk', 'GitHub repo search', ST.GITHUB_REPO, { ask: 'Repo name?', title: '🐙 Repos' });
list('gitstalk', ['githubstalk', 'ghuser'], 'stalk', 'GitHub users', XMD.GIFTED.STALK.GITHUB, { ask: 'GitHub username?', title: '🐙 GitHub users', thumbs: true, rich: true });
list('ipstalk', ['ip', 'geoip', 'iplookup'], 'stalk', 'IP geolocation', XMD.GIFTED.STALK.IP, { ask: 'IP address or domain?', title: '🌐 IP lookup' });
list('location', ['locate'], 'stalk', 'Location info for an IP/address', ST.INSTAGRAM && XMD.API.TOOLS.LOCATION, { ask: 'IP address?', title: '📍 Location' });

// ═════════════════════════════════════════════════════════════════════════════
//  ANIME / MANGA
// ═════════════════════════════════════════════════════════════════════════════
const A = XMD.GIFTED.ANIME;
rnd('neko', ['catgirl'], '🐱 *Random Neko*', A.NEKO);
rnd('waifu', [], '💗 *Random Waifu*', A.WAIFU);
rnd('konachan', ['konapic'], '🎌 *Anime Pic*', A.KONACHAN);
rnd('megumin', [], '💥 *Megumin*', A.MEGUMIN);
rnd('awoo', [], '🐺 *Awoo*', A.AWOO);
txt('animequote', ['aniquote'], 'anime', 'Famous anime quote', () => A.QUOTES, { title: '💬 Anime quote' });
list('animerandom', ['animehome', 'animetv'], 'anime', 'Anime homepage listing', () => A.RANDOM, { title: '📺 Anime', thumbs: true, rich: true });
const px = (path, key = 'q') => (v) => P.text(path, v, { id: v, slug: v, keyword: v });
list('animesearch', ['searchanime'], 'anime', 'Search anime by title', px('/anime/animekill-search'), { ask: 'Anime title?', title: '🔎 Anime search', thumbs: true, rich: true });
list('animedetail', ['animeinfo'], 'anime', 'Anime details (id or link from animesearch)', (v) => P.url('/anime/animekill-detail', { id: v, url: v, slug: v, q: v }), { ask: 'Anime id/link?', title: '📖 Anime detail', thumbs: true });
list('animeeps', ['animeepisodes'], 'anime', 'Episodes of an anime', (v) => P.url('/anime/animekill-episodes', { id: v, url: v, slug: v, q: v }), { ask: 'Anime id/link?', title: '🎞️ Episodes', n: 25 });
list('animestream', ['animewatch'], 'anime', 'Stream link of an episode', (v) => P.url('/anime/animekill-stream', { id: v, url: v, episode: v, q: v }), { ask: 'Episode id/link?', title: '▶️ Stream' });
list('animegenres', ['genres'], 'anime', 'Anime genres', () => P.url('/anime/animekill-genres'), { title: '🏷️ Genres', n: 40 });
list('animegenre', ['bygenre'], 'anime', 'Anime by genre', (v) => P.url('/anime/animekill-bygenre', { genre: v, id: v, q: v }), { ask: 'Genre?', title: '🏷️ By genre', thumbs: true });
list('animeschedule', ['schedule'], 'anime', 'Weekly anime schedule', () => P.url('/anime/animekill-schedule'), { title: '🗓️ Schedule', n: 20 });
list('mangasearch', ['manga', 'searchmanga'], 'anime', 'Search manga', (v) => P.text('/anime/manga-search', v), { ask: 'Manga title?', title: '📚 Manga', thumbs: true, rich: true });
list('mangadetail', ['mangainfo'], 'anime', 'Manga details', (v) => P.url('/anime/manga-detail', { id: v, url: v, slug: v, q: v }), { ask: 'Manga id/link?', title: '📖 Manga detail', thumbs: true });
list('mangahome', ['mangalatest'], 'anime', 'Latest manga updates', () => P.url('/anime/manga-home'), { title: '🆕 Manga updates', thumbs: true });

// ═════════════════════════════════════════════════════════════════════════════
//  TOOLS
// ═════════════════════════════════════════════════════════════════════════════
const T = XMD.GIFTED.TOOLS;
edit('removebgg', ['rmbgg', 'removebg', 'rmbg'], 'Background Removed', T.REMOVE_BG);
edit('removebgv2', ['rmbgv2'], 'Background Removed V2', T.REMOVE_BG_V2);
edit('remini', ['enhance', 'hd', 'hdenihance'], 'Remini Enhanced', T.REMINI);
edit('upscaleimg', ['upscale', 'imgupscale'], 'Image Upscaled', T.IMG_UPSCALER);
edit('enhanceimg', ['imgenhance'], 'Image Enhanced', T.IMG_ENHANCER);
edit('watermarkremove', ['rmwatermark', 'rmwm'], 'Watermark Removed', T.WATERMARK_RM);
edit('magiceraser', ['eraseobj'], 'Object Erased', T.MAGIC_ERASER);

def('ocr', ['readimg', 'extracttext', 'img2text'], 'tools', 'Extract text from an image', async (from, client, { mek, reply, quotedMsg }) => {
    if (!quotedMsg?.imageMessage) return reply('🖼️ Reply to an image to extract its text.');
    await react(client, from, mek, '⏳');
    try {
        const url = await uploadQuoted(client, quotedMsg);
        const d = await callAny([() => T.OCR(url)]);
        const out = toText(d.result ?? d.data);
        if (!out) throw new Error('no text found');
        await react(client, from, mek, '✅');
        reply(`📝 *Extracted text*\n\n${out}`);
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ OCR failed: ${clip(e.message, 100)}`); }
});

def('vision', ['analyze', 'whatisthis'], 'ai', 'Ask AI about an image', async (from, client, { q, mek, reply, quotedMsg }) => {
    if (!quotedMsg?.imageMessage) return reply('🖼️ Reply to an image (add a question if you like).');
    await react(client, from, mek, '⏳');
    try {
        const url = await uploadQuoted(client, quotedMsg);
        const d = await callAny([() => XMD.API.AI.GEMINI_VISION(url, (q || '').trim() || 'Describe this image in detail')]);
        await react(client, from, mek, '✅');
        reply(toText(d.result ?? d.data) || 'No answer.');
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ vision failed: ${clip(e.message, 100)}`); }
});

// screenshots
for (const [pat, al, label, fn] of [['ss', ['screenshot', 'webss'], 'Full Screenshot', T.SS_FULL], ['ssphone', ['ssmobile'], 'Mobile Screenshot', T.SS_PHONE], ['sstab', ['sstablet'], 'Tablet Screenshot', T.SS_TAB], ['sspc', ['ssdesktop'], 'Desktop Screenshot', T.SS_PC]]) {
    def(pat, al, 'tools', `${label} of a website`, async (from, client, { q, mek, reply, prefix }) => {
        if (!(q || '').trim()) return reply(`🌐 Send a website.\nExample: *${prefix || '.'}${pat}* https://example.com`);
        const url = /^https?:\/\//i.test(q.trim()) ? q.trim() : `https://${q.trim()}`;
        await react(client, from, mek, '⏳');
        try {
            const m = await P.fetchMedia(fn(url), { timeout: 90000 });
            await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `📸 *${label}*\n🌐 ${url}\n> ${BOT}` }, { quoted: mek });
            await react(client, from, mek, '✅');
        } catch (e) { await react(client, from, mek, '❌'); reply(`❌ Screenshot failed: ${clip(e.message, 100)}`); }
    });
}

// local encoders (no API needed)
const local = (pat, al, label, fn) => def(pat, al, 'tools', label, async (from, client, { q, reply, quotedMsg }) => {
    const t = (q || '').trim() || quotedMsg?.conversation || quotedMsg?.extendedTextMessage?.text;
    if (!t) return reply(`✏️ Send text or reply to a message.\nExample: *.${pat}* hello`);
    try { reply(`*${label}*\n\n${fn(t)}`); } catch { reply('❌ Invalid input.'); }
});
local('ebase64', ['tobase64', 'b64'], 'Encoded to Base64', (t) => Buffer.from(t, 'utf8').toString('base64'));
local('dbase64', ['frombase64', 'unb64'], 'Decoded from Base64', (t) => Buffer.from(t, 'base64').toString('utf8'));
local('ebinary', ['tobinary'], 'Encoded to Binary', (t) => [...Buffer.from(t, 'utf8')].map(b => b.toString(2).padStart(8, '0')).join(' '));
local('dbinary', ['frombinary'], 'Decoded from Binary', (t) => Buffer.from(t.split(/\s+/).map(b => parseInt(b, 2)).filter(n => !isNaN(n))).toString('utf8'));

maker('ttp', ['texttopic', 'attp'], 'Text to picture', (t) => T.TTP(t), { sticker: true });
txt('fancy', ['fancytext', 'style', 'fancyv2'], 'tools', 'Fancy text styles', (t) => XMD.FANCYTEXT.STYLES(t), { ask: 'Text to style?', title: '✨ Fancy text' });
def('carbon', ['codeimg'], 'tools', 'Turn code into an image', async (from, client, { q, mek, reply, quotedMsg }) => {
    const code = (q || '').trim() || quotedMsg?.conversation || quotedMsg?.extendedTextMessage?.text;
    if (!code) return reply('💻 Send code or reply to a message with code.');
    await react(client, from, mek, '⏳');
    try {
        const esc = code.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
        const html = `<body style="margin:0;background:#1e1e2e;padding:32px"><pre style="color:#cdd6f4;font:20px monospace;white-space:pre-wrap">${esc}</pre></body>`;
        const m = await P.fetchMedia(P.url('/tools/html2imgdirect', { html, code: html, q: html, text: html }), { timeout: 90000 });
        await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `> ${BOT}` }, { quoted: mek });
        await react(client, from, mek, '✅');
    } catch (e) { await react(client, from, mek, '❌'); reply(`❌ carbon failed: ${clip(e.message, 100)}`); }
});
maker('quotegen', ['quotecard'], 'Quote card', (t) => T.QUOTE_GEN(t));
maker('canvascard', ['textcard'], 'Text card', (t) => T.CANVAS_CARD(t));
list('dnschecker', ['dns', 'hostcheck'], 'tools', 'Hosting / DNS info of a domain', T.DNS_CHECKER, { ask: 'Domain? e.g. example.com', title: '🌐 Host info' });
def('createqr', ['qr', 'qrcode'], 'tools', 'Create a QR code', async (from, client, { q, mek, reply }) => {
    if (!(q || '').trim()) return reply('🔳 Send text or a link.\nExample: *.createqr* https://example.com');
    try { await client.sendMessage(from, { image: { url: T.CREATE_QR(q.trim()) }, caption: `> ${BOT}` }, { quoted: mek }); } catch { reply('❌ QR failed.'); }
});
list('tempmail', ['tempemail', 'fakemail'], 'tools', 'Disposable email address', () => XMD.GIFTED.TEMPGEN.EMAIL_GEN(), { title: '📧 Temp mail' });
list('mailinbox', ['inbox'], 'tools', 'Check temp mail inbox', (v) => XMD.GIFTED.TEMPGEN.EMAIL_INBOX(v), { ask: 'Your temp email address?', title: '📬 Inbox' });
list('transcribe', ['ytsub', 'transcript'], 'tools', 'YouTube transcript', (v) => XMD.API.AI_TOOLS.TRANSCRIBE(v), { ask: 'YouTube link?', title: '📝 Transcript', n: 40 });

// shorteners
def('shorten', ['shorturl', 'urlshorten', 'shrink', 'shortenurl'], 'shortener', 'Shorten a URL', async (from, client, { q, mek, reply }) => {
    const u = (q || '').trim();
    if (!isUrl(u)) return reply('🔗 Send a full link.\nExample: *.shorten* https://example.com');
    await react(client, from, mek, '⏳');
    const outs = await Promise.allSettled([XMD.API.SHORTENER.TINYURL(u), XMD.API.SHORTENER.TINUBE(u)].map(async (url) => {
        const d = await call(url, 20000); const r = d.result ?? d.data;
        return (typeof r === 'string' && /^https?:/.test(r)) ? r : (pick(isObj(r) ? r : {}, ['short_url', 'shortUrl', 'short', 'shorturl', 'url', 'link']) || P.mediaUrl(r));
    }));
    const links = outs.filter(o => o.status === 'fulfilled' && o.value).map(o => o.value);
    if (!links.length) { await react(client, from, mek, '❌'); return reply('❌ Could not shorten that link.'); }
    await react(client, from, mek, '✅');
    reply(`🔗 *Short links*\n\n${uniq(links).map(l => `• ${l}`).join('\n')}\n\n> ${BOT}`);
});
for (const [pat, svc] of [['tinyurl', 'TINYURL'], ['cleanuri', 'TINUBE'], ['rebrandly', 'TINYURL'], ['vurl', 'TINUBE'], ['adfoc', 'TINYURL'], ['ssur', 'TINUBE'], ['tinube', 'TINUBE']]) {
    def(pat, [], 'shortener', `Shorten a URL (${pat})`, async (from, client, { q, reply }) => {
        const u = (q || '').trim();
        if (!isUrl(u)) return reply(`🔗 Send a full link.\nExample: *.${pat}* https://example.com`);
        try {
            const d = await call(XMD.API.SHORTENER[svc](u), 20000); const r = d.result ?? d.data;
            const out = (typeof r === 'string' && /^https?:/.test(r)) ? r : (pick(isObj(r) ? r : {}, ['short_url', 'shortUrl', 'short', 'shorturl', 'url', 'link']) || P.mediaUrl(r));
            if (!out) throw new Error('no link');
            reply(`🔗 ${out}`);
        } catch (e) { reply(`❌ ${pat} failed: ${clip(e.message, 80)}`); }
    });
}

// encrypt / obfuscate code
for (const [pat, ep] of [['encrypt', '/tools/obfhigh'], ['encrypt2', '/tools/obfmedium']]) {
    def(pat, ['obfuscate' + (pat === 'encrypt2' ? '2' : '')], 'tools', 'Obfuscate JavaScript', async (from, client, { q, mek, reply, quotedMsg }) => {
        const code = (q || '').trim() || quotedMsg?.conversation || quotedMsg?.extendedTextMessage?.text;
        if (!code) return reply('💻 Send JavaScript or reply to a message with code.');
        await react(client, from, mek, '⏳');
        try {
            const d = await callAny([() => P.url(ep, { code, text: code, q: code, query: code, js: code })]);
            const r = d.result ?? d.data;
            const out = typeof r === 'string' ? r : pick(isObj(r) ? r : {}, ['result', 'code', 'obfuscated', 'output']) || toText(r);
            if (!out) throw new Error('empty result');
            await client.sendMessage(from, { document: Buffer.from(out), fileName: 'obfuscated.js', mimetype: 'text/javascript', caption: `🔐 ${pat}` }, { quoted: mek });
            await react(client, from, mek, '✅');
        } catch (e) { await react(client, from, mek, '❌'); reply(`❌ ${pat} failed: ${clip(e.message, 100)}`); }
    });
}

// ═════════════════════════════════════════════════════════════════════════════
//  AI TOOLS
// ═════════════════════════════════════════════════════════════════════════════
maker('flux', ['imagine', 'aiimage', 'genimg'], 'AI image', (t) => XMD.API.AI.FLUX(t));
txt('speechwriter', ['speech'], 'ai', 'Write a speech', (t) => XMD.API.AI_TOOLS.SPEECHWRITER(t, 'medium', 'speech', 'inspiring'), { ask: 'Speech topic?', title: '🎙️ Speech', rich: true });
txt('muslimai', ['islamai', 'quranai'], 'ai', 'Islamic Q&A', XMD.API.AI_TOOLS.MUSLIM, { ask: 'Your question?', title: '☪️ Muslim AI', rich: true });
txt('wormgpt', ['chatbotai'], 'ai', 'AI chat', XMD.API.AI_TOOLS.WORMGPT, { ask: 'Your question?', title: '🤖 AI', rich: true });
txt('bibleai', ['christai'], 'ai', 'Bible Q&A', XMD.API.AI_TOOLS.BIBLE, { ask: 'Your question?', title: '✝️ Bible AI', rich: true });
edit('removebg', [], 'Background Removed', (u) => XMD.API.AI_TOOLS.REMOVEBG(u));

// ═════════════════════════════════════════════════════════════════════════════
//  FUN / EDUCATION
// ═════════════════════════════════════════════════════════════════════════════
const F = XMD.API.FUN;
fun('jokes', ['joke'], 'Random joke', F.JOKES, '😂');
fun('fact', ['facts'], 'Random fact', F.FACT, '🧠');
fun('quote', ['quotes'], 'Inspirational quote', F.QUOTE, '💬');
fun('question', ['q4u'], 'Conversation starter', F.QUESTION, '❓');
fun('neverhaveiever', ['nhie'], 'Never have I ever', F.NEVER_HAVE_I_EVER, '🙈');
fun('paranoia', [], 'Paranoia game', F.PARANOIA, '😱');
fun('wyrather', ['wouldyourather', 'wyr'], 'Would you rather', F.WOULD_YOU_RATHER, '🤔');
fun('dare', [], 'Dare', F.DARE, '🔥');
fun('truth', [], 'Truth', F.TRUTH, '🫣');
for (const [pat, prompt] of [['advice', 'one short piece of life advice'], ['pickupline', 'one clever, harmless pickup line'], ['flirt', 'one sweet, respectful flirty message'], ['motivation', 'one short motivational message'], ['goodnight', 'a warm goodnight message'], ['lovemsg', 'a short romantic love message'], ['friendship', 'a short message about friendship'], ['heartbreak', 'a short comforting heartbreak message'], ['shayari', 'a short shayari (poetic couplet)'], ['gratitude', 'a short gratitude message'], ['thankyou', 'a heartfelt thank-you message'], ['valentine', 'a Valentine’s Day message'], ['roseday', 'a Rose Day message'], ['christmas', 'a Christmas greeting'], ['halloween', 'a Halloween greeting'], ['newyear', 'a New Year greeting'], ['mothersday', 'a Mother’s Day message'], ['fathersday', 'a Father’s Day message'], ['girlfriendsday', 'a message for girlfriend’s day'], ['boyfriendsday', 'a message for boyfriend’s day']]) {
    fun(pat, [], `Random ${pat}`, XMD.GIFTED.FUN(prompt.replace(/^(an?|one) /, '')), '✨');
}
def('joke', ['funnyjoke'], 'fun', 'Random joke', async (from, client, { reply }) => { try { reply(`😂 ${toText((await callAny([F.JOKES])).result)}`); } catch { reply('❌ joke failed.'); } });
def('inspirobot', ['inspire'], 'fun', 'Inspirational picture', async (from, client, { mek, reply }) => {
    try { const m = await P.fetchMedia(F.INSPIROBOT, { timeout: 45000 }); await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `> ${BOT}` }, { quoted: mek }); } catch { reply('❌ inspirobot failed.'); }
});
def('meme', ['memes'], 'fun', 'Make a meme: .meme top | bottom', async (from, client, { q, mek, reply }) => {
    const [top, bottom] = (q || 'when the code works | and you dont know why').split('|').map(x => x.trim());
    try { const m = await P.fetchMedia(P.url('/imagecreator/meme', { top, bottom, text1: top, text2: bottom, topText: top, bottomText: bottom }), { timeout: 60000 }); await client.sendMessage(from, { image: m.buffer || { url: m.url }, caption: `> ${BOT}` }, { quoted: mek }); } catch (e) { reply(`❌ meme failed: ${clip(e.message, 80)}`); }
});
def('quoteaudio', ['quotevoice'], 'fun', 'Spoken quote', async (from, client, { mek, reply }) => {
    try {
        const t = toText((await callAny([F.QUOTE])).result);
        const m = await P.fetchMedia(XMD.API.AI.TEXT2SPEECH(t.slice(0, 300)), { timeout: 60000 });
        await client.sendMessage(from, { audio: m.buffer || { url: m.url }, mimetype: 'audio/mpeg', ptt: true }, { quoted: mek });
    } catch { reply('❌ quoteaudio failed.'); }
});
txt('fruit', ['fruitinfo', 'nutrition'], 'education', 'Nutrition info of a fruit', XMD.API.EDUCATION.FRUIT, { ask: 'Fruit name?', title: '🍋 Fruit' });
txt('math', ['calc', 'solve'], 'education', 'Solve a math problem', (e) => XMD.API.EDUCATION.MATH('solve', e), { ask: 'Expression? e.g. 12*(5+3)', title: '🧮 Math' });
fun('poem', ['poetry'], 'Random poem', XMD.API.EDUCATION.RANDOM_POEM, '📜');
txt('translate', ['tr', 'trans'], 'tools', 'Translate: .translate sw | hello', (v) => { const [to, ...rest] = v.split('|'); return XMD.TRANSLATE(rest.join('|').trim() || to.trim(), rest.length ? to.trim() : 'English'); }, { ask: 'Format: language | text', title: '🌍 Translate' });

// ═════════════════════════════════════════════════════════════════════════════
//  MOVIES / SPORTS
// ═════════════════════════════════════════════════════════════════════════════
const M = XMD.API.MOVIE;
list('movie', ['film2', 'moviesearch'], 'movie', 'Search movies / series', M.SEARCH, { ask: 'Movie name?', title: '🎬 Movies', thumbs: true, rich: true });
list('movietable', ['trending', 'movies'], 'movie', 'Trending movies', () => M.TRENDING, { title: '🔥 Trending', thumbs: true, rich: true });
const SP = XMD.API.SPORTS, GSP = XMD.GIFTED.SPORTS;
list('livescore', ['scores'], 'sports', 'Live football scores', () => SP.LIVESCORE, { title: '⚽ Live scores', n: 20, rich: true });
list('sportnews', ['footballnews', 'fnews'], 'sports', 'Football news / headlines', () => GSP.FOOTBALL_NEWS, { title: '📰 Sports news', n: 12 });
list('topscorers', ['scorers'], 'sports', 'Football top scorers / matches', () => SP.SCORERS.EPL, { title: '🥇 Football', n: 20 });
list('standings', ['table', 'leaguetable'], 'sports', 'League standings', () => SP.STANDINGS.EPL, { title: '📊 Standings', n: 20 });
list('fixtures', ['upcoming'], 'sports', 'Upcoming fixtures', () => SP.UPCOMING.EPL, { title: '📅 Fixtures', n: 20 });
list('gamehistory', ['matchinfo'], 'sports', 'Match info', (v) => SP.GAME_EVENTS(v), { ask: 'Team or match?', title: '🏟️ Match info' });
list('flive', ['footballlive'], 'sports', 'Live football matches', () => GSP.FOOTBALL_LIVE, { title: '⚽ Football live', n: 20, rich: true });
list('flive2', ['footballlive2'], 'sports', 'Live football (Goal.com)', () => GSP.FOOTBALL_LIVE2, { title: '⚽ Goal.com live', n: 20 });
list('predictions', ['predict'], 'sports', 'Football matches of a date', (d) => GSP.FOOTBALL_PREDICT(d), { title: '🔮 Football', n: 20 });
list('fstream', ['footballstream'], 'sports', 'Football by league', (l) => GSP.FOOTBALL_STREAM(l), { title: '📺 Football', n: 20 });
list('fnews', [], 'sports', 'Football headlines', () => GSP.FOOTBALL_NEWS, { title: '📰 Football news', n: 12 });
list('blive', ['basketball', 'nba'], 'sports', 'Live basketball', () => GSP.BASKETBALL_LIVE, { title: '🏀 Basketball', n: 20 });
list('livesports', ['othersports'], 'sports', 'Live matches of other sports', (c) => GSP.LIVE(c), { title: '🏅 Live sports', n: 20 });
list('sportscats', ['sportcategories'], 'sports', 'Sport categories', () => GSP.CATEGORIES, { title: '🏅 Sports', n: 40 });

// ═════════════════════════════════════════════════════════════════════════════
//  TEXT EFFECTS that still used the old ephoto video list + photo effects
// ═════════════════════════════════════════════════════════════════════════════
for (const c of [...commands]) {
    if (!c.pattern || !c.filename) continue;
    if (/video-effects\.js$/.test(c.filename)) maker(c.pattern, c.aliases, `${c.pattern} text effect`, (t) => XMD.GIFTED.EPHOTO.URL(c.pattern, `text=${encodeURIComponent(t)}`));
    else if (/logo-effects\.js$/.test(c.filename)) edit(c.pattern, c.aliases, `${c.pattern} photo effect`, (u) => XMD.API.EFFECTS.APPLY(c.pattern, u));
}

// ═════════════════════════════════════════════════════════════════════════════
//  API KEY / HEALTH + GITCLONE
// ═════════════════════════════════════════════════════════════════════════════
def('checkapikey', ['apikey', 'apistatus'], 'tools', 'Prexzy API status (no key needed)', async (from, client, { reply }) => {
    const t0 = Date.now();
    try { await call(XMD.GIFTED.CHECKAPIKEY(), 15000); reply(`🔑 *Prexzy APIs*\n\n✅ Online (${Date.now() - t0} ms)\n♾️ No API key needed, unlimited.\n🌐 ${P.BASE}\n📚 https://docs.prexzyapis.com`); }
    catch (e) { reply(`❌ Prexzy APIs did not answer: ${clip(e.message, 80)}`); }
});
def('gitclone', ['gitdl', 'repozip'], 'downloader', 'Download a GitHub repo as ZIP', async (from, client, { q, mek, reply }) => {
    const m = (q || '').trim().match(/github\.com\/([^\/\s]+)\/([^\/\s#?]+)/i);
    if (!m) return reply('🐙 Send a GitHub repo link.\nExample: *.gitclone* https://github.com/user/repo');
    const repo = m[2].replace(/\.git$/, '');
    try {
        await client.sendMessage(from, { document: { url: `https://github.com/${m[1]}/${repo}/archive/HEAD.zip` }, fileName: `${repo}.zip`, mimetype: 'application/zip', caption: `🐙 ${m[1]}/${repo}\n> ${BOT}` }, { quoted: mek });
    } catch { reply('❌ Could not download that repository.'); }
});

// ═════════════════════════════════════════════════════════════════════════════
//  features Prexzy has no endpoint for -> hidden from the menu (no broken buttons)
// ═════════════════════════════════════════════════════════════════════════════
disable(['shazam', 'npmstalk', 'ttstalk', 'tiktokstalk', 'twstalk', 'twistalk', 'wachannel', 'countrystalk', 'tempnum', 'smsinbox',
    'emojimix', 'freeproxy', 'noiseremover', 'readqr', 'vocalremover', 'vocalremoverv2', 'drama', 'dramasearch', 'dramainfo',
    'team', 'player', 'stadium', 'tgs', 'sora']);
// adult / child-sexualising content is removed completely
for (const p of ['animeloli', 'animemilf', 'hwaifu', 'hneko', 'hentaivid', 'porn']) remove(p);

console.log('[PREXZY] command layer ready — all API calls go to ' + P.BASE);
