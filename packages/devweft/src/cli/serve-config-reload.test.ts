import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { ServeHandler } from './serve.ts';

// ORC-12 (orchestration-hardening): `devweft config set allowedRunners`
// writes config.json directly; the running controller must pick it up on the
// next tick without a restart.
test('ORC-12: a config.json change reaches the running controller candidates', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-cfg-reload-'));
  try {
    const userFile = join(root, 'config.json');
    writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', allowedRunners: [] }));
    const store = openStore(join(root, 'devweft.db'));
    const handler = new ServeHandler(store, loadConfig({ userFile }), 'cli', root, root);
    assert.equal(await handler.reloadConfigIfChanged(), false, 'unchanged file: no reload');
    assert.equal(handler.currentCandidates().length, 0);
    writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['omniroute/coding-free-fallback'] }));
    const later = new Date(Date.now() + 5000);
    utimesSync(userFile, later, later);
    assert.equal(await handler.reloadConfigIfChanged(), true);
    assert.deepEqual(handler.currentCandidates().map((c) => `${c.provider}/${c.model}`), ['omniroute/coding-free-fallback']);
    assert.ok(store.listEvents().some((e) => e.kind === 'config-reloaded'));
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('WFN-01: PUT /v1/config/allowedRunners validates, writes and reloads; remote and invalid writes refused', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-cfg-put-'));
  try {
    const userFile = join(root, 'config.json');
    writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    const handler = new ServeHandler(store, loadConfig({ userFile }), 'cli', root, root);
    const put = (key: string, body: unknown, principal = { kind: 'cli', id: 'cli', scopes: ['local'] }) =>
      handler.handleCommand({ method: 'PUT', path: `/v1/config/${key}`, principal, scopes: principal.scopes, body } as never);
    const ok = await put('allowedRunners', { value: ['omniroute/coding-free-fallback'] });
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    assert.deepEqual(handler.currentCandidates().map((c) => `${c.provider}/${c.model}`), ['omniroute/coding-free-fallback'], 'running controller sees it at once');
    assert.equal((await put('allowedRunners', { value: 'not-an-array' })).status, 400);
    assert.equal((await put('noSuchKey', { value: 1 })).status, 400);
    const spend = await put('spendPolicy', { value: 'budget' });
    assert.equal(spend.status, 403, JSON.stringify(spend.body));
    assert.ok(!readFileSync(userFile, 'utf8').includes('spendPolicy'), 'nothing written');
    assert.equal((await put('allowedRunners', { value: [] }, { kind: 'remote', id: 'r', scopes: ['read'] })).status, 403);
    assert.equal((await put('allowedRunners', { unset: true })).status, 200);
    assert.equal(handler.currentCandidates().length, 0);
    // web-only-journey: run settings are writable; a schema refusal is a 400.
    const workers = await put('maxWorkers', { value: 3 });
    assert.equal(workers.status, 200, JSON.stringify(workers.body));
    assert.equal((workers.body as { value: unknown }).value, 3);
    assert.equal((await put('stallMinutes', { value: 0 })).status, 400);
    assert.equal((await put('testCommand', { value: 'npm test' })).status, 200);
    assert.equal((await put('egressAllowlist', { value: ['x'] })).status, 403);
    const read = await handler.handleCommand({ method: 'GET', path: '/v1/config', principal: { kind: 'cli', id: 'cli', scopes: ['read'] }, scopes: ['read'], body: null } as never);
    assert.deepEqual((read.body as { values: Record<string, unknown> }).values, { allowedRunners: [], testCommand: 'npm test', stallMinutes: 15, maxWorkers: 3 });
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('ORC-12: an invalid config.json is recorded as rejected, never as reloaded', async () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-cfg-bad-'));
  try {
    const userFile = join(root, 'config.json');
    writeFileSync(userFile, JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' }));
    const store = openStore(join(root, 'devweft.db'));
    const handler = new ServeHandler(store, loadConfig({ userFile }), 'cli', root, root);
    await handler.reloadConfigIfChanged();
    const before = store.listEvents().filter((e) => e.kind === 'config-reloaded').length;
    writeFileSync(userFile, '{ not json');
    const later = new Date(Date.now() + 5000);
    utimesSync(userFile, later, later);
    assert.equal(await handler.reloadConfigIfChanged(), false);
    const kinds = store.listEvents().map((e) => e.kind);
    assert.ok(kinds.includes('config-rejected'));
    assert.equal(kinds.filter((k) => k === 'config-reloaded').length, before);
    store.close();
  } finally { rmSync(root, { recursive: true, force: true }); }
});
