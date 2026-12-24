// R-U02b provider/agent registry (migrations 18–19; v17 is R-U03b's, ADR-017/021/041):
// append-only `providers`/`agents` tables hold metadata only — no column
// may carry a credential. Round-trip, metadata-only schema columns,
// enabled defaults, idempotent discovered seeding, and reference counting
// for the `409 provider-in-use` path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-registry-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

/** Column names of a table via the raw file (schema-audit seam). */
function columnNames(file: string, table: string): string[] {
  const raw = new DatabaseSync(file, { readOnly: true });
  try {
    const rows = raw.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    return rows.map((r) => r.name);
  } finally {
    raw.close();
  }
}

const SECRETISH = /secret|password|token|api_?key|credential|passphrase/i;

test('latest schema is 19 (registry 18, attempts.agent_id 19) and the new tables exist (scenario: Migration adds tables without touching existing rows)', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 34);
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    assert.equal(store.schemaVersion(), 34);
    store.insertTask({ id: 't1', projectId: 'p1', status: 'draft' });
    store.close();
    // Reopen: prior rows survive; the registry tables are empty.
    const second = openStore(file);
    assert.equal(second.getTask('t1')?.projectId, 'p1');
    assert.deepEqual(second.listProviders(), []);
    assert.deepEqual(second.listAgents(), []);
    second.close();
  } finally {
    cleanup(dir);
  }
});

test('providers/agents schema is metadata-only: no secret-bearing column (scenario: Record round-trips, schema has no secret-bearing column)', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    store.close();
    for (const table of ['providers', 'agents']) {
      const cols = columnNames(file, table);
      assert.ok(cols.length > 0, `${table} exists`);
      for (const col of cols) {
        assert.ok(!SECRETISH.test(col), `${table}.${col} must not be secret-bearing`);
      }
    }
    assert.deepEqual(columnNames(file, 'providers'), [
      'id', 'kind', 'display_name', 'base_url', 'key_id', 'key_origin',
      'attested_origin', 'enabled', 'created_at', 'updated_at',
    ]);
    assert.deepEqual(columnNames(file, 'agents'), [
      'id', 'kind', 'display_name', 'command_json', 'sandbox_level',
      'enabled', 'created_at', 'updated_at',
    ]);
  } finally {
    cleanup(dir);
  }
});

