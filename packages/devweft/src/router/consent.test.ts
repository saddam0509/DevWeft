// Tests for router/consent.ts — OpenSpec change free-model-router task 3.7.
// node:test + node:assert/strict, pure fixtures, no network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consentNeeded, termsDigest, consentValid, consentReasons } from './consent.ts';
import type { RouterSource, ConsentRecord } from './types.ts';

function source(overrides: Partial<RouterSource> = {}): RouterSource {
  return {
    id: 'groq',
    label: 'Groq',
    tier: 'builtin',
    auth: 'bearer-key',
    baseUrl: 'https://api.groq.com',
    chatPath: '/chat/completions',
    modelsPath: '/models',
    signupUrl: null,
    keyUrl: null,
    limits: { rpm: 30, note: '30 rpm', verifiedOn: null },
    dataUse: 'no-training',
    restrictions: [],
    defaultEnabled: true,
    terms: 'Groq terms of service',
    docsUrl: 'https://groq.com/docs',
    ...overrides,
  };
}

test('kilo-like source (may-train) needs consent; groq-like (no-training, no restrictions) does not', () => {
  const kilo = source({ id: 'kilo', dataUse: 'may-train', tier: 'builtin', restrictions: [] });
  assert.equal(consentNeeded(kilo), true);
  const groq = source();
  assert.equal(consentNeeded(groq), false);
});

test('restrictions non-empty needs consent even with no-training', () => {
  const s = source({ dataUse: 'no-training', restrictions: ['adult-only'] });
  assert.equal(consentNeeded(s), true);
});

test('low-trust tier needs consent', () => {
  const s = source({ dataUse: 'no-training', restrictions: [], tier: 'low-trust' });
  assert.equal(consentNeeded(s), true);
});

test('source.warning present needs consent', () => {
  const s = source({ dataUse: 'no-training', restrictions: [], tier: 'builtin', warning: 'Opt-in upstream gateway' });
  assert.equal(consentNeeded(s), true);
});

test('no-training, no restrictions, builtin tier, no warning does not need consent', () => {
  const s = source({ dataUse: 'no-training', restrictions: [], tier: 'builtin' });
  assert.equal(consentNeeded(s), false);
});

test('logged data use needs consent', () => {
  const s = source({ dataUse: 'logged', restrictions: [], tier: 'builtin' });
  assert.equal(consentNeeded(s), true);
});

test('terms digest is sha256 hex and changes when terms text changes', () => {
  const a = source({ terms: 'Terms version one' });
  const b = source({ terms: 'Terms version two' });
  const da = termsDigest(a);
  const db = termsDigest(b);
  assert.equal(/^[0-9a-f]{64}$/.test(da), true);
  assert.notEqual(da, db, 'changing terms text must change the digest');
});

test('terms digest sorts restrictions and includes id/dataUse/warning', () => {
  const a = source({ id: 'x', restrictions: ['non-commercial', 'adult-only'] });
  const b = source({ id: 'x', restrictions: ['adult-only', 'non-commercial'] });
  assert.equal(termsDigest(a), termsDigest(b), 'restriction order must not affect digest');

  const c = source({ id: 'x', restrictions: [], warning: '' });
  const d = source({ id: 'x', restrictions: [], warning: 'a warning' });
  assert.notEqual(termsDigest(c), termsDigest(d), 'warning must affect digest');
});

test('consentValid: not needed → true even with no record', () => {
  const groq = source();
  assert.equal(consentValid(null, groq), true);
  assert.equal(consentValid({ sourceId: 'other', acceptedAt: '2026', termsDigest: 'abc' }, groq), true);
});

test('consentValid: needed with null record → false', () => {
  const kilo = source({ id: 'kilo', dataUse: 'may-train' });
  assert.equal(consentValid(null, kilo), false);
});

test('consentValid: record matches id and digest → true', () => {
  const kilo = source({ id: 'kilo', dataUse: 'may-train' });
  const record: ConsentRecord = { sourceId: 'kilo', acceptedAt: '2026-12-24T00:00:00Z', termsDigest: termsDigest(kilo) };
  assert.equal(consentValid(record, kilo), true);
});

test('consentValid: wrong id or wrong digest → false', () => {
  const kilo = source({ id: 'kilo', dataUse: 'may-train' });
  const record: ConsentRecord = { sourceId: 'kilo', acceptedAt: '2026', termsDigest: termsDigest(kilo) };
  assert.equal(consentValid({ ...record, sourceId: 'other' }, kilo), false);
  assert.equal(consentValid({ ...record, termsDigest: 'deadbeef' }, kilo), false);
});

test('consentValid: terms change invalidates a record', () => {
  const v1 = source({ id: 'kilo', dataUse: 'may-train', terms: 'Kilo terms v1' });
  const v2 = source({ id: 'kilo', dataUse: 'may-train', terms: 'Kilo terms v2' });
  const record: ConsentRecord = { sourceId: 'kilo', acceptedAt: '2026', termsDigest: termsDigest(v1) };
  assert.equal(consentValid(record, v1), true);
  assert.equal(consentValid(record, v2), false, 'changed terms must invalidate consent');
});

test('consentReasons wording: kilo may-train', () => {
  const kilo = source({ id: 'kilo', dataUse: 'may-train', restrictions: [], tier: 'builtin' });
  assert.equal(consentReasons(kilo)[0], 'May train on your prompts');
});

test('consentReasons: adult-only, no-eea-uk-ch, non-commercial, evaluation-only', () => {
  const s = source({
    dataUse: 'no-training',
    restrictions: ['adult-only', 'no-eea-uk-ch', 'non-commercial', 'evaluation-only'],
    tier: 'builtin',
  });
  // restrictions are sorted alphabetically in reasons output
  assert.deepEqual(consentReasons(s), [
    'Adults only',
    'Evaluation only',
    'Not for EU, UK or Switzerland',
    'Not for commercial use',
  ]);
});

test('consentReasons: logged, low-trust, warning', () => {
  const s = source({
    dataUse: 'logged',
    restrictions: [],
    tier: 'low-trust',
    warning: 'Opt-in upstream gateway',
  });
  const reasons = consentReasons(s);
  assert.ok(reasons.includes('Logged by the provider'));
  assert.ok(reasons.includes('Low-trust source'));
  assert.ok(reasons.includes('Opt-in upstream gateway'));
});

test('consentReasons: groq-like source returns empty', () => {
  const groq = source();
  assert.deepEqual(consentReasons(groq), []);
});
