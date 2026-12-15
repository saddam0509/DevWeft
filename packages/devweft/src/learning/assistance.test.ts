// R-Q04d task 3.1 (learning-primitives-and-progress; DW-026/DW-021;
// ADR-021/022/041; design D5; brief §7.2): assistance levels as recorded
// per-attempt policy. Level switching preserves progress and never touches
// sandbox/spend/permissions; `independent` makes zero provider calls while
// deterministic checks still run (AC-29, counting-fake proof); the level is
// recorded per attempt. Tests run against a real temporary Store with the
// shipped no-inference counting fake as the model — no network, no inference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, type Store } from '../store/index.ts';
import { createLearningInstances, type LearningInstanceOutcome } from './instances.ts';
import { createFakeMentorModel, createMentor, type FakeMentorModel } from './mentor.ts';
import { createLearningPresets, createMemoryPresetPersistence } from './presets.ts';
import {
  ASSISTANCE_LEVELS,
  INDEPENDENT_ASSISTANCE_LABEL,
  canOfferWalkthrough,
  createAssistance,
  policyFor,
  type Assistance,
  type AssistanceGuidanceOutcome,
} from './assistance.ts';
import type { CheckRunContext } from './checks.ts';

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-prim-assist-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function pin(over: Record<string, unknown> = {}) {
  return {
    instanceId: 'inst-1',
    packId: 'git-basics',
    packVersion: '1.2.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: 'practice-with-hints' as const,
    projectRef: 'proj-1',
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' as const },
      { id: 'git-basics.commit', kind: 'checkpoint' as const },
    ],
    checkpointPrimitiveIds: ['git-basics.commit'],
    ...over,
  };
}

