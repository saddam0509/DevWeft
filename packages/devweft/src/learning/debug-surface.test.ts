// Debug/Failure lab surface presentation (learning-debug-and-failure-labs
// task 5.2, DW-026; EDU-05/08; AC-19/24/26; ADR-041): the canonical
// view-model both surfaces consume — seeded/simulated labels from
// provenance only, snapshot reset state, recovery state, all state in
// words. Pure derivation; viewing advances nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEBUG_LAB_LABEL,
  FAILURE_ACADEMY_LABEL,
  debugLabSurfaceView,
  debugLabSurfaceFocusOrder,
  debugLabPlainLines,
  failureLabSurfaceView,
  failureLabSurfaceFocusOrder,
  failureLabPlainLines,
  debugLabStepLabel,
  faultLabStatusLabel,
  type DebugLabSurfaceRecord,
  type FailureLabSurfaceRecord,
} from './debug-surface.ts';

const DEBUG_REC: DebugLabSurfaceRecord = {
  instanceId: 'inst-1',
  workspaceId: 'lab-1',
  defectId: 'duplicate-submit',
  step: 'reproduced',
  label: DEBUG_LAB_LABEL,
  snapshotSha256: 'abc123',
  verified: false,
  assistanceMode: 'practice-with-hints',
  isolatedRootCause: null,
  regression: { testId: 'reg-1', failedBefore: true, passedAfter: false, failedAt: 10, passedAt: null },
  missingEvidence: ['root-cause-isolated', 'fix-applied', 'regression-passed-after'],
};

const FAULT_REC: FailureLabSurfaceRecord = {
  instanceId: 'inst-2',
  workspaceId: 'lab-2',
  family: 'bad-release',
  label: FAILURE_ACADEMY_LABEL,
  status: 'recovered',
  snapshotSha256: 'def456',
  verified: false,
  recovery: null,
  leak: null,
  missingEvidence: ['rollback-verification hash check (recovered bytes must hash to the pinned snapshot)'],
};

test('debug lab surface: seeded label from provenance, step in words, snapshot reset state, missing evidence named', () => {
  const view = debugLabSurfaceView(DEBUG_REC, { reducedMotion: true });
  assert.equal(view.label, DEBUG_LAB_LABEL);
  assert.match(view.seededLabel, /seeded defect \(simulated\)/);
  assert.match(view.seededLabel, /snapshot abc123/);
  assert.match(view.seededLabel, /disposable lab copy/);
  assert.equal(view.currentStepId, 'step:reproduced');
  assert.equal(debugLabStepLabel('reproduced'), 'Reproduced');
  assert.equal(view.stateLabel, 'Reproduced');
  assert.match(view.announce, /Debug Lab inst-1/);
  assert.match(view.announce, /seeded defect \(simulated\)/);
  assert.match(view.announce, /Reproduced/);
  assert.match(view.announce, /root-cause-isolated/);
  // Snapshot reset is always offered as state, naming its scope.
  assert.equal(view.reset.available, true);
  assert.match(view.reset.label, /Reset lab snapshot/);
  assert.match(view.reset.scope, /lab copy only/);
  assert.match(view.reset.scope, /real project/);
  // Recovery state: unverified, missing evidence named, never claimed.
  assert.equal(view.recovery.verified, false);
  assert.match(view.recovery.label, /Not verified/);
  assert.deepEqual(view.recovery.missingEvidence, DEBUG_REC.missingEvidence);
  assert.equal(view.reducedMotion, true);
  assert.equal(view.motionDurationMs, 0);
  // Steps all keyboard-reachable in settled order.
  assert.deepEqual(debugLabSurfaceFocusOrder(DEBUG_REC), view.focusOrder);
  for (const step of view.steps) {
    assert.equal(step.keyboardReachable, true, `${step.stepId} keyboard reachable`);
    assert.ok(step.stateLabel.trim() !== '', `${step.stepId} state in words`);
    assert.ok(step.textEquivalent.trim() !== '', `${step.stepId} text equivalent`);
  }
});

test('debug lab surface: verified state names regression order; labels come from provenance only', () => {
  const verified: DebugLabSurfaceRecord = {
    ...DEBUG_REC,
    step: 'regression-verified',
    verified: true,
    isolatedRootCause: 'double charge on retry',
    regression: { testId: 'reg-1', failedBefore: true, passedAfter: true, failedAt: 10, passedAt: 20 },
    missingEvidence: [],
  };
  const view = debugLabSurfaceView(verified, { reducedMotion: false });
  assert.equal(view.recovery.verified, true);
  assert.match(view.recovery.label, /Verified/);
  assert.match(view.recovery.label, /failed.*seeded.*passed after/);
  assert.match(view.announce, /root cause isolated: double charge on retry/);
  assert.equal(view.motionDurationMs, 240);
  // A forged label is not copied: only the standing provenance label renders.
  const forged = debugLabSurfaceView({ ...DEBUG_REC, label: 'real production incident' as never }, { reducedMotion: false });
  assert.equal(forged.label, DEBUG_LAB_LABEL, 'standing label wins over a forged record label');
  assert.doesNotMatch(forged.announce, /real production incident/);
  // Unknown step renders verbatim, never guessed.
  assert.equal(debugLabStepLabel('odd-step' as never), 'odd-step');
});

