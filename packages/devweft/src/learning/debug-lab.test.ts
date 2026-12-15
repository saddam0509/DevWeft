// Debug Lab seeded-defect lifecycle (learning-debug-and-failure-labs task
// 2.1, DW-026/DW-022; EDU-05; AC-24; ADR-013/017/022/026/041; design D2/D5):
// seed/snapshot/reset over the disposable instance, evidence steps
// logs → reproduce → isolate → fix → regression, the
// failed-before/passed-after ordering rule, the missing-failure-evidence
// refusal, the `challenge` no-reveal-without-attempt rule, and the real
// project staying byte-identical — against a temporary Store and lab copy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import type { LearningInstanceOutcome } from './instances.ts';
import { createExerciseWorkspaces, createMemoryWorkspaceStore, treeFingerprint } from './exercise-workspace.ts';
import {
  DEBUG_LAB_STEPS,
  DEBUG_LAB_LABEL,
  createCountingHostTestRunner,
  createDebugLab,
} from './debug-lab.ts';
import type {
  DebugLabOutcome,
  DebugLabRefusalReason,
  DebugLabTestCall,
} from './debug-lab.ts';

// The seeded defect: a duplicate-submit bug. submit() records an order on
// every call; the fix guards on the idempotency key (`seen.has(key)`).
const BUGGY = [
  'export function createSubmitter() {',
  '  const orders: string[] = [];',
  '  return {',
  '    orders,',
  '    submit(key: string) {',
  '      orders.push(key);',
  '      return orders.length;',
  '    },',
  '  };',
  '}',
  '',
].join('\n');

const FIXED = [
  'export function createSubmitter() {',
  '  const orders: string[] = [];',
  '  const seen = new Set<string>();',
  '  return {',
  '    orders,',
  '    submit(key: string) {',
  '      if (seen.has(key)) return orders.length;',
  '      seen.add(key);',
  '      orders.push(key);',
  '      return orders.length;',
  '    },',
  '  };',
  '}',
  '',
].join('\n');

const LOGS = [
  '2026-12-15T10:00:00Z INFO  checkout starting',
  '2026-12-15T10:00:01Z WARN  duplicate order key=ord-42 count=2',
  '2026-12-15T10:00:01Z ERROR checkout double-charged key=ord-42',
  '',
].join('\n');

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-debuglab-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

interface Scaffold {
  root: string;
  fixtureDir: string;
  projectDir: string;
  workspaceRoot: string;
}

function scaffold(): Scaffold {
  const root = tmpDir();
  const fixtureDir = join(root, 'fixture');
  const projectDir = join(root, 'project');
  mkdirSync(join(fixtureDir, 'src'), { recursive: true });
  mkdirSync(join(projectDir, 'src'), { recursive: true });
  writeFileSync(join(fixtureDir, 'src', 'submit.ts'), BUGGY);
  writeFileSync(join(fixtureDir, 'logs.txt'), LOGS);
  writeFileSync(join(projectDir, 'src', 'submit.ts'), 'export const realProject = "untouched";\n');
  writeFileSync(join(projectDir, 'README.md'), '# real project\n');
  return { root, fixtureDir, projectDir, workspaceRoot: join(root, 'lab-ws') };
}

interface Lab {
  labs: ReturnType<typeof createDebugLab>;
  store: Store;
  instances: ReturnType<typeof createLearningInstances>;
  calls: DebugLabTestCall[];
  /** Byte-fingerprint of the real project at scaffold time. */
  projectBefore: string;
}

function makeLab(s: Scaffold, over: { passOnSeeded?: boolean } = {}): Lab {
  const store: Store = openStore(join(s.root, 'devweft.db'));
  const instances = createLearningInstances(store);
  const workspaces = createExerciseWorkspaces({
    workspaceRoot: s.workspaceRoot,
    store: createMemoryWorkspaceStore(),
  });
  const counting = createCountingHostTestRunner(
    over.passOnSeeded ? () => true : (content) => content.includes('seen.has(key)'),
  );
  const labs = createDebugLab({
    instances,
    workspaces,
    fixtureDir: s.fixtureDir,
    testRunner: counting.runner,
    now: () => 1700000000000,
  });
  return { labs, store, instances, calls: counting.calls, projectBefore: treeFingerprint(s.projectDir) };
}

