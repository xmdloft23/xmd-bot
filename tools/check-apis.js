#!/usr/bin/env node
'use strict';
// Tests every API endpoint used by the bot and writes a report.
//
//   node tools/check-apis.js              -> test everything, print a summary
//   node tools/check-apis.js --json       -> also print the full result as JSON
//   node tools/check-apis.js --list       -> only list the endpoints found (sends no request)
//   node tools/check-apis.js --host siputzx   -> only hosts containing "siputzx"
//
// Run it on the machine/panel where the bot runs (it needs normal internet access).
// Writes api-report.md and api-report.json in the project root.
//
// How to read it:
//   OK      the endpoint answered with HTTP 200 and a good looking body
//   ERROR   the host answered but refused the sample request (often just because the sample
//           values are fake: 400/401/404/422...). The host is alive; check it with a real command.
//   DEAD    no answer at all (DNS failure, connection refused, timeout) -> remove / replace it.

const fs = require('fs');
const path = require('path');

const ROOT = process.env.CHECK_ROOT || path.join(__dirname, '..');
const TIMEOUT = 15000;
const CONCURRENCY = 8;
const SCAN_DIRS = ['quantum', 'loft', 'xmd'];

// hosts that are web pages / media files, not APIs
const SKIP_HOST = /(^|\.)(github\.com|githubusercontent\.com|whatsapp\.com|wa\.me|youtube\.com|youtu\.be|ytimg\.com|example\.com|w3\.org|npmjs\.com|x\.com|twitter\.com|instagram\.com|tiktok\.com|catbox\.moe|telegra\.ph|imgur\.com|uguu\.se|photofunia\.com|textpro\.me|ephoto360\.com|google\.com|schemas\.xmlsoap\.org|googleapis\.com|supabase\.co|telegram\.org)$/i;

const args = process.argv.slice(2);
const onlyHost = args.includes('--host') ? String(args[args.indexOf('--host') + 1] || '').toLowerCase() : '';

function walk(dir) {
    const out = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.name === 'node_modules') continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) out.push(...walk(p));
        else if (e.name.endsWith('.js')) out.push(p);
    }
    return out;
}

function sample(before) {
    return /(url|link|video|image)=$/i.test(before) ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' : 'test';
}

