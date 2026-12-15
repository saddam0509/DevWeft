import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPrimmExercise, PRIMM_STEPS, type PrimmExerciseSpec } from './primm.ts';
import { validatePrimitives, type PrimitivePack } from './primitives.ts';
import type { CheckRunContext } from './checks.ts';
import { createExplainBack, createMemoryExplainBackStore } from './explain-back.ts';

// Task 2.2 (DW-026/DW-022; EDU-06; AC-22; ADR-026; scales design D3):
// PRIMM composition Predict→Run–Investigate–Modify–Make over the settled
// primitive/checker seams. Prediction is recorded before any run reveals
// the outcome (ordering enforced by the composition), every step writes
// its own evidence record, a missing step keeps comprehension open with
// the step named, and learner reflection text is stored verbatim.

const SPEC: PrimmExerciseSpec = {
  exerciseId: 'exercise.filter-prediction',
  predictionQuestionId: 'exercise.predict',
  reflectionId: 'exercise.reflect',
  modifyId: 'exercise.modify',
  makeId: 'exercise.make',
};

function pack(): PrimitivePack {
  const result = validatePrimitives({
    schemaVersion: 1,
    id: 'exercise.filter-pack',
    primitives: [
      {
        id: 'exercise.predict',
        kind: 'question',
        body: { responseType: 'prediction', prompt: 'What will the filter return?', validatorRef: 'exercise.fixture' },
      },
      { id: 'exercise.fixture', kind: 'validator-ref', body: { ref: 'tests-pass' } },
      { id: 'exercise.reflect', kind: 'reflection', body: { title: 'Explain the difference' } },
      { id: 'exercise.modify', kind: 'challenge', body: { title: 'Modify the filter' } },
      { id: 'exercise.make', kind: 'challenge', body: { title: 'Make a variation' } },
    ],
  });
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('fixture pack must validate');
  return result.pack;
}

function checkCtx(runCommandStatus: () => number): CheckRunContext {
  return {
    projectDir: '/learner/project',
    runCommand: () => ({
      status: runCommandStatus(),
      stdout: '0123456789abcdef0123456789abcdef01234567\n',
      stderr: '',
    }),
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
  };
}

function ready(options?: { status?: () => number; now?: () => number; ctx?: CheckRunContext }) {
  const ctx = options?.ctx ?? checkCtx(options?.status ?? (() => 0));
  const built = createPrimmExercise(pack(), SPEC, {
    checkContext: ctx,
    validatorParams: { testCommand: ['npm', 'test'] },
    now: options?.now ?? (() => 1000),
  });
  assert.equal(built.status, 'ready');
  if (built.status !== 'ready') throw new Error('exercise must build');
  return { exercise: built.exercise, ctx };
}

test('PRIMM steps are the fixed five-step protocol', () => {
  assert.deepEqual([...PRIMM_STEPS], ['predict', 'run', 'investigate', 'modify', 'make']);
});

test('build refuses a composition whose ids do not name primitives of the right kinds', () => {
  const ctx = checkCtx(() => 0);
  const unknown = createPrimmExercise(pack(), { ...SPEC, reflectionId: 'exercise.nope' }, { checkContext: ctx });
  assert.equal(unknown.status, 'refused');
  if (unknown.status === 'refused') assert.equal(unknown.reason, 'invalid-composition');

  const wrongKind = createPrimmExercise(pack(), { ...SPEC, reflectionId: 'exercise.modify' }, { checkContext: ctx });
  assert.equal(wrongKind.status, 'refused');
  if (wrongKind.status === 'refused') assert.match(wrongKind.detail, /reflection/);
});