function okValue<T>(outcome: DebugLabOutcome<T>): T {
  if (outcome.status !== 'ok') {
    assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  }
  return (outcome as { value: T }).value;
}

function refused<T>(outcome: DebugLabOutcome<T>, reason?: DebugLabRefusalReason): void {
  assert.equal(outcome.status, 'refused', 'expected refused, got ok');
  if (reason !== undefined) {
    assert.equal((outcome as { reason: DebugLabRefusalReason }).reason, reason);
  }
}

function instanceOk<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

const SEED_INPUT = {
  instanceId: 'debug-inst-1',
  workspaceId: 'debug-ws-1',
  defectId: 'duplicate-submit',
  defectPath: 'src/submit.ts',
  logsPath: 'logs.txt',
  regressionTestId: 'duplicate-submit-regression',
  rootCause: 'submit() appended without checking the idempotency key',
  fixPath: 'src/submit.ts',
  fixedContent: FIXED,
};

test('closed step set names the EDU-05 evidence order and the seeded label', () => {
  assert.deepEqual([...DEBUG_LAB_STEPS], [
    'seeded',
    'investigating',
    'reproduced',
    'isolated',
    'fixed',
    'regression-verified',
  ]);
  assert.equal(DEBUG_LAB_LABEL, 'seeded defect (simulated)');
});