test('failure lab surface: simulated label, recovery state, unverified claim refused wording', () => {
  const view = failureLabSurfaceView(FAULT_REC, { reducedMotion: true });
  assert.equal(view.label, FAILURE_ACADEMY_LABEL);
  assert.match(view.simulatedLabel, /simulated fault \(Failure Academy\)/);
  assert.match(view.simulatedLabel, /bad-release/);
  assert.equal(faultLabStatusLabel('recovered'), 'Recovered — verification still to run');
  assert.equal(view.currentStatusId, 'status:recovered');
  assert.equal(view.stateLabel, 'Recovered — verification still to run');
  assert.match(view.announce, /Failure Academy inst-2/);
  assert.match(view.announce, /simulated fault/);
  assert.match(view.announce, /rollback-verification/);
  // Claimed recovery is never verified recovery.
  assert.equal(view.recovery.verified, false);
  assert.match(view.recovery.label, /Not verified/);
  assert.deepEqual(view.recovery.missingEvidence, FAULT_REC.missingEvidence);
  assert.equal(view.reset.available, true);
  assert.match(view.reset.scope, /lab copy only/);
  for (const stop of view.stops) {
    assert.equal(stop.keyboardReachable, true, `${stop.stopId} keyboard reachable`);
    assert.ok(stop.stateLabel.trim() !== '', `${stop.stopId} state in words`);
    assert.ok(stop.textEquivalent.trim() !== '', `${stop.stopId} text equivalent`);
  }
  assert.deepEqual(failureLabSurfaceFocusOrder(FAULT_REC), view.focusOrder);
  // Verified fault lab names its recovery kind/check verbatim.
  const verified: FailureLabSurfaceRecord = {
    ...FAULT_REC,
    status: 'verified',
    verified: true,
    recovery: { kind: 'rollback', check: 'rollback verified by hash', at: 30 },
    missingEvidence: [],
  };
  const v = failureLabSurfaceView(verified, { reducedMotion: false });
  assert.equal(v.recovery.verified, true);
  assert.match(v.recovery.label, /Verified recovery \(rollback\)/);
  assert.match(v.recovery.label, /rollback verified by hash/);
  // Forged label never renders.
  const forged = failureLabSurfaceView({ ...FAULT_REC, label: 'live outage' as never }, { reducedMotion: false });
  assert.equal(forged.label, FAILURE_ACADEMY_LABEL);
  assert.doesNotMatch(forged.announce, /live outage/);
});

test('plain lines: TUI text equivalents, labels, reset + recovery state, no ANSI', () => {
  const debug = debugLabPlainLines(DEBUG_REC, { reducedMotion: true }).join('\n');
  assert.match(debug, /debug lab inst-1/);
  assert.match(debug, /seeded defect \(simulated\)/);
  assert.match(debug, /step:reproduced/);
  assert.match(debug, /state: Reproduced/);
  assert.match(debug, /reset: Reset lab snapshot/);
  assert.match(debug, /recovery: Not verified/);
  assert.match(debug, /missing: root-cause-isolated/);
  assert.doesNotMatch(debug, /\x1b\[/);

  const fault = failureLabPlainLines({ ...FAULT_REC, leak: { patternKind: 'synthetic-fake-secret', file: 'app.log', line: 3, rotationRecordId: null } }, { reducedMotion: true }).join('\n');
  assert.match(fault, /failure lab inst-2 \(bad-release\)/);
  assert.match(fault, /simulated fault \(Failure Academy\)/);
  assert.match(fault, /status:recovered/);
  assert.match(fault, /state: Recovered — verification still to run/);
  assert.match(fault, /reset: Reset lab snapshot/);
  assert.match(fault, /recovery: Not verified/);
  assert.doesNotMatch(fault, /\x1b\[/);
});

test('view derivation is pure: viewing advances nothing and returns frozen copies', () => {
  const before = structuredClone(DEBUG_REC);
  const a = debugLabSurfaceView(DEBUG_REC, { reducedMotion: false });
  const b = debugLabSurfaceView(DEBUG_REC, { reducedMotion: false });
  assert.deepEqual(DEBUG_REC, before, 'record untouched by derivation');
  assert.deepEqual(a.steps, b.steps);
  assert.notEqual(a.steps, b.steps, 'fresh copies, no shared mutation surface');
  // Mutating a returned view does not corrupt the next derivation.
  assert.throws(() => (a.steps as unknown[]).push({ stepId: 'injected' }), /not extensible|Cannot add property/);
  const c = debugLabSurfaceView(DEBUG_REC, { reducedMotion: false });
  assert.doesNotMatch(c.focusOrder.join(','), /injected/);
});
