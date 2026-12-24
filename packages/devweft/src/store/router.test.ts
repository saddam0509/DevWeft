import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from './index.ts';

// free-model-router 4.1 (ADR-045, ADR-017): router source state and daily usage.

test('a new source row starts on catalogue defaults and patches keep other fields', () => {
  let t = 100;
  const store = openStore(':memory:', { now: () => t });
  try {
    assert.equal(store.getRouterSource('groq'), null);
    const first = store.upsertRouterSource('groq', { keyId: 'key-1' });
    assert.deepEqual(first, {
      id: 'groq', enabled: null, priority: null, keyId: 'key-1', accountId: null, consentedAt: null, consentDigest: null, updatedAt: 100,
    });
    t = 200;
    const second = store.upsertRouterSource('groq', { enabled: true, priority: 1 });
    assert.equal(second.keyId, 'key-1');
    assert.equal(second.enabled, true);
    assert.equal(second.priority, 1);
    assert.equal(second.updatedAt, 200);
    store.upsertRouterSource('groq', { enabled: false, keyId: null });
    assert.equal(store.getRouterSource('groq')?.enabled, false);
    assert.equal(store.getRouterSource('groq')?.keyId, null);
    store.upsertRouterSource('kilo', { consentedAt: 300, consentDigest: 'abc' });
    assert.deepEqual(store.listRouterSources().map((r) => r.id), ['groq', 'kilo']);
    assert.throws(() => store.upsertRouterSource(' ', {}), /id is required/);
  } finally {
    store.close();
  }
});

test('usage adds one request per call per UTC day and survives reopening the store', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-router-store-'));
  const file = join(dir, 'state.db');
  try {
    let store = openStore(file);
    store.addRouterUsage('groq', '2026-12-24', 120);
    store.addRouterUsage('groq', '2026-12-24', 30.4);
    store.addRouterUsage('groq', '2026-12-25', -5);
    store.addRouterUsage('kilo', '2026-12-24', Number.NaN);
    assert.throws(() => store.addRouterUsage('groq', '24/12/2026', 1), /YYYY-MM-DD/);
    store.close();
    store = openStore(file);
    assert.deepEqual(store.listRouterUsage('2026-12-24'), [
      { source: 'groq', day: '2026-12-24', requests: 2, tokens: 150 },
      { source: 'kilo', day: '2026-12-24', requests: 1, tokens: 0 },
    ]);
    assert.deepEqual(store.listRouterUsage('2026-12-25'), [{ source: 'groq', day: '2026-12-25', requests: 1, tokens: 0 }]);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
