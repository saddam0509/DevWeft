import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRecoveryView, formatBytes } from '../src/recovery-view.ts';

const PAYLOAD = {
  ok: false,
  storeFile: '/data/devweft.db',
  schemaVersion: 30,
  latestSchemaVersion: 29,
  counts: { tasks: 2, events: 5, evidence: 1, projects: 1, schemaVersion: 30 },
  integrity: [],
  foreignKeyViolations: 2,
  sizes: { bytes: 2048, walBytes: 512, shmBytes: 0 },
  evidence: { rows: 3, files: 2, missingFiles: ['aaa'], missingTotal: 1, untrackedFiles: ['bbb'], untrackedTotal: 1, checkedDir: '/data/evidence' },
  snapshots: [
    { file: '/data/devweft.db.pre-migration-v28.db', version: 28, bytes: 1024, createdAt: 0, verified: false, problems: ['checksum mismatch'] },
    { file: '/data/devweft.db.pre-migration-v29.db', version: 29, bytes: 2048, createdAt: 1700000000000, verified: true, problems: [] },
  ],
  problems: ['2 foreign-key violation(s)', 'store schema v30 is newer than this build knows (v29)'],
};

test('buildRecoveryView reports problems, checks and snapshots newest first', () => {
  const view = buildRecoveryView(PAYLOAD);
  assert.equal(view.ok, false);
  assert.match(view.headline, /problem\(s\) need attention/);
  assert.deepEqual(view.snapshots.map((s) => s.version), [29, 28]);
  assert.equal(view.snapshots[1]?.verified, false);
  assert.match(view.snapshots[1]?.state ?? '', /damaged: checksum mismatch/);
  const integrity = view.checks.find((c) => c.label === 'Integrity');
  assert.equal(integrity?.state, 'ok');
  const schema = view.checks.find((c) => c.label === 'Schema version');
  assert.equal(schema?.state, 'fail');
  assert.match(schema?.detail ?? '', /newer than this build knows/);
  assert.equal(view.checks.find((c) => c.label === 'Foreign keys')?.state, 'warn');
  assert.equal(view.checks.find((c) => c.label === 'Evidence files')?.state, 'warn');
  assert.match(view.checks.find((c) => c.label === 'Recovery copy')?.detail ?? '', /v29 snapshot/);
  assert.deepEqual(view.problems, PAYLOAD.problems);
});

test('a healthy report with no snapshots stays honest', () => {
  const view = buildRecoveryView({
    ok: true,
    storeFile: '/data/devweft.db',
    schemaVersion: 29,
    latestSchemaVersion: 29,
    counts: { tasks: 0, events: 0, evidence: 0, projects: 0, schemaVersion: 29 },
    integrity: [],
    foreignKeyViolations: 0,
    sizes: { bytes: 0, walBytes: 0, shmBytes: 0 },
    evidence: { rows: 0, files: 0, missingFiles: [], missingTotal: 0, untrackedFiles: [], untrackedTotal: 0, checkedDir: null },
    snapshots: [],
    problems: [],
  });
  assert.equal(view.ok, true);
  assert.equal(view.snapshots.length, 0);
  assert.match(view.snapshotsEmptyText, /No pre-migration snapshot yet/);
  assert.equal(view.checks.find((c) => c.label === 'Recovery copy')?.state, 'warn');
  assert.equal(view.checks.some((c) => c.label === 'Evidence files'), false);
  assert.match(view.restoreCommand, /backup restore/);
});

test('a non-object payload is refused', () => {
  assert.throws(() => buildRecoveryView(null), /not an object/);
  assert.throws(() => buildRecoveryView('nope'), /not an object/);
});

test('formatBytes shows unknown for a bad number and scales units', () => {
  assert.equal(formatBytes(Number.NaN), 'unknown');
  assert.equal(formatBytes(-1), 'unknown');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KiB');
  assert.equal(formatBytes(3 * 1024 * 1024), '3.0 MiB');
});
