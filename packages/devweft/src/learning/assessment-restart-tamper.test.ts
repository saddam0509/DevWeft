// R-Q10g task 3.4 (learning-assessment-portfolio; DW-026/DW-022;
// ADR-026/017; design D7; spec "Assessment records survive restart and
// stay local"): records restore with evidence links across a real store
// reopen; a tampered or missing linked artefact flags the record and
// marks its level for revision — detected via the EvidenceStore
// `verify()` hash contract, never content string-compare — while the
// recorded level itself is kept (restoration never silently re-grades,
// and flagged records are never dropped).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import type { EvidenceStore } from '../evidence/index.ts';
import { createLearningAssessments } from './assessment.ts';
import type { AssessmentOutcome } from './assessment.ts';

interface World {
  dir: string;
  dbFile: string;
  dataRoot: string;
  store: Store;
  evidence: EvidenceStore;
  assessments: ReturnType<typeof createLearningAssessments>;
  close(): void;
}

function openWorld(dir: string): World {
  const dbFile = join(dir, 'devweft.db');
  const dataRoot = join(dir, 'data');
  const store = openStore(dbFile);
  const evidence = createEvidenceStore({ store, dataRoot });
  return {
    dir,
    dbFile,
    dataRoot,
    store,
    evidence,
    assessments: createLearningAssessments(store, { evidence }),
    close: () => store.close(),
  };
}

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-assessment-restart-'));
}

