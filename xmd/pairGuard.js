'use strict';
// Access control for the pairing / deploy / stop endpoints.
//
// PAIR_KEY set   -> only callers that know the key (LOFT HOSTING) can pair, deploy or stop bots.
//                   The bot's own public pages show a "get it at LOFT HOSTING" notice instead,
//                   so nobody can use the bot for free by finding this app's address.
// PAIR_KEY empty -> endpoints stay open (the old behaviour) and a warning is printed at startup.
const crypto = require('crypto');

const KEY = () => String(process.env.PAIR_KEY || '').trim();
const HOSTING_URL = () => String(process.env.HOSTING_URL || '').trim();
const BOT_NAME = () => process.env.BOT_NAME || 'LOFT XMD';

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const isLocked = () => KEY().length > 0;

function keyFrom(req) {
    return (req.query && req.query.key) || req.get('x-pair-key') || (req.body && req.body.key) || '';
}

function keyOk(req) {
    if (!isLocked()) return true;
    return crypto.timingSafeEqual(sha(keyFrom(req)), sha(KEY()));
}

// Express middleware for the protected API routes.
function requireKey(req, res, next) {
    if (keyOk(req)) return next();
    return res.status(401).json({ success: false, message: 'Invalid or missing access key.' });
}

// For destructive endpoints (stop): they never work without a key, even in open mode.
function requireKeyStrict(req, res, next) {
    if (!isLocked()) {
        return res.status(403).json({ success: false, message: 'Set PAIR_KEY on the server to enable this endpoint.' });
    }
    return requireKey(req, res, next);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function lockedPage() {
    const url = HOSTING_URL();
    const button = /^https?:\/\//i.test(url)
        ? `<a class="btn" href="${esc(url)}">Get your bot</a>` : '';
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(BOT_NAME())}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f14;color:#e8eef5;
font:16px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px}
.card{max-width:380px;text-align:center}h1{font-size:26px;margin:0 0 8px}p{color:#9fb0c3;margin:0 0 22px}
.btn{display:inline-block;background:#25d366;color:#04210f;font-weight:700;text-decoration:none;padding:12px 26px;border-radius:12px}
</style></head><body><div class="card"><h1>${esc(BOT_NAME())}</h1>
<p>Bots are deployed through LOFT HOSTING. Open the site, add your number and get your pairing code there.</p>${button}</div></body></html>`;
}

// Runs before express.static so the public pages cannot be reached when the bot is locked.
const PUBLIC_PAGES = new Set(['/', '/index.html', '/index.old.html', '/xmd', '/xmd.html']);
function lockPublicPages(req, res, next) {
    if (isLocked() && req.method === 'GET' && PUBLIC_PAGES.has(req.path)) {
        res.set('Cache-Control', 'no-store');
        return res.status(200).type('html').send(lockedPage());
    }
    next();
}

function logStartupWarning() {
    if (!isLocked()) {
        console.warn('[SECURITY] PAIR_KEY is not set: anyone who knows this address can pair numbers for free. ' +
            'Set PAIR_KEY in Heroku Config Vars and use it in the Pairing link (?key=...).');
    } else {
        console.log('[SECURITY] PAIR_KEY is set: pairing, deploy and stop need the key.');
    }
}

module.exports = { isLocked, keyOk, requireKey, requireKeyStrict, lockPublicPages, lockedPage, logStartupWarning };