test('build refuses a prediction question that names no validator fixture', () => {
  const manual = {
    schemaVersion: 1,
    id: 'exercise.filter-pack',
    primitives: [
      { id: 'exercise.predict', kind: 'question', requires: [], prereq: [], body: { responseType: 'prediction' } },
      { id: 'exercise.fixture', kind: 'validator-ref', requires: [], prereq: [], body: { ref: 'tests-pass' } },
      { id: 'exercise.reflect', kind: 'reflection', requires: [], prereq: [], body: { title: 'Explain' } },
      { id: 'exercise.modify', kind: 'challenge', requires: [], prereq: [], body: { title: 'Modify' } },
      { id: 'exercise.make', kind: 'challenge', requires: [], prereq: [], body: { title: 'Make' } },
    ],
  } as unknown as PrimitivePack;
  const built = createPrimmExercise(manual, SPEC, { checkContext: checkCtx(() => 0) });
  assert.equal(built.status, 'refused');
  if (built.status === 'refused') assert.match(built.detail, /validatorRef/);
});

test('AC-22: run cannot reveal an outcome before the prediction exists, and the prediction stamp is strictly earlier', async () => {
  let calls = 0;
  const ctx = checkCtx(() => { calls += 1; return 0; });
  // Constant clock: strict-before must come from the composition's
  // monotonic evidence stamps, not from wall-clock luck.
  const { exercise } = ready({ ctx, now: () => 5000 });

  const early = await exercise.runFixture();
  assert.equal(early.status, 'refused');
  if (early.status === 'refused') {
    assert.equal(early.reason, 'out-of-order');
    assert.match(early.detail, /predict/);
  }
  assert.equal(calls, 0, 'fixture must not run before a prediction is recorded');

  const predicted = exercise.recordPrediction({ prediction: 'it keeps evens' });
  assert.equal(predicted.status, 'ok');

  const ran = await exercise.runFixture();
  assert.equal(ran.status, 'ok');
  assert.equal(calls, 1);
  const record = exercise.snapshot();
  assert.equal(record.prediction?.prediction, 'it keeps evens');
  assert.equal(record.run?.passed, true);
  assert.ok(record.prediction !== null && record.run !== null);
  assert.ok(
    (record.prediction as { recordedAt: number }).recordedAt < (record.run as { recordedAt: number }).recordedAt,
    'prediction timestamp must be strictly before the run outcome timestamp',
  );
});

test('AC-22: attempt evidence contains both the prediction and the actual result', async () => {
  const { exercise } = ready();
  exercise.recordPrediction({ prediction: 'no tasks pass' });
  const ran = await exercise.runFixture();
  assert.equal(ran.status, 'ok');
  const record = exercise.snapshot();
  assert.equal(record.prediction?.prediction, 'no tasks pass');
  assert.equal(record.prediction?.primitiveId, 'exercise.predict');
  assert.equal(record.run?.primitiveId, 'exercise.fixture');
  assert.equal(record.run?.checkRef, 'tests-pass');
  assert.equal(typeof record.run?.detail, 'string');
});

test('a refused fixture leaves the prediction recorded and the run step missing', async () => {
  const manual = {
    schemaVersion: 1,
    id: 'exercise.filter-pack',
    primitives: [
      { id: 'exercise.predict', kind: 'question', requires: [], prereq: [], body: { responseType: 'prediction', validatorRef: 'exercise.fixture' } },
      { id: 'exercise.fixture', kind: 'validator-ref', requires: [], prereq: [], body: { ref: 'run-shell' } },
      { id: 'exercise.reflect', kind: 'reflection', requires: [], prereq: [], body: { title: 'Explain' } },
      { id: 'exercise.modify', kind: 'challenge', requires: [], prereq: [], body: { title: 'Modify' } },
      { id: 'exercise.make', kind: 'challenge', requires: [], prereq: [], body: { title: 'Make' } },
    ],
  } as unknown as PrimitivePack;
  const built = createPrimmExercise(manual, SPEC, { checkContext: checkCtx(() => 0) });
  assert.equal(built.status, 'ready');
  if (built.status !== 'ready') return;
  const exercise = built.exercise;
  exercise.recordPrediction({ prediction: 'evens' });
  const ran = await exercise.runFixture();
  assert.equal(ran.status, 'refused');
  if (ran.status === 'refused') assert.equal(ran.reason, 'fixture-refused');
  const record = exercise.snapshot();
  assert.equal(record.prediction?.prediction, 'evens');
  assert.equal(record.run, null);
  assert.deepEqual(exercise.assess().missingSteps, ['run', 'investigate', 'modify', 'make']);
});

