'use strict';
// ─────────────────────────────────────────────────────────────────────────────
//  Prexzy APIs  (https://docs.prexzyapis.com)  — the ONLY API provider of this bot.
//  Base URL: https://prexzyapis.com   ·  GET/POST  ·  no API key
//  Envelope: { status, statusCode, creator, data: {...} }
//
//  1. URL builders      -> P.url('/download/ytmp3', { url })
//  2. normalizer        -> every prexzy response is rewritten to the shape the old
//                          commands expect: { success, status, result, results, data }
//                          and common fields are aliased (download_url, title, thumbnail…)
//  3. helpers           -> P.get / P.ai / P.first / P.mediaUrl
// ─────────────────────────────────────────────────────────────────────────────
const axios = require('axios');

const BASE = process.env.PREXZY_BASE || 'https://prexzyapis.com';
const enc = encodeURIComponent;

// ---- URL builders -----------------------------------------------------------
// Prexzy endpoints name their main parameter differently (url / q / query / prompt / text).
// Sending the aliases together is harmless and makes every endpoint work.
const TEXT_KEYS = ['q', 'query', 'text', 'prompt'];
const LINK_KEYS = ['url', 'link'];

function qs(params) {
    const parts = [];
    for (const [k, v] of Object.entries(params || {})) {
        if (v === undefined || v === null || v === '') continue;
        parts.push(`${enc(k)}=${enc(String(v))}`);
    }
    return parts.join('&');
}

function url(path, params) {
    const q = qs(params);
    return `${BASE}${path.startsWith('/') ? path : '/' + path}${q ? '?' + q : ''}`;
}

const text = (path, value, extra = {}) => {
    const p = { ...extra };
    for (const k of TEXT_KEYS) p[k] = value;
    return url(path, p);
};
const link = (path, value, extra = {}) => {
    const p = { ...extra };
    for (const k of LINK_KEYS) p[k] = value;
    return url(path, p);
};
// image/media editing endpoints: url + image alias + prompt
const media = (path, value, prompt, extra = {}) => {
    const p = { ...extra, url: value, image: value, link: value };
    if (prompt) for (const k of TEXT_KEYS) p[k] = prompt;
    return url(path, p);
};

class Unsupported extends Error {
    constructor(name) {
        super(`"${name}" has no equivalent on Prexzy APIs`);
        this.code = 'PREXZY_UNSUPPORTED';
    }
}
const unsupported = (name) => () => { throw new Unsupported(name); };

// ---- normalizer -------------------------------------------------------------
const ALIASES = {
    download_url: ['download_url', 'downloadUrl', 'download', 'dl', 'direct_url', 'directUrl', 'video_url', 'videoUrl', 'audio_url', 'audioUrl', 'mp4', 'mp3', 'file', 'file_url', 'fileUrl', 'play', 'hd', 'nowm', 'no_watermark', 'nowatermark', 'link', 'url'],
    title: ['title', 'name', 'caption', 'desc', 'description', 'text'],
    thumbnail: ['thumbnail', 'thumb', 'thumbnail_url', 'thumbnailUrl', 'cover', 'poster', 'image', 'img', 'preview', 'picture', 'avatar'],
    url: ['url', 'link', 'href', 'download_url'],
    image: ['image', 'img', 'imageUrl', 'image_url', 'thumbnail'],
    image_url: ['image_url', 'imageUrl', 'image', 'img', 'result_url', 'resultUrl', 'output'],
    author: ['author', 'artist', 'uploader', 'channel', 'username', 'owner', 'user'],
    duration: ['duration', 'length', 'time'],
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isHttp = (v) => typeof v === 'string' && /^https?:\/\//i.test(v);

function fillAliases(o, depth = 0) {
    if (depth > 6 || o == null) return o;
    if (Array.isArray(o)) { o.forEach(x => fillAliases(x, depth + 1)); return o; }
    if (!isObj(o)) return o;
    for (const v of Object.values(o)) if (v && typeof v === 'object') fillAliases(v, depth + 1);
    for (const [canon, list] of Object.entries(ALIASES)) {
        if (o[canon] !== undefined && o[canon] !== null && o[canon] !== '') continue;
        for (const k of list) {
            const val = o[k];
            if (val === undefined || val === null || val === '') continue;
            if (typeof val === 'object') continue;
            if ((canon === 'download_url' || canon === 'url' || canon === 'thumbnail' || canon === 'image' || canon === 'image_url') && !isHttp(val)) continue;
            o[canon] = val; break;
        }
    }
    // list-like containers: guarantee a `results` array
    if (o.results === undefined) {
        for (const k of ['items', 'list', 'videos', 'medias', 'media', 'data', 'search', 'songs', 'tracks', 'images', 'entries', 'matches', 'repositories', 'users']) {
            if (Array.isArray(o[k])) { o.results = o[k]; break; }
        }
    }
    // downloaders: the best entry of medias/qualities/formats becomes download_url
    if (!o.download_url) {
        for (const k of ['medias', 'media', 'qualities', 'formats', 'downloads', 'links', 'videos']) {
            if (Array.isArray(o[k]) && o[k].length) {
                const pick = o[k].find(x => isObj(x) && (x.url || x.download_url || x.link)) || o[k].find(isHttp);
                const val = isHttp(pick) ? pick : pick && (pick.url || pick.download_url || pick.link);
                if (isHttp(val)) { o.download_url = val; break; }
            }
        }
    }
    return o;
}

function normalize(body) {
    if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch { return body; }
    }
    if (!isObj(body)) return body;
    const looksPrexzy = 'data' in body || 'creator' in body || 'statusCode' in body;
    if (!looksPrexzy) return fillAliases(body);

    const code = Number(body.statusCode || body.code || (body.status === true ? 200 : 0)) || 200;
    const ok = body.status !== false && code < 400 && !body.error;
    let payload = fillAliases(body.data !== undefined ? body.data : (body.result !== undefined ? body.result : (body.results !== undefined ? body.results : null)));
    // plain AI-chat answers: { response, prompt, service } -> result is just the text
    const AI_META = ['response', 'answer', 'prompt', 'service', 'model', 'status', 'conversation_id', 'session_id', 'query', 'input', 'reply', 'text', 'message', 'download_url', 'title', 'thumbnail', 'url', 'image', 'image_url', 'author', 'duration'];
    let answerText = null;
    if (isObj(payload)) {
        const t = payload.response ?? payload.answer ?? payload.reply;
        if (typeof t === 'string' && t.trim() && Object.keys(payload).every(k => AI_META.includes(k))) answerText = t;
    }
    const out = {
        success: ok,
        status: ok ? 200 : code,
        statusCode: code,
        creator: body.creator,
        message: body.message || body.msg || body.error,
        result: ok ? (answerText !== null ? answerText : payload) : undefined,
        results: ok ? (answerText !== null ? answerText : (isObj(payload) && Array.isArray(payload.results) ? payload.results : payload)) : undefined,
        data: payload,
    };
    return out;
}

