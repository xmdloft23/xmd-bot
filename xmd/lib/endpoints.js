'use strict';
// Every endpoint of the bot -> Prexzy APIs (https://docs.prexzyapis.com).
// The old call sites (XMD.API.*, XMD.GIFTED.*, XMD.SEARCH_EXT.* …) are kept so no command
// has to change, but each of them now builds a Prexzy URL.
const P = require('./prexzy');
const { unsupported: NA } = P;

const enc = encodeURIComponent;
const T = (path, extra) => (q) => P.text(path, q, extra);      // text / query endpoint
const L = (path, extra) => (u) => P.link(path, u, extra);      // url endpoint
const M = (path, prompt, extra) => (u) => P.media(path, u, prompt, extra);

// ── text-maker slug mapping (ephoto / textpro / photofunia names -> Prexzy text makers) ─────
const MAKERS = [
    '/style1917', '/gradienttext', '/freecreate', '/advancedglow', '/flag3dtext', '/logomaker', '/blackpinklogo',
    '/blackpinkstyle', '/cartoonstyle', '/effectclouds', '/deletingtext', '/makingneon', '/galaxystyle',
    '/galaxywallpaper', '/glitchtext', '/glowingtext', '/lighteffects', '/luxurygold', '/neonglitch', '/flagtext',
    '/papercutstyle', '/pixelglitch', '/royaltext', '/sandsummer', '/summerbeach', '/typographytext',
    '/underwatertext', '/watercolortext', '/writetext',
];
const SLUG_MAP = [
    [/blackpinksignature|blackpinklogo|bornpink/i, '/blackpinklogo'], [/blackpink/i, '/blackpinkstyle'],
    [/advancedglow|lightgalaxy/i, '/advancedglow'], [/pixel/i, '/pixelglitch'], [/neonglitch/i, '/neonglitch'],
    [/glitch/i, '/glitchtext'], [/summerbeach/i, '/summerbeach'], [/sand/i, '/sandsummer'],
    [/luxury|gold|metalgold|rosegold/i, '/luxurygold'], [/galaxywrite|galaxystyle|wolfgalaxy|metalgalaxy/i, '/galaxystyle'],
    [/neongalaxy|galaxyneon|makingneon/i, '/makingneon'], [/galaxywall/i, '/galaxywallpaper'],
    [/greenneon|lighteffect/i, '/lighteffects'], [/hologram/i, '/freecreate'], [/gradient/i, '/gradienttext'],
    [/typography/i, '/typographytext'], [/underwater|water|dropwater/i, '/underwatertext'], [/watercolor/i, '/watercolortext'],
    [/cloud/i, '/effectclouds'], [/delet|eraser/i, '/deletingtext'], [/1917/i, '/style1917'], [/cartoon|graffiti/i, '/cartoonstyle'],
    [/papercut|paper/i, '/papercutstyle'], [/royal/i, '/royaltext'], [/flag|usa|america|captain/i, '/flag3dtext'],
    [/glow/i, '/glowingtext'], [/mascot|logo|bear|lion|wolf|team|letter/i, '/logomaker'], [/glass|write/i, '/writetext'],
];
const hash = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function makerFor(slug) {
    const hit = SLUG_MAP.find(([re]) => re.test(slug));
    return hit ? hit[1] : MAKERS[hash(slug) % MAKERS.length];
}
// `params` arrives as a query string like "text=abc" or "text1=a&text2=b"
function makerUrl(slug, params) {
    const sp = new URLSearchParams(String(params || ''));
    const first = sp.get('text') || sp.get('text1') || sp.get('name') || '';
    const o = { text: first, q: first, query: first, name: first, teks: first };
    for (const [k, v] of sp.entries()) o[k] = v;
    return P.url(makerFor(slug), o);
}

// ── AI helpers: prompts for features that Prexzy exposes only as plain AI chat ──────────────
const ai = (prompt) => P.text('/ai/gemini', prompt);
const SKIP = 'Reply directly, no preamble.';

// text-to-speech voices -> /tts/<voice>
const VOICES = new Set(['amy', 'arthur', 'beatrice', 'camila', 'casey', 'charlie', 'david', 'dylan', 'ella', 'emma', 'eric', 'ethan', 'evie', 'freddie', 'freya', 'grace', 'hannah', 'henry', 'isabella', 'isla', 'ivy', 'jackson', 'jacob', 'james', 'jennifer', 'joey', 'john', 'julie', 'justin', 'katrina', 'kevin', 'layla', 'leo', 'lily', 'marcus', 'matthew', 'max', 'mia', 'michael', 'noah', 'olivia', 'owen', 'paul', 'phoebe', 'quincy', 'sally', 'sam', 'scott', 'sophia', 'sophie', 'theo', 'thomas', 'victor', 'william', 'xena']);
const tts = (q, voice) => {
    const v = String(voice || '').toLowerCase().replace(/[^a-z]/g, '');
    return P.text(VOICES.has(v) ? `/tts/${v}` : '/tts/tts-en', q);
};

