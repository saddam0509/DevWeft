// Stale lazy chunk after an update gets a reload prompt, not a dead "Try again".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStaleChunkError } from '../src/failure.ts';

test('isStaleChunkError recognises missing lazy chunks in Chromium, Safari and Firefox', () => {
  assert.equal(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: http://127.0.0.1:1/assets/router-page-x.js')), true);
  assert.equal(isStaleChunkError(new TypeError('Importing a module script failed.')), true);
  assert.equal(isStaleChunkError(new TypeError('error loading dynamically imported module: http://x/a.js')), true);
  assert.equal(isStaleChunkError(new Error('Cannot read properties of undefined')), false);
});
