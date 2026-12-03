// commands/group/cfollow.js
// Boost the followers of a WhatsApp channel with the Omegatech API (same API as .creact).
//
//   .cfollow <channel link> [count]
//   .cfollow https://whatsapp.com/channel/0029Vb785rSBlHpWSitPY61i 1000
//
// A link to a post of the channel also works (the post number is ignored). Count: 1 to 1,000,000.
// Owner only. Put this file in:  loft/commands/group/cfollow.js
//
// The follower "action" of the Omegatech API is not documented anywhere I could read, so it is a setting:
//   FOLLOW_ACTION   default "follow"                       (the value of  action=  in the request)
//   FOLLOW_API_URL  default https://api.omegatech.app/api/Fun/Rch
// If the API answers with an error, the reply shows exactly what was sent, so you can fix the action name.
'use strict';

const API = process.env.FOLLOW_API_URL || process.env.REACT_API_URL || 'https://api.omegatech.app/api/Fun/Rch';
const ACTION = process.env.FOLLOW_ACTION || 'follow';
const MAX_COUNT = 1000000;
const fmt = (n) => Number(n).toLocaleString('en-US');

module.exports = {
    name: 'cfollow',
    aliases: ['channelfollow', 'boostfollow', 'chfollow'],
    category: 'group',
    permissions: {
        owner: true,
        coin: 0
    },
    description: '👥 Boost the followers of a channel',
    usage: '.cfollow <channel link> [count]',
    code: async (ctx) => {
        const p = ctx.used?.prefix || '.';
        const text = String(ctx.text || '').trim();
        const m = /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)(?:\/\d+)?/i.exec(text);
        if (!m) {
            return ctx.reply(
                '👥 *Channel followers*\n\n' +
                p + 'cfollow https://whatsapp.com/channel/0029Vb... 1000\n\n' +
                'Send the channel link (Channel > ⋮ > Share > Copy link), then how many followers (1 to ' + fmt(MAX_COUNT) + ').'
            );
        }
        const link = 'https://whatsapp.com/channel/' + m[1];
        const nums = (text.replace(m[0], ' ').match(/\b\d{1,8}\b/g) || []).map(Number);
        const asked = nums.length ? nums[nums.length - 1] : 0;
        const count = asked > 0 ? Math.min(asked, MAX_COUNT) : 0;
        if (asked > MAX_COUNT) await ctx.reply('ℹ️ The maximum is ' + fmt(MAX_COUNT) + ', so I will ask for that.');

        const qs = new URLSearchParams({ action: ACTION, url: link });
        if (count) qs.set('count', String(count));
        await ctx.reply('👥 Asking for ' + (count ? fmt(count) + ' ' : '') + 'followers ...');

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 45000);
        let j = null, status = 0;
        try {
            const r = await fetch(API + '?' + qs.toString(), { signal: ctrl.signal, headers: { Accept: 'application/json' } });
            status = r.status;
            const t = await r.text();
            try { j = JSON.parse(t); } catch (e) { j = { message: t.slice(0, 160) }; }
        } catch (e) {
            return ctx.reply('❌ Could not reach the API (' + (e.name === 'AbortError' ? 'timed out' : e.message) + ').');
        } finally { clearTimeout(timer); }

        const d = (j && j.data) || {};
        if (j && j.success !== false && d.ok !== false && status >= 200 && status < 300) {
            return ctx.reply(
                '✅ *Followers queued*\n\n' +
                (d.message ? '📝 ' + d.message + '\n' : '') +
                '🔗 ' + link + '\n' +
                (count ? '🔢 Requested: ' + fmt(count) + '\n' : '') +
                (d.task_id ? '🆔 ' + d.task_id + '\n' : '') +
                (d.usage_today !== undefined ? '📊 Used today: ' + d.usage_today + (d.limit ? '/' + d.limit : '') + '\n' : '') +
                '\n_Queued: they arrive over time, not instantly._'
            );
        }
        const why = (d && d.message) || (j && (j.message || (typeof j.error === 'string' ? j.error : j.error && j.error.message))) || ('HTTP ' + status);
        return ctx.reply(
            '❌ The API refused: ' + String(why).slice(0, 200) + '\n\n' +
            '_Sent:_ action=' + ACTION + ', url=' + link + (count ? ', count=' + count : '') + '\n' +
            '_If the action name is wrong, set FOLLOW_ACTION to the right one._'
        );
    }
};
