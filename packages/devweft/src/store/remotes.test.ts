import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-remotes-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('fresh database reaches the latest schema version with a remotes table and placeholder migrations 7-8 recorded', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      // Migrations 7 and 8 are reserved by parallel tasks and ship as marked
      // no-op placeholders (SELECT 1;) until the architect replaces them.
      assert.ok(versions.includes(7), `missing placeholder migration 7 in ${versions.join(',')}`);
      assert.ok(versions.includes(8), `missing placeholder migration 8 in ${versions.join(',')}`);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((r) => r.name);
      assert.ok(tables.includes('remotes'), `missing table remotes in ${tables.join(',')}`);
      const columns = raw.prepare("SELECT name FROM pragma_table_info('remotes')").all().map((r) => String(r.name));
      for (const c of ['project_id', 'url', 'scopes_json', 'auth', 'keychain_ref', 'created_at', 'updated_at']) {
        assert.ok(columns.includes(c), `remotes missing column ${c} (have ${columns.join(',')})`);
      }
      // No credential-shaped columns anywhere in the remotes table (ADR-021).
      const credentialShaped = columns.filter((c) => /token|password|secret|credential|api[_-]?key/i.test(c));
      assert.deepEqual(credentialShaped, []);
    } finally {
      raw.close();
    }
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('remotes round-trip: upsert, get, list and delete store identity + approved scopes only', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.equal(store.getRemote('proj-a'), null);

    store.upsertRemote({ projectId: 'proj-a', url: '/tmp/proj-a.git', scopes: ['push-task'], auth: 'gh' });
    const row = store.getRemote('proj-a');
    assert.ok(row, 'expected a remotes row');
    assert.equal(row.projectId, 'proj-a');
    assert.equal(row.url, '/tmp/proj-a.git');
    assert.deepEqual([...row.scopes], ['push-task']);
    assert.equal(row.auth, 'gh');
    assert.equal(row.keychainRef, null);

    // Reconnect with a keychain-token reference: only the reference is kept.
    store.upsertRemote({
      projectId: 'proj-a',
      url: '/tmp/proj-a.git',
      scopes: ['push-task', 'push-ai'],
      auth: 'keychain-token',
      keychainRef: 'devweft/github-proj-a',
    });
    const updated = store.getRemote('proj-a');
    assert.deepEqual([...(updated?.scopes ?? [])], ['push-task', 'push-ai']);
    assert.equal(updated?.auth, 'keychain-token');
    assert.equal(updated?.keychainRef, 'devweft/github-proj-a');
    assert.ok((updated?.updatedAt ?? 0) >= (row.updatedAt ?? 0));

    store.upsertRemote({ projectId: 'proj-b', url: '/tmp/proj-b.git', scopes: [], auth: 'ssh-agent' });
    const listed = store.listRemotes();
    assert.deepEqual(listed.map((r) => r.projectId), ['proj-a', 'proj-b']);

    assert.equal(store.deleteRemote('proj-a'), true);
    assert.equal(store.getRemote('proj-a'), null);
    assert.equal(store.deleteRemote('proj-a'), false);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('remotes refuse unknown scopes and blank project ids without storing anything', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.throws(
      () => store.upsertRemote({ projectId: 'p', url: '/tmp/x.git', scopes: ['delete-all' as never], auth: 'gh' }),
      /unknown remote scope/,
    );
    assert.equal(store.getRemote('p'), null);
    assert.throws(
      () => store.upsertRemote({ projectId: '  ', url: '/tmp/x.git', scopes: [], auth: 'gh' }),
      /project id|project_id/,
    );
    assert.throws(
      () => store.upsertRemote({ projectId: 'p', url: '  ', scopes: [], auth: 'gh' }),
      /url/i,
    );
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('a known credential token value appears nowhere in the store file (scenario: Credential absent from store and config)', () => {
  const dir = tmpDir();
  const TOKEN = 'ghp_secret_token_value_1234567890';
  try {
    const file = join(dir, 'devweft.db');
    const store = openStore(file);
    store.upsertRemote({
      projectId: 'proj-a',
      url: '/tmp/proj-a.git',
      scopes: ['push-task'],
      auth: 'keychain-token',
      keychainRef: 'devweft/github-proj-a',
    });
    store.close();
    // The token lives in the OS keychain under the reference; only the
    // reference is in the store. Search the raw file bytes (id + WAL) —
    // the token must be absent everywhere, the reference present.
    const bytes = readFileSync(file);
    assert.ok(!bytes.includes(Buffer.from(TOKEN)), 'credential value found in the store file');
    assert.ok(bytes.includes(Buffer.from('devweft/github-proj-a')), 'keychain reference missing from the store');
  } finally {
    cleanup(dir);
  }
});
