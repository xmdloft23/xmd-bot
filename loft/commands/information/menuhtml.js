// commands/information/menuhtml.js
// LOFT HTML Menu - the whole command list as an app-style HTML screen (banner image, search box,
// category chips, tap a command to copy it). Built from the commands the bot has loaded, so it is
// always up to date.
//
//   .menuhtml            opens the menu the same way the Arcade opens (interactive sheet)
//   .menuhtml inline     sends the menu as a plain HTML card instead
//   aliases: .hmenu  .fullmenu  .appmenu
//
// Put this file in:  loft/commands/information/menuhtml.js   (loaded automatically by quantum/loft-bridge.js)
// Banner image: xmd/public/bot-image.jpg if it exists, otherwise config BOT_URL / config.bot.thumbnail.
'use strict';

const fs = require('fs');
const path = require('path');
const { AIRich, Toolkit, richSupported } = require('../../lib/airich');
const { sendHtml } = require('../../lib/htmlsend');
const { commands } = require('../../../xmd/commandHandler');

const SOURCE_URL = 'https://nixel.dev';
const THUMBNAIL_URL = 'https://raw.githubusercontent.com/xmdloft23/Bot-master/main/loft/tech.jpg';
const TRUSTED_SOURCES = ['nixel.dev'];
const MAX_HTML = 120 * 1024;      // above this the descriptions are dropped to keep the message small

const ICONS = {
    ai: '🤖', game: '🎮', general: '⚙️', owner: '👑', group: '👥', fun: '😂', tools: '🛠️', tool: '🛠️',
    download: '⬇️', downloader: '⬇️', search: '🔍', sticker: '🖼️', audio: '🎵', music: '🎵', video: '🎬',
    image: '🖼️', maker: '🎨', logo: '🎨', information: 'ℹ️', info: 'ℹ️', profile: '👤', settings: '🔧',
    system: '💻', anime: '🌸', sports: '⚽', stalk: '🕵️', text: '✍️', media: '📺', movie: '🎥', religion: '🕌',
    economy: '💰', other: '📦', utility: '🧰', converter: '🔄', news: '📰', education: '📚'
};

// ------------------------------------------------------------------ helpers
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function botName() {
    try { return (global.config && global.config.bot && global.config.bot.name) || require('../../../config').BOT || 'LOFT-XMD'; }
    catch (_) { return 'LOFT-XMD'; }
}

function timezone() {
    try { return require('../../../config').TZ || process.env.TZ || 'Africa/Dar_es_Salaam'; }
    catch (_) { return process.env.TZ || 'Africa/Dar_es_Salaam'; }
}

function greeting(tz) {
    let h = 12;
    try { h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date())) % 24; } catch (_) { /* keep 12 */ }
    if (h >= 5 && h < 12) return '🌅 Good Morning';
    if (h >= 12 && h < 18) return '☀️ Good Afternoon';
    if (h >= 18 && h < 22) return '🌆 Good Evening';
    return '🌙 Good Night';
}

// category -> [[name, description], ...] (commands flagged dontAddCommandList are hidden, like the normal menu)
function groupCommands(withDescriptions) {
    const grouped = new Map();
    const seen = new Set();
    for (const cmd of commands) {
        if (!cmd?.pattern || cmd.dontAddCommandList === true) continue;
        const cat = String(cmd.category || 'general').trim().toLowerCase();
        const key = cat + '|' + cmd.pattern;
        if (seen.has(key)) continue;
        seen.add(key);
        if (!grouped.has(cat)) grouped.set(cat, []);
        const desc = withDescriptions ? String(cmd.description || '').replace(/\s+/g, ' ').trim().slice(0, 56) : '';
        grouped.get(cat).push([String(cmd.pattern), desc]);
    }
    return [...grouped.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([k, c]) => ({ k, c: c.sort((a, b) => a[0].localeCompare(b[0])) }));
}

// ------------------------------------------------------------------ banner image (cached, shrunk, embedded in the HTML)
let imageCache = null; // { at, uri }

