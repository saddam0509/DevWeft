// Debug Lab hint discipline per assistance level
// (learning-debug-and-failure-labs task 2.2, DW-026/DW-021; EDU-05;
// ADR-026/041; design D2/D5): the graduated hint ladder is per-level host
// data over the settled assistance seams. `independent` makes literally
// zero provider calls (counting fake-model proof) and works on
// deterministic checks + scripted deterministic hints only; hint
// escalation to the walkthrough rung never reveals the seeded defect's
// root cause at `challenge` before a recorded attempt (the 2.1
// no-reveal rule); full-guidance/practice/professional follow the settled
// assistance ladder. Tests run against a temporary Store and lab copy
// with the shipped no-inference counting fake as the model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import type { LearningAssistance, LearningInstanceOutcome } from './instances.ts';
import { createExerciseWorkspaces, createMemoryWorkspaceStore } from './exercise-workspace.ts';
import { createCountingHostTestRunner, createDebugLab } from './debug-lab.ts';
import type { DebugLabOutcome } from './debug-lab.ts';
import { createFakeMentorModel, createMentor } from './mentor.ts';
import type { FakeMentorModel } from './mentor.ts';
import { createAssistance } from './assistance.ts';
import type { Assistance } from './assistance.ts';
import { createDebugHints, debugHintPolicyFor } from './debug-hints.ts';
import type { DebugHintOutcome, DebugHintRefusalReason } from './debug-hints.ts';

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

const ROOT_CAUSE = 'submit() appended without checking the idempotency key';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-debughints-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

interface World {
  root: string;
  fixtureDir: string;
  workspaceRoot: string;
  store: Store;
  instances: ReturnType<typeof createLearningInstances>;
  labs: ReturnType<typeof createDebugLab>;
  assistance: Assistance;
  hints: ReturnType<typeof createDebugHints>;
  fake: FakeMentorModel;
  hostCalls: ReturnType<typeof createCountingHostTestRunner>['calls'];
}

function makeWorld(): World {
  const root = tmpDir();
  const fixtureDir = join(root, 'fixture');
  mkdirSync(join(fixtureDir, 'src'), { recursive: true });
  writeFileSync(join(fixtureDir, 'src', 'submit.ts'), BUGGY);
  writeFileSync(join(fixtureDir, 'logs.txt'), LOGS);
  const store: Store = openStore(join(root, 'devweft.db'));
  const instances = createLearningInstances(store);
  const workspaces = createExerciseWorkspaces({
    workspaceRoot: join(root, 'lab-ws'),
    store: createMemoryWorkspaceStore(),
  });
  const counting = createCountingHostTestRunner((content) => content.includes('seen.has(key)'));
  const labs = createDebugLab({
    instances,
    workspaces,
    fixtureDir,
    testRunner: counting.runner,
    now: () => 1700000000000,
  });
  const fake = createFakeMentorModel();
  const assistance = createAssistance({
    instances,
    mentor: createMentor({ model: fake }),
    checkpoint: (instanceId, patch) => {
      store.setLearningInstanceCheckpoint(instanceId, patch);
    },
  });
  const hints = createDebugHints({ instances, labs, assistance });
  return {
    root,
    fixtureDir,
    workspaceRoot: join(root, 'lab-ws'),
    store,
    instances,
    labs,
    assistance,
    hints,
    fake,
    hostCalls: counting.calls,
  };
}

function teardown(w: World): void {
  w.store.close();
  cleanup(w.root);
}

