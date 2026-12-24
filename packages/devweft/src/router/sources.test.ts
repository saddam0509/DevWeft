import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROUTER_SOURCES, routerSource } from './sources.ts';

const EXPECTED_ORDER = [
  'kilo', 'openrouter', 'gemini', 'groq', 'nvidia', 'cloudflare', 'zai',
  'sambanova', 'cohere', 'mistral', 'omniroute', 'freellmapi', 'dsh',
  'ollama', 'lmstudio', 'llm7', 'pollinations',
];

const LOCAL_TIER = 'local';
const UPSTREAM_TIER = 'upstream';

test('ROUTER_SOURCES ids are unique and kebab-case', () => {
  const ids = ROUTER_SOURCES.map((s) => s.id);
  assert.strictEqual(new Set(ids).size, ids.length, 'duplicate source ids');
  for (const id of ids) {
    assert.match(id, /^[a-z][a-z0-9-]*$/, `id ${id} is not kebab-case`);
  }
});

test('ROUTER_SOURCES order matches the catalogue order (tie-break order)', () => {
  const ids = ROUTER_SOURCES.map((s) => s.id);
  assert.deepStrictEqual(ids, EXPECTED_ORDER);
});

test('every non-local/non-upstream baseUrl starts with https://', () => {
  for (const s of ROUTER_SOURCES) {
    if (s.tier !== LOCAL_TIER && s.tier !== UPSTREAM_TIER) {
      assert.match(s.baseUrl, /^https:\/\//, `${s.id} baseUrl is not https: ${s.baseUrl}`);
    }
  }
});

test('local and upstream baseUrls use http://127.0.0.1:', () => {
  for (const s of ROUTER_SOURCES) {
    if (s.tier === LOCAL_TIER || s.tier === UPSTREAM_TIER) {
      assert.match(s.baseUrl, /^http:\/\/127\.0\.0\.1:/, `${s.id} baseUrl is not loopback: ${s.baseUrl}`);
    }
  }
});

test('defaultEnabled is true exactly for kilo, ollama and lmstudio', () => {
  const enabled = ROUTER_SOURCES.filter((s) => s.defaultEnabled).map((s) => s.id);
  assert.deepStrictEqual(enabled.sort(), ['kilo', 'lmstudio', 'ollama']);
});

test('no baseUrl ends with /', () => {
  for (const s of ROUTER_SOURCES) {
    assert.ok(!s.baseUrl.endsWith('/'), `${s.id} baseUrl ends with /: ${s.baseUrl}`);
  }
});

test('every chatPath starts with /', () => {
  for (const s of ROUTER_SOURCES) {
    assert.match(s.chatPath, /^\//, `${s.id} chatPath does not start with /: ${s.chatPath}`);
  }
});

test('every source has non-empty terms and limits.note', () => {
  for (const s of ROUTER_SOURCES) {
    assert.ok(s.terms && s.terms.length > 0, `${s.id} has empty terms`);
    assert.ok(s.limits.note && s.limits.note.length > 0, `${s.id} has empty limits.note`);
  }
});

test('dsh, llm7, pollinations and mistral have a warning', () => {
  for (const id of ['dsh', 'llm7', 'pollinations', 'mistral']) {
    const s = routerSource(id);
    assert.ok(s, `${id} source missing`);
    assert.ok(s.warning && s.warning.length > 0, `${id} has no warning`);
  }
});

test('no source baseUrl contains opencode.ai', () => {
  for (const s of ROUTER_SOURCES) {
    assert.ok(!s.baseUrl.includes('opencode.ai'), `${s.id} baseUrl contains opencode.ai: ${s.baseUrl}`);
  }
});

test('routerSource returns Groq for id groq and undefined for unknown ids', () => {
  const groq = routerSource('groq');
  assert.ok(groq, 'groq source missing');
  assert.strictEqual(groq.label, 'Groq');
  assert.strictEqual(routerSource('no-such-source'), undefined);
  assert.strictEqual(routerSource(''), undefined);
});
