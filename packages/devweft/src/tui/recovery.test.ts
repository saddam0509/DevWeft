import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRecoveryBytes, recoveryLines } from './recovery.ts';

const REPORT = {
  ok: true,
  storeFile: '/data/devweft.db',
  schemaVersion: 29,
  latestSchemaVersion: 29,
  counts: { tasks: 2, events: 5, evidence: 1, projects: 1, schemaVersion: 29 },
  integrity: [],
  foreignKeyViolations: 0,
  sizes: { bytes: 4096, walBytes: 1024, shmBytes: 0 },
  evidence: { rows: 1, files: 1, missingFiles: [], missingTotal: 0, untrackedFiles: [], untrackedTotal: 0, checkedDir: '/data/evidence' },
  snapshots: [{ file: '/data/devweft.db.pre-migration-v28.db', version: 28, bytes: 2048, createdAt: 1700000000000, verified: true, problems: [] }],
  problems: [],
};

test('recoveryLines renders health, evidence and verified snapshots', () => {
  const lines = recoveryLines(REPORT, 200);
  const text = lines.join('\n');
  assert.match(text, /Store recovery — healthy/);
  assert.match(text, /schema: v29/);
  assert.match(text, /integrity: ok/);
  assert.match(text, /foreign keys: 0 violation\(s\)/);
  assert.match(text, /evidence: 1 row\(s\), 1 file\(s\) — all matched/);
  assert.match(text, /snapshots: 1/);
  assert.match(text, /v28 .* verified/);
  assert.match(text, /devweft backup restore <snapshot> --force/);
});

test('recoveryLines reports problems, damage and an empty snapshot list honestly', () => {
  const lines = recoveryLines(
    {
      ...REPORT,
      ok: false,
      integrity: ['database disk image is malformed'],
      foreignKeyViolations: 2,
      problems: ['2 foreign-key violation(s)'],
      snapshots: [{ file: '/x', version: 27, bytes: 10, createdAt: 0, verified: false, problems: ['checksum mismatch'] }],
      evidence: { rows: 2, files: 1, missingFiles: ['a'], missingTotal: 1, untrackedFiles: [], untrackedTotal: 0, checkedDir: '/data/evidence' },
    },
    200,
  );
  const text = lines.join('\n');
  assert.match(text, /1 problem\(s\)/);
  assert.match(text, /integrity: database disk image is malformed/);
  assert.match(text, /evidence: 2 row\(s\), 1 file\(s\) — 1 missing, 0 untracked/);
  assert.match(text, /v27 .* damaged/);
  assert.match(text, /! 2 foreign-key violation\(s\)/);
  assert.match(recoveryLines({ ...REPORT, snapshots: [] }, 200).join('\n'), /snapshots: none yet/);
});

test('recoveryLines refuses a malformed payload and clips long lines', () => {
  assert.deepEqual(recoveryLines(null), ['recovery report unavailable']);
  const long = recoveryLines({ ...REPORT, storeFile: '/data/' + 'x'.repeat(200) }, 40);
  for (const line of long) assert.ok(line.length <= 40, line);
});

test('formatRecoveryBytes stays honest about unknown sizes', () => {
  assert.equal(formatRecoveryBytes(Number.NaN), 'unknown');
  assert.equal(formatRecoveryBytes(2048), '2.0 KiB');
});