function okValue<T>(outcome: DebugLabOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function hintOk(outcome: DebugHintOutcome) {
  if (outcome.status !== 'ok') assert.fail(`expected hint ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { hint: NonNullable<unknown> }).hint as {
    instanceId: string;
    step: string;
    level: string;
    origin: string;
    rung: string | null;
    text: string;
    label: string;
  };
}

function hintRefused(outcome: DebugHintOutcome, reason?: DebugHintRefusalReason): void {
  assert.equal(outcome.status, 'refused', 'expected hint refused, got ok');
  if (reason !== undefined) {
    assert.equal((outcome as { reason: DebugHintRefusalReason }).reason, reason);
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
  rootCause: ROOT_CAUSE,
  fixPath: 'src/submit.ts',
  fixedContent: FIXED,
};

function seed(w: World, assistanceMode: LearningAssistance) {
  return okValue(w.labs.seedLab({ ...SEED_INPUT, assistanceMode }));
}

test('per-level debug hint policy is host data derived from the settled assistance policies', () => {
  const independent = debugHintPolicyFor('independent');
  assert.equal(independent.level, 'independent');
  assert.equal(independent.allowsGenerativeHints, false);
  assert.equal(independent.deterministicChecksOnly, true);
  assert.equal(independent.walkthroughGate, 'never');
  assert.equal(independent.maxRungWithoutAttempt, null);

  const challenge = debugHintPolicyFor('challenge');
  assert.equal(challenge.allowsGenerativeHints, true);
  assert.equal(challenge.deterministicChecksOnly, false);
  assert.equal(challenge.walkthroughGate, 'recorded-attempt');
  assert.equal(challenge.maxRungWithoutAttempt, 'partial-example');

  for (const level of ['full-guidance', 'practice-with-hints', 'professional-collaboration'] as const) {
    const policy = debugHintPolicyFor(level);
    assert.equal(policy.level, level);
    assert.equal(policy.allowsGenerativeHints, true);
    assert.equal(policy.deterministicChecksOnly, false);
    assert.equal(policy.walkthroughGate, 'none');
    assert.equal(policy.maxRungWithoutAttempt, 'walkthrough');
  }
});

test('independent: generative hints and direct help refuse before any model call (counting fake stays at zero); deterministic hint still serves', async () => {
  const w = makeWorld();
  try {
    seed(w, 'independent');

    const hint = await w.hints.requestHint('debug-inst-1');
    hintRefused(hint, 'independent-mode');
    assert.ok((hint as { detail: string }).detail.includes('independent (in-app restrictions only)'));

    const direct = await w.hints.requestDirectHelp('debug-inst-1');
    hintRefused(direct, 'independent-mode');

    // The 2.1 reveal stays withheld at independent too.
    const reveal = w.labs.revealRootCause('debug-inst-1');
    assert.equal(reveal.status, 'refused');

    // Counting-fake proof: literally zero provider (mentor model) calls.
    assert.equal(w.fake.calls.length, 0);

    // Deterministic scripted guidance still works, still zero calls.
    const deterministic = hintOk(w.hints.requestDeterministicHint('debug-inst-1'));
    assert.equal(deterministic.origin, 'deterministic');
    assert.equal(deterministic.rung, null);
    assert.equal(deterministic.level, 'independent');
    assert.match(deterministic.text, /logs/i);
    assert.ok(!deterministic.text.includes(ROOT_CAUSE), 'deterministic hint never names the root cause');
    assert.equal(w.fake.calls.length, 0);
  } finally {
    teardown(w);
  }
});

test('independent completes the whole lab on deterministic checks only, with zero model calls throughout', async () => {
  const w = makeWorld();
  try {
    seed(w, 'independent');

    okValue(w.labs.examineLogs('debug-inst-1', { note: 'duplicate warnings in the logs' }));
    // A hint ask mid-lab still refuses generatively and costs no call.
    hintRefused(await w.hints.requestHint('debug-inst-1'), 'independent-mode');
    assert.equal(w.fake.calls.length, 0);

    okValue(await w.labs.reproduce('debug-inst-1'));
    okValue(w.labs.isolate('debug-inst-1', { rootCause: 'no idempotency guard before appending' }));
    okValue(w.labs.applyFix('debug-inst-1'));
    const done = okValue(await w.labs.runRegression('debug-inst-1'));
    assert.equal(done.verified, true);
    assert.equal(done.step, 'regression-verified');

    // The host regression runner (deterministic check) ran twice; the
    // mentor model never ran at all.
    assert.equal(w.hostCalls.length, 2);
    assert.equal(w.fake.calls.length, 0);
    const snap = instanceOk(w.instances.getInstance('debug-inst-1'));
    assert.ok(snap.attempts.every((a) => a.assistanceMode === 'independent'));
  } finally {
    teardown(w);
  }
});

test('challenge: walkthrough escalation never reveals before a recorded attempt; lower rungs serve; after an attempt the walkthrough opens', async () => {
  const w = makeWorld();
  try {
    seed(w, 'challenge');

    // Direct help (walkthrough jump) before any attempt: refused at the
    // debug layer, before the mentor model is touched.
    hintRefused(await w.hints.requestDirectHelp('debug-inst-1'), 'root-cause-withheld');
    // Explicit walkthrough rung: same refusal.
    hintRefused(await w.hints.requestHint('debug-inst-1', { rung: 'walkthrough' }), 'root-cause-withheld');
    assert.equal(w.fake.calls.length, 0);

    // A lower rung serves pre-attempt and never carries the root cause.
    const first = hintOk(await w.hints.requestHint('debug-inst-1'));
    assert.equal(first.origin, 'mentor');
    assert.equal(first.rung, 'question');
    assert.equal(first.level, 'challenge');
    assert.ok(!first.text.includes(ROOT_CAUSE));
    assert.equal(w.fake.calls.length, 1);

    // Still no attempt recorded (a hint is not an attempt): walkthrough
    // stays withheld.
    hintRefused(await w.hints.requestDirectHelp('debug-inst-1'), 'root-cause-withheld');
    assert.equal(w.fake.calls.length, 1);

    // Record an attempt (examine the logs), then the walkthrough opens.
    okValue(w.labs.examineLogs('debug-inst-1', { note: 'looking at the duplicate warnings' }));
    const walkthrough = hintOk(await w.hints.requestDirectHelp('debug-inst-1'));
    assert.equal(walkthrough.rung, 'walkthrough');
    assert.equal(walkthrough.level, 'challenge');
    assert.equal(w.fake.calls.length, 2);
  } finally {
    teardown(w);
  }
});

test('full-guidance and practice-with-hints: the settled ladder steps up one rung at a time; direct help jumps to the walkthrough', async () => {
  for (const level of ['full-guidance', 'practice-with-hints', 'professional-collaboration'] as const) {
    const w = makeWorld();
    try {
      seed(w, level);

      const first = hintOk(await w.hints.requestHint('debug-inst-1'));
      assert.equal(first.rung, 'question', level);
      assert.equal(first.level, level);
      const second = hintOk(await w.hints.requestHint('debug-inst-1'));
      assert.equal(second.rung, 'concept', level);

      // Skipping rungs is refused by the settled mentor ladder, no call spent.
      const before = w.fake.calls.length;
      hintRefused(await w.hints.requestHint('debug-inst-1', { rung: 'walkthrough' }), 'hint-level-skipped');
      assert.equal(w.fake.calls.length, before);

      // Direct help jumps straight to the walkthrough (no attempt needed
      // at these levels — the none gate).
      const direct = hintOk(await w.hints.requestDirectHelp('debug-inst-1'));
      assert.equal(direct.rung, 'walkthrough', level);
      assert.ok(w.fake.calls.length > before);
    } finally {
      teardown(w);
    }
  }
});

test('a level switch to independent takes effect immediately for debug hints, and back', async () => {
  const w = makeWorld();
  try {
    seed(w, 'practice-with-hints');
    hintOk(await w.hints.requestHint('debug-inst-1'));
    assert.equal(w.fake.calls.length, 1);

    instanceOk(w.assistance.switchLevel('debug-inst-1', 'independent'));
    hintRefused(await w.hints.requestHint('debug-inst-1'), 'independent-mode');
    hintRefused(await w.hints.requestDirectHelp('debug-inst-1'), 'independent-mode');
    assert.equal(w.fake.calls.length, 1, 'no model call after switching to independent');
    const deterministic = hintOk(w.hints.requestDeterministicHint('debug-inst-1'));
    assert.equal(deterministic.level, 'independent');
    assert.equal(w.fake.calls.length, 1);

    // Switching to challenge: walkthrough withheld until an attempt.
    instanceOk(w.assistance.switchLevel('debug-inst-1', 'challenge'));
    hintRefused(await w.hints.requestDirectHelp('debug-inst-1'), 'root-cause-withheld');
    assert.equal(w.fake.calls.length, 1);
    okValue(w.labs.examineLogs('debug-inst-1', { note: 'now investigating' }));
    const opened = hintOk(await w.hints.requestDirectHelp('debug-inst-1'));
    assert.equal(opened.level, 'challenge');
    assert.equal(opened.rung, 'walkthrough');
  } finally {
    teardown(w);
  }
});

test('deterministic hints follow the lab step and never name the defect; asking for hints advances nothing', async () => {
  const w = makeWorld();
  try {
    const seeded = seed(w, 'practice-with-hints');

    const atSeeded = hintOk(w.hints.requestDeterministicHint('debug-inst-1'));
    assert.equal(atSeeded.step, 'seeded');
    assert.match(atSeeded.text, /logs/i);

    // A generative hint records guidance history but moves no lab step.
    hintOk(await w.hints.requestHint('debug-inst-1'));
    const afterHint = okValue(w.labs.snapshot('debug-inst-1'));
    assert.equal(afterHint.step, seeded.step);
    assert.equal(w.fake.calls.length, 1);

    okValue(w.labs.examineLogs('debug-inst-1', { note: 'investigating' }));
    const atInvestigating = hintOk(w.hints.requestDeterministicHint('debug-inst-1'));
    assert.equal(atInvestigating.step, 'investigating');
    assert.match(atInvestigating.text, /reproduce/i);
    assert.notEqual(atInvestigating.text, atSeeded.text);
    assert.ok(!atInvestigating.text.includes(ROOT_CAUSE));
    // The lab copy still holds the seeded bytes (hints never mutate it).
    assert.equal(readFileSync(join(w.workspaceRoot, 'debug-ws-1', 'src', 'submit.ts'), 'utf8'), BUGGY);
  } finally {
    teardown(w);
  }
});

test('unknown labs, missing instances and invalid rungs refuse honestly with no model call', async () => {
  const w = makeWorld();
  try {
    hintRefused(await w.hints.requestHint('nope'), 'no-instance');
    hintRefused(w.hints.requestDeterministicHint('nope'), 'no-instance');

    seed(w, 'practice-with-hints');
    hintRefused(await w.hints.requestHint('debug-inst-1', { rung: 'bogus' as never }), 'invalid-input');
    hintRefused(await w.hints.requestHint(''), 'invalid-input');

    // An instance with no seeded lab: hints refuse as unknown-lab.
    instanceOk(w.instances.createInstance({
      instanceId: 'plain-1',
      packId: 'plain',
      packVersion: '1.0.0',
      packDigest: 'sha256:plain',
      lockRef: 'lock-1',
      locale: 'en',
      goals: ['plain'],
      assistanceMode: 'practice-with-hints',
      projectRef: 'proj-1',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'debug-lab.exercise', kind: 'lab' }],
    }));
    hintRefused(await w.hints.requestHint('plain-1'), 'unknown-lab');
    hintRefused(w.hints.requestDeterministicHint('plain-1'), 'unknown-lab');

    assert.equal(w.fake.calls.length, 0);
  } finally {
    teardown(w);
  }
});
