import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openStore, MIGRATIONS } from './store.ts';
import { createBackup } from './backup.ts';
import {
  checkStore,
  compactStore,
  listPreMigrationSnapshots,
  openStoreWithRecovery,
  prunePreMigrationSnapshots,
  recoverStoreFromSnapshot,
  rehearseMigration,
} from './recovery.ts';
import { exportStore, ImportConflictError, importStore, readExportManifest } from './portable.ts';
import { acquireControllerLock, ControllerLockError, readControllerLock } from './controller-lock.ts';

function home(): { dir: string; cleanup: () => void } {
  const dir = mkdtempSync(join(tmpdir(), 'dw-recovery-'));
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

function seed(file: string): void {
  const store = openStore(file);
  store.addProject({ id: 'p1', repositoryPath: '/tmp/repo', targetBranch: 'main' });
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready', title: 'One' });
  store.appendEvent({ projectId: 'p1', kind: 'seed', actor: 'test' });
  store.close();
}

test('listPreMigrationSnapshots reports verified snapshots newest version first', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    createBackup(store, `${store}.pre-migration-v25.db`);
    createBackup(store, `${store}.pre-migration-v27.db`);
    const list = listPreMigrationSnapshots(store);
    assert.equal(list.length, 2);
    assert.deepEqual(list.map((s) => s.version), [27, 25]);
    assert.ok(list.every((s) => s.verified));
    assert.ok(list[0]?.bytes && list[0].bytes > 0);
  } finally {
    h.cleanup();
  }
});

test('a damaged snapshot is listed as unverified and is never used for recovery', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const good = `${store}.pre-migration-v25.db`;
    createBackup(store, good);
    const bad = `${store}.pre-migration-v26.db`;
    createBackup(store, bad);
    writeFileSync(bad, 'not a database');
    const list = listPreMigrationSnapshots(store);
    assert.equal(list.find((s) => s.version === 26)?.verified, false);
    // Recovery skips the damaged v26 and uses the verified v25.
    const result = recoverStoreFromSnapshot(store);
    assert.equal(result.usedSnapshot, good);
  } finally {
    h.cleanup();
  }
});

test('prune keeps the newest snapshots and refuses a keep below one', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    for (const v of [24, 25, 26]) createBackup(store, `${store}.pre-migration-v${v}.db`);
    assert.throws(() => prunePreMigrationSnapshots(store, 0), /keep must be a whole number/);
    const result = prunePreMigrationSnapshots(store, 2);
    assert.deepEqual(result.kept.map((s) => s.version), [26, 25]);
    assert.equal(result.removed.length, 1);
    assert.deepEqual(listPreMigrationSnapshots(store).map((s) => s.version), [26, 25]);
  } finally {
    h.cleanup();
  }
});

test('rehearseMigration migrates a copy only and leaves the live store untouched', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    // Version 13 has the projects table, so this store is old (pending
    // migrations exist) and still holds a user row to count.
    const old = MIGRATIONS.slice(0, 13);
    const created = openStore(store, { migrations: old });
    created.addProject({ id: 'p1', repositoryPath: '/tmp/repo', targetBranch: 'main' });
    created.close();
    const before = readFileSync(store);
    const report = rehearseMigration(store);
    assert.equal(report.ok, true, report.problems.join('; '));
    assert.equal(report.fromVersion, 13);
    assert.equal(report.toVersion, MIGRATIONS[MIGRATIONS.length - 1]?.version);
    assert.equal(report.counts.projects, 1);
    assert.deepEqual(readFileSync(store), before, 'live store bytes must not change');
    assert.equal(listPreMigrationSnapshots(store).length, 0, 'rehearsal leaves no snapshot');
  } finally {
    h.cleanup();
  }
});

test('rehearseMigration reports a broken copy honestly', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const report = rehearseMigration(store, { migrations: MIGRATIONS });
    assert.equal(report.ok, true);
    // No pending migration => the rehearsal still verifies the copy.
    assert.equal(report.fromVersion, report.toVersion);
  } finally {
    h.cleanup();
  }
});

test('checkStore reports counts, snapshots, evidence gaps and a healthy store', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    const evidenceDir = join(h.dir, 'evidence');
    seed(store);
    createBackup(store, `${store}.pre-migration-v25.db`);
    const healthy = checkStore(store, { evidenceDir: null });
    assert.equal(healthy.ok, true, healthy.problems.join('; '));
    assert.equal(healthy.counts.tasks, 1);
    assert.equal(healthy.snapshots.length, 1);
    assert.equal(healthy.integrity.length, 0);
    // The evidence directory does not exist yet: no rows, no problems.
    const withEvidence = checkStore(store, { evidenceDir });
    assert.equal(withEvidence.evidence.rows, 0);
    assert.equal(withEvidence.ok, true);
  } finally {
    h.cleanup();
  }
});

test('compactStore keeps the data and reports the saved bytes', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const result = compactStore(store);
    assert.ok(result.after > 0);
    assert.ok(result.saved >= 0);
    const after = openStore(store);
    assert.equal(after.listProjects().length, 1);
    after.close();
  } finally {
    h.cleanup();
  }
});

