// Free-model router signals (task 3.9). Pure, fixture-driven, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSignals, normaliseModelName, type SignalsSnapshot } from './signals.ts';

const snapshot: SignalsSnapshot = {
  date: '2026-12-24',
  sources: [],
  models: {
    'gpt-oss-120b': { accuracy: 0.8, popularity: 0.9 },
    'llama-3.3-70b-instruct-fp8-fast': { accuracy: 0.6 },
    'glm-5.3': { popularity: 1.5 },
    'clamped-low': { accuracy: -0.5, popularity: -2 },
    'clamped-high': { accuracy: 2, popularity: 3 },
  },
};

test('normaliseModelName: openai/gpt-oss-120b:free -> gpt-oss-120b', () => {
  assert.equal(normaliseModelName('openai/gpt-oss-120b:free'), 'gpt-oss-120b');
});

test('normaliseModelName: drops provider prefix before last /', () => {
  assert.equal(
    normaliseModelName('@cf/meta/llama-3.3-70b-instruct-fp8-fast'),
    'llama-3.3-70b-instruct-fp8-fast'
  );
});

test('normaliseModelName: drops trailing date tag -20261101', () => {
  assert.equal(normaliseModelName('z-ai/glm-5.3-20261101'), 'glm-5.3');
});

test('normaliseModelName: drops -2026-05-01, -latest, -preview and collapses _ to -', () => {
  assert.equal(normaliseModelName('foo/bar-2026-05-01'), 'bar');
  assert.equal(normaliseModelName('foo/bar-latest'), 'bar');
  assert.equal(normaliseModelName('foo/bar-preview'), 'bar');
  assert.equal(normaliseModelName('foo/bar_baz'), 'bar-baz');
});

test('loadSignals hit: returns clamped accuracy/popularity', () => {
  const lookup = loadSignals(snapshot);
  const hit = lookup('openai/gpt-oss-120b:free');
  assert.deepEqual(hit, { accuracy: 0.8, popularity: 0.9 });
});

test('loadSignals: clamps to 0..1', () => {
  const lookup = loadSignals(snapshot);
  assert.deepEqual(lookup('clamped-low'), { accuracy: 0, popularity: 0 });
  assert.deepEqual(lookup('clamped-high'), { accuracy: 1, popularity: 1 });
  // popularity clamped down from 1.5 but accuracy present
  assert.deepEqual(lookup('glm-5.3'), { accuracy: null, popularity: 1 });
});

test('loadSignals: missing model -> nulls', () => {
  const lookup = loadSignals(snapshot);
  assert.deepEqual(lookup('no-such-model'), { accuracy: null, popularity: null });
  assert.deepEqual(lookup(''), { accuracy: null, popularity: null });
});