test('missing steps keep comprehension open, name the steps, and preserve recorded progress', async () => {
  const { exercise } = ready();
  exercise.recordPrediction({ prediction: 'evens' });
  await exercise.runFixture();

  const assessment = exercise.assess();
  assert.equal(assessment.complete, false);
  assert.deepEqual(assessment.missingSteps, ['investigate', 'modify', 'make']);
  assert.deepEqual(assessment.satisfiedSteps, ['predict', 'run']);
  // Recorded steps are preserved, not fabricated or dropped.
  assert.equal(exercise.snapshot().prediction?.prediction, 'evens');
  assert.equal(exercise.snapshot().run?.passed, true);
});

test('steps cannot be recorded out of order, and recorded steps are immutable', async () => {
  const { exercise } = ready();

  const investigateFirst = await exercise.recordInvestigation({ learnerText: 'because the predicate was inverted' });
  assert.equal(investigateFirst.status, 'refused');
  if (investigateFirst.status === 'refused') {
    assert.equal(investigateFirst.reason, 'out-of-order');
    assert.match(investigateFirst.detail, /run/);
  }

  assert.equal(exercise.recordPrediction({ prediction: 'evens' }).status, 'ok');
  const secondPrediction = exercise.recordPrediction({ prediction: 'odds' });
  assert.equal(secondPrediction.status, 'refused');
  if (secondPrediction.status === 'refused') assert.equal(secondPrediction.reason, 'step-already-recorded');
  assert.equal(exercise.snapshot().prediction?.prediction, 'evens');

  await exercise.runFixture();
  const modifyTooEarly = exercise.recordModification({ modification: 'flip the predicate' });
  assert.equal(modifyTooEarly.status, 'refused');
  if (modifyTooEarly.status === 'refused') {
    assert.equal(modifyTooEarly.reason, 'out-of-order');
    assert.match(modifyTooEarly.detail, /investigate/);
  }
});

test('empty prediction, reflection, modification and variation are refused honestly', async () => {
  const { exercise } = ready();
  assert.equal(exercise.recordPrediction({ prediction: '   ' }).status, 'refused');

  exercise.recordPrediction({ prediction: 'evens' });
  await exercise.runFixture();
  const emptyReflection = await exercise.recordInvestigation({ learnerText: '  ' });
  assert.equal(emptyReflection.status, 'refused');
  assert.equal(exercise.snapshot().investigation, null);

  await exercise.recordInvestigation({ learnerText: 'the predicate kept odds instead' });
  assert.equal(exercise.recordModification({ modification: '' }).status, 'refused');
  exercise.recordModification({ modification: 'flip the predicate' });
  const emptyMake = await exercise.recordMake({ variation: ' ' });
  assert.equal(emptyMake.status, 'refused');
  assert.equal(exercise.snapshot().makeAttempts.length, 0);
});