function okValue<T>(outcome: AssessmentOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function setupEvidence(store: Store): void {
  // Evidence rows require a real task attempt to hang off (ADR-026).
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  const lease = store.acquireLease({ taskId: 't1', owner: 'w', ttlMs: 60_000 });
  assert.ok(lease, 'fixture lease');
  store.recordAttempt({ taskId: 't1', owner: 'w', token: lease.token, attempt: 1 });
}

function recordDemonstrated(world: World, evidenceHashes: readonly string[]): void {
  const record = okValue(world.assessments.record({
    assessmentId: 'assess-1',
    competencyId: 'competency.git-basics',
    criterionId: 'criterion.explains-commit',
    level: 'demonstrated',
    evidenceHashes: [...evidenceHashes],
    explainBackRef: 'explain-back-1',
    productCheckStatus: 'passed',
  }));
  assert.equal(record.level, 'demonstrated');
}

test('restart-resume: records restore with evidence links intact across a real store reopen, verified and unflagged', () => {
  const dir = tmpDir();
  try {
    const first = openWorld(dir);
    setupEvidence(first.store);
    const ev = first.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('chapter tests passed\n', 'utf8') });
    recordDemonstrated(first, [ev.sha256]);
    const before = okValue(first.assessments.get('assess-1'));
    first.close();

    // Real restart: a brand-new Store + EvidenceStore over the same files.
    const reopened = openWorld(dir);
    try {
      const restored = okValue(reopened.assessments.get('assess-1'));
      assert.deepEqual(restored, before);
      assert.deepEqual(restored?.evidenceHashes, [ev.sha256]);

      const view = okValue(reopened.assessments.getVerified('assess-1'));
      assert.ok(view, 'record restored after restart');
      assert.equal(view.record.level, 'demonstrated');
      assert.equal(view.flagged, false);
      assert.equal(view.needsRevision, false);
      assert.deepEqual(view.revisionReasons, []);
      assert.deepEqual(view.evidence.map((l) => [l.sha256, l.status]), [[ev.sha256, 'verified']]);
      assert.deepEqual(
        reopened.assessments.listForCompetencyVerified('competency.git-basics').map((v) => v.record.assessmentId),
        ['assess-1'],
      );
    } finally {
      reopened.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('tamper-flag: altered artefact bytes flag the record via verify() hashes, level kept and marked for revision', () => {
  const dir = tmpDir();
  const world = openWorld(dir);
  try {
    setupEvidence(world.store);
    const ev = world.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('original evidence bytes\n', 'utf8') });
    recordDemonstrated(world, [ev.sha256]);

    // Tamper with the stored blob: content no longer hashes to the record.
    writeFileSync(join(world.dataRoot, 'evidence', ev.sha256), Buffer.from('quietly edited evidence\n', 'utf8'));
    // The EvidenceStore contract is the source of truth for the flag.
    assert.equal(world.evidence.verify(ev.id).status, 'tampered');

    const view = okValue(world.assessments.getVerified('assess-1'));
    assert.ok(view, 'flagged record is kept, never dropped');
    assert.equal(view.record.level, 'demonstrated', 'restoration never silently re-grades');
    assert.equal(view.flagged, true);
    assert.equal(view.needsRevision, true);
    assert.equal(view.evidence[0]?.status, 'tampered');
    assert.ok(view.revisionReasons.some((r) => /tampered/.test(r)), view.revisionReasons.join('; '));

    // The stored record itself is untouched: still listed, level unchanged.
    assert.equal(okValue(world.assessments.get('assess-1'))?.level, 'demonstrated');
    const listed = world.assessments.listForCompetencyVerified('competency.git-basics');
    assert.equal(listed.length, 1);
    assert.equal(listed[0]?.needsRevision, true);

    // One tampered link among verified ones still flags the whole level.
    const ev2 = world.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('second clean artefact\n', 'utf8') });
    okValue(world.assessments.record({
      assessmentId: 'assess-2',
      competencyId: 'competency.git-basics',
      criterionId: 'criterion.explains-commit',
      level: 'developing',
      evidenceHashes: [ev2.sha256, ev.sha256],
    }));
    const mixed = okValue(world.assessments.getVerified('assess-2'));
    assert.deepEqual(mixed?.evidence.map((l) => l.status), ['verified', 'tampered']);
    assert.equal(mixed?.needsRevision, true);
    assert.equal(mixed?.record.level, 'developing');
  } finally {
    world.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('missing-flag: a deleted artefact (and a never-recorded hash) flag the record for revision, level kept', () => {
  const dir = tmpDir();
  const world = openWorld(dir);
  try {
    setupEvidence(world.store);
    const ev = world.evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('soon to be deleted\n', 'utf8') });
    recordDemonstrated(world, [ev.sha256]);
    rmSync(join(world.dataRoot, 'evidence', ev.sha256), { force: true });
    assert.equal(world.evidence.verify(ev.id).status, 'missing');

    const view = okValue(world.assessments.getVerified('assess-1'));
    assert.ok(view);
    assert.equal(view.record.level, 'demonstrated');
    assert.equal(view.flagged, true);
    assert.equal(view.needsRevision, true);
    assert.equal(view.evidence[0]?.status, 'missing');
    assert.ok(view.revisionReasons.some((r) => /missing/.test(r)), view.revisionReasons.join('; '));

    // A hash with no recorded evidence row at all verifies as missing too.
    const ghost = 'c'.repeat(64);
    okValue(world.assessments.record({
      assessmentId: 'assess-ghost',
      competencyId: 'competency.git-basics',
      criterionId: 'criterion.explains-commit',
      level: 'developing',
      evidenceHashes: [ghost],
    }));
    const ghostView = okValue(world.assessments.getVerified('assess-ghost'));
    assert.equal(ghostView?.evidence[0]?.status, 'missing');
    assert.equal(ghostView?.needsRevision, true);
    assert.equal(ghostView?.record.level, 'developing');
  } finally {
    world.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unverified, not silently trusted: without a bound evidence store every link is unknown and flagged for revision', () => {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    setupEvidence(store);
    const evidence = createEvidenceStore({ store, dataRoot: join(dir, 'data') });
    const ev = evidence.record({ taskId: 't1', attempt: 1, kind: 'log', content: Buffer.from('real artefact\n', 'utf8') });
    // Bound assessments verify; unbound ones must say so honestly.
    const unbound = createLearningAssessments(store);
    okValue(unbound.record({
      assessmentId: 'assess-1',
      competencyId: 'competency.git-basics',
      criterionId: 'criterion.explains-commit',
      level: 'developing',
      evidenceHashes: [ev.sha256],
    }));
    const view = okValue(unbound.getVerified('assess-1'));
    assert.equal(view?.evidence[0]?.status, 'unknown');
    assert.equal(view?.flagged, true);
    assert.equal(view?.needsRevision, true);
    assert.equal(view?.record.level, 'developing');
    assert.ok((view?.revisionReasons[0] ?? '').includes('could not be verified'));
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('verified view edges: unknown id reads null, blank id refuses, blank competency lists empty', () => {
  const dir = tmpDir();
  const world = openWorld(dir);
  try {
    assert.equal(okValue(world.assessments.getVerified('nope')), null);
    const refused = world.assessments.getVerified('  ');
    assert.equal(refused.status, 'refused');
    assert.deepEqual(world.assessments.listForCompetencyVerified('  '), []);
    assert.deepEqual(world.assessments.listForCompetencyVerified('competency.unknown'), []);
  } finally {
    world.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