const API = {
    BASE: P.BASE,

    AI: {
        CHAT: T('/ai/gemini'),
        GEMINI: T('/ai/gemini'),
        GPT: T('/ai/ch'),
        TEXT2SPEECH: tts,
        FLUX: T('/ai/aiappgen', { model: 'flux' }),
        TEXT2VIDEO: T('/imagecreator/mp4'),
        GEMINI_VISION: (imageUrl, q) => P.media('/ai/aiapk', imageUrl, q || 'Describe this image'),
    },

    AI_TOOLS: {
        SPEECHWRITER: (q, length, type, tone) => ai(`Write a ${length || 'medium length'} ${type || 'speech'} in a ${tone || 'neutral'} tone about: ${q}. ${SKIP}`),
        MUSLIM: (q) => ai(`You are a knowledgeable, respectful Islamic assistant. Answer using the Quran and authentic hadith where possible: ${q}`),
        WORMGPT: T('/ai/chatbot'),
        BIBLE: (q) => ai(`Answer from the Bible with book, chapter and verse references: ${q}`),
        REMOVEBG: M('/ai/genigpt', 'Remove the background completely and keep the main subject on a transparent or plain white background'),
        TRANSCRIBE: L('/tools/youtube-transcript'),
        SHAZAM: NA('shazam'),
    },

    DOWNLOAD: {
        FACEBOOK: L('/download/facebook'),
        BK9_FACEBOOK: L('/download/facebookv2'),
        INSTADL: L('/download/instagram'),
        BK9_INSTAGRAM: L('/download/igv2'),
        BK9_INSTAGRAM2: L('/download/igv3'),
        MFIRE: L('/download/mediafire'),
        BK9_MEDIAFIRE: L('/download/mediafire'),
        PINDL2: L('/download/pinterestV2'),
        PINTEREST: L('/download/pinterestV2'),
        SOUNDCLOUD: L('/download/aio'),
        SPOTIFY: L('/download/aiov2'),
        TWITTER: L('/download/aio'),
        BK9_TWITTER: L('/download/aiov2'),
        BK9_TWITTER2: L('/download/videodropper'),
        TIKTOKDL3: L('/download/tiktok'),
        BK9_TIKTOK: L('/download/tiktokv2'),
        BK9_TIKTOK2: L('/download/aio'),
        BK9_TIKTOK3: L('/download/videodropper'),
        BK9_LIKEE: L('/download/aio'),
        BK9_APK: T('/search/android1'),
        BK9_RINGTONE: T('/sound/search'),
        HENTAIVID: NA('hentai'),
        // YouTube
        YTMP3: L('/download/ytmp3'),
        YTMP4: L('/download/ytmp4'),
        YTINFO: L('/download/ytinfo'),
        AIO: L('/download/aio'),
        DOUYIN: L('/download/douyin'),
        WEB2ZIP: L('/download/saveweb2zip'),
    },

    SEARCH: {
        GOOGLE: T('/ai/chatbot', { search: 'true', web: 'true' }),
        SOUNDCLOUD: T('/search/soundcloud'),
        APTOIDE: T('/search/android1'),
        TELESTICKER: NA('telesticker'),
        XVIDEOS: NA('xvideos'),
        YOUTUBE: T('/search/youtube'),
        PINTEREST: T('/search/pinterest'),
        TIKTOK: T('/search/tiktoksearch'),
        LYRICS: T('/search/lyrics'),
        IMDB: T('/search/imdb'),
        WAGROUP: T('/search/wagroup'),
        TGGROUP: T('/search/tggroup'),
        APPLEMUSIC: T('/search/applemusic'),
        WEATHER: T('/search/cuaca'),
    },
    NSFW: { XVIDEOS_DL: NA('xvideos') },

    STALKER: {
        INSTAGRAM: T('/stalk/igstalkV2'),
        YOUTUBE: T('/stalk/ytstalk'),
        FF: T('/stalk/ffstalk'),
        GITHUB_REPO: T('/search/repos'),
        PINTEREST: T('/search/pinterest'),
        NPM: NA('npmstalk'),
        TIKTOK: NA('tiktokstalk'),
        TWITTER: NA('twitterstalk'),
        WACHANNEL: NA('wachannelstalk'),
        COUNTRY: NA('country'),
    },

    TOOLS: {
        ENCRYPT: T('/tools/obfhigh', { code: 'x' }),
        ENCRYPT2: T('/tools/obfmedium'),
        LOCATION: T('/tools/geoip'),
    },

    EFFECTS: {
        UGUU_UPLOAD: 'https://uguu.se/upload.php',
        APPLY: (effect, imageUrl) => P.media('/ai/genigpt', imageUrl,
            `Apply a "${effect}" photo effect / scene to this picture while keeping the person recognisable`),
    },

    FUN: {
        INSPIROBOT: P.url('/random/anhsfw'),
        MEME: P.url('/imagecreator/meme'),
        QUOTE: ai(`Give one short inspirational quote with its author. ${SKIP}`),
        QUOTE_AUDIO: P.text('/tts/tts-en', 'The only way to do great work is to love what you do.'),
        JOKES: ai(`Tell me one short, clean, funny joke. ${SKIP}`),
        FACT: ai(`Tell me one surprising random fact. ${SKIP}`),
        QUESTION: ai(`Ask me one fun random question to start a conversation. ${SKIP}`),
        NEVER_HAVE_I_EVER: ai(`Give me one fun "Never have I ever..." statement. ${SKIP}`),
        PARANOIA: ai(`Give me one fun "paranoia" party-game question (who in the group is most likely to...). ${SKIP}`),
        WOULD_YOU_RATHER: ai(`Give me one fun "Would you rather..." question. ${SKIP}`),
        DARE: ai(`Give me one fun, safe dare for a party game. ${SKIP}`),
        TRUTH: ai(`Give me one fun truth question for a party game. ${SKIP}`),
    },

    EDUCATION: {
        FRUIT: (q) => ai(`Give short nutrition facts and health benefits of: ${q}. ${SKIP}`),
        MATH: (op, expr) => ai(`Solve this and show the final answer with short steps (${op || 'calculate'}): ${expr}. ${SKIP}`),
        RANDOM_POEM: ai(`Write one short original poem (max 8 lines). ${SKIP}`),
        DICTIONARY: (q) => ai(`Define "${q}" with part of speech, meaning and one example sentence. ${SKIP}`),
    },

    MOVIE: {
        SEARCH: T('/anime/tmdb', { type: 'search' }),
        MOVI_SEARCH: T('/anime/tmdb', { type: 'search' }),
        TRAILER: (u) => P.text('/detail', u, { id: u }),
        STREAM: (id) => `${P.BASE}/detail?id=${enc(id)}`,
        LATEST: P.url('/home'),
        TRENDING: P.url('/anime/tmdb', { type: 'trending' }),
        TRENDING_TODAY: P.url('/anime/tmdb', { type: 'trending', time: 'day' }),
        TRENDING_WEEK: P.url('/anime/tmdb', { type: 'trending', time: 'week' }),
        POPULAR_SEARCHES: P.url('/suggest', { q: 'a', query: 'a', keyword: 'a' }),
        MOST_WATCHED: P.url('/anime/tmdb', { type: 'popular' }),
    },

    SPORTS: {
        LIVESCORE: P.url('/sports/goallivescore'),
        NEWS: P.url('/sports/goallivescore'),
        GAME_EVENTS: T('/sports/football'),
        TEAM_SEARCH: NA('teamsearch'),
        PLAYER_SEARCH: NA('playersearch'),
        VENUE_SEARCH: NA('venuesearch'),
        SCORERS: Object.fromEntries(['EPL', 'BUNDESLIGA', 'LALIGA', 'LIGUE1', 'SERIEA', 'UCL', 'FIFA', 'EUROS'].map(k => [k, P.url('/sports/football', { league: k.toLowerCase() })])),
        STANDINGS: Object.fromEntries(['EPL', 'BUNDESLIGA', 'LALIGA', 'LIGUE1', 'SERIEA', 'UCL', 'FIFA', 'EUROS'].map(k => [k, P.url('/sports/football', { league: k.toLowerCase() })])),
        UPCOMING: Object.fromEntries(['EPL', 'BUNDESLIGA', 'LALIGA', 'LIGUE1', 'SERIEA', 'UCL', 'FIFA', 'EUROS'].map(k => [k, P.url('/sports/football', { league: k.toLowerCase(), type: 'schedule' })])),
    },

    SHORTENER: {
        TINUBE: (u) => P.link('/tools/tinube', u),
        TINYURL: (u) => P.link('/tools/spooMe', u),
    },
};