let installed = false;
function install() {
    if (installed) return;
    installed = true;
    axios.interceptors.response.use((res) => {
        try {
            const u = String(res?.config?.url || '');
            if (u.startsWith(BASE) && res.data && !Buffer.isBuffer(res.data) && !(res.data instanceof ArrayBuffer)
                && !String(res.headers?.['content-type'] || '').match(/^(image|audio|video)\//i)) {
                res.data = normalize(res.data);
            }
        } catch (_) { /* keep original */ }
        return res;
    });
}

// ---- helpers ----------------------------------------------------------------
async function get(path, params, opts = {}) {
    const res = await axios.get(url(path, params), { timeout: 30000, ...opts });
    return res.data;
}

// Walk any JSON and return the first thing that looks like the main text answer.
const TXT = ['response', 'answer', 'result', 'text', 'message', 'reply', 'content', 'output', 'data', 'msg'];
function firstText(d, depth = 0) {
    if (d == null || depth > 5) return null;
    if (typeof d === 'string') return d.trim() || null;
    if (Array.isArray(d)) { for (const x of d) { const t = firstText(x, depth + 1); if (t) return t; } return null; }
    if (isObj(d)) { for (const k of TXT) if (k in d) { const t = firstText(d[k], depth + 1); if (t) return t; } }
    return null;
}

// first http(s) media url found anywhere in a response
function mediaUrl(d, depth = 0) {
    if (d == null || depth > 6) return null;
    if (isHttp(d)) return d;
    if (Array.isArray(d)) { for (const x of d) { const t = mediaUrl(x, depth + 1); if (t) return t; } return null; }
    if (isObj(d)) {
        for (const k of ['download_url', 'url', 'image', 'video', 'audio', 'link', 'result', 'data']) {
            if (k in d) { const t = mediaUrl(d[k], depth + 1); if (t) return t; }
        }
        for (const v of Object.values(d)) { const t = mediaUrl(v, depth + 1); if (t) return t; }
    }
    return null;
}

const AI_ENDPOINTS = ['/ai/gemini', '/ai/ai4chat', '/ai/mistral', '/ai/qwen', '/ai/ch', '/ai/chatbot', '/ai/askgpt5', '/ai/aiw3', '/ai/olabiba', '/ai/chatgpt'];
// Ask Prexzy AI anything (tries endpoints until one answers)
async function ai(prompt, { endpoints = AI_ENDPOINTS } = {}) {
    let lastErr;
    for (const ep of endpoints) {
        try {
            const res = await axios.get(text(ep, prompt), { timeout: 25000 });
            const t = firstText(res.data?.result ?? res.data);
            if (t && !/^invalid request$/i.test(t)) return t;
        } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Prexzy AI did not answer');
}

// Call an endpoint that returns media. Handles both "raw file" and "JSON with a link".
// -> { buffer?, url?, contentType }
async function fetchMedia(endpointUrl, { timeout = 60000 } = {}) {
    const res = await axios.get(endpointUrl, { responseType: 'arraybuffer', timeout, validateStatus: (s) => s >= 200 && s < 500 });
    const ct = String(res.headers?.['content-type'] || '').toLowerCase();
    const buf = Buffer.from(res.data || []);
    if (/^(audio|video|image)\//.test(ct) || /application\/(octet-stream|ogg)/.test(ct)) {
        if (res.status >= 400 || !buf.length) throw new Error('empty media response');
        return { buffer: buf, contentType: ct };
    }
    let json; try { json = JSON.parse(buf.toString('utf8')); } catch { throw new Error('unexpected response'); }
    const n = normalize(json);
    if (n && n.success === false) throw new Error(n.message || 'Prexzy API error');
    const link = mediaUrl(n?.result ?? n);
    if (!link) throw new Error(n?.message || 'no media link in response');
    return { url: link, contentType: ct };
}

module.exports = { fetchMedia, BASE, url, text, link, media, qs, get, ai, firstText, mediaUrl, normalize, install, unsupported, Unsupported, AI_ENDPOINTS, TEXT_KEYS, LINK_KEYS };
