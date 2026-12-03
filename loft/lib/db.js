// Tiny JSON-backed user database for the ported LOFT economy/games.
'use strict';
const fs = require('fs');
const path = require('path');

const DIR = path.join(process.cwd(), 'database');
const FILE = path.join(DIR, 'loft-db.json');

let data = { users: {} };
try {
    fs.mkdirSync(DIR, { recursive: true });
    if (fs.existsSync(FILE)) data = JSON.parse(fs.readFileSync(FILE, 'utf8')) || data;
    if (!data.users) data.users = {};
} catch (e) {
    console.error('[LOFT-DB] load failed:', e.message);
}

let timer = null;
function persist() {
    if (timer) return;
    timer = setTimeout(() => {
        timer = null;
        try {
            fs.mkdirSync(DIR, { recursive: true });
            fs.writeFileSync(FILE + '.tmp', JSON.stringify(data));
            fs.renameSync(FILE + '.tmp', FILE);
        } catch (e) {
            console.error('[LOFT-DB] save failed:', e.message);
        }
    }, 1000);
}

const idOf = (jid) => String(jid || '').split('@')[0].split(':')[0];

const DEFAULTS = () => ({
    pushName: 'Unknown',
    coin: 100,
    level: 0,
    xp: 0,
    winGame: 0,
    premium: false,
    premiumExpiration: null,
    banned: false,
    afk: {},
    lastClaim: {},
    sessionId: {},
    lastSentMsg: {}
});

function wrap(id, jid) {
    const rec = data.users[id];
    Object.defineProperty(rec, 'jid', { value: jid || rec.jid || id + '@s.whatsapp.net', enumerable: false, configurable: true, writable: true });
    Object.defineProperty(rec, 'save', { value: persist, enumerable: false, configurable: true, writable: true });
    return rec;
}

function getUser(jid, pushName) {
    const id = idOf(jid);
    if (!id) return null;
    if (!data.users[id]) {
        data.users[id] = DEFAULTS();
        persist();
    }
    const rec = data.users[id];
    for (const [k, v] of Object.entries(DEFAULTS())) if (!(k in rec)) rec[k] = v;
    if (pushName && rec.pushName !== pushName) { rec.pushName = pushName; persist(); }
    return wrap(id, jid);
}

function getAll() {
    return Object.keys(data.users).map(id => getUser(id + '@s.whatsapp.net'));
}

module.exports = { getUser, getAll, idOf, persist };