async function readImageBuffer() {
    // Use the owner's GitHub thumbnail first, then fall back to the local/config image.
    const axios = require('axios');
    try {
        const res = await axios.get(THUMBNAIL_URL, {
            responseType: 'arraybuffer',
            timeout: 10000,
            maxContentLength: 6 * 1024 * 1024
        });
        if (res.status >= 200 && res.status < 300 && res.data?.length) return Buffer.from(res.data);
    } catch (error) {
        console.error('[MENUHTML] GitHub thumbnail failed; trying configured image:', error?.message || error);
    }

    const local = path.join(__dirname, '..', '..', '..', 'xmd', 'public', 'bot-image.jpg');
    try { if (fs.existsSync(local)) return fs.readFileSync(local); } catch (_) {}

    let url = null;
    try {
        const urls = require('../../../config').BOT_URL;
        url = (Array.isArray(urls) ? urls : []).find((u) =>
            typeof u === 'string' && /^https?:/i.test(u.trim()) && /\\.(jpe?g|png|webp)(\\?|$)/i.test(u.trim())
        );
    } catch (_) {}
    if (!url) url = global.config?.bot?.thumbnail;
    if (!url || !/^https?:/i.test(url)) return null;

    const res = await axios.get(url.trim(), {
        responseType: 'arraybuffer',
        timeout: 8000,
        maxContentLength: 6 * 1024 * 1024
    });
    return Buffer.from(res.data);
}

async function shrink(buf) {
    // WhatsApp messages have a size limit, so the banner is resized to a small JPEG
    try {
        const sharp = require('sharp');
        for (const q of [60, 45, 32]) {
            const out = await sharp(buf).resize({ width: 520, withoutEnlargement: true }).jpeg({ quality: q }).toBuffer();
            if (out.length <= 60 * 1024) return out;
        }
    } catch (_) { /* sharp missing -> try jimp */ }
    try {
        const Jimp = require('jimp');
        const img = await Jimp.read(buf);
        img.resize(520, Jimp.AUTO).quality(50);
        const out = await img.getBufferAsync(Jimp.MIME_JPEG);
        if (out.length <= 80 * 1024) return out;
    } catch (_) { /* no jimp either */ }
    return buf.length <= 90 * 1024 ? buf : null;      // already small enough, otherwise no image
}

async function bannerUri() {
    if (imageCache && Date.now() - imageCache.at < (imageCache.uri ? 6 * 3600e3 : 5 * 60e3)) return imageCache.uri;
    let uri = null;
    try {
        const raw = await readImageBuffer();
        const small = raw && await shrink(raw);
        if (small) {
            const png = small[0] === 0x89 && small[1] === 0x50;
            uri = 'data:image/' + (png ? 'png' : 'jpeg') + ';base64,' + small.toString('base64');
        }
    } catch (e) {
        console.error('[MENUHTML] banner image skipped:', e?.message || e);
    }
    imageCache = { at: Date.now(), uri };
    return uri;
}

// ------------------------------------------------------------------ the HTML screen
const CSS = String.raw`*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;min-height:100vh;background:#050505;color:#f5f5f5;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif}
.app{min-height:100vh;max-width:760px;margin:0 auto;padding-bottom:28px}
.hero{position:relative;min-height:230px;display:flex;flex-direction:column;justify-content:flex-end;padding:34px 18px 18px;background:linear-gradient(135deg,#f5f5f5 0%,#777 34%,#050505 100%);background-size:cover;background-position:center;border-radius:0 0 22px 22px;overflow:hidden}
.hero::before{content:'';position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(180deg,rgba(11,20,26,.15) 0%,rgba(11,20,26,.9) 100%)}
.hero>*{position:relative}
.hi{font-size:13px;color:rgba(255,255,255,.85)}
.bn{font-size:27px;font-weight:800;letter-spacing:.5px;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.6)}
.sub{font-size:12px;color:rgba(255,255,255,.72);margin-top:4px}
.stats{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
.stats span{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.2);border-radius:20px;padding:6px 12px;font-size:12px}
.bar{position:sticky;top:0;z-index:5;background:rgba(11,20,26,.95);padding:12px 14px 8px}
#s{width:100%;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.07);color:#fff;font-size:14px;outline:none;-webkit-user-select:text;user-select:text}
#s:focus{border-color:#6c5ce7}
.tabs{display:flex;gap:8px;overflow-x:auto;padding:10px 0 4px;scrollbar-width:none}
.tabs::-webkit-scrollbar{display:none}
.chip{flex:none;font:inherit;font-size:13px;color:#e9edef;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:7px 12px;cursor:pointer}
.chip i{font-style:normal;opacity:.55;margin-left:6px;font-size:11px}
.chip.on{background:#f5f5f5;border-color:#f5f5f5;color:#050505}
.meta{padding:8px 18px 0;font-size:11px;color:rgba(255,255,255,.45)}
.sec{margin:16px 14px 4px;font-size:13px;font-weight:700;color:#a29bfe}
.sec i{font-style:normal;opacity:.5;font-weight:400;margin-left:6px}
.row{margin:6px 14px;padding:11px 13px;border-radius:12px;background:#111;border:1px solid #333;display:grid;grid-template-columns:1fr auto;gap:2px 10px;cursor:pointer;-webkit-user-select:none;user-select:none}
.row:active{background:#262626}\nhtml.ios .row{padding:8px 10px;margin:4px 10px;border-radius:8px;gap:1px 8px}\nhtml.android .row{padding:13px 15px;margin:7px 14px;border-radius:14px}
.rt{display:flex;align-items:center;gap:8px;min-width:0}
.rt b{font-size:14px;color:#fff;word-break:break-all}
.rt u{text-decoration:none;font-size:10px;color:#00d3a4;background:rgba(0,168,132,.15);border-radius:8px;padding:2px 7px;white-space:nowrap}
.row span{grid-column:1;font-size:12px;color:rgba(255,255,255,.55)}
.row em{grid-row:1/3;grid-column:2;font-style:normal;font-size:10px;letter-spacing:1px;color:rgba(255,255,255,.4);align-self:center}
.empty{padding:40px 18px;text-align:center;color:rgba(255,255,255,.5);font-size:13px}
.foot{text-align:center;font-size:11px;color:rgba(255,255,255,.35);padding:18px 0 4px}
#toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%) translateY(30px);opacity:0;background:#00a884;color:#fff;font-size:13px;padding:10px 16px;border-radius:22px;transition:all .25s;pointer-events:none;max-width:90%;text-align:center}
#toast.show{opacity:1;transform:translateX(-50%) translateY(0)}`;

