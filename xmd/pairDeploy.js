'use strict';
// Own pairing flow (no external session service):
//   1. website sends a phone number            -> POST /xmd/pair
//   2. we open a WhatsApp socket for that number and return a pairing code
//   3. user types the code in WhatsApp > Linked devices
//   4. as soon as WhatsApp links, the session is turned into a sub-bot and started
//   5. website polls GET /xmd/pair-status?number=...  until state = "deployed"
const path = require('path');
const fs = require('fs-extra');
const zlib = require('zlib');
const pino = require('pino');
const {
    default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore, DisconnectReason, Browsers,
} = require('@whiskeysockets/baileys');

const PAIR_DIR = path.join(__dirname, 'subbots_sessions');
const WAIT_MS = 3 * 60 * 1000;          // how long the user has to enter the code
const pending = new Map();              // number -> { state, code, message, botId, sock, timer, startedAt }
const MAX_WAITING = Number(process.env.MAX_PENDING_PAIRS) || 8;   // temporary sockets open at once (each uses memory)
const KEEP_MS = 60 * 60 * 1000;         // how long finished entries stay readable by /xmd/pair-status

// forget finished entries so the map cannot grow forever
function prune() {
    const now = Date.now();
    for (const [n, p] of pending) {
        if (p.state !== 'waiting' && now - p.startedAt > KEEP_MS) pending.delete(n);
    }
}

const fail = (status, message) => ({ success: false, status, message });

const clean = (n) => String(n || '').replace(/\D/g, '');
const fmt = (c) => (c && c.length === 8 ? `${c.slice(0, 4)}-${c.slice(4)}` : c);

// same encoding that decodeSession() in subBotManager understands ("XMD" + gzip/base64 without "H4s")
function encodeSession(credsJson) {
    const b64 = zlib.gzipSync(Buffer.from(credsJson, 'utf8')).toString('base64');
    return 'XMD' + b64.slice(3);
}

function cleanup(number, { keepState = true } = {}) {
    const p = pending.get(number);
    if (!p) return;
    clearTimeout(p.timer);
    try { p.sock?.ev?.removeAllListeners(); p.sock?.end?.(undefined); } catch (_) {}
    p.sock = null;
    fs.remove(path.join(PAIR_DIR, `pair_${number}`)).catch(() => {});
    if (!keepState) pending.delete(number);
}

async function finalize(number) {
    const p = pending.get(number);
    if (!p || p.finalizing) return;
    p.finalizing = true;
    try {
        await new Promise(r => setTimeout(r, 1500));            // let creds.json flush
        const credsFile = path.join(PAIR_DIR, `pair_${number}`, 'creds.json');
        const raw = await fs.readFile(credsFile, 'utf8');
        const creds = JSON.parse(raw);
        if (!creds.me) throw new Error('WhatsApp did not finish linking');
        const session = encodeSession(raw);
        cleanup(number);                                         // close the temporary socket first
        const { deployNewBot } = require('./subBotManager');
        const result = await deployNewBot(session);
        p.state = result.success ? 'deployed' : 'failed';
        p.message = result.success ? 'Your bot is live! Send .menu to it on WhatsApp.' : (result.message || 'Deploy failed');
        p.botId = result.botId;
    } catch (e) {
        console.error('[PAIR] finalize error:', e.message);
        p.state = 'failed';
        p.message = 'Linking worked but starting the bot failed: ' + e.message;
        cleanup(number);
    }
}

async function startPairing(rawNumber) {
    const number = clean(rawNumber);
    if (number.length < 9 || number.length > 15) return fail(400, 'Invalid phone number. Use country code, digits only.');
    prune();

    const old = pending.get(number);
    if (old && old.state === 'waiting' && old.code && Date.now() - old.startedAt < WAIT_MS - 15000) {
        return { success: true, code: fmt(old.code), message: 'Pairing code ready' };     // same code again, no new socket
    }
    if (old) cleanup(number, { keepState: false });

    const sm = require('./subBotManager');
    const { getAllActiveSubBots } = require('./database/subbots');
    const active = await getAllActiveSubBots();
    if (active.some((b) => String(b.phone || '') === number)) {
        return fail(409, 'This number already has a bot running. Stop it first or contact support.');
    }
    const max = sm.MAX_SUB_BOTS || 10000;
    if (active.length >= max) return fail(503, `This server is full (${max} bots). Please try again later.`);
    const room = sm.canStartNewBot();
    if (!room.allowed) return fail(503, room.reason || 'Server has no free resources right now.');
    const waiting = [...pending.values()].filter((p) => p.state === 'waiting' && p.sock).length;
    if (waiting >= MAX_WAITING) return fail(503, 'The server is busy right now. Try again in a minute.');

    const dir = path.join(PAIR_DIR, `pair_${number}`);
    await fs.remove(dir);
    await fs.ensureDir(dir);
    const { state, saveCreds } = await useMultiFileAuthState(dir);
    const { version } = await fetchLatestBaileysVersion();
    const log = pino({ level: 'silent' });
    const sock = makeWASocket({
        version, logger: log, printQRInTerminal: false,
        auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, log) },
        browser: Browsers.ubuntu('Chrome'),
        syncFullHistory: false, markOnlineOnConnect: false,
    });

    const entry = { state: 'waiting', code: null, message: 'Waiting for you to enter the code', sock, startedAt: Date.now() };
    entry.timer = setTimeout(() => {
        if (entry.state === 'waiting') { entry.state = 'failed'; entry.message = 'The code expired. Request a new one.'; cleanup(number); }
    }, WAIT_MS);
    pending.set(number, entry);

    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('connection.update', (u) => {
        const { connection, lastDisconnect } = u;
        if (connection === 'open') return finalize(number);
        if (connection === 'close') {
            const code = lastDisconnect?.error?.output?.statusCode;
            // right after linking WhatsApp asks the socket to restart: the session is already complete
            if (state.creds.me || code === DisconnectReason.restartRequired) return finalize(number);
            if (entry.state === 'waiting') { entry.state = 'failed'; entry.message = `Connection closed (${code || 'unknown'}). Try again.`; cleanup(number); }
        }
    });

    try {
        await new Promise(r => setTimeout(r, 2500));                     // socket must be connecting first
        const code = await sock.requestPairingCode(number);
        entry.code = code;
        return { success: true, code: fmt(code), message: 'Pairing code generated' };
    } catch (e) {
        console.error('[PAIR] requestPairingCode failed:', e.message);
        entry.state = 'failed';
        cleanup(number, { keepState: false });
        return fail(502, 'Could not get a pairing code from WhatsApp. Check the number and try again.');
    }
}

// Abort a pairing that is still waiting for the code (used when a number is stopped).
function cancel(rawNumber) {
    const number = clean(rawNumber);
    const p = pending.get(number);
    if (!p) return false;
    cleanup(number, { keepState: false });
    return true;
}

function pairStatus(rawNumber) {
    const p = pending.get(clean(rawNumber));
    if (!p) return { state: 'none', message: 'No pairing in progress for this number.' };
    return { state: p.state, message: p.message, botId: p.botId };
}

module.exports = { startPairing, pairStatus, cancel };
