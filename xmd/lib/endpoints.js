'use strict';
// Every endpoint of the bot -> Prexzy APIs (https://docs.prexzyapis.com).
// The old call sites (XMD.API.*, XMD.GIFTED.*, XMD.SEARCH_EXT.* …) are kept so no command
// has to change, but each of them now builds a Prexzy URL.
const P = require('./prexzy');
const { unsupported: NA } = P;

const enc = encodeURIComponent;
// Use the parameter names documented by Prexzy instead of guessing/sending every alias.
const PARAM = {
    '/ai/gemini': 'prompt', '/ai/ch': 'prompt', '/ai/chatbot': 'prompt',
    '/ai/askgpt5': 'prompt', '/ai/aiw3': 'prompt', '/ai/olabiba': 'prompt',
    '/ai/mistral-large-4-1t-a52b': 'prompt', '/ai/qwen3-8-27b': 'prompt',
    '/ai/deepseek-v4-flash': 'prompt', '/ai/chatpro': 'prompt', '/ai/ai-seek': 'prompt',
    '/ai/genimage': 'prompt', '/imagecreator/mp4': 'text',
    '/search/youtube-v4': 'query', '/search/youtube': 'query',
    '/search/pinterest-v1': 'query', '/search/pinterest': 'query',
    '/search/soundcloud-v2': 'query', '/search/soundcloud': 'query',
    '/search/lyrics-v5': 'query', '/search/lyrics-v3': 'query',
    '/search/imdb': 'query', '/search/wagroup': 'query', '/search/tggroup': 'query',
    '/search/android1': 'query', '/search/applemusic': 'q', '/search/cuaca': 'query', '/search/misc-ringtone': 'query',
    '/search/unsplash-v2': 'query',
    '/search/applemusic': 'q', '/tools/allstyles': 'text', '/tools/obfhigh': 'code', '/tools/obfmedium': 'code',
    '/tools/hostcheck': 'domain', '/imagecreator/carbon-v4': 'code', '/imagecreator/ttp': 'text', '/imagecreator/qr-v5': 'text',
    '/stalk/igstalkV2': 'user', '/stalk/tiktok': 'username', '/stalk/github': 'username'
};
const T = (path, extra = {}) => (q) => P.url(path, { [PARAM[path] || 'query']: q, ...extra });
const L = (path, extra = {}) => (u) => P.url(path, { url: u, ...extra });
const M = (path, prompt, extra = {}) => (u) => P.url(path, { url: u, prompt, ...extra });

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
const VOICES = [
    'adult-female--1-american-english-truvoice', 'adult-female--2-american-english-truvoice',
    'adult-male--1-american-english-truvoice', 'adult-male--2-american-english-truvoice',
    'adult-male--3-american-english-truvoice', 'adult-male--4-american-english-truvoice',
    'adult-male--5-american-english-truvoice', 'adult-male--6-american-english-truvoice',
    'adult-male--7-american-english-truvoice', 'adult-male--8-american-english-truvoice',
    'female-whisper', 'male-whisper', 'mary', 'mary-for-telephone', 'mary-in-hall',
    'mary-in-space', 'mary-in-stadium', 'mike', 'mike-for-telephone', 'mike-in-hall',
    'mike-in-space', 'mike-in-stadium', 'robosoft-five', 'robosoft-four',
    'robosoft-one', 'robosoft-six', 'robosoft-three', 'robosoft-two', 'sam'
];
const tts = (q, voice) => {
    const raw = String(voice || '').toLowerCase().replace(/^tts-/, '').replace(/[^a-z0-9-]/g, '');
    const v = VOICES.includes(raw) ? raw : 'en';
    return P.text(v === 'en' ? '/tts/tts-en' : `/tts/tts-${v}`, q);
};

