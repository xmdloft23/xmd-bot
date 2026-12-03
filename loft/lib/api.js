// All APIs of this bot are Prexzy APIs (https://docs.prexzyapis.com) - no key needed.
const P = require('../../xmd/lib/prexzy');
P.install();

const APIs = {
    prexzy: {
        baseURL: P.BASE
    }
};

function createUrl(apiNameOrURL, endpoint, params = {}, apiKeyParamName) {
    const api = APIs[apiNameOrURL];
    if (!api) {
        const url = new URL(apiNameOrURL);
        apiNameOrURL = url;
    }

    const queryParams = new URLSearchParams(params);
    if (apiKeyParamName && api && "APIKey" in api) queryParams.set(apiKeyParamName, api.APIKey);

    const baseURL = api ? api.baseURL : apiNameOrURL.origin;
    const apiUrl = new URL(endpoint, baseURL);
    apiUrl.search = queryParams.toString();

    return apiUrl.toString();
}

function listUrl() {
    return APIs;
}

// Ask a Prexzy AI endpoint; falls back to the AI pool when that endpoint is down.
// imageUrl (optional) switches to the vision endpoint.
async function chat(endpoint, prompt, imageUrl) {
    const axios = require('axios');
    try {
        const url = imageUrl ? P.media('/ai/aiapk', imageUrl, prompt) : P.text(endpoint, prompt);
        const res = await axios.get(url, { timeout: 40000 });
        const t = P.firstText(res.data?.result ?? res.data);
        if (t && !/^invalid request$/i.test(t)) return t;
    } catch (_) { /* fall through to pool */ }
    return P.ai(prompt);
}

// Call an endpoint that returns an image/video/audio -> value for { image: ... } / { video: ... }
async function media(url, timeout = 90000) {
    const m = await P.fetchMedia(url, { timeout });
    return m.buffer ? m.buffer : { url: m.url };
}

module.exports = {
    createUrl,
    listUrl,
    chat,
    media,
    P
};