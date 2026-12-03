'use strict';
// API pool for text AI: tries many providers, remembers which ones work and uses those first.
//
// - Providers are tried in small parallel batches; the first valid answer wins and the others
//   are cancelled. A dead provider costs at most `timeout` ms, never "forever".
// - A provider that failed twice in a row rests for 10 minutes, so dead APIs stop slowing every
//   answer down. The last provider that worked is always tried first.
// - Nothing here is hard-wired to one host: add or remove entries in CHAT_PROVIDERS.

const axios = require('axios');
const XMD = require('../xmd');

const enc = encodeURIComponent;

// name + function that builds the request URL from the prompt.
const CHAT_PROVIDERS = [
    // Prexzy APIs only (https://docs.prexzyapis.com) - no key needed. Order = preference.
    { name: 'prexzy-gemini',   url: (q) => XMD.API.AI.GEMINI(q) },
    { name: 'prexzy-mistral',  url: (q) => XMD.GIFTED.AI.GPT4O(q) },
    { name: 'prexzy-qwen',     url: (q) => XMD.GIFTED.AI.POLLINATIONS(q) },
    { name: 'prexzy-askgpt5',  url: (q) => XMD.GIFTED.AI.LETMEGPT(q) },
    { name: 'prexzy-ch',       url: (q) => XMD.API.AI.GPT(q) },
    { name: 'prexzy-chatbot',  url: (q) => XMD.API.AI_TOOLS.WORMGPT(q) },
    { name: 'prexzy-ai4chat',  url: (q) => require('./prexzy').text('/ai/ai4chat', q) },
    { name: 'prexzy-aiw3',     url: (q) => require('./prexzy').text('/ai/aiw3', q) },
    { name: 'prexzy-olabiba',  url: (q) => require('./prexzy').text('/ai/olabiba', q) },
    { name: 'prexzy-chatgpt',  url: (q) => require('./prexzy').text('/ai/chatgpt', q) },
];

const TEXT_KEYS = ['result', 'response', 'answer', 'BK9', 'data', 'message', 'text', 'reply', 'content', 'output', 'msg'];

// Pull the answer text out of whatever JSON shape a provider returns.
function extractText(data, depth = 0) {
    if (data == null || depth > 4) return null;
    if (typeof data === 'string') return data.trim() || null;
    if (typeof data === 'number' || typeof data === 'boolean') return null;
    if (Array.isArray(data)) {
        for (const item of data) {
            const t = extractText(item, depth + 1);
            if (t) return t;
        }
        return null;
    }
    if (typeof data === 'object') {
        for (const k of TEXT_KEYS) {
            if (k in data) {
                const t = extractText(data[k], depth + 1);
                if (t) return t;
            }
        }
    }
    return null;
}

function looksBad(text) {
    if (!text) return true;
    const head = text.slice(0, 300).toLowerCase();
    if (head.includes('<!doctype') || head.includes('<html')) return true;
    if (text.length < 160 && /^(error|invalid|unauthorized|forbidden|not found|too many requests|rate.?limit|bad gateway|service unavailable|api ?key)/i.test(text.trim())) return true;
    return false;
}

function parseBody(body) {
    if (typeof body !== 'string') return body;
    try { return JSON.parse(body); } catch { return body; }
}

// ---- health memory -------------------------------------------------------------------------
const health = new Map(); // name -> { ok, fail, streak, lastOk, lastFail, lastMs }
const REST_MS = 10 * 60 * 1000;
let lastGood = null;

function rec(name) {
    if (!health.has(name)) health.set(name, { ok: 0, fail: 0, streak: 0, lastOk: 0, lastFail: 0, lastMs: 0 });
    return health.get(name);
}
function markOk(name, ms) { const h = rec(name); h.ok++; h.streak = 0; h.lastOk = Date.now(); h.lastMs = ms; lastGood = name; }
function markFail(name) { const h = rec(name); h.fail++; h.streak++; h.lastFail = Date.now(); }
function isResting(name) { const h = health.get(name); return !!h && h.streak >= 2 && Date.now() - h.lastFail < REST_MS; }

function ordered(providers) {
    const live = providers.filter(p => !isResting(p.name));
    const resting = providers.filter(p => isResting(p.name));
    // last working provider first, then the declared order
    live.sort((a, b) => (b.name === lastGood) - (a.name === lastGood));
    return live.length ? live : resting; // if everything is "resting", try them all again
}

// ---- one request ---------------------------------------------------------------------------
async function callProvider(provider, prompt, timeout, signal) {
    const started = Date.now();
    const res = await axios.get(provider.url(prompt), {
        timeout,
        signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LOFT-XMD)' },
        transformResponse: [(d) => d],
        validateStatus: (s) => s >= 200 && s < 300,
    });
    const body = parseBody(res.data);
    if (body && typeof body === 'object' && !Array.isArray(body)) {
        if (body.success === false || body.status === false || body.error) throw new Error('provider reported failure');
        if (/^invalid request$/i.test(String(body?.data?.response || '').trim())) throw new Error('provider said invalid request');
    }
    const text = extractText(body);
    if (looksBad(text)) throw new Error('empty or invalid answer');
    markOk(provider.name, Date.now() - started);
    return { text, provider: provider.name };
}

/**
 * Ask the AI pool. Returns { text, provider } or null when every provider failed.
 */
async function askAI(prompt, { timeout = 12000, deadline = 50000, batch = 3, providers = CHAT_PROVIDERS } = {}) {
    const list = ordered(providers);
    const stopAt = Date.now() + deadline;

    for (let i = 0; i < list.length; i += batch) {
        if (Date.now() > stopAt) break;
        const group = list.slice(i, i + batch);
        const controllers = group.map(() => new AbortController());
        const attempts = group.map((p, idx) =>
            callProvider(p, prompt, timeout, controllers[idx].signal).catch((err) => {
                if (!controllers[idx].signal.aborted) markFail(p.name);
                throw err;
            })
        );
        try {
            const winner = await Promise.any(attempts);
            controllers.forEach(c => c.abort()); // cancel the slower ones
            return winner;
        } catch (_) { /* whole batch failed, next batch */ }
    }
    return null;
}

/** Probe every provider once with a tiny prompt (used by .apicheck). */
async function probeAll(prompt = 'Reply with the single word: pong', timeout = 15000) {
    const out = await Promise.all(CHAT_PROVIDERS.map(async (p) => {
        const t0 = Date.now();
        try {
            const r = await callProvider(p, prompt, timeout);
            return { name: p.name, ok: true, ms: Date.now() - t0, sample: r.text.slice(0, 40) };
        } catch (e) {
            markFail(p.name);
            return { name: p.name, ok: false, ms: Date.now() - t0, error: e.code || e.message };
        }
    }));
    return out;
}

function status() {
    return CHAT_PROVIDERS.map(p => ({ name: p.name, resting: isResting(p.name), ...(health.get(p.name) || { ok: 0, fail: 0 }) }));
}

module.exports = { askAI, probeAll, status, extractText, CHAT_PROVIDERS };