function okValue<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function guidanceOk(outcome: AssistanceGuidanceOutcome) {
  if (outcome.status !== 'ok') assert.fail(`expected guidance ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { output: { level?: string; kind: string } }).output;
}

function guidanceReason(outcome: AssistanceGuidanceOutcome): string {
  if (outcome.status !== 'refused') assert.fail('expected guidance refused');
  return (outcome as { reason: string }).reason;
}

function setup(options: { assistanceMode?: string; mentor?: boolean } = {}) {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  const instances = createLearningInstances(store);
  const fake: FakeMentorModel = createFakeMentorModel();
  const assist: Assistance = createAssistance({
    instances,
    ...(options.mentor === false ? {} : { mentor: createMentor({ model: fake }) }),
    checkpoint: (instanceId, patch) => {
      store.setLearningInstanceCheckpoint(instanceId, patch);
    },
  });
  okValue(instances.createInstance(pin({ assistanceMode: options.assistanceMode ?? 'practice-with-hints' })));
  return { dir, store, instances, fake, assist };
}

function teardown(s: ReturnType<typeof setup>): void {
  s.store.close();
  cleanup(s.dir);
}

function checkContext(projectDir: string, fileExists: boolean): CheckRunContext {
  return {
    projectDir,
    runCommand: () => {
      throw new Error('deterministic stub: no command expected');
    },
    exists: () => fileExists,
    fetchUrl: async () => ({ status: 200 }),
  };
}

test('policyFor settles the five brief levels; independent is honestly labelled in-app only', () => {
  assert.deepEqual([...ASSISTANCE_LEVELS], [
    'full-guidance', 'practice-with-hints', 'challenge', 'independent', 'professional-collaboration',
  ]);
  const independent = policyFor('independent');
  assert.equal(independent.allowsGenerativeAssistance, false);
  assert.equal(independent.allowsHintLadder, false);
  assert.equal(independent.allowsWalkthroughOnRequest, false);
  assert.equal(independent.label, INDEPENDENT_ASSISTANCE_LABEL);
  assert.match(independent.label, /in-app restrictions only/);
  assert.ok(independent.restrictionNote?.includes('does not prevent or detect external AI use'));

  assert.equal(policyFor('full-guidance').allowsGenerativeAssistance, true);
  assert.equal(policyFor('full-guidance').walkthroughGate, 'none');
  assert.equal(policyFor('practice-with-hints').allowsWalkthroughOnRequest, true);
  assert.equal(policyFor('practice-with-hints').walkthroughGate, 'none');

  // challenge: hints available, walkthrough withheld until an attempt is recorded.
  const challenge = policyFor('challenge');
  assert.equal(challenge.allowsGenerativeAssistance, true);
  assert.equal(challenge.allowsHintLadder, true);
  assert.equal(challenge.walkthroughGate, 'recorded-attempt');
  assert.equal(canOfferWalkthrough('challenge', false), false);
  assert.equal(canOfferWalkthrough('challenge', true), true);
  assert.equal(canOfferWalkthrough('independent', true), false);
  assert.equal(canOfferWalkthrough('full-guidance', false), true);
  assert.equal(canOfferWalkthrough('practice-with-hints', false), true);

  // professional-collaboration alone may propose milestone tasks (still proposals).
  assert.equal(policyFor('professional-collaboration').mayProposeMilestoneTasks, true);
  assert.equal(policyFor('full-guidance').mayProposeMilestoneTasks, false);
  assert.equal(policyFor('independent').mayProposeMilestoneTasks, false);
});

test('no assistance policy carries a sandbox, spend, permission or eligibility field', () => {
  for (const level of ASSISTANCE_LEVELS) {
    const keys = Object.keys(policyFor(level)).join(' ').toLowerCase();
    for (const forbidden of ['sandbox', 'spend', 'permission', 'budget', 'eligib', 'cost']) {
      assert.ok(!keys.includes(forbidden), `policy for ${level} must not mention ${forbidden}: ${keys}`);
    }
  }
});

test('AC-29: independent makes zero provider calls for hint, direct help and rewrite', async () => {
  const s = setup({ assistanceMode: 'independent' });
  try {
    const hint = await s.assist.requestHint({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
    });
    assert.equal(guidanceReason(hint), 'independent-mode');
    if (hint.status === 'refused') {
      assert.match(hint.detail, /in-app restrictions only/);
      assert.equal(hint.level, 'independent');
    }
    const help = await s.assist.requestDirectHelp({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit',
    });
    assert.equal(guidanceReason(help), 'independent-mode');
    const rewrite = await s.assist.requestRewrite({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit', text: 'write  the   plan',
    });
    assert.equal(guidanceReason(rewrite), 'independent-mode');
    assert.equal(s.fake.calls.length, 0, 'independent mode must make zero provider calls');

    // The counting fake works: switching to practice-with-hints reaches it once.
    okValue(s.assist.switchLevel('inst-1', 'practice-with-hints'));
    const okHint = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceOk(okHint).kind, 'hint');
    assert.equal(s.fake.calls.length, 1);

    // Switching back to independent stops calls again immediately.
    okValue(s.assist.switchLevel('inst-1', 'independent'));
    const again = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceReason(again), 'independent-mode');
    assert.equal(s.fake.calls.length, 1, 'no further provider call after switching back');
  } finally {
    teardown(s);
  }
});

test('AC-29 deterministic path: independent learner verifies via authored check, zero calls', async () => {
  const s = setup({ assistanceMode: 'independent' });
  try {
    const outcome = await s.assist.runValidatorRef({
      instanceId: 'inst-1',
      primitiveId: 'git-basics.intro',
      ref: 'file-exists',
      params: { path: 'README.md' },
      checkContext: checkContext(s.dir, true),
    });
    if (outcome.status !== 'ok') assert.fail(`expected validator ok, got refused/${outcome.reason}: ${outcome.detail}`);
    assert.equal(outcome.level, 'independent');
    assert.equal(outcome.check.passed, true);
    assert.equal(outcome.verified, true);
    assert.equal(outcome.derived.progress.verifiedRequired, 1);
    assert.equal(s.fake.calls.length, 0, 'the deterministic path makes no provider call');

    // The recorded attempt history shows independent with no model use.
    const history = okValue(s.assist.attemptHistory('inst-1'));
    assert.equal(history.length, 1);
    assert.equal(history[0]?.assistanceMode, 'independent');
    assert.equal(history[0]?.outcome, 'passed');

    // A failing deterministic check records a failed attempt and verifies nothing.
    const failedOutcome = await s.assist.runValidatorRef({
      instanceId: 'inst-1',
      primitiveId: 'git-basics.commit',
      ref: 'file-exists',
      params: { path: 'NOTES.md' },
      checkContext: checkContext(s.dir, false),
    });
    if (failedOutcome.status !== 'ok') assert.fail(`expected validator ok, got refused/${failedOutcome.reason}: ${failedOutcome.detail}`);
    assert.equal(failedOutcome.check.passed, false);
    assert.equal(failedOutcome.verified, false);
    assert.equal(failedOutcome.derived.progress.verifiedRequired, 1, 'prior verified evidence intact');
    const after = okValue(s.assist.attemptHistory('inst-1'));
    assert.equal(after[1]?.outcome, 'failed');
    assert.equal(after[1]?.assistanceMode, 'independent');
    assert.equal(s.fake.calls.length, 0);
  } finally {
    teardown(s);
  }
});

test('level switch preserves progress, evidence, attempts and pin (scenario: Switching level keeps progress and fences)', async () => {
  const s = setup();
  try {
    // Verified progress under practice-with-hints.
    okValue(s.instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro', evidenceRefs: ['ev-intro-1'], verified: true,
    }));
    okValue(s.assist.submitAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.intro', outcome: 'passed', evidenceRefs: ['ev-intro-1'],
    }));
    const before = okValue(s.instances.getInstance('inst-1'));

    const switched = okValue(s.assist.switchLevel('inst-1', 'challenge'));
    assert.equal(switched.previousLevel, 'practice-with-hints');
    assert.equal(switched.level, 'challenge');
    assert.deepEqual(switched.progress, before.derived.progress);

    const after = okValue(s.instances.getInstance('inst-1'));
    assert.deepEqual(after.evidence, before.evidence, 'evidence rows untouched by a level switch');
    assert.deepEqual(after.attempts, before.attempts, 'attempt rows untouched by a level switch');
    assert.deepEqual(after.hintEvents, before.hintEvents);
    assert.equal(after.derived.state, before.derived.state);
    // The creation pin is untouched: the switch lives in the recovery checkpoint.
    for (const field of ['packId', 'packVersion', 'packDigest', 'lockRef', 'locale', 'projectRef', 'branchRef', 'rubricVersion', 'assistanceMode'] as const) {
      assert.equal(after.instance[field], before.instance[field], `pin field ${field} unchanged`);
    }
    assert.equal(after.instance.assistanceMode, 'practice-with-hints', 'pin assistance stays the creation choice');
    assert.equal(s.assist.effectiveLevel('inst-1'), 'challenge');

    // Walkthrough jumps are withheld at challenge until an attempt is recorded
    // on that primitive — and the refusal never reaches the model.
    const withheld = await s.assist.requestDirectHelp({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceReason(withheld), 'walkthrough-withheld');
    const withheldRung = await s.assist.requestHint({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit', level: 'walkthrough',
    });
    assert.equal(guidanceReason(withheldRung), 'walkthrough-withheld');
    assert.equal(s.fake.calls.length, 0);

    // An ordinary hint still runs at challenge (hints available, ladder intact).
    const hint = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceOk(hint).level, 'question');
    assert.equal(s.fake.calls.length, 1);

    // After an attempt is recorded on the primitive, the walkthrough opens.
    okValue(s.assist.submitAttempt({ instanceId: 'inst-1', primitiveId: 'git-basics.commit', outcome: 'attempted' }));
    const help = await s.assist.requestDirectHelp({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceOk(help).level, 'walkthrough');
    assert.equal(s.fake.calls.length, 2);
  } finally {
    teardown(s);
  }
});

test('switching assistance never touches the presentation preset axis', () => {
  const s = setup();
  try {
    const presets = createLearningPresets(createMemoryPresetPersistence());
    presets.setPreset('proj-1', 'learn');
    const before = presets.get('proj-1');
    okValue(s.assist.switchLevel('inst-1', 'independent'));
    assert.deepEqual(presets.get('proj-1'), before, 'preset choice unchanged by an assistance switch');
    okValue(s.assist.switchLevel('inst-1', 'full-guidance'));
    assert.deepEqual(presets.get('proj-1'), before);
  } finally {
    teardown(s);
  }
});

test('level is recorded per attempt with hint depth (scenario: Level is recorded per attempt)', async () => {
  const s = setup();
  try {
    await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    okValue(s.assist.submitAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit', outcome: 'attempted',
    }));
    okValue(s.assist.switchLevel('inst-1', 'full-guidance'));
    const help = await s.assist.requestDirectHelp({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceOk(help).level, 'walkthrough');
    okValue(s.assist.submitAttempt({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit', outcome: 'passed', evidenceRefs: ['ev-commit-1'],
    }));

    const history = okValue(s.assist.attemptHistory('inst-1'));
    assert.deepEqual(history.map((h) => h.assistanceMode), ['practice-with-hints', 'full-guidance']);
    assert.deepEqual(history.map((h) => h.outcome), ['attempted', 'passed']);
    assert.deepEqual(history[0]?.hintLevels, ['question'], 'hint depth consumed before the first attempt');
    assert.deepEqual(history[1]?.hintLevels, ['question', 'walkthrough']);
  } finally {
    teardown(s);
  }
});

test('guidance refusals are fail-closed: unknown level/instance/primitive, archived, skipped rung', async () => {
  const s = setup();
  try {
    const badLevel = s.assist.switchLevel('inst-1', 'autonomous' as never);
    assert.equal(badLevel.status, 'refused');
    if (badLevel.status === 'refused') assert.equal(badLevel.reason, 'invalid-input');

    const missing = s.assist.switchLevel('nope', 'challenge');
    assert.equal(missing.status, 'refused');
    if (missing.status === 'refused') assert.equal(missing.reason, 'no-instance');
    assert.throws(() => s.assist.effectiveLevel('nope'), /no learning instance/);

    const unknownPrimitive = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'nope.prim' });
    assert.equal(guidanceReason(unknownPrimitive), 'unknown-primitive');
    assert.equal(s.fake.calls.length, 0, 'an unknown primitive never reaches the model');

    // The mentor ladder still refuses skipped rungs at an allowing level.
    const skipped = await s.assist.requestHint({
      instanceId: 'inst-1', primitiveId: 'git-basics.commit', level: 'walkthrough',
    });
    assert.equal(guidanceReason(skipped), 'hint-level-skipped');
    assert.equal(s.fake.calls.length, 0);

    // Archived instances are read-only: switching refuses.
    okValue(s.instances.setLifecycleOverlay('inst-1', 'archived'));
    const archived = s.assist.switchLevel('inst-1', 'challenge');
    assert.equal(archived.status, 'refused');
    if (archived.status === 'refused') assert.equal(archived.reason, 'invalid-transition');
  } finally {
    teardown(s);
  }
});

test('without a mentor seam, allowing levels refuse model-unavailable and independent still refuses first', async () => {
  const s = setup({ mentor: false });
  try {
    const hint = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceReason(hint), 'model-unavailable');
    okValue(s.assist.switchLevel('inst-1', 'independent'));
    const independent = await s.assist.requestHint({ instanceId: 'inst-1', primitiveId: 'git-basics.commit' });
    assert.equal(guidanceReason(independent), 'independent-mode');
  } finally {
    teardown(s);
  }
});

test('the assistance module imports no network stack and no store directly', () => {
  const source = readFileSync(join(process.cwd(), 'packages/devweft/src/learning/assistance.ts'), 'utf8');
  assert.doesNotMatch(source, /node:https?/, 'no HTTP client import');
  assert.doesNotMatch(source, /\bfetch\s*\(/, 'no fetch call');
  assert.doesNotMatch(source, /node:net/, 'no socket import');
  assert.doesNotMatch(source, /from '\.\.\/store\//, 'store access stays behind the instances port');
});
