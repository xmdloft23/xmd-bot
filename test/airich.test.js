'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');

test('LOFT BAILEY exposes AIRich and its helper toolkit', () => {
  const rich = require('../loft/lib/airich');
  assert.equal(typeof rich.AIRich, 'function');
  assert.equal(typeof rich.Toolkit, 'function');
  assert.equal(typeof rich.richSupported, 'function');
  assert.ok(rich.Button);
  assert.ok(rich.Carousel);
  assert.equal(rich.richSupported(), true);
});