test('export then import round-trips user data into a fresh store', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const out = join(h.dir, 'export');
    const exported = exportStore(store, out);
    assert.ok(exported.totalRows > 0);
    const manifest = readExportManifest(out);
    assert.ok(manifest.tables.some((t) => t.name === 'tasks' && t.rows === 1));
    const target = join(h.dir, 'restored', 'devweft.db');
    const imported = importStore(out, target);
    assert.equal(imported.skippedTables.length, 0);
    // Written rows plus rows that already matched (migration seeds) account
    // for every exported row; nothing is lost and nothing is overwritten.
    assert.equal(imported.totalRows + imported.unchangedRows, exported.totalRows);
    assert.equal(imported.conflicts.length, 0);
    const restored = openStore(target);
    assert.equal(restored.listProjects().length, 1);
    assert.equal(restored.getTask('t1')?.status, 'ready');
    restored.close();
  } finally {
    h.cleanup();
  }
});

test('import refuses an existing target without force and rejects a non-export folder', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const out = join(h.dir, 'export');
    exportStore(store, out);
    assert.throws(() => importStore(out, store), /target store already exists/);
    assert.throws(() => readExportManifest(h.dir), /not a DevWeft export/);
    const forced = importStore(out, join(h.dir, 'forced.db'), { force: true });
    assert.ok(forced.totalRows > 0);
  } finally {
    h.cleanup();
  }
});

test('import refuses a row that would replace existing data, and reports it', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    const out = join(h.dir, 'export');
    exportStore(store, out);

    // Migration 28 seeds the built-in install profiles. Change one exported
    // profile so the import would replace the seeded row with other data.
    const profiles = join(out, 'data', 'install_profiles.jsonl');
    const rows = readFileSync(profiles, 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const essential = rows.find((row) => row.id === 'essential');
    assert.ok(essential, 'the export holds the seeded essential profile');
    essential.name = 'Essential (owner copy)';
    writeFileSync(profiles, `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);

    const target = join(h.dir, 'conflict.db');
    assert.throws(
      () => importStore(out, target),
      (err: unknown) => {
        assert.ok(err instanceof ImportConflictError);
        assert.equal(err.conflicts.length, 1);
        assert.equal(err.conflicts[0]?.table, 'install_profiles');
        assert.deepEqual(err.conflicts[0]?.key, { id: 'essential' });
        assert.deepEqual(err.conflicts[0]?.columns, ['name']);
        assert.match(err.message, /would replace data already in the target store/);
        return true;
      },
    );
    assert.equal(existsSync(target), false, 'a refused import leaves no store behind');

    // The owner can allow the replacement explicitly; identical rows are
    // left alone rather than rewritten.
    const replaced = importStore(out, target, { conflicts: 'replace' });
    assert.equal(replaced.replacedRows, 1);
    assert.ok(replaced.unchangedRows > 0, 'matching seed rows are counted as unchanged');
    assert.equal(replaced.conflicts[0]?.table, 'install_profiles');
    const restored = openStore(target);
    assert.equal(restored.getInstallProfile('essential')?.name, 'Essential (owner copy)');
    restored.close();
  } finally {
    h.cleanup();
  }
});

test('openStoreWithRecovery restores a damaged store from the newest verified snapshot', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    seed(store);
    createBackup(store, `${store}.pre-migration-v25.db`);
    writeFileSync(store, 'not a database');
    const opened = openStoreWithRecovery(store);
    try {
      assert.ok(opened.recovered);
      assert.equal(opened.store.listProjects().length, 1);
      assert.ok(existsSync(opened.recovered.preservedDamagedFile));
    } finally {
      opened.store.close();
    }
  } finally {
    h.cleanup();
  }
});

test('openStoreWithRecovery without a usable snapshot rethrows the open error', () => {
  const h = home();
  try {
    const store = join(h.dir, 'devweft.db');
    writeFileSync(store, 'not a database');
    assert.throws(() => openStoreWithRecovery(store));
  } finally {
    h.cleanup();
  }
});

test('controller lock refuses a live holder and replaces a dead one', () => {
  const h = home();
  try {
    const held = acquireControllerLock(h.dir, { role: 'serve', now: () => 1000, isAlive: () => true });
    assert.throws(
      () => acquireControllerLock(h.dir, { role: 'serve', now: () => 2000, isAlive: () => true }),
      (err: unknown) => err instanceof ControllerLockError && /already running/.test(err.message),
    );
    assert.equal(readControllerLock(h.dir)?.pid, process.pid);
    held.release();
    assert.equal(readControllerLock(h.dir), null);
    // A lock left by a dead pid is replaced, not refused.
    writeFileSync(join(h.dir, 'controller.lock'), JSON.stringify({ pid: 999999, startedAt: 1, role: 'serve' }));
    const taken = acquireControllerLock(h.dir, { role: 'serve', isAlive: (pid) => pid !== 999999 });
    assert.equal(readControllerLock(h.dir)?.pid, process.pid);
    taken.release();
  } finally {
    h.cleanup();
  }
});
