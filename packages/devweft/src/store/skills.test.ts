import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from './index.ts';
import type { Store } from './index.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-store-skills-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('fresh database migrates to the latest version with the skill intake tables', () => {
  const dir = tmpDir();
  try {
    const file = join(dir, 'devweft.db');
    const store: Store = openStore(file);
    assert.equal(store.schemaVersion(), LATEST_SCHEMA_VERSION);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => r.version);
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version) /* R-U02b review: v17 gap until R-U03b lands */);
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, LATEST_SCHEMA_VERSION);
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => r.name);
      for (const t of ['skill_intakes', 'skill_findings', 'skill_scan_runs', 'skill_approvals']) {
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

test('skill intake, findings, scan runs and approvals round-trip through the store accessors', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    store.insertSkillIntake({
      id: 'intake-1',
      quarantinePath: '/data/quarantine/intake-1',
      sourceName: 'table-format',
      origin: 'local-folder',
    });
    assert.deepEqual(store.getSkillIntake('intake-1'), {
      id: 'intake-1',
      quarantinePath: '/data/quarantine/intake-1',
      sourceName: 'table-format',
      kind: 'skill',
      origin: 'local-folder',
      licence: null,
      treeDigest: null,
      provisionalRisk: null,
      status: 'quarantined',
      createdAt: 1000,
      updatedAt: 1000,
    });

    store.updateSkillInspection('intake-1', {
      licence: 'MIT',
      treeDigest: 'abc123',
      provisionalRisk: 'medium',
      status: 'inspected',
    });
    const updated = store.getSkillIntake('intake-1');
    assert.equal(updated?.licence, 'MIT');
    assert.equal(updated?.treeDigest, 'abc123');
    assert.equal(updated?.provisionalRisk, 'medium');
    assert.equal(updated?.status, 'inspected');

    store.replaceSkillFindings('intake-1', [
      { severity: 'medium', code: 'executable', filePath: 'run.sh', line: null, message: 'executable file' },
      { severity: 'high', code: 'binary', filePath: 'tool', line: 3, message: 'binary file' },
    ]);
    const findings = store.listSkillFindings('intake-1');
    assert.equal(findings.length, 2);
    assert.equal(findings[0]?.code, 'executable');
    assert.equal(findings[0]?.scanner, 'builtin');
    assert.equal(findings[0]?.scannerVersion, null);
    assert.equal(findings[1]?.code, 'binary');
    assert.equal(findings[1]?.line, 3);

    // Re-inspection replaces the findings set rather than appending to it.
    store.replaceSkillFindings('intake-1', [
      { severity: 'low', code: 'info', filePath: null, line: null, message: 'note' },
    ]);
    assert.deepEqual(store.listSkillFindings('intake-1').map((f) => f.code), ['info']);

    const runId = store.recordSkillScanRun({
      intakeId: 'intake-1',
      scanner: 'skillspector',
      scannerVersion: '1.0.0',
      completed: false,
      findingCount: 0,
    });
    assert.ok(runId > 0);
    const runs = store.listSkillScanRuns('intake-1');
    assert.equal(runs.length, 1);
    assert.equal(runs[0]?.completed, false);
    assert.equal(runs[0]?.findingCount, 0);

    const approvalId = store.recordSkillApproval({
      intakeId: 'intake-1',
      treeDigest: 'abc123',
      approver: 'owner',
      kind: 'approval',
      reason: null,
    });
    assert.ok(approvalId > 0);
    const approvals = store.listSkillApprovals('intake-1');
    assert.equal(approvals.length, 1);
    assert.equal(approvals[0]?.approver, 'owner');
    assert.equal(approvals[0]?.treeDigest, 'abc123');

    assert.deepEqual(store.listSkillIntakes().map((i) => i.id), ['intake-1']);
    assert.equal(store.getSkillIntake('missing'), null);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('findings for an unknown intake are refused by the foreign key', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.throws(
      () =>
        store.replaceSkillFindings('ghost', [
          { severity: 'high', code: 'binary', filePath: 'tool', line: null, message: 'binary file' },
        ]),
      /FOREIGN KEY/,
    );
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('updateSkillStatus changes only the status (M3-04 decision transitions)', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'), { now: () => 1000 });
    store.insertSkillIntake({
      id: 'intake-status',
      quarantinePath: '/data/quarantine/intake-status',
      sourceName: 'table-format',
      origin: 'local-folder',
    });
    store.updateSkillInspection('intake-status', {
      licence: 'MIT',
      treeDigest: 'digest-1',
      provisionalRisk: 'high',
      status: 'inspected',
    });
    store.updateSkillStatus('intake-status', 'blocked');
    const row = store.getSkillIntake('intake-status');
    assert.equal(row?.status, 'blocked');
    assert.equal(row?.licence, 'MIT');
    assert.equal(row?.treeDigest, 'digest-1');
    assert.equal(row?.provisionalRisk, 'high');
    assert.throws(() => store.updateSkillStatus('intake-status', '  '), /status is required/);
    assert.throws(() => store.updateSkillStatus('ghost', 'blocked'), /not found/);
    store.close();
  } finally {
    cleanup(dir);
  }
});

test('updating the inspection of an unknown intake throws instead of creating one', () => {
  const dir = tmpDir();
  try {
    const store = openStore(join(dir, 'devweft.db'));
    assert.throws(
      () => store.updateSkillInspection('ghost', { licence: null, treeDigest: 'x', provisionalRisk: 'low', status: 'inspected' }),
      /not found/,
    );
    assert.equal(store.getSkillIntake('ghost'), null);
    store.close();
  } finally {
    cleanup(dir);
  }
});