const API = {
    BASE: P.BASE,

    AI: {
        CHAT: T('/ai/gemini'),
        GEMINI: T('/ai/gemini'),
        GPT: T('/ai/ch'),
        TEXT2SPEECH: tts,
        FLUX: T('/ai/genimage'),
        TEXT2VIDEO: T('/imagecreator/mp4'),
        GEMINI_VISION: NA('image understanding'),
    },

    AI_TOOLS: {
        SPEECHWRITER: (q, length, type, tone) => ai(`Write a ${length || 'medium length'} ${type || 'speech'} in a ${tone || 'neutral'} tone about: ${q}. ${SKIP}`),
        MUSLIM: (q) => ai(`You are a knowledgeable, respectful Islamic assistant. Answer using the Quran and authentic hadith where possible: ${q}`),
        WORMGPT: T('/ai/chatbot'),
        BIBLE: (q) => ai(`Answer from the Bible with book, chapter and verse references: ${q}`),
        REMOVEBG: M('/ai/imgtoimg', 'Remove the background completely and keep the main subject on a transparent or plain white background'),
        TRANSCRIBE: L('/tools/youtube-transcript'),
        SHAZAM: L('/search/shazam'),
    },

    DOWNLOAD: {
        FACEBOOK: L('/download/facebook'),
        BK9_FACEBOOK: L('/download/facebookv2'),
        INSTADL: L('/download/igv2'),
        BK9_INSTAGRAM: L('/download/igv2'),
        BK9_INSTAGRAM2: L('/download/igstory'),
        MFIRE: L('/download/mediafire'),
        BK9_MEDIAFIRE: L('/download/mediafire'),
        PINDL2: L('/download/pinterestV2'),
        PINTEREST: L('/download/pinterestV2'),
        SOUNDCLOUD: L('/download/soundcloudv2'),
        SPOTIFY: L('/download/spotifyv2'),
        TWITTER: L('/download/aiov4'),
        BK9_TWITTER: L('/download/aiov4'),
        BK9_TWITTER2: L('/download/aiov4'),
        TIKTOKDL3: L('/download/tiktokv2'),
        BK9_TIKTOK: L('/download/tiktokv3'),
        BK9_TIKTOK2: L('/download/tiktokv4'),
        BK9_TIKTOK3: L('/download/tiktokv5'),
        BK9_LIKEE: L('/download/aiov4'),
        BK9_APK: T('/search/android1'),
        BK9_RINGTONE: T('/search/misc-ringtone'),
        HENTAIVID: NA('hentai'),
        // YouTube
        YTMP3: L('/download/ytmp3'),
        YTMP4: L('/download/ytmp4'),
        YTINFO: L('/download/ytinfo'),
        AIO: L('/download/aiov4'),
        DOUYIN: NA('Douyin downloader'),
        WEB2ZIP: L('/download/saveweb2zip'),
    },

    SEARCH: {
        GOOGLE: T('/ai/ai-seek'),
        SOUNDCLOUD: T('/search/soundcloud-v2'),
        APTOIDE: T('/search/android1'),
        TELESTICKER: NA('telesticker'),
        XVIDEOS: NA('xvideos'),
        YOUTUBE: T('/search/youtube-v4'),
        PINTEREST: T('/search/pinterest-v1'),
        TIKTOK: NA('TikTok search'),
        LYRICS: T('/search/lyrics-v5'),
        IMDB: T('/search/imdb'),
        WAGROUP: T('/search/wagroup'),
        TGGROUP: T('/search/tggroup'),
        APPLEMUSIC: T('/search/applemusic'),
        WEATHER: T('/search/cuaca'),
    },
    NSFW: { XVIDEOS_DL: NA('xvideos') },

    STALKER: {
        INSTAGRAM: T('/stalk/igstalkV2'),
        YOUTUBE: NA('YouTube stalker'),
        FF: NA('Free Fire stalker'),
        GITHUB_REPO: NA('GitHub repository search'),
        PINTEREST: T('/search/pinterest'),
        NPM: NA('npmstalk'),
        TIKTOK: T('/stalk/tiktok'),
        TWITTER: NA('twitterstalk'),
        WACHANNEL: NA('wachannelstalk'),
        COUNTRY: NA('country'),
    },

    TOOLS: {
        ENCRYPT: T('/tools/obfhigh'),
        ENCRYPT2: T('/tools/obfmedium'),
        LOCATION: NA('IP geolocation lookup'),
    },

    EFFECTS: {
        UGUU_UPLOAD: NA('file upload'),
        APPLY: (effect, imageUrl) => P.media('/ai/genigpt', imageUrl,
            `Apply a "${effect}" photo effect / scene to this picture while keeping the person recognisable`),
    },

    FUN: {
        INSPIROBOT: P.text('/ai/gemini', 'Give one short inspirational quote.'),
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
        TRAILER: (u) => P.url('/detail', { id: u }),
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
        GAME_EVENTS: (q) => P.url('/sports/football', { detail: q }),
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
        GPT4O: T('/ai/mistral-large-4-1t-a52b'),
        LETMEGPT: T('/ai/askgpt5'),
        POLLINATIONS: T('/ai/qwen3-8-27b'),
        TRANSCRIPT: L('/tools/youtube-transcript'),
    },

    DOWNLOAD: {
        APKDL: T('/search/android1'),
        DAILYMOTION: L('/download/aiov4'),
        DRAMADASH: NA('dramadash'),
        FACEBOOK: L('/download/facebook'),
        GITCLONE: NA('gitclone'),
        INSTADL: L('/download/igv2'),
        MEDIAFIRE: L('/download/mediafire'),
        SNACKDL: L('/download/aiov4'),
        TIKTOK_V1: L('/download/tiktokv2'),
        TIKTOK_V2: L('/download/tiktokv3'),
        TIKTOK_V3: L('/download/tiktokv4'),
        TIKTOK_V4: L('/download/tiktokv5'),
        TWITTER: L('/download/aiov4'),
    },

    EPHOTO: { URL: makerUrl },
    TEXTPRO: { URL: makerUrl },
    PHOTOFUNIA: { URL: (slug, params) => P.media('/ai/imgtoimg', new URLSearchParams(String(params || '')).get('image') || '', `Apply the "${slug}" photo effect`) },
    FUN: (endpoint) => P.text('/ai/gemini', `Give me one random "${endpoint}" (short). ${SKIP}`),

    ANIME: {
        NEKO: P.url('/random/cat'),
        WAIFU: P.url('/random/bluearchive'),
        KONACHAN: P.url('/random/bluearchive'),
        MEGUMIN: P.url('/random/bluearchive'),
        AWOO: P.url('/random/dog'),
        RANDOM: P.url('/anime/animekill-home'),
        QUOTES: ai(`Give one famous anime quote with the character and anime name. ${SKIP}`),
        LOLI: NA('loli'), MILF: NA('milf'), HWAIFU: NA('hwaifu'), HNEKO: NA('hneko'),
    },

    SEARCH: {
        LYRICS: T('/search/lyrics'),
        LYRICS_V2: T('/search/lyrics-v3'),
        SPOTIFY_LYRICS: T('/search/lyrics-v5'),
        SPOTIFY_PLAYLIST: T('/search/song-v2'),
        SOUNDCLOUD: T('/search/soundcloud-v2'),
        HEARTHIS: T('/search/soundcloud-v2'),
        SHAZAM: NA('shazam'),
        CHORD: (q) => ai(`Give the guitar chords and lyrics layout for the song: ${q}. ${SKIP}`),
        GOOGLE: T('/ai/ai-seek'),
        WIKIMEDIA: (t) => ai(`Give a short Wikipedia-style summary of: ${t}. ${SKIP}`),
        BIBLE: (v) => ai(`Quote this Bible verse (${v}) in full with its reference. ${SKIP}`),
        DEFINE: (t) => ai(`Define "${t}" briefly with an example. ${SKIP}`),
        DICTIONARY: (w) => ai(`Dictionary entry for "${w}": part of speech, meaning, synonyms, example. ${SKIP}`),
        WEATHER: T('/search/cuaca'),
        WATTPAD: (q) => ai(`Suggest 5 popular Wattpad-style stories about: ${q}. ${SKIP}`),
        PLAYSTORE: T('/search/android1'),
        HAPPYMOD: T('/search/android1'),
        APKMIRROR: T('/search/android1'),
        GOOGLE_IMAGE: T('/search/pinterest-v1'),
        UNSPLASH: T('/search/unsplash-v2'),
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
        GITHUB: (q) => P.url('/stalk/github', { username: q }),
        INSTAGRAM: T('/stalk/igstalkV2'),
        IP: NA('IP geolocation lookup'),
        NPM: NA('npmstalk'),
        TIKTOK: T('/stalk/tiktok'),
        TWITTER: NA('twitterstalk'),
        WACHANNEL: NA('wachannelstalk'),
    },

    TEMPGEN: {
        EMAIL_GEN: NA('temporary email generation'),
        EMAIL_INBOX: (email) => P.url('/tools/tempmail-inbox', { email }),
        SMS_GEN: NA('smsgen'),
        SMS_INBOX: NA('smsinbox'),
    },

    TOOLS: {
        CANVAS_CARD: (title, type, text) => P.url('/imagecreator/image', { title, type, text }),
        CARBON: T('/imagecreator/carbon-v4'),
        CREATE_QR: (q) => P.url('/imagecreator/qr-v5', { text: q }),
        DBASE64: (q) => ({ local: 'dbase64', q }),
        EBASE64: (q) => ({ local: 'ebase64', q }),
        DBINARY: (q) => ({ local: 'dbinary', q }),
        EBINARY: (q) => ({ local: 'ebinary', q }),
        DNS_CHECKER: T('/tools/hostcheck'),
        EMOJIMIX: NA('emojimix'),
        FANCY: T('/tools/allstyles'),
        FANCY_V2: T('/tools/allstyles'),
        FREE_PROXY: NA('freeproxy'),
        IMG_ENHANCER: M('/ai/imgtoimg', 'Enhance this image: sharper, cleaner, higher quality, keep content identical'),
        IMG_UPSCALER: M('/ai/imgtoimg', 'Upscale this image to high resolution, keep content identical'),
        MAGIC_ERASER: M('/ai/imgtoimg', 'Remove the unwanted object from this image and fill the area naturally'),
        NOISE_REMOVER: NA('noiseremover'),
        OCR: NA('OCR'),
        QUOTE_GEN: (q, author) => P.url('/imagecreator/quote-v1', { quote: q, text: q, author, name: author }),
        READ_QR: L('/imagecreator/qr-read'),
        REMINI: M('/ai/imgtoimg', 'Restore and enhance this photo in HD, sharper face and details'),
        REMOVE_BG: M('/ai/imgtoimg', 'Remove the background completely, keep only the main subject'),
        REMOVE_BG_V2: M('/ai/imgtoimg', 'Cut out the main subject on a plain white background'),
        SS_FULL: (u) => P.link('/ssweb/webss', u, { type: 'full', full: 'true' }),
        SS_PC: (u) => P.link('/ssweb/screenshotLayer', u, { device: 'desktop' }),
        SS_PHONE: (u) => P.link('/ssweb/webss', u, { device: 'phone' }),
        SS_TAB: (u) => P.link('/ssweb/webss', u, { device: 'tablet' }),
        TTP: T('/imagecreator/ttp'),
        VOCAL_REMOVER: NA('vocalremover'),
        VOCAL_REMOVER_V2: NA('vocalremover2'),
        WATERMARK_RM: M('/ai/imgtoimg', 'Remove any watermark or text overlay from this image and restore the area'),
        WEB2ZIP: L('/download/saveweb2zip'),
    },
};

const SEARCH_EXT = {
    BIBLE: (ref) => ai(`Quote this Bible verse (${ref}) in full with its reference. ${SKIP}`),
    BRAVE: T('/ai/ai-seek'),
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
const LOGO = { EPHOTO: (imageUrl, name) => P.media('/ai/imgtoimg', imageUrl, `Apply the "${name}" video-logo style as a still image`) };

module.exports = {
    API, GIFTED, SEARCH_EXT, FETCH, FANCYTEXT, LOGO,
    EXTERNAL_EXTRA: {
        KEITH_SPORTS: 'https://prexzyapis.com',
        APTOIDE: 'https://android1.com',
    },
    TRANSLATE: (text, to) => P.text('/ai/gemini', `Translate to ${to}: ${text}. ${SKIP}`),
};