// ── formerly Gifted: same names, now Prexzy ───────────────────────────────────────────────────
const GIFTED = {
    AK: 'prexzy-no-key-needed',
    CHECKAPIKEY: () => P.url('/tools/myip'),

    AI: {
        GIFTED: T('/ai/gemini'),
        GPT4O: T('/ai/mistral'),
        LETMEGPT: T('/ai/askgpt5'),
        POLLINATIONS: T('/ai/qwen'),
        TRANSCRIPT: L('/tools/youtube-transcript'),
    },

    DOWNLOAD: {
        APKDL: T('/search/android1'),
        DAILYMOTION: L('/download/aio'),
        DRAMADASH: NA('dramadash'),
        FACEBOOK: L('/download/facebook'),
        GITCLONE: NA('gitclone'),
        INSTADL: L('/download/instagram'),
        MEDIAFIRE: L('/download/mediafire'),
        SNACKDL: L('/download/aio'),
        TIKTOK_V1: L('/download/tiktok'),
        TIKTOK_V2: L('/download/tiktokv2'),
        TIKTOK_V3: L('/download/aio'),
        TIKTOK_V4: L('/download/videodropper'),
        TWITTER: L('/download/aio'),
    },

    EPHOTO: { URL: makerUrl },
    TEXTPRO: { URL: makerUrl },
    PHOTOFUNIA: { URL: (slug, params) => P.media('/ai/genigpt', new URLSearchParams(String(params || '')).get('image') || '', `Apply the "${slug}" photo effect`) },
    FUN: (endpoint) => P.text('/ai/gemini', `Give me one random "${endpoint}" (short). ${SKIP}`),

    ANIME: {
        NEKO: P.url('/random/anhmoe'),
        WAIFU: P.url('/random/anhsfw'),
        KONACHAN: P.url('/random/anhmoe'),
        MEGUMIN: P.url('/random/bluearchive'),
        AWOO: P.url('/random/anhmoe'),
        RANDOM: P.url('/anime/animekill-home'),
        QUOTES: ai(`Give one famous anime quote with the character and anime name. ${SKIP}`),
        LOLI: NA('loli'), MILF: NA('milf'), HWAIFU: NA('hwaifu'), HNEKO: NA('hneko'),
    },

    SEARCH: {
        LYRICS: T('/search/lyrics'),
        LYRICS_V2: T('/search/lyrics'),
        SPOTIFY_LYRICS: T('/search/lyrics'),
        SPOTIFY_PLAYLIST: T('/search/applemusic'),
        SOUNDCLOUD: T('/search/soundcloud'),
        HEARTHIS: T('/search/soundcloud'),
        SHAZAM: NA('shazam'),
        CHORD: (q) => ai(`Give the guitar chords and lyrics layout for the song: ${q}. ${SKIP}`),
        GOOGLE: T('/ai/chatbot', { search: 'true', web: 'true' }),
        WIKIMEDIA: (t) => ai(`Give a short Wikipedia-style summary of: ${t}. ${SKIP}`),
        BIBLE: (v) => ai(`Quote this Bible verse (${v}) in full with its reference. ${SKIP}`),
        DEFINE: (t) => ai(`Define "${t}" briefly with an example. ${SKIP}`),
        DICTIONARY: (w) => ai(`Dictionary entry for "${w}": part of speech, meaning, synonyms, example. ${SKIP}`),
        WEATHER: T('/search/cuaca'),
        WATTPAD: (q) => ai(`Suggest 5 popular Wattpad-style stories about: ${q}. ${SKIP}`),
        PLAYSTORE: T('/search/android1'),
        HAPPYMOD: T('/search/android1'),
        APKMIRROR: T('/search/android1'),
        GOOGLE_IMAGE: T('/search/pinterest'),
        UNSPLASH: T('/search/pinterest'),
    },

    SHORTENER: {
        TINYURL: L('/tools/spooMe'),
        CLEANURI: L('/tools/tinube'),
        REBRANDLY: L('/tools/spooMe'),
        VURL: L('/tools/tinube'),
        ADFOC: L('/tools/spooMe'),
        SSUR: L('/tools/tinube'),
    },

    SPORTS: {
        LIVE: (cat) => P.url('/sports/othersports', { category: cat, sport: cat }),
        CATEGORIES: P.url('/sports/othersports'),
        FOOTBALL_LIVE: P.url('/sports/football'),
        FOOTBALL_LIVE2: P.url('/sports/goallivescore'),
        FOOTBALL_NEWS: P.url('/sports/goallivescore'),
        FOOTBALL_PREDICT: (date) => P.url('/sports/football', { date }),
        FOOTBALL_STREAM: (league) => P.url('/sports/football', { league }),
        BASKETBALL_LIVE: P.url('/sports/basketball'),
    },

    STALK: {
        GITHUB: T('/search/users'),
        INSTAGRAM: T('/stalk/igstalkV2'),
        IP: T('/tools/geoip'),
        NPM: NA('npmstalk'),
        TIKTOK: NA('tiktokstalk'),
        TWITTER: NA('twitterstalk'),
        WACHANNEL: NA('wachannelstalk'),
    },

    TEMPGEN: {
        EMAIL_GEN: () => P.url('/tools/tempmail'),
        EMAIL_INBOX: (email) => P.url('/tools/tempmail-inbox', { email, mail: email, address: email, q: email }),
        SMS_GEN: NA('smsgen'),
        SMS_INBOX: NA('smsinbox'),
    },

    TOOLS: {
        CANVAS_CARD: T('/imagecreator/image'),
        CARBON: T('/tools/html2imgdirect'),
        CREATE_QR: (q) => `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${enc(q)}`,
        DBASE64: (q) => ({ local: 'dbase64', q }),
        EBASE64: (q) => ({ local: 'ebase64', q }),
        DBINARY: (q) => ({ local: 'dbinary', q }),
        EBINARY: (q) => ({ local: 'ebinary', q }),
        DNS_CHECKER: T('/tools/hostcheck'),
        EMOJIMIX: NA('emojimix'),
        FANCY: T('/tools/allstyles'),
        FANCY_V2: T('/tools/allstyles'),
        FREE_PROXY: NA('freeproxy'),
        IMG_ENHANCER: M('/ai/genigpt', 'Enhance this image: sharper, cleaner, higher quality, keep content identical'),
        IMG_UPSCALER: M('/ai/genigpt', 'Upscale this image to high resolution, keep content identical'),
        MAGIC_ERASER: M('/ai/genigpt', 'Remove the unwanted object from this image and fill the area naturally'),
        NOISE_REMOVER: NA('noiseremover'),
        OCR: M('/ai/aiapk', 'Extract all text visible in this image. Return only the text.'),
        QUOTE_GEN: T('/imagecreator/iqc'),
        READ_QR: NA('readqr'),
        REMINI: M('/ai/genigpt', 'Restore and enhance this photo in HD, sharper face and details'),
        REMOVE_BG: M('/ai/genigpt', 'Remove the background completely, keep only the main subject'),
        REMOVE_BG_V2: M('/ai/genigpt', 'Cut out the main subject on a plain white background'),
        SS_FULL: (u) => P.link('/ssweb/webss', u, { type: 'full', full: 'true' }),
        SS_PC: (u) => P.link('/ssweb/screenshotLayer', u, { device: 'desktop' }),
        SS_PHONE: (u) => P.link('/ssweb/webss', u, { device: 'phone' }),
        SS_TAB: (u) => P.link('/ssweb/webss', u, { device: 'tablet' }),
        TTP: T('/imagecreator/ttp'),
        VOCAL_REMOVER: NA('vocalremover'),
        VOCAL_REMOVER_V2: NA('vocalremover2'),
        WATERMARK_RM: M('/ai/genigpt', 'Remove any watermark or text overlay from this image and restore the area'),
        WEB2ZIP: L('/download/saveweb2zip'),
    },
};

const SEARCH_EXT = {
    BIBLE: (ref) => ai(`Quote this Bible verse (${ref}) in full with its reference. ${SKIP}`),
    BRAVE: T('/ai/chatbot', { search: 'true', web: 'true' }),
    IMAGES: T('/search/pinterest'),
    LYRICS2: T('/search/lyrics'),
    WAGROUP: T('/search/wagroup'),
    YTS_QUERY: T('/search/youtube'),
};

const FETCH = { WAGROUPLINK: NA('wagrouplink') };
const FANCYTEXT = {
    STYLES: T('/tools/allstyles'),
    APPLY: (text, index) => P.text('/tools/allstyles', text, { index }),
};
const LOGO = { EPHOTO: (imageUrl, name) => P.media('/ai/genigpt', imageUrl, `Apply the "${name}" video-logo style as a still image`) };

module.exports = {
    API, GIFTED, SEARCH_EXT, FETCH, FANCYTEXT, LOGO,
    EXTERNAL_EXTRA: {
        KEITH_SPORTS: 'https://prexzyapis.com',
        APTOIDE: 'https://android1.com',
    },
    TRANSLATE: (text, to) => P.text('/ai/gemini', `Translate to ${to}: ${text}. ${SKIP}`),
};
