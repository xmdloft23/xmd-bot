'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function jsFiles(root) {
  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) return jsFiles(full);
    return entry.isFile() && entry.name.endsWith('.js') ? [full] : [];
  });
}

test('quantum and LOFT command modules load without top-level errors', () => {
  const roots = ['quantum', path.join('loft', 'commands')];
  const failures = [];
  for (const root of roots) {
    for (const file of jsFiles(root)) {
      try { require(path.resolve(file)); }
      catch (error) { failures.push(file + ': ' + (error?.stack || error)); }
    }
  }
  assert.deepEqual(failures, [], failures.join('\n\n'));
});
