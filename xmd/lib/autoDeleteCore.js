// xmd/lib/autoDeleteCore.js
// Auto-delete: when switched ON in a chat, every message another person sends there is deleted by the bot.
//
//   * Group + bot is admin  -> deleted for EVERYONE (same as antilink does)
//   * Group, bot not admin  -> deleted only on the bot account's side ("delete for me")
//   * Private chat          -> deleted only on the bot account's side ("delete for me")
//     (WhatsApp does not let anyone remove another person's message for everybody in a private chat)
//
// Never deleted: messages from the bot / owner themselves, owner, sudo/dev users and group admins.
//
// Switched on/off with the command  .autodelete on [seconds] | off | status | list
// (loft/commands/group/autodelete.js). Settings are saved in database/autodelete.json.
'use strict';

const fs = require('fs');
const path = require('path');

const FILE = process.env.AUTODELETE_FILE || path.join(__dirname, '..', '..', 'database', 'autodelete.json');
const MAX_DELAY = 3600;

// message kinds that are not "real" messages (nothing to delete)
const IGNORE = new Set([
    'protocolMessage', 'reactionMessage', 'encReactionMessage', 'senderKeyDistributionMessage',
    'messageContextInfo', 'pollUpdateMessage', 'keepInChatMessage', 'editedMessage', 'bcallMessage'
]);

let state = null; // { [chatJid]: { on: true, delay: seconds } }

function load() {
    if (state) return state;
    try { state = JSON.parse(fs.readFileSync(FILE, 'utf8')) || {}; } catch (_) { state = {}; }
    return state;
}

function save() {
    try {
        fs.mkdirSync(path.dirname(FILE), { recursive: true });
        fs.writeFileSync(FILE + '.tmp', JSON.stringify(state, null, 2));
        fs.renameSync(FILE + '.tmp', FILE);
    } catch (e) {
        console.error('[AUTODELETE] could not save settings:', e.message);
    }
}

const get = (jid) => load()[jid] || null;

function set(jid, on, delay = 0) {
    load();
    if (on) state[jid] = { on: true, delay: Math.max(0, Math.min(MAX_DELAY, Number(delay) || 0)) };
    else delete state[jid];
    save();
}

const list = () => Object.entries(load()).map(([jid, v]) => ({ jid, delay: v.delay || 0 }));

// ---- deletions are done one by one, with a short pause, so a busy group cannot flood WhatsApp ----
let chain = Promise.resolve();
function enqueue(task) {
    chain = chain
        .then(task)
        .catch((e) => console.error('[AUTODELETE] delete failed:', e?.message || e))
        .then(() => new Promise((r) => setTimeout(r, 350)));
    return chain;
}

async function remove(client, ms, isGroup, isBotAdmin) {
    const jid = ms.key.remoteJid;
    if (isGroup && isBotAdmin) {
        await client.sendMessage(jid, { delete: ms.key });
        return;
    }
    await client.chatModify({
        deleteForMe: {
            deleteMedia: true,
            key: ms.key,
            timestamp: ms.messageTimestamp || Math.floor(Date.now() / 1000)
        }
    }, jid);
}

function hasRealContent(message) {
    const kinds = Object.keys(message || {}).filter((k) => !IGNORE.has(k));
    return kinds.length > 0;
}

// Called by index.js for every incoming message.
//   opts.isBotAdmin : the bot is admin in this group
//   opts.exempt     : sender is owner / sudo / dev / group admin -> never deleted
async function handle(client, ms, opts = {}) {
    const key = ms?.key;
    if (!key || key.fromMe || !ms.message) return;

    const jid = key.remoteJid;
    if (!jid || jid === 'status@broadcast' || jid.endsWith('@newsletter') || jid.endsWith('@broadcast')) return;

    const cfg = get(jid);
    if (!cfg || !cfg.on) return;
    if (opts.exempt) return;
    if (!hasRealContent(ms.message)) return;

    const isGroup = jid.endsWith('@g.us');
    const run = () => enqueue(() => remove(client, ms, isGroup, !!opts.isBotAdmin));

    if (cfg.delay > 0) setTimeout(run, cfg.delay * 1000);
    else run();
}

module.exports = { handle, get, set, list, MAX_DELAY };