test('AC-24: reproduced, isolated, fixed, regression failed-before and passed-after completes the lab; real project untouched', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    const seeded = okValue(lab.labs.seedLab(SEED_INPUT));
    assert.equal(seeded.step, 'seeded');
    assert.equal(seeded.verified, false);
    assert.equal(seeded.label, DEBUG_LAB_LABEL);
    assert.equal(seeded.instanceId, 'debug-inst-1');
    assert.equal(seeded.workspaceId, 'debug-ws-1');
    assert.equal(seeded.defectId, 'duplicate-submit');
    // Snapshot hash pins the seeded bytes.
    assert.match(seeded.snapshotSha256, /^[0-9a-f]{64}$/);
    // The lab copy holds the seeded defect; the real project is untouched.
    const copy = readFileSync(join(s.workspaceRoot, 'debug-ws-1', 'src', 'submit.ts'), 'utf8');
    assert.equal(copy, BUGGY);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);

    // logs examined → investigating (evidence-only step; attempt recorded).
    const investigating = okValue(lab.labs.examineLogs('debug-inst-1', { note: 'duplicate order warnings in logs.txt' }));
    assert.equal(investigating.step, 'investigating');
    assert.equal(investigating.verified, false);

    // reproduce → the host test runner runs over the seeded copy and fails.
    const reproduced = okValue(await lab.labs.reproduce('debug-inst-1'));
    assert.equal(reproduced.step, 'reproduced');
    assert.equal(reproduced.regression.failedBefore, true);
    assert.equal(reproduced.regression.passedAfter, false);
    assert.equal(reproduced.verified, false);

    // isolate → root cause recorded against the lab copy.
    const isolated = okValue(lab.labs.isolate('debug-inst-1', { rootCause: 'submit() appended without checking the idempotency key' }));
    assert.equal(isolated.step, 'isolated');

    // fix → applied in the lab copy only.
    const fixed = okValue(lab.labs.applyFix('debug-inst-1'));
    assert.equal(fixed.step, 'fixed');
    assert.equal(fixed.verified, false);
    const fixedCopy = readFileSync(join(s.workspaceRoot, 'debug-ws-1', 'src', 'submit.ts'), 'utf8');
    assert.equal(fixedCopy, FIXED);
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore, 'fix touched only the lab copy');

    // regression after the fix → passes; both runs are evidence.
    const done = okValue(await lab.labs.runRegression('debug-inst-1'));
    assert.equal(done.step, 'regression-verified');
    assert.equal(done.verified, true);
    assert.equal(done.regression.failedBefore, true);
    assert.equal(done.regression.passedAfter, true);
    assert.ok(done.regression.failedAt !== null && done.regression.passedAt !== null);
    assert.ok((done.regression.passedAt as number) > (done.regression.failedAt as number), 'failed-before precedes passed-after');
    assert.deepEqual(done.missingEvidence, []);

    // Both runs are in the evidence: the instance trail carries them.
    const snap = instanceOk(lab.instances.getInstance('debug-inst-1'));
    assert.ok(snap.attempts.some((a) => a.outcome === 'failed'), 'failed run recorded as attempt evidence');
    assert.ok(snap.attempts.some((a) => a.outcome === 'passed'), 'passed run recorded as attempt evidence');

    // The real project is byte-identical throughout.
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('missing failure evidence: a fix whose regression was never run on the seeded code does not complete (AC-24 refusal)', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    okValue(lab.labs.seedLab(SEED_INPUT));
    okValue(lab.labs.examineLogs('debug-inst-1', { note: 'saw duplicate warnings' }));
    // Isolate + fix WITHOUT reproducing first: no failed run exists.
    const isolated = okValue(lab.labs.isolate('debug-inst-1', { rootCause: 'no idempotency guard' }));
    assert.equal(isolated.step, 'isolated');
    okValue(lab.labs.applyFix('debug-inst-1'));

    // Running the regression now (after the fix) passes — but there is no
    // recorded failure on the seeded code, so the lab stays unverified.
    const after = okValue(await lab.labs.runRegression('debug-inst-1'));
    assert.equal(after.step, 'fixed');
    assert.equal(after.verified, false);
    assert.equal(after.regression.failedBefore, false);
    assert.equal(after.regression.passedAfter, true);
    assert.ok(after.missingEvidence.some((m) => m.startsWith('regression-failed-before')));

    // assess() names the missing failure evidence explicitly.
    const assessed = okValue(lab.labs.assess('debug-inst-1'));
    assert.equal(assessed.verified, false);
    assert.ok(assessed.missingEvidence.some((m) => m.includes('failed') && m.includes('seeded')));

    // The ordering rule is refused structurally, not just unrewarded:
    // reproducing after the fix is impossible because the step has moved.
    const lateReproduce = await lab.labs.reproduce('debug-inst-1');
    refused(lateReproduce, 'out-of-order');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('challenge level withholds the root cause until an attempt is recorded', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    okValue(lab.labs.seedLab({ ...SEED_INPUT, assistanceMode: 'challenge' }));

    // No attempt yet: the root-cause reveal is refused, attempt-first shown.
    const reveal = lab.labs.revealRootCause('debug-inst-1');
    refused(reveal, 'root-cause-withheld');
    assert.ok((reveal as { detail: string }).detail.includes('attempt'));

    // Record an attempt (examine logs), then the reveal is allowed.
    okValue(lab.labs.examineLogs('debug-inst-1', { note: 'looking at the duplicate warnings' }));
    const revealed = okValue(lab.labs.revealRootCause('debug-inst-1'));
    assert.equal(revealed.rootCause, SEED_INPUT.rootCause);
    assert.equal(revealed.label, DEBUG_LAB_LABEL);
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('reset restores the seeded snapshot in the lab copy only; real project and sibling instance untouched', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    // A sibling instance that must survive the lab reset.
    instanceOk(lab.instances.createInstance({
      instanceId: 'sibling-1',
      packId: 'debug-pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:sib',
      lockRef: 'lock-1',
      locale: 'en',
      goals: ['keep me'],
      assistanceMode: 'full-guidance',
      projectRef: 'proj-1',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'debug-pack.intro', kind: 'content-block' }],
    }));

    okValue(lab.labs.seedLab(SEED_INPUT));
    okValue(lab.labs.examineLogs('debug-inst-1', { note: 'investigating' }));
    okValue(await lab.labs.reproduce('debug-inst-1'));
    okValue(lab.labs.isolate('debug-inst-1', { rootCause: 'no guard' }));
    okValue(lab.labs.applyFix('debug-inst-1'));
    assert.equal(readFileSync(join(s.workspaceRoot, 'debug-ws-1', 'src', 'submit.ts'), 'utf8'), FIXED);

    const reset = okValue(lab.labs.resetLab('debug-inst-1'));
    assert.equal(reset.step, 'seeded');
    assert.equal(reset.verified, false);
    assert.equal(reset.regression.failedBefore, false);
    assert.equal(reset.regression.passedAfter, false);
    // The lab copy is back to the seeded bytes.
    assert.equal(readFileSync(join(s.workspaceRoot, 'debug-ws-1', 'src', 'submit.ts'), 'utf8'), BUGGY);
    // The real project never moved.
    assert.equal(treeFingerprint(s.projectDir), lab.projectBefore);
    // The sibling instance is untouched.
    assert.equal(instanceOk(lab.instances.getInstance('sibling-1')).instance.instanceId, 'sibling-1');
    // The lab instance's attempt rows cleared with the reset (lab scope only):
    // a fresh snapshot shows the seeded step and no stale attempts.
    const snap = instanceOk(lab.instances.getInstance('debug-inst-1'));
    assert.equal(snap.attempts.length, 0, 'lab attempt rows cleared by reset');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('steps refuse out of order and unknown labs refuse honestly', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    refused(lab.labs.examineLogs('nope', { note: 'x' }), 'unknown-lab');
    refused(lab.labs.assess('nope'), 'unknown-lab');

    okValue(lab.labs.seedLab(SEED_INPUT));
    // Fix before reproduce/isolate refuses.
    refused(lab.labs.applyFix('debug-inst-1'), 'out-of-order');
    // Regression before the fix refuses.
    refused(await lab.labs.runRegression('debug-inst-1'), 'out-of-order');
    // Isolate before examining logs refuses.
    refused(lab.labs.isolate('debug-inst-1', { rootCause: 'x' }), 'out-of-order');
    // Reproduce before examining logs refuses.
    refused(await lab.labs.reproduce('debug-inst-1'), 'out-of-order');
    // Empty learner text refuses.
    refused(lab.labs.examineLogs('debug-inst-1', { note: '  ' }), 'empty-step');
    refused(lab.labs.examineLogs('debug-inst-1', { note: '' }), 'empty-step');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('seed refuses unsafe ids; viewing advances nothing', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    refused(lab.labs.seedLab({ ...SEED_INPUT, workspaceId: '../escape' }), 'invalid-input');
    refused(lab.labs.seedLab({ ...SEED_INPUT, defectPath: '../outside.ts' }), 'invalid-input');
    refused(lab.labs.seedLab({ ...SEED_INPUT, instanceId: '' }), 'invalid-input');
    assert.equal(existsSync(join(s.root, 'escape')), false);

    const seeded = okValue(lab.labs.seedLab(SEED_INPUT));
    // Reading the lab (assess/snapshot) records no evidence and moves nothing.
    const assessed = okValue(lab.labs.assess('debug-inst-1'));
    assert.equal(assessed.step, 'seeded');
    assert.equal(assessed.verified, false);
    const snap = okValue(lab.labs.snapshot('debug-inst-1'));
    assert.deepEqual(snap, seeded);
    assert.ok(assessed.missingEvidence.length > 0, 'missing evidence named while viewing');
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('a reproduce that passes on the seeded code records no failure-before evidence', async () => {
  const s = scaffold();
  const lab = makeLab(s, { passOnSeeded: true });
  try {
    okValue(lab.labs.seedLab(SEED_INPUT));
    okValue(lab.labs.examineLogs('debug-inst-1', { note: 'checking' }));
    // The seeded code already passes: reproduce records the pass but no
    // failed-before run, so the lab can never verify on this seed.
    const reproduced = okValue(await lab.labs.reproduce('debug-inst-1'));
    assert.equal(reproduced.step, 'reproduced');
    assert.equal(reproduced.regression.failedBefore, false);
    assert.ok(reproduced.missingEvidence.some((m) => m.startsWith('regression-failed-before')));
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});

test('counting runner records every host test call over the lab copy', async () => {
  const s = scaffold();
  const lab = makeLab(s);
  try {
    assert.equal(lab.calls.length, 0);
    okValue(lab.labs.seedLab(SEED_INPUT));
    okValue(lab.labs.examineLogs('debug-inst-1', { note: 'n' }));
    okValue(await lab.labs.reproduce('debug-inst-1'));
    assert.equal(lab.calls.length, 1);
    assert.equal(lab.calls[0]?.phase, 'seeded');
    okValue(lab.labs.isolate('debug-inst-1', { rootCause: 'r' }));
    okValue(lab.labs.applyFix('debug-inst-1'));
    okValue(await lab.labs.runRegression('debug-inst-1'));
    assert.equal(lab.calls.length, 2);
    assert.equal(lab.calls[1]?.phase, 'after-fix');
    assert.ok(lab.calls.every((c) => c.workspaceDir === join(s.workspaceRoot, 'debug-ws-1')));
  } finally {
    lab.store.close();
    cleanup(s.root);
  }
});
