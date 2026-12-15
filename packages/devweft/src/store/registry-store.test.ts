import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

// M3-05 (ADR-024, DW-012): the skill registry tables (migration 10) — one
// row per approved (name, digest), a permanent revocation memory, and
// agent-path verification state. Store tests use LATEST_SCHEMA_VERSION,
// never a pinned number.

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-registry-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

/** Seed an intake row so registry rows can reference it (FK). */
function seedIntake(store: Store, id: string): void {
  store.insertSkillIntake({
    id,
    quarantinePath: `/data/quarantine/${id}`,
    sourceName: 'table-format',
    origin: 'local-folder',
  });
}

test('fresh database migrates to the latest version with the skill registry tables', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
      for (const t of ['skill_registry', 'skill_revoked_digests', 'skill_agent_paths']) {
        assert.ok(tables.includes(t), `missing table ${t}`);
      }
    } finally {
      raw.close();
    }
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('registry entries round-trip and the newest promotion becomes active', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    seedIntake(store, 'intake-reg-1');
    const first = store.upsertSkillRegistryEntry({
      name: 'table-format',
      digest: 'digest-1',
      origin: 'local-folder',
      licence: 'MIT',
      scannerVersions: [{ scanner: 'builtin', version: null }],
      findings: [{ severity: 'medium', code: 'executable', filePath: 'run.sh', line: null, message: 'executable file' }],
      approver: 'owner',
      approvedAt: 900,
      pinnedPath: '/data/skills/table-format@digest-1',
      intakeId: 'intake-reg-1',
    });
    assert.equal(first.isActive, true);
    assert.equal(first.status, 'active');
    assert.deepEqual(store.getSkillRegistryEntry('table-format', 'digest-1'), first);
    assert.deepEqual(store.getActiveSkillRegistryEntry('table-format'), first);
    assert.deepEqual(store.listSkillRegistryEntries('table-format'), [first]);

    // A newer approved digest demotes the previous active version.
    const second = store.upsertSkillRegistryEntry({
      name: 'table-format',
      digest: 'digest-2',
      origin: 'local-folder',
      licence: 'MIT',
      scannerVersions: [],
      findings: [],
      approver: 'owner',
      approvedAt: 950,
      pinnedPath: '/data/skills/table-format@digest-2',
      intakeId: 'intake-reg-1',
    });
    assert.equal(second.isActive, true);
    assert.equal(store.getActiveSkillRegistryEntry('table-format')?.digest, 'digest-2');
    assert.equal(store.getSkillRegistryEntry('table-format', 'digest-1')?.isActive, false);
    assert.equal(store.listAllSkillRegistryEntries().length, 2);
    assert.equal(store.getSkillRegistryEntry('table-format', 'ghost'), null);
    assert.equal(store.getActiveSkillRegistryEntry('ghost-skill'), null);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('revoked digests stay revoked: re-registration and rollback are refused', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    seedIntake(store, 'intake-reg-2');
    store.upsertSkillRegistryEntry({
      name: 'table-format',
      digest: 'digest-1',
      approver: 'owner',
      approvedAt: 900,
      pinnedPath: '/data/skills/table-format@digest-1',
      intakeId: 'intake-reg-2',
    });
    const revoked = store.revokeSkillRegistryEntry('table-format', 'digest-1');
    assert.equal(revoked.status, 'revoked');
    assert.equal(revoked.isActive, false);
    assert.equal(store.isSkillDigestRevoked('table-format', 'digest-1'), true);
    assert.equal(store.getActiveSkillRegistryEntry('table-format'), null);
    assert.throws(
      () =>
        store.upsertSkillRegistryEntry({
          name: 'table-format',
          digest: 'digest-1',
          approver: 'owner',
          approvedAt: 1100,
          pinnedPath: '/data/skills/table-format@digest-1',
          intakeId: 'intake-reg-2',
        }),
      /revoked/,
    );
    assert.throws(() => store.rollbackSkillRegistryEntry('table-format', 'digest-1'), /revoked/);
    assert.throws(() => store.revokeSkillRegistryEntry('table-format', 'ghost'), /unknown skill/);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('rollback requires a recorded approval and restores the previous digest', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    seedIntake(store, 'intake-reg-3');
    // digest-1 has an approval row; digest-2 does not.
    store.recordSkillApproval({ intakeId: 'intake-reg-3', treeDigest: 'digest-1', approver: 'owner', kind: 'review' });
    store.upsertSkillRegistryEntry({
      name: 'table-format',
      digest: 'digest-1',
      approver: 'owner',
      approvedAt: 900,
      pinnedPath: '/data/skills/table-format@digest-1',
      intakeId: 'intake-reg-3',
    });
    store.upsertSkillRegistryEntry({
      name: 'table-format',
      digest: 'digest-2',
      approver: 'owner',
      approvedAt: 950,
      pinnedPath: '/data/skills/table-format@digest-2',
      intakeId: 'intake-reg-3',
    });
    assert.equal(store.getActiveSkillRegistryEntry('table-format')?.digest, 'digest-2');
    // digest-2 has no approval row: rollback to it is refused.
    assert.throws(() => store.rollbackSkillRegistryEntry('table-format', 'digest-2'), /no recorded approval/);
    const rolled = store.rollbackSkillRegistryEntry('table-format', 'digest-1');
    assert.equal(rolled.isActive, true);
    assert.equal(store.getActiveSkillRegistryEntry('table-format')?.digest, 'digest-1');
    assert.equal(store.getSkillRegistryEntry('table-format', 'digest-2')?.isActive, false);
    assert.throws(() => store.rollbackSkillRegistryEntry('table-format', 'ghost'), /unknown skill/);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('agent path rows round-trip (unverified until tested)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    assert.equal(store.getSkillAgentPath('opencode', 'linux'), null);
    const row = store.setSkillAgentPath({ agentId: 'opencode', platform: 'linux', path: '.opencode/skills', verified: false });
    assert.equal(row.verified, false);
    assert.deepEqual(store.getSkillAgentPath('opencode', 'linux'), row);
    const flipped = store.setSkillAgentPath({ agentId: 'opencode', platform: 'linux', path: '.opencode/skills', verified: true });
    assert.equal(flipped.verified, true);
    assert.deepEqual(store.listSkillAgentPaths(), [flipped]);
    store.close();
  } finally {
    cleanup(dir);
  }
});