test('provider record round-trips every field with enabled default true (scenario: Record round-trips through the store)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    const created = store.insertProvider({
      id: 'acme',
      kind: 'custom',
      displayName: 'Acme',
      baseUrl: 'https://api.acme.example/v1',
      keyId: 'k-1',
      keyOrigin: 'https://api.acme.example',
    });
    assert.equal(created.enabled, true);
    const read = store.getProvider('acme');
    assert.deepEqual(
      {
        id: read?.id, kind: read?.kind, displayName: read?.displayName,
        baseUrl: read?.baseUrl, keyId: read?.keyId, keyOrigin: read?.keyOrigin,
        enabled: read?.enabled,
      },
      {
        id: 'acme', kind: 'custom', displayName: 'Acme',
        baseUrl: 'https://api.acme.example/v1', keyId: 'k-1',
        keyOrigin: 'https://api.acme.example', enabled: true,
      },
    );
    assert.equal(typeof read?.createdAt, 'number');
    assert.equal(read?.updatedAt, read?.createdAt);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('duplicate provider id is refused and leaves the original unchanged', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://a.example/v1' });
    assert.throws(
      () => store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://b.example/v1' }),
      /duplicate provider id/,
    );
    assert.equal(store.getProvider('acme')?.baseUrl, 'https://a.example/v1');
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('updateProvider patches only present fields; baseUrl change can clear the key binding', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({
      id: 'acme', kind: 'known', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1',
      keyId: 'k-1', keyOrigin: 'https://api.acme.example',
    });
    const renamed = store.updateProvider('acme', { displayName: 'Acme 2' });
    assert.equal(renamed.displayName, 'Acme 2');
    assert.equal(renamed.keyId, 'k-1');
    const moved = store.updateProvider('acme', {
      kind: 'custom', baseUrl: 'https://api.other.example/v1', keyId: null, keyOrigin: null,
    });
    assert.equal(moved.kind, 'custom');
    assert.equal(moved.baseUrl, 'https://api.other.example/v1');
    assert.equal(moved.keyId, null);
    assert.equal(moved.keyOrigin, null);
    assert.throws(() => store.updateProvider('nope', { displayName: 'x' }), /unknown provider/);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('setProviderEnabled/listProviders filter semantics (enabled=true|false|any)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'on', kind: 'custom', baseUrl: 'https://on.example/v1' });
    store.insertProvider({ id: 'off', kind: 'custom', baseUrl: 'https://off.example/v1', enabled: false });
    assert.deepEqual(store.listProviders().map((p) => p.id), ['off', 'on']);
    assert.deepEqual(store.listProviders({ enabled: true }).map((p) => p.id), ['on']);
    assert.deepEqual(store.listProviders({ enabled: false }).map((p) => p.id), ['off']);
    assert.deepEqual(store.listProviders({ enabled: 'any' }).map((p) => p.id), ['off', 'on']);
    const flipped = store.setProviderEnabled('off', true);
    assert.equal(flipped.enabled, true);
    assert.deepEqual(store.listProviders({ enabled: false }), []);
    assert.throws(() => store.setProviderEnabled('nope', true), /unknown provider/);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('deleteProvider removes the row; unknown id returns false', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'gone', kind: 'local', baseUrl: 'http://127.0.0.1:11434' });
    assert.equal(store.deleteProvider('gone'), true);
    assert.equal(store.getProvider('gone'), null);
    assert.equal(store.deleteProvider('gone'), false);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('providerReferenceCount counts accounts, overlay rows, vault keys and task owners', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://a.example/v1' });
    assert.deepEqual(store.providerReferenceCount('acme'), {
      accounts: 0, overlay: 0, vaultKeys: 0, leasedTasks: 0, total: 0,
    });
    store.upsertAccount({ id: 'acct-1', provider: 'acme' });
    store.replaceOverlayRows([{ provider: 'acme', model: 'm1', access: 'api-key', source: 'local' }]);
    store.insertVaultKey({ id: 'k-1', provider: 'acme', label: 'main', fingerprint: '…a9F2' });
    store.insertTask({ id: 't1', projectId: 'p1', status: 'leased' });
    store.acquireLease({ taskId: 't1', owner: 'acme/m1', ttlMs: 60_000 });
    assert.deepEqual(store.providerReferenceCount('acme'), {
      accounts: 1, overlay: 1, vaultKeys: 1, leasedTasks: 1, total: 4,
    });
    assert.deepEqual(store.providerReferenceCount('other'), {
      accounts: 0, overlay: 0, vaultKeys: 0, leasedTasks: 0, total: 0,
    });
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('reassignProviderReferences moves accounts and overlay rows, never vault keys', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'old', kind: 'custom', baseUrl: 'https://old.example/v1' });
    store.insertProvider({ id: 'new', kind: 'custom', baseUrl: 'https://new.example/v1' });
    store.upsertAccount({ id: 'acct-1', provider: 'old' });
    store.replaceOverlayRows([{ provider: 'old', model: 'm1', access: 'api-key', source: 'local' }]);
    store.insertVaultKey({ id: 'k-1', provider: 'old', label: 'main', fingerprint: '…a9F2' });
    store.reassignProviderReferences('old', 'new');
    assert.equal(store.listAccounts('new').length, 1);
    assert.equal(store.listAccounts('old').length, 0);
    assert.deepEqual(store.listOverlayRows().map((r) => r.provider), ['new']);
    // The key stays bound to the deleted provider — never reassigned.
    assert.equal(store.getVaultKey('k-1')?.provider, 'old');
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('runningOnDisabledCount counts live leases whose owner provider is disabled', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1_000_000 });
    store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://a.example/v1' });
    store.insertProvider({ id: 'beta', kind: 'custom', baseUrl: 'https://b.example/v1' });
    store.insertTask({ id: 't1', projectId: 'p1', status: 'leased' });
    store.acquireLease({ taskId: 't1', owner: 'acme/m1', ttlMs: 60_000 });
    store.insertTask({ id: 't2', projectId: 'p1', status: 'leased' });
    store.acquireLease({ taskId: 't2', owner: 'beta/m1', ttlMs: 60_000 });
    store.insertTask({ id: 't3', projectId: 'p1', status: 'leased' });
    store.acquireLease({ taskId: 't3', owner: 'acme/m2', ttlMs: 60_000 });
    // Unknown provider (no record) is never counted as disabled.
    store.insertTask({ id: 't4', projectId: 'p1', status: 'leased' });
    store.acquireLease({ taskId: 't4', owner: 'ghost/m1', ttlMs: 60_000 });
    // Disable AFTER the leases: running work is counted, not killed
    // (scenario: Disable leaves a running worker alone). The lease
    // transaction now refuses NEW leases on the disabled provider.
    store.setProviderEnabled('acme', false);
    store.insertTask({ id: 't5', projectId: 'p1', status: 'leased' });
    assert.equal(store.acquireLease({ taskId: 't5', owner: 'acme/m1', ttlMs: 60_000 }), null);
    assert.deepEqual(store.runningOnDisabledCount(), { acme: 2 });
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('agent record round-trips command argv + sandbox level; duplicates refused', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    const created = store.insertAgent({
      id: 'my-cli',
      kind: 'custom-cli',
      displayName: 'My CLI',
      command: ['/usr/local/bin/my-cli', 'run'],
      sandboxLevel: 'L1',
    });
    assert.equal(created.enabled, true);
    assert.deepEqual(store.getAgent('my-cli')?.command, ['/usr/local/bin/my-cli', 'run']);
    assert.equal(store.getAgent('my-cli')?.sandboxLevel, 'L1');
    assert.throws(
      () => store.insertAgent({ id: 'my-cli', kind: 'custom-cli', command: ['/bin/true'], sandboxLevel: 'L0' }),
      /duplicate agent id/,
    );
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('seedDiscoveredAgents is idempotent and never overwrites an edited record (scenario: Seeded once)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    const candidates = [
      { id: 'opencode', kind: 'discovered' as const, displayName: 'OpenCode', command: ['/usr/bin/opencode'], sandboxLevel: 'L1' as const },
      { id: 'codex', kind: 'discovered' as const, displayName: 'Codex', command: ['/usr/bin/codex'], sandboxLevel: 'L1' as const },
    ];
    assert.deepEqual(store.seedDiscoveredAgents(candidates), ['codex', 'opencode']);
    assert.deepEqual(store.seedDiscoveredAgents(candidates), []);
    assert.deepEqual(store.listAgents().map((a) => a.id), ['codex', 'opencode']);
    // An edited record is never overwritten by a later seed.
    store.updateAgent('opencode', { displayName: 'My OpenCode' });
    assert.deepEqual(store.seedDiscoveredAgents(candidates), []);
    assert.equal(store.getAgent('opencode')?.displayName, 'My OpenCode');
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('agent enable/disable/update/delete port semantics', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertAgent({ id: 'a1', kind: 'custom-cli', command: ['/bin/true'], sandboxLevel: 'L0' });
    assert.equal(store.setAgentEnabled('a1', false).enabled, false);
    assert.deepEqual(store.listAgents({ enabled: false }).map((a) => a.id), ['a1']);
    const updated = store.updateAgent('a1', { command: ['/bin/false', '--x'], sandboxLevel: 'L2' });
    assert.deepEqual(updated.command, ['/bin/false', '--x']);
    assert.equal(updated.sandboxLevel, 'L2');
    assert.throws(() => store.updateAgent('nope', { displayName: 'x' }), /unknown agent/);
    assert.throws(() => store.setAgentEnabled('nope', true), /unknown agent/);
    assert.equal(store.deleteAgent('a1'), true);
    assert.equal(store.getAgent('a1'), null);
    assert.equal(store.deleteAgent('a1'), false);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('ACT-25 deleteProvider also removes its declared models (no FOREIGN KEY failure)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    store.insertProvider({ id: 'custom1', kind: 'custom', baseUrl: 'http://127.0.0.1:42610/v1' });
    store.setCustomModels('custom1', ['stand-in']);
    assert.equal(store.deleteProvider('custom1'), true);
    assert.equal(store.getProvider('custom1'), null);
    store.insertProvider({ id: 'custom1', kind: 'custom', baseUrl: 'http://127.0.0.1:42610/v1' });
    assert.deepEqual(store.setCustomModels('custom1', []), []);
    store.close();
  } finally {
    cleanup(dir);
  }
});
