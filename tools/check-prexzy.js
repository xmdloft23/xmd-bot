#!/usr/bin/env node
'use strict';
// Tests every Prexzy endpoint the bot uses and prints what each one answers.
//   node tools/check-prexzy.js          -> summary
//   node tools/check-prexzy.js --shape  -> also print the first 300 chars of every answer
// Run it on the machine where the bot runs (needs internet).
const axios = require('axios');
const XMD = require('../xmd/xmd');
const P = XMD.PREXZY;
const IMG = 'https://files.catbox.moe/jn4mzk.jpg', YT = 'https://youtu.be/dQw4w9WgXcQ';
const tests = {
  'ai gemini': XMD.API.AI.GEMINI('say hi'), 'ai mistral': XMD.GIFTED.AI.GPT4O('say hi'), 'ai qwen': XMD.GIFTED.AI.POLLINATIONS('say hi'),
  'ai askgpt5': XMD.GIFTED.AI.LETMEGPT('say hi'), 'ai ch': XMD.API.AI.GPT('say hi'), 'ai chatbot': XMD.API.AI_TOOLS.WORMGPT('say hi'),
  'tts': XMD.API.AI.TEXT2SPEECH('hello world'), 'flux': XMD.API.AI.FLUX('a red car'),
  'ytmp3': XMD.API.DOWNLOAD.YTMP3(YT), 'ytmp4': XMD.API.DOWNLOAD.YTMP4(YT), 'aio': XMD.API.DOWNLOAD.AIO(YT),
  'tiktok': XMD.API.DOWNLOAD.TIKTOKDL3('https://www.tiktok.com/@scout2015/video/6718335390845095173'),
  'instagram': XMD.API.DOWNLOAD.INSTADL('https://www.instagram.com/reel/C0000000000/'), 'facebook': XMD.API.DOWNLOAD.FACEBOOK('https://www.facebook.com/watch?v=1'),
  'search youtube': XMD.API.SEARCH.YOUTUBE('burna boy'), 'search pinterest': XMD.API.SEARCH.PINTEREST('cats'), 'search lyrics': XMD.API.SEARCH.LYRICS('shape of you'),
  'search imdb': XMD.API.SEARCH.IMDB('avatar'), 'search soundcloud': XMD.API.SEARCH.SOUNDCLOUD('burna'), 'search android1': XMD.API.SEARCH.APTOIDE('minecraft'),
  'weather': XMD.GIFTED.SEARCH.WEATHER('Dar es Salaam'), 'igstalk': XMD.API.STALKER.INSTAGRAM('instagram'), 'ytstalk': XMD.API.STALKER.YOUTUBE('@mrbeast'),
  'github repos': XMD.API.STALKER.GITHUB_REPO('baileys'), 'github users': XMD.GIFTED.STALK.GITHUB('torvalds'), 'geoip': XMD.GIFTED.STALK.IP('8.8.8.8'),
  'anime random': XMD.GIFTED.ANIME.RANDOM, 'anime search': P.text('/anime/animekill-search', 'naruto'), 'manga search': P.text('/anime/manga-search', 'one piece'),
  'neko': XMD.GIFTED.ANIME.NEKO, 'text maker': XMD.GIFTED.EPHOTO.URL('neonGlitch', 'text=LOFT'), 'ttp': XMD.GIFTED.TOOLS.TTP('LOFT'),
  'screenshot': XMD.GIFTED.TOOLS.SS_FULL('https://example.com'), 'tempmail': XMD.GIFTED.TEMPGEN.EMAIL_GEN(), 'allstyles': XMD.FANCYTEXT.STYLES('hello'),
  'shorten spoo.me': XMD.API.SHORTENER.TINYURL('https://example.com'), 'shorten tinu.be': XMD.API.SHORTENER.TINUBE('https://example.com'),
  'sports football': XMD.GIFTED.SPORTS.FOOTBALL_LIVE, 'sports goal': XMD.GIFTED.SPORTS.FOOTBALL_LIVE2, 'sports basketball': XMD.GIFTED.SPORTS.BASKETBALL_LIVE,
  'movie tmdb': XMD.API.MOVIE.SEARCH('avatar'), 'movie home': XMD.API.MOVIE.LATEST,
  'image edit (genigpt)': XMD.GIFTED.TOOLS.REMOVE_BG(IMG), 'vision (aiapk)': XMD.API.AI.GEMINI_VISION(IMG, 'describe'),
};
(async () => {
  let ok = 0, bad = 0;
  for (const [name, url] of Object.entries(tests)) {
    const t0 = Date.now();
    try {
      const r = await axios.get(url, { timeout: 40000, responseType: 'arraybuffer', validateStatus: () => true });
      const ct = String(r.headers['content-type'] || '').split(';')[0];
      const body = Buffer.from(r.data).toString('utf8');
      const media = /^(image|audio|video)\//.test(ct);
      let verdict = 'OK', note = media ? `${ct} ${r.data.byteLength} bytes` : '';
      if (!media) {
        let j; try { j = P.normalize(JSON.parse(body)); } catch { j = null; }
        if (!j) { verdict = 'ODD'; note = body.slice(0, 80).replace(/\s+/g, ' '); }
        else if (j.success === false || r.status >= 400) { verdict = 'FAIL'; note = `${r.status} ${j.message || ''}`.slice(0, 100); }
        else note = process.argv.includes('--shape') ? JSON.stringify(j.result ?? j.data).slice(0, 300) : Object.keys(j.result && typeof j.result === 'object' ? j.result : { text: 1 }).slice(0, 8).join(',');
      }
      verdict === 'OK' ? ok++ : bad++;
      console.log(`${verdict.padEnd(5)} ${String(Date.now() - t0).padStart(5)}ms  ${name.padEnd(22)} ${note}`);
    } catch (e) { bad++; console.log(`DEAD  ${name.padEnd(22)} ${e.message}`); }
  }
  console.log(`\n${ok} ok, ${bad} need a look. FAIL with "param" in the message = the parameter name differs: tell me and I will fix the builder in xmd/lib/endpoints.js`);
})();
