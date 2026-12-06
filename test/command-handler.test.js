'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { loft, commands } = require('../xmd/commandHandler');

test('command registry normalizes patterns and aliases', () => {
  const before = commands.length;
  loft({ pattern: '  TestCommand  ', aliases: ['  TEST-ALIAS  '] }, async () => {});
  const registered = commands[before];
  assert.equal(registered.pattern, 'testcommand');
  assert.deepEqual(registered.aliases, ['test-alias']);
});
