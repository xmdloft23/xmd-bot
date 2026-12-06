'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ignored = new Set(['.git', 'node_modules', 'session', 'database', 'subbots_sessions', 'subbots_chatdata']);
const roots = ['.', 'quantum', 'loft', 'xmd', 'tools'];
const found = new Set();

function walk(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return; }
  for (const entry of entries) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.isFile() && entry.name.endsWith('.js')) found.add(full);
  }
}

// Walk the project once; roots are kept explicit for readability in CI logs.
walk('.');
let failed = 0;
for (const file of [...found].sort()) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed++;
    process.stderr.write(`\n[SYNTAX ERROR] ${file}\n${result.stderr || result.stdout}\n`);
  }
}
if (failed) {
  process.stderr.write(`\n${failed} JavaScript file(s) failed syntax validation.\n`);
  process.exit(1);
}
process.stdout.write(`Syntax check passed for ${found.size} JavaScript file(s).\n`);
