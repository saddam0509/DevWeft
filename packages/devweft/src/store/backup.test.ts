import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createBackup,
  defaultBackupFile,
  inspectStoreFile,
  openStore,
  restoreBackup,
  verifyBackup,
  verifyStoreFile,
} from './index.ts';

function seed(file: string): void {
  const store = openStore(file);
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'test.a', actor: 'tester' });
  store.insertEvidence({ taskId: 't1', attempt: 1, kind: 'test', sha256: 'a'.repeat(64), size: 12 });
  store.close();
}

test('online backup captures tasks, events and evidence with a verified sidecar (F3)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-backup-'));
  try {
    const source = join(dir, 'data', 'devweft.db');
    seed(source);
    // Keep a writer open while backing up: VACUUM INTO is consistent online.
    const live = openStore(source);
    live.appendEvent({ projectId: 'p1', kind: 'test.live', actor: 'tester' });
    const before = inspectStoreFile(source);
    const backupFile = defaultBackupFile(join(dir, 'data'), Date.UTC(2026, 11, 18, 12, 0, 0));
    const result = createBackup(source, backupFile);
    live.close();
    assert.equal(result.counts.tasks, before.tasks);
    assert.equal(result.counts.events, before.events);
    assert.equal(result.counts.evidence, before.evidence);
    assert.ok(result.counts.tasks >= 1 && result.counts.events >= 2);
    assert.deepEqual(verifyStoreFile(backupFile), []);
    assert.deepEqual(verifyBackup(backupFile), []);
    const sidecar = readFileSync(`${backupFile}.sha256`, 'utf8').trim();
    assert.equal(sidecar.split(/\s+/)[0], result.sha256);
    assert.match(backupFile, /devweft-2026-12-18T12-00-00-000Z\.db$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('backup refuses an existing target file and a missing source', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-backup-'));
  try {
    const source = join(dir, 'devweft.db');
    seed(source);
    const target = join(dir, 'out.db');
    writeFileSync(target, 'occupied');
    assert.throws(() => createBackup(source, target), /already exists/);
    assert.throws(() => createBackup(join(dir, 'nope.db'), join(dir, 'b.db')), /not found/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('restore into a fresh home matches counts; a tampered backup is refused (F3)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-backup-'));
  try {
    const source = join(dir, 'data', 'devweft.db');
    seed(source);
    const backupFile = join(dir, 'backup.db');
    const result = createBackup(source, backupFile);
    const restored = join(dir, 'fresh', 'data', 'devweft.db');
    const counts = restoreBackup(backupFile, restored);
    assert.deepEqual(counts, result.counts);
    assert.deepEqual(inspectStoreFile(restored), result.counts);
    // The restored store opens, migrates to the latest schema and keeps its rows.
    const store = openStore(restored);
    assert.equal(store.listTasks('p1').length, 1);
    assert.equal(store.listEvents({ projectId: 'p1' }).length, 1);
    store.close();
    // An existing target is refused unless forced.
    assert.throws(() => restoreBackup(backupFile, restored), /already exists/);
    // A tampered backup fails the checksum and cannot be restored.
    const bytes = readFileSync(backupFile);
    bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 0xff;
    writeFileSync(backupFile, bytes);
    assert.ok(verifyBackup(backupFile).some((p) => /checksum mismatch/.test(p)));
    assert.throws(() => restoreBackup(backupFile, join(dir, 'fresh2', 'devweft.db')), /verification failed/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