test('full protocol completes comprehension with explain/modify/make evidence', async () => {
  let t = 1000;
  const { exercise } = ready({ now: () => (t += 10) });
  exercise.recordPrediction({ prediction: 'it keeps the odd numbers' });
  await exercise.runFixture();
  const view = await exercise.recordInvestigation({
    learnerText: '  I predicted evens, but the predicate was x % 2 === 1, so it kept odds.  ',
  });
  assert.equal(view.status, 'ok');
  exercise.recordModification({ modification: 'change the predicate to x % 2 === 0' });
  const made = await exercise.recordMake({ variation: 'filter evens above ten, checked by the fixture' });
  assert.equal(made.status, 'ok');

  const assessment = exercise.assess();
  assert.equal(assessment.complete, true);
  assert.deepEqual(assessment.missingSteps, []);

  const record = exercise.snapshot();
  assert.equal(record.investigation?.learnerText, '  I predicted evens, but the predicate was x % 2 === 1, so it kept odds.  ');
  assert.equal(record.modification?.modification, 'change the predicate to x % 2 === 0');
  assert.equal(record.makeAttempts.length, 1);
  assert.equal(record.makeAttempts[0]?.passed, true);
  assert.equal(record.makeAttempts[0]?.variation, 'filter evens above ten, checked by the fixture');
});

test('learner reflection text is never mutated through snapshots', async () => {
  const { exercise } = ready();
  exercise.recordPrediction({ prediction: 'evens' });
  await exercise.runFixture();
  const outcome = await exercise.recordInvestigation({ learnerText: '\tleading tab and trailing space \n' });
  assert.equal(outcome.status, 'ok');
  if (outcome.status !== 'ok') return;
  const first = outcome.value;
  // Mutating the returned snapshot must not reach the stored evidence.
  (first.investigation as unknown as { learnerText: string }).learnerText = 'tampered';
  (first.makeAttempts as unknown[]).push({ bogus: true });
  const again = exercise.snapshot();
  assert.equal(again.investigation?.learnerText, '\tleading tab and trailing space \n');
  assert.equal(again.makeAttempts.length, 0);
});

test('investigation delegates to explain-back verbatim storage when configured', async () => {
  const store = createMemoryExplainBackStore();
  const explainBack = createExplainBack({ store });
  const built = createPrimmExercise(pack(), SPEC, {
    checkContext: checkCtx(() => 0),
    validatorParams: { testCommand: ['npm', 'test'] },
    explainBack,
    now: () => 7000,
  });
  assert.equal(built.status, 'ready');
  if (built.status !== 'ready') return;
  const exercise = built.exercise;
  exercise.recordPrediction({ prediction: 'evens' });
  await exercise.runFixture();
  const text = '  the filter kept odds because the predicate was inverted  ';
  const outcome = await exercise.recordInvestigation({
    learnerText: text,
    reflection: { id: 'exercise.filter-prediction:investigate', candidates: [], eligibility: undefined as never },
  });
  assert.equal(outcome.status, 'ok');
  const stored = store.load('exercise.filter-prediction:investigate');
  assert.equal(stored?.learnerText, text);
  assert.equal(exercise.snapshot().investigation?.explainBackId, 'exercise.filter-prediction:investigate');
  assert.equal(exercise.snapshot().investigation?.learnerText, text);
});

test('a make variation that fails its validator keeps comprehension open until a passing retry', async () => {
  let call = 0;
  const ctx = checkCtx(() => { call += 1; return call === 1 ? 0 : call === 2 ? 1 : 0; });
  const { exercise } = ready({ ctx });
  exercise.recordPrediction({ prediction: 'evens' });
  await exercise.runFixture();
  await exercise.recordInvestigation({ learnerText: 'the predicate was inverted' });
  exercise.recordModification({ modification: 'flip the predicate' });

  const failed = await exercise.recordMake({ variation: 'still inverted' });
  assert.equal(failed.status, 'ok');
  assert.equal(exercise.snapshot().makeAttempts[0]?.passed, false);
  assert.equal(exercise.assess().complete, false);
  assert.deepEqual(exercise.assess().missingSteps, ['make']);

  const retried = await exercise.recordMake({ variation: 'now keeps evens' });
  assert.equal(retried.status, 'ok');
  assert.equal(exercise.snapshot().makeAttempts.length, 2);
  assert.equal(exercise.snapshot().makeAttempts[1]?.attempt, 2);
  assert.equal(exercise.assess().complete, true);
});