function collect() {
    const found = new Map(); // key host+path -> { url, files:Set }
    const re = /(["'`])(https?:\/\/[^"'`\s]+?)\1/g;
    for (const d of SCAN_DIRS) {
        const dir = path.join(ROOT, d);
        if (!fs.existsSync(dir)) continue;
        for (const file of walk(dir)) {
            const src = fs.readFileSync(file, 'utf8');
            let m;
            while ((m = re.exec(src))) {
                let raw = m[2];
                // fill ${...} placeholders
                raw = raw.replace(/\$\{[^}]*\}/g, (ph, off) => sample(raw.slice(0, off)));
                let u;
                try { u = new URL(raw); } catch { continue; }
                if (!u.hostname.includes('.') || SKIP_HOST.test(u.hostname)) continue;
                if (/\.(jpe?g|png|gif|webp|mp4|mp3|apk|ico)$/i.test(u.pathname)) continue;
                if (onlyHost && !u.hostname.toLowerCase().includes(onlyHost)) continue;
                if (u.pathname === '/' && !u.search) continue; // bare site links
                const key = u.hostname + u.pathname;
                if (!found.has(key)) found.set(key, { url: u.toString(), host: u.hostname, files: new Set() });
                found.get(key).files.add(path.relative(ROOT, file));
            }
        }
    }
    // endpoints built through ctx.api.createUrl("<name>", "/path", {...}) in the ported LOFT commands
    try {
        const apiSrc = fs.readFileSync(path.join(ROOT, 'loft', 'lib', 'api.js'), 'utf8');
        const bases = {};
        for (const m of apiSrc.matchAll(/(\w+)\s*:\s*\{\s*baseURL\s*:\s*["']([^"']+)["']/g)) bases[m[1]] = m[2];
        for (const file of walk(path.join(ROOT, 'loft', 'commands'))) {
            const src = fs.readFileSync(file, 'utf8');
            for (const m of src.matchAll(/createUrl\(\s*["'](\w+)["']\s*,\s*["']([^"']+)["']/g)) {
                if (!bases[m[1]]) continue;
                let u;
                try { u = new URL(m[2] + '?q=test&text=test&teks=test&prompt=test', bases[m[1]]); } catch { continue; }
                if (onlyHost && !u.hostname.toLowerCase().includes(onlyHost)) continue;
                const key = u.hostname + u.pathname;
                if (!found.has(key)) found.set(key, { url: u.toString(), host: u.hostname, files: new Set() });
                found.get(key).files.add(path.relative(ROOT, file));
            }
        }
    } catch { /* optional */ }
    return [...found.values()];
}

async function probe(item) {
    const t0 = Date.now();
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT);
    try {
        const res = await fetch(item.url, {
            signal: ctl.signal,
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LOFT-XMD api-check)', Accept: 'application/json,*/*' },
            redirect: 'follow'
        });
        const text = await res.text();
        let body = null;
        try { body = JSON.parse(text); } catch { /* not json */ }
        const failedFlag = body && typeof body === 'object' && (body.success === false || body.status === false);
        let state = 'OK';
        let note = '';
        if (!res.ok) { state = 'ERROR'; note = 'HTTP ' + res.status; }
        else if (failedFlag) { state = 'ERROR'; note = 'api says failure: ' + String(body.message || body.error || '').slice(0, 60); }
        else if (/<!doctype html|<html/i.test(text.slice(0, 200))) { state = 'ERROR'; note = 'returned a web page, not data'; }
        return { ...item, files: [...item.files], state, status: res.status, ms: Date.now() - t0, note };
    } catch (e) {
        const why = e.name === 'AbortError' ? 'timeout' : (e.cause && (e.cause.code || e.cause.message)) || e.message;
        return { ...item, files: [...item.files], state: 'DEAD', status: 0, ms: Date.now() - t0, note: String(why).slice(0, 80) };
    } finally {
        clearTimeout(timer);
    }
}

async function runPool(items, worker) {
    const results = [];
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
        while (i < items.length) {
            const idx = i++;
            const r = await worker(items[idx]);
            results[idx] = r;
            process.stdout.write(r.state === 'OK' ? '.' : r.state === 'ERROR' ? 'e' : 'X');
        }
    }));
    return results;
}

(async () => {
    const items = collect();
    if (args.includes('--list')) {
        items.forEach(i => console.log(i.url));
        console.log(`\n${items.length} endpoints found.`);
        return;
    }
    console.log(`Testing ${items.length} endpoints (timeout ${TIMEOUT / 1000}s each)...\n`);
    const results = await runPool(items, probe);
    console.log('\n');

    const byHost = new Map();
    for (const r of results) {
        if (!byHost.has(r.host)) byHost.set(r.host, []);
        byHost.get(r.host).push(r);
    }

    const lines = [];
    lines.push('# API report', '', `Generated: ${new Date().toISOString()}`, '', '| Host | Endpoints | OK | Error | Dead | Verdict |', '|---|---:|---:|---:|---:|---|');
    for (const [host, list] of [...byHost].sort((a, b) => b[1].length - a[1].length)) {
        const ok = list.filter(x => x.state === 'OK').length;
        const err = list.filter(x => x.state === 'ERROR').length;
        const dead = list.filter(x => x.state === 'DEAD').length;
        const verdict = dead === list.length ? 'DEAD host - remove' : ok === 0 ? 'alive but nothing works with sample values - test by hand' : 'usable';
        lines.push(`| ${host} | ${list.length} | ${ok} | ${err} | ${dead} | ${verdict} |`);
    }
    lines.push('', '## Working endpoints', '');
    results.filter(r => r.state === 'OK').sort((a, b) => a.ms - b.ms).forEach(r => lines.push(`- ✅ ${r.host}${new URL(r.url).pathname} (${r.ms}ms) — ${r.files.join(', ')}`));
    lines.push('', '## Host answered but refused the sample request', '');
    results.filter(r => r.state === 'ERROR').forEach(r => lines.push(`- ⚠️ ${r.host}${new URL(r.url).pathname} — ${r.note} — ${r.files.join(', ')}`));
    lines.push('', '## Dead (no answer)', '');
    results.filter(r => r.state === 'DEAD').forEach(r => lines.push(`- ❌ ${r.host}${new URL(r.url).pathname} — ${r.note} — ${r.files.join(', ')}`));

    fs.writeFileSync(path.join(ROOT, 'api-report.md'), lines.join('\n') + '\n');
    fs.writeFileSync(path.join(ROOT, 'api-report.json'), JSON.stringify(results, null, 2));

    const c = (s) => results.filter(r => r.state === s).length;
    console.log(`OK: ${c('OK')}   ERROR (host alive): ${c('ERROR')}   DEAD: ${c('DEAD')}   total: ${results.length}`);
    console.log('\nPer host:');
    for (const [host, list] of byHost) {
        console.log(`  ${host.padEnd(34)} ${list.filter(x => x.state === 'OK').length}/${list.length} ok` + (list.every(x => x.state === 'DEAD') ? '   <-- DEAD' : ''));
    }
    console.log('\nFull report written to api-report.md and api-report.json');
    if (args.includes('--json')) console.log(JSON.stringify(results, null, 2));
})();
