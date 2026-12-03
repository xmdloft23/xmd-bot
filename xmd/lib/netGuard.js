'use strict';
// Network guard: no HTTP request is allowed to hang forever.
//
// Why: many commands call a third-party API, send "please wait", and then wait for the
// answer. If the API never answers (dead host, stuck connection) the user is left with the
// waiting message and nothing else. Node's built-in fetch ignores the `{ timeout }` option that
// several commands pass, and axios has no timeout unless every call sets one.
// This file gives every request a sane default timeout, without changing any command code.

const DEFAULT_TIMEOUT = Number(process.env.HTTP_TIMEOUT_MS) || 30000;

// axios: default timeout for every call that does not set its own.
try {
    const axios = require('axios');
    if (!axios.defaults.timeout) axios.defaults.timeout = DEFAULT_TIMEOUT;
} catch (_) { /* axios not installed yet (auto-install runs later) */ }

// fetch: honour the legacy `{ timeout }` option and add a default timeout.
if (typeof globalThis.fetch === 'function' && !globalThis.fetch.__guarded) {
    const rawFetch = globalThis.fetch.bind(globalThis);
    const guarded = (input, init = {}) => {
        const opts = init && typeof init === 'object' ? { ...init } : {};
        const ms = Number(opts.timeout) > 0 ? Number(opts.timeout) : DEFAULT_TIMEOUT;
        delete opts.timeout;
        if (!opts.signal && typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
            opts.signal = AbortSignal.timeout(ms);
        }
        return rawFetch(input, opts);
    };
    guarded.__guarded = true;
    globalThis.fetch = guarded;
}

module.exports = { DEFAULT_TIMEOUT };
