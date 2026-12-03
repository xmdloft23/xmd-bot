'use strict';
// Outbox: remembers the exact content of every message the bot sends.
//
// Why: when a recipient's WhatsApp cannot decrypt a message it shows "Waiting for this message"
// and asks the bot to send it again. Baileys then calls `getMessage(key)` to get the original
// content. Two things used to break this:
//   1. Messages sent with `relayMessage` (AIRich cards, buttons, lists, ...) were never saved.
//   2. When nothing was found, `getMessage` answered with an EMPTY text message, so the retry
//      delivered a blank bubble instead of the real message.
// The outbox saves everything that leaves the bot, and `getMessage` now answers with the real
// message, or with `undefined` when it is really unknown (never with an empty message).

class Outbox {
    constructor(max = 2000) {
        this.max = max;
        this.map = new Map();
    }

    save(id, message) {
        if (!id || !message || typeof message !== 'object') return;
        if (this.map.has(id)) this.map.delete(id);
        this.map.set(id, message);
        if (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
    }

    get(id) {
        return id ? this.map.get(id) : undefined;
    }
}

// Save everything sent through client.relayMessage (AIRich, interactive, list, edits ...).
function attachRelayOutbox(client, outbox) {
    if (!client || typeof client.relayMessage !== 'function' || client.__relayOutbox) return outbox;
    client.__relayOutbox = true;
    const originalRelay = client.relayMessage.bind(client);
    client.relayMessage = async (jid, message, opts = {}) => {
        try { if (opts && opts.messageId) outbox.save(opts.messageId, message); } catch (_) {}
        return originalRelay(jid, message, opts);
    };
    return outbox;
}

// Save everything sent through client.sendMessage (use for sockets that have no other store).
function attachSendOutbox(client, outbox) {
    if (!client || typeof client.sendMessage !== 'function' || client.__sendOutbox) return outbox;
    client.__sendOutbox = true;
    const originalSend = client.sendMessage.bind(client);
    client.sendMessage = async (jid, content, options = {}) => {
        const result = await originalSend(jid, content, options);
        try { if (result?.key?.id && result.message) outbox.save(result.key.id, result.message); } catch (_) {}
        return result;
    };
    return outbox;
}

// Build a Baileys `getMessage` that never returns an empty message.
function makeGetMessage(outbox, store) {
    return async (key) => {
        try {
            if (!key?.id) return undefined;
            const sent = outbox && outbox.get(key.id);
            if (sent) return sent;
            if (store && typeof store.loadMessage === 'function') {
                const stored = store.loadMessage(key.remoteJid, key.id);
                if (stored?.message) return stored.message;
            }
        } catch (_) { /* fall through */ }
        return undefined;
    };
}

module.exports = { Outbox, attachRelayOutbox, attachSendOutbox, makeGetMessage };