// client side code (plain strings only - no template literals here)
const CLIENT_JS = String.raw`var $=function(i){return document.getElementById(i)};
var cur='all',q='',tt;
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function lab(k){return k.split(/[\s_-]+/).map(function(w){return w.charAt(0).toUpperCase()+w.slice(1)}).join(' ')}
function ic(k){return D.i[k]||'📂'}
function tabs(){
var h='<button class="chip'+(cur=='all'?' on':'')+'" data-k="all">✨ All<i>'+D.total+'</i></button>';
D.cats.forEach(function(c){h+='<button class="chip'+(cur==c.k?' on':'')+'" data-k="'+esc(c.k)+'">'+ic(c.k)+' '+esc(lab(c.k))+'<i>'+c.c.length+'</i></button>'});
$('tabs').innerHTML=h}
function row(c,cat,showCat){
return'<div class="row" data-c="'+esc(c[0])+'"><div class="rt"><b>'+esc(D.p+c[0])+'</b>'+(showCat?'<u>'+esc(lab(cat))+'</u>':'')+'</div>'+(c[1]?'<span>'+esc(c[1])+'</span>':'')+'<em>COPY</em></div>'}
function list(){
var out='',n=0,ql=q.toLowerCase();
D.cats.forEach(function(cat){
if(cur!='all'&&cur!=cat.k)return;
var rows=cat.c.filter(function(c){return !ql||c[0].toLowerCase().indexOf(ql)>-1||(c[1]||'').toLowerCase().indexOf(ql)>-1});
if(!rows.length)return;
n+=rows.length;
if(!ql&&cur=='all')out+='<div class="sec">'+ic(cat.k)+' '+esc(lab(cat.k))+'<i>'+rows.length+'</i></div>';
rows.forEach(function(c){out+=row(c,cat.k,!!ql&&cur=='all')})});
$('list').innerHTML=out||'<div class="empty">No command found for "'+esc(q)+'"</div>';
$('cnt').textContent=n+' command'+(n==1?'':'s')+(ql?' found':'')}
function toast(t){var e=$('toast');e.textContent=t;e.className='show';clearTimeout(tt);tt=setTimeout(function(){e.className=''},2400)}
function copy(t){
var ok=false;
try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t);ok=true}}catch(e){}
if(!ok){try{var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.appendChild(a);a.select();ok=document.execCommand('copy');document.body.removeChild(a)}catch(e){}}
toast(ok?'Copied '+t+' - paste it in the chat':'Type '+t+' in the chat')}
$('tabs').onclick=function(e){var b=e.target.closest('.chip');if(!b)return;cur=b.getAttribute('data-k');tabs();list()};
$('list').onclick=function(e){var r=e.target.closest('.row');if(r)copy(D.p+r.getAttribute('data-c'))};
$('s').oninput=function(){q=this.value.trim();list()};
tabs();list();`;

