// R-Q04c task 2.3 (learning-primitives-and-progress; DW-026; ADR-017):
// instance/attempt/hint-event tables via a forward-only Store migration,
// the pin fields, lifecycle derivation from evidence, and
// needs-reassessment propagation — against a real temporary Store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  INSTANCE_LIFECYCLE_STATES,
  LEARNING_ASSISTANCE_MODES,
  createLearningInstances,
} from './instances.ts';
import type { InstanceRefusalReason, LearningInstanceOutcome } from './instances.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-prim-store-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function pin(over: Partial<Parameters<ReturnType<typeof createLearningInstances>['createInstance']>[0]> = {}) {
  return {
    instanceId: 'inst-1',
    packId: 'git-basics',
    packVersion: '1.2.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: 'full-guidance' as const,
    projectRef: 'proj-1',
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' as const },
      { id: 'git-basics.commit', kind: 'checkpoint' as const },
      { id: 'git-basics.lab', kind: 'lab' as const },
    ],
    checkpointPrimitiveIds: ['git-basics.commit'],
    ...over,
  };
}

function okValue<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: LearningInstanceOutcome<T>): InstanceRefusalReason {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: InstanceRefusalReason }).reason;
}

test('closed sets name the brief lifecycle states and assistance levels', () => {
  assert.deepEqual([...INSTANCE_LIFECYCLE_STATES], [
    'not-started', 'active', 'awaiting-evidence', 'checkpoint-complete',
    'complete', 'paused', 'blocked', 'failed-attempt',
    'needs-reassessment', 'archived',
  ]);
  assert.deepEqual([...LEARNING_ASSISTANCE_MODES], [
    'full-guidance', 'practice-with-hints', 'challenge', 'independent',
    'professional-collaboration',
  ]);
});