function buildHtml({ name, user, prefix, cats, total, image, tz }) {
    const now = new Date();
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }).format(now);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
    const data = JSON.stringify({ p: prefix, total, cats, i: ICONS }).replace(/</g, '\\u003c').replace(new RegExp('[\\u2028\\u2029]', 'g'), ' ');
    const heroStyle = image ? ' style="background-image:url(\'' + image + '\')"' : '';

    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(name) + ' Menu</title>' +
        '<style>' + CSS + '</style></head><body><div class="app">' +
        '<div class="hero"' + heroStyle + '>' +
        '<div class="hi">' + esc(greeting(tz)) + ', ' + esc(user) + '! 👋</div>' +
        '<div class="bn">' + esc(name) + '</div>' +
        '<div class="sub">Prefix [ ' + esc(prefix) + ' ] · ' + date + ' · ' + time + '</div>' +
        '<div class="stats"><span>⚙️ ' + total + ' commands</span><span>📂 ' + cats.length + ' categories</span></div>' +
        '</div>' +
        '<div class="bar"><input id="s" type="text" placeholder="🔍 Search commands..." autocomplete="off"><div class="tabs" id="tabs"></div></div>' +
        '<div class="meta" id="cnt"></div><div id="list"></div>' +
        '<div class="foot">Tap a command to copy it, then paste it in the chat</div>' +
        '<div id="toast"></div></div>' +
        '<script>var D=' + data + ';\n' + CLIENT_JS + '</script></body></html>';
}

// ------------------------------------------------------------------ sending
function attachScreen(msg, html) {
    const unified = msg?.message?.botForwardedMessage?.message?.richResponseMessage?.unifiedResponse;
    if (!unified || !unified.data) throw new Error('menuhtml: rich response has no unified data');

    const raw = typeof unified.data === 'string' ? Buffer.from(unified.data, 'base64') : Buffer.from(unified.data);
    const json = JSON.parse(raw.toString('utf8'));
    json.embedded_screens = [{
        title: 'Preview',
        content: [{
            __typename: 'FOAIDNixelButtonSheets',
            tabs: [{
                id: 'tab_0',
                tab_header: 'Menu',
                sections: [{
                    __typename: 'GenAIUnifiedResponseSection',
                    view_model: {
                        __typename: 'GenAISingleLayoutViewModel',
                        primitive: {
                            __typename: 'GenAIaeacdsnwHtmlPrimitive',
                            payload: html,
                            url: SOURCE_URL,
                            trusted_sources: TRUSTED_SOURCES
                        }
                    }
                }],
                step_entries: []
            }]
        }]
    }];
    unified.data = Buffer.from(Toolkit.stringifyEscaped(json));
    return msg;
}

async function sendSheet(ctx, html, intro) {
    const rich = new AIRich(ctx.core).addText(intro);
    const msg = attachScreen(await rich.build(ctx.id, { quoted: ctx._msg }), html);
    await ctx.core.relayMessage(msg.key.remoteJid, msg.message, { messageId: msg.key.id });
    // same follow-up edit that AIRich.send() does, so WhatsApp shows the screen instead of a download prompt
    await rich.sendEdit(ctx.id, msg.key.id, { msg: msg.message });
}

// ------------------------------------------------------------------ command
module.exports = {
    name: 'menuhtml',
    aliases: ['fullmenu', 'appmenu'],
    category: 'information',
    permissions: {
        coin: 0
    },
    description: '📜 Full HTML menu - banner, search and every command',
    usage: '.menuhtml',
    code: async (ctx) => {
        const prefix = ctx.used?.prefix || '.';
        if (!richSupported()) {
            return ctx.reply('📜 The HTML menu needs a WhatsApp library build that supports rich messages (AIRich).\nUse *' + prefix + 'menu* instead.');
        }

        const mode = String(ctx.text || '').trim().toLowerCase().split(/\s+/)[0] === 'inline' ? 'inline' : 'sheet';

        try {
            const name = botName();
            const tz = timezone();
            const user = ctx.sender?.pushName || ctx.sender?.name || 'User';
            const image = await bannerUri();

            let cats = groupCommands(false);
            const total = cats.reduce((n, c) => n + c.c.length, 0);
            if (!total) return ctx.reply('📜 No commands are loaded yet. Try again in a moment.');

            let html = buildHtml({ name, user, prefix, cats, total, image, tz });
            if (Buffer.byteLength(html) > MAX_HTML) {            // too big: keep names, drop the descriptions
                cats = groupCommands(false);
                html = buildHtml({ name, user, prefix, cats, total, image, tz });
            }

            if (mode === 'inline') {
                await sendHtml(ctx.core, ctx.id, html, { quoted: ctx._msg });
            } else {
                await sendSheet(ctx, html,
                    '> 📜 *' + name + ' Menu* - ' + total + ' commands in ' + cats.length + ' categories\n' +
                    '> Tap a command inside to copy it');
            }
        } catch (error) {
            console.error('[MENUHTML] Error:', error?.stack || error);
            await ctx.reply('❌ Could not open the HTML menu right now. Use *' + prefix + 'menu* instead.');
        }
    }
};