test('create pins every field and derivation starts not-started (scenario: pin fields)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const created = okValue(instances.createInstance(pin()));
    assert.equal(created.instance.packId, 'git-basics');
    assert.equal(created.instance.packVersion, '1.2.0');
    assert.equal(created.instance.packDigest, 'sha256:abc123');
    assert.equal(created.instance.lockRef, 'lock-7');
    assert.equal(created.instance.locale, 'en');
    assert.deepEqual(created.instance.goals, ['learn-git']);
    assert.equal(created.instance.assistanceMode, 'full-guidance');
    assert.equal(created.instance.projectRef, 'proj-1');
    assert.equal(created.instance.branchRef, 'main');
    assert.equal(created.instance.rubricVersion, 'rubric-3');
    assert.equal(created.derived.state, 'not-started');
    assert.equal(created.derived.progress.verifiedRequired, 0);
    assert.equal(created.derived.progress.totalRequired, 3);
    // Idempotent re-create with the identical pin returns the same instance.
    const again = okValue(instances.createInstance(pin()));
    assert.equal(again.instance.instanceId, 'inst-1');
    // A different pin for the same id refuses.
    assert.equal(
      refusedReason(instances.createInstance(pin({ packVersion: '2.0.0' }))),
      'version-conflict',
    );
    // Raw rows live in the learner store tables (never pack dirs).
    const raw = new DatabaseSync(join(dir, 'devweft.db'), { readOnly: true });
    try {
      const tables = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String(r.name));
      for (const t of ['learning_instances', 'learning_attempts', 'learning_hint_events']) {
        assert.ok(tables.includes(t), `missing table ${t}`);
      }
      const cols = raw.prepare('PRAGMA table_info(learning_instances)').all().map((r) => String(r.name));
      for (const c of ['pack_id', 'pack_version', 'pack_digest', 'lock_ref', 'locale', 'goals_json', 'assistance_mode', 'project_ref', 'branch_ref', 'rubric_version', 'recovery_checkpoint_json']) {
        assert.ok(cols.includes(c), `missing pin column ${c}`);
      }
    } finally {
      raw.close();
    }
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('checkpoint-complete derives from verified required evidence (scenario: Checkpoint completes on evidence)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    // Attempts alone never advance progress (ECO-05): start an attempt on the
    // checkpoint primitive without verification.
    okValue(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      assistanceMode: 'full-guidance', outcome: 'attempted',
    }));
    let snapshot = okValue(instances.getInstance('inst-1'));
    // D3: an attempt in progress derives `active`, but progress (ECO-05)
    // stays 0 until evidence verifies.
    assert.equal(snapshot.derived.state, 'active');
    assert.equal(snapshot.derived.progress.verifiedRequired, 0);
    // Verify the checkpoint primitive on supplied evidence.
    const verified = okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: ['ev-commit-1'], verified: true,
    }));
    assert.equal(verified.derived.state, 'checkpoint-complete');
    snapshot = okValue(instances.getInstance('inst-1'));
    assert.equal(snapshot.derived.state, 'checkpoint-complete');
    assert.deepEqual(snapshot.derived.checkpointPrimitiveIds, ['git-basics.commit']);
    assert.equal(snapshot.derived.nextEligiblePrimitiveId, 'git-basics.intro');
    assert.equal(snapshot.derived.progress.verifiedRequired, 1);
    assert.ok(snapshot.derived.progress.percent >= 0 && snapshot.derived.progress.percent < 100);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('complete requires every required primitive verified plus learner close (scenario: completion distinct)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    // Learner close before all verified refuses.
    assert.equal(refusedReason(instances.closeInstance('inst-1')), 'invalid-transition');
    for (const id of ['git-basics.intro', 'git-basics.commit', 'git-basics.lab']) {
      okValue(instances.recordPrimitiveVerification({
        instanceId: 'inst-1', primitiveId: id, evidenceRefs: [`ev-${id}`], verified: true,
      }));
    }
    const closed = okValue(instances.closeInstance('inst-1'));
    assert.equal(closed.derived.state, 'complete');
    assert.equal(closed.derived.progress.percent, 100);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('undermined completion propagates needs-reassessment (scenario: Undermined completion needs reassessment)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: ['ev-commit-1'], verified: true,
    }));
    assert.equal(okValue(instances.getInstance('inst-1')).derived.state, 'checkpoint-complete');
    // Evidence stops verifying: the checkpoint is undermined.
    const undermined = okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: [], verified: false, detail: 'evidence revised: ev-commit-1 withdrawn',
    }));
    assert.equal(undermined.derived.state, 'needs-reassessment');
    assert.ok(undermined.derived.detail?.includes('git-basics.commit'));
    // Re-verifying clears the reassessment.
    const restored = okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      evidenceRefs: ['ev-commit-2'], verified: true,
    }));
    assert.equal(restored.derived.state, 'checkpoint-complete');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('failed attempt records failed-attempt with the checker reason and keeps prior evidence (scenario: Failed attempt keeps the path open)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro',
      evidenceRefs: ['ev-intro-1'], verified: true,
    }));
    const failed = okValue(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.lab',
      assistanceMode: 'practice-with-hints', outcome: 'failed',
      detail: 'tests-pass: 2 tests failing',
    }));
    assert.equal(failed.derived.state, 'failed-attempt');
    assert.equal(failed.attempt.outcome, 'failed');
    assert.equal(failed.attempt.assistanceMode, 'practice-with-hints');
    const snapshot = okValue(instances.getInstance('inst-1'));
    // Prior verified evidence stays intact.
    assert.equal(snapshot.derived.progress.verifiedRequired, 1);
    assert.ok(snapshot.attempts.some((a) => a.outcome === 'failed' && a.detail?.includes('2 tests failing')));
    // Retry is possible: a new attempt + verification moves past it.
    const passed = okValue(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.lab',
      assistanceMode: 'practice-with-hints', outcome: 'passed',
      evidenceRefs: ['ev-lab-1'],
    }));
    assert.notEqual(passed.derived.state, 'failed-attempt');
    okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.lab',
      evidenceRefs: ['ev-lab-1'], verified: true,
    }));
    assert.equal(okValue(instances.getInstance('inst-1')).derived.progress.verifiedRequired, 2);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('hint events are recorded with level and never advance progress (ECO-05)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    const hint = okValue(instances.recordHintEvent({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
      hintLevel: 'concept', kind: 'mentor-hint',
    }));
    assert.equal(hint.hintLevel, 'concept');
    const snapshot = okValue(instances.getInstance('inst-1'));
    assert.equal(snapshot.derived.state, 'not-started');
    assert.equal(snapshot.derived.progress.verifiedRequired, 0);
    assert.equal(snapshot.hintEvents.length, 1);
    assert.equal(refusedReason(instances.recordHintEvent({
      instanceId: 'inst-1', primitiveId: 'unknown.prim', hintLevel: 'concept', kind: 'mentor-hint',
    })), 'unknown-primitive');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('awaiting-evidence when the next eligible primitive needs unsupplied evidence', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin({
      requiredPrimitives: [
        { id: 'p.artefact', kind: 'artefact-ref' },
        { id: 'p.check', kind: 'checkpoint' },
      ],
      checkpointPrimitiveIds: ['p.check'],
    })));
    okValue(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'p.artefact',
      evidenceRefs: [], verified: false, awaitingEvidence: true,
      detail: 'awaiting learner artefact',
    }));
    const snapshot = okValue(instances.getInstance('inst-1'));
    assert.equal(snapshot.derived.state, 'awaiting-evidence');
    assert.equal(snapshot.derived.nextEligiblePrimitiveId, 'p.artefact');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('pause, block and archive are explicit lifecycle overlays', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    assert.equal(okValue(instances.setLifecycleOverlay('inst-1', 'paused')).derived.state, 'paused');
    assert.equal(okValue(instances.setLifecycleOverlay('inst-1', 'blocked')).derived.state, 'blocked');
    assert.equal(okValue(instances.setLifecycleOverlay('inst-1', 'active')).derived.state, 'not-started');
    okValue(instances.setLifecycleOverlay('inst-1', 'archived'));
    assert.equal(okValue(instances.getInstance('inst-1')).derived.state, 'archived');
    // Archived instances refuse further attempts/hints.
    assert.equal(refusedReason(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro',
      assistanceMode: 'full-guidance', outcome: 'attempted',
    })), 'invalid-transition');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('reset removes only learner rows for that instance (scenario: Reset removes only learner state)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    okValue(instances.createInstance(pin({ instanceId: 'inst-2' })));
    okValue(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro',
      assistanceMode: 'full-guidance', outcome: 'attempted',
    }));
    assert.equal(okValue(instances.resetInstance('inst-1')), true);
    assert.equal(refusedReason(instances.getInstance('inst-1')), 'no-instance');
    assert.equal(okValue(instances.getInstance('inst-2')).instance.instanceId, 'inst-2');
    assert.equal(okValue(instances.resetInstance('inst-1')), false);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('invalid pins and unknown instances are refused', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    assert.equal(refusedReason(instances.createInstance(pin({ packDigest: '' }))), 'invalid-input');
    assert.equal(refusedReason(instances.createInstance(pin({ assistanceMode: 'bogus' as never }))), 'invalid-input');
    assert.equal(refusedReason(instances.createInstance(pin({ requiredPrimitives: [] }))), 'invalid-input');
    assert.equal(refusedReason(instances.getInstance('missing')), 'no-instance');
    okValue(instances.createInstance(pin()));
    assert.equal(refusedReason(instances.recordAttempt({
      instanceId: 'inst-1', primitiveId: 'nope', assistanceMode: 'full-guidance', outcome: 'attempted',
    })), 'unknown-primitive');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('migration 22 is forward-only and idempotent; v21 databases migrate forward (ADR-017)', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 30);
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  const v21 = openStore(file, { migrations: MIGRATIONS.slice(0, 21) });
  assert.equal(v21.schemaVersion(), 21);
  v21.insertMissionEnrolment({
    projectId: 'proj-1', missionId: 'm-1', missionVersion: '1.0.0',
    chapters: [{ id: 'c1', position: 0 }],
  });
  v21.close();

  const store = openStore(file);
  try {
    assert.equal(store.schemaVersion(), 30);
    assert.ok(store.getMissionEnrolment('proj-1', 'm-1'), 'v21 mission rows survive migration 22');
    const instances = createLearningInstances(store);
    okValue(instances.createInstance(pin()));
    assert.equal(okValue(instances.getInstance('inst-1')).derived.state, 'not-started');
  } finally {
    store.close();
  }
  // Idempotent reopen: no duplicate schema_version rows, still latest (24).
  const again = openStore(file);
  try {
    assert.equal(again.schemaVersion(), 30);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const versions = raw.prepare('SELECT version FROM schema_version ORDER BY version').all().map((r) => Number(r.version));
      assert.deepEqual(versions, MIGRATIONS.map((m) => m.version));
      assert.equal(raw.prepare('PRAGMA user_version').get()?.user_version, 30);
    } finally {
      raw.close();
    }
  } finally {
    again.close();
    cleanup(dir);
  }
});
