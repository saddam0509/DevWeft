// Playground PRIMM composition (learning-playgrounds task 2.2, DW-026/DW-022;
// EDU-03/EDU-06; AC-22; ADR-026/041; playgrounds design D3): the settled
// PRIMM protocol (primm.ts) composed over the 2.1 playground loop
// (playgrounds.ts). Prediction is recorded before any run reveals the
// outcome; viewing/observing does not satisfy the prediction step; pack
// notebook/starter cells run only on explicit learner action, never
// automatically; modify/make are checked by the exercise validator; a
// missing step keeps comprehension open with the step named.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPlayground } from './playgrounds.ts';
import type { PlaygroundSession, PlaygroundSimulation } from './playgrounds.ts';
import { createPlaygroundPrimm } from './playgrounds-primm.ts';
import type { PlaygroundStarterCell } from './playgrounds-primm.ts';
import { validatePrimitives, type PrimitivePack } from './primitives.ts';
import type { PrimmExerciseSpec } from './primm.ts';
import type { CheckRunContext } from './checks.ts';

const SPEC: PrimmExerciseSpec = {
  exerciseId: 'playground.filter-prediction',
  predictionQuestionId: 'exercise.predict',
  reflectionId: 'exercise.reflect',
  modifyId: 'exercise.modify',
  makeId: 'exercise.make',
};

function pack(): PrimitivePack {
  const result = validatePrimitives({
    schemaVersion: 1,
    id: 'playground.filter-pack',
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

function simulation(): PlaygroundSimulation {
  return {
    playgroundId: 'filter-flow-1',
    domainProfile: 'api-request-flow',
    seed: 7,
    initialState: { filter: 'none', kept: 0, status: 'idle' },
    initialTextEquivalent: 'A filter has not run yet; nothing is kept.',
    steps: [
      {
        id: 'run-filter',
        patch: { filter: 'evens', kept: 2, status: 'ran' },
        textEquivalent: 'The evens filter ran and kept 2 items.',
      },
      {
        id: 'refine-filter',
        patch: { filter: 'odds', kept: 3 },
        textEquivalent: 'Refining to odds kept 3 items.',
      },
    ],
  };
}

const CELLS: PlaygroundStarterCell[] = [
  { id: 'starter-1', source: 'keep evens', expectedOutput: '[2, 4]' },
];

/** Counting host-check context; `status()` decides the validator outcome. */
function countingCtx(status: () => number) {
  let calls = 0;
  const ctx: CheckRunContext = {
    projectDir: '/learner/project',
    runCommand: () => {
      calls += 1;
      return { status: status(), stdout: '0123456789abcdef0123456789abcdef01234567\n', stderr: '' };
    },
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
  };
  return { ctx, calls: () => calls };
}

interface Harness {
  session: PlaygroundSession;
  cleanup(): void;
}

function playgroundSession(): Harness {
  const root = mkdtempSync(join(tmpdir(), 'devweft-pg-primm-'));
  const built = createPlayground(
    { sessionId: 'sess-primm', simulation: simulation() },
    { playgroundRoot: root, now: () => 1000 },
  );
  assert.equal(built.status, 'ready');
  if (built.status !== 'ready') throw new Error('playground must build');
  return { session: built.session, cleanup: () => rmSync(root, { recursive: true, force: true }) };
}

function composition(options?: { status?: () => number; cells?: PlaygroundStarterCell[] }) {
  const h = playgroundSession();
  const { ctx, calls } = countingCtx(options?.status ?? (() => 0));
  const built = createPlaygroundPrimm(
    { session: h.session, starterCells: options?.cells ?? CELLS },
    pack(),
    SPEC,
    { checkContext: ctx, validatorParams: { testCommand: ['npm', 'test'] }, now: () => 5000 },
  );
  assert.equal(built.status, 'ready');
  if (built.status !== 'ready') throw new Error('composition must build');
  return { pg: built.composition, session: h.session, calls, cleanup: h.cleanup };
}

test('prediction precedes the run (AC-22): no outcome is revealed before a recorded prediction', async () => {
  const c = composition();
  try {
    // Viewing/observing does not satisfy the prediction step.
    const seen = c.pg.observe();
    assert.equal(seen.status, 'ok');

    const early = await c.pg.run();
    assert.equal(early.status, 'refused');
    if (early.status === 'refused') {
      assert.equal(early.reason, 'missing-prediction');
      assert.match(early.detail, /predict/);
    }
    // Nothing revealed: playground still at the seeded state, fixture never ran.
    const snap = c.session.snapshot();
    assert.equal(snap.stepIndex, 0);
    assert.deepEqual(snap.currentState, simulation().initialState);
    assert.equal(c.calls(), 0, 'host fixture must not run before a prediction');
    assert.deepEqual(c.pg.assess().missingSteps, ['predict', 'run', 'investigate', 'modify', 'make']);
    assert.ok(c.pg.assess().missingSteps.includes('predict'));

    const predicted = c.pg.recordPrediction({ prediction: 'it keeps the evens' });
    assert.equal(predicted.status, 'ok');
    // Recording the prediction alone still reveals nothing.
    assert.equal(c.session.snapshot().stepIndex, 0);
    assert.equal(c.calls(), 0);

    const ran = await c.pg.run();
    assert.equal(ran.status, 'ok');
    assert.equal(c.calls(), 1);
    const after = c.pg.snapshot();
    assert.equal(after.playground.currentState['kept'], 2);
    assert.equal(after.playground.currentState['status'], 'ran');
    // Attempt evidence contains both the prediction and the actual result.
    assert.equal(after.primm.prediction?.prediction, 'it keeps the evens');
    assert.equal(after.primm.run?.passed, true);
    assert.ok(after.primm.prediction !== null && after.primm.run !== null);
    assert.ok(after.primm.prediction.recordedAt < after.primm.run.recordedAt);
    assert.ok(after.playground.evidence.some((e) => e.action === 'predict' && e.prediction === 'it keeps the evens'));
    assert.ok(after.playground.evidence.some((e) => e.action === 'step' && /kept 2/.test(e.textEquivalent)));
  } finally {
    c.cleanup();
  }
});

test('a second prediction is refused and the first stands in both seams', () => {
  const c = composition();
  try {
    assert.equal(c.pg.recordPrediction({ prediction: 'evens' }).status, 'ok');
    const second = c.pg.recordPrediction({ prediction: 'odds' });
    assert.equal(second.status, 'refused');
    if (second.status === 'refused') assert.equal(second.reason, 'step-already-recorded');
    assert.equal(c.pg.snapshot().primm.prediction?.prediction, 'evens');
    assert.equal(c.session.snapshot().evidence.filter((e) => e.action === 'predict').length, 1);
  } finally {
    c.cleanup();
  }
});

test('starter cell never auto-runs: it is editable data until an explicit learner run after prediction', async () => {
  const c = composition();
  try {
    // Opening the composition and observing/stepping the surface runs nothing.
    assert.equal(c.pg.observe().status, 'ok');
    let cells = c.pg.snapshot().cells;
    assert.equal(cells.length, 1);
    assert.equal(cells[0]!.source, 'keep evens');
    assert.equal(cells[0]!.executed, false);
    assert.equal(cells[0]!.output, null);

    // A run without the explicit learner-action flag does not execute it.
    const implicit = c.pg.runStarterCell({ cellId: 'starter-1' });
    assert.equal(implicit.status, 'refused');
    if (implicit.status === 'refused') assert.equal(implicit.reason, 'cell-not-explicit');
    assert.equal(c.pg.snapshot().cells[0]!.executed, false);

    // Even explicit, a cell cannot reveal its output before a prediction.
    const tooEarly = c.pg.runStarterCell({ cellId: 'starter-1', explicit: true });
    assert.equal(tooEarly.status, 'refused');
    if (tooEarly.status === 'refused') assert.equal(tooEarly.reason, 'missing-prediction');
    assert.equal(c.pg.snapshot().cells[0]!.executed, false);
    assert.equal(c.pg.snapshot().cells[0]!.output, null);

    // Unknown cells are refused by name.
    const unknown = c.pg.runStarterCell({ cellId: 'nope', explicit: true });
    assert.equal(unknown.status, 'refused');
    if (unknown.status === 'refused') assert.match(unknown.detail, /nope/);

    assert.equal(c.pg.recordPrediction({ prediction: 'evens' }).status, 'ok');
    const ranCell = c.pg.runStarterCell({ cellId: 'starter-1', explicit: true });
    assert.equal(ranCell.status, 'ok');
    cells = c.pg.snapshot().cells;
    assert.equal(cells[0]!.executed, true);
    assert.equal(cells[0]!.output, '[2, 4]');

    // Editing the cell returns it to unexecuted starter data with no result.
    const edited = c.pg.editStarterCell({ cellId: 'starter-1', source: 'keep odds' });
    assert.equal(edited.status, 'ok');
    cells = c.pg.snapshot().cells;
    assert.equal(cells[0]!.source, 'keep odds');
    assert.equal(cells[0]!.executed, false);
    assert.equal(cells[0]!.output, null);
  } finally {
    c.cleanup();
  }
});

test('missing comprehension step stays open: modify before investigate is refused naming investigate, evidence preserved', async () => {
  const c = composition();
  try {
    c.pg.recordPrediction({ prediction: 'evens' });
    assert.equal((await c.pg.run()).status, 'ok');

    // Submitted with prediction + attempted modification but no explanation:
    // comprehension stays open, the missing step is named, steps preserved.
    const earlyModify = c.pg.modify({ patch: { filter: 'odds' }, modification: 'switch to odds' });
    assert.equal(earlyModify.status, 'refused');
    if (earlyModify.status === 'refused') {
      assert.equal(earlyModify.reason, 'out-of-order');
      assert.match(earlyModify.detail, /investigate/);
    }
    // The refused modification changed nothing in the playground.
    assert.equal(c.session.snapshot().currentState['filter'], 'evens');
    assert.equal(c.session.snapshot().evidence.filter((e) => e.action === 'modify').length, 0);
    const open = c.pg.assess();
    assert.equal(open.complete, false);
    assert.deepEqual(open.missingSteps, ['investigate', 'modify', 'make']);
    assert.equal(c.pg.snapshot().primm.prediction?.prediction, 'evens');
    assert.equal(c.pg.snapshot().primm.run?.passed, true);

    const investigated = await c.pg.investigate({ learnerText: 'the predicate kept evens, matching my prediction' });
    assert.equal(investigated.status, 'ok');
    assert.equal(c.pg.snapshot().primm.investigation?.learnerText, 'the predicate kept evens, matching my prediction');

    const modified = c.pg.modify({ patch: { filter: 'odds' }, modification: 'change the filter to odds' });
    assert.equal(modified.status, 'ok');
    assert.equal(c.session.snapshot().currentState['filter'], 'odds');
    assert.equal(c.pg.snapshot().primm.modification?.modification, 'change the filter to odds');
  } finally {
    c.cleanup();
  }
});

test('modify/make verified by the exercise validator: a failing make keeps comprehension open until a passing retry', async () => {
  let call = 0;
  const c = composition({ status: () => { call += 1; return call === 1 ? 0 : call === 2 ? 1 : 0; } });
  try {
    c.pg.recordPrediction({ prediction: 'evens' });
    assert.equal((await c.pg.run()).status, 'ok');
    assert.equal((await c.pg.investigate({ learnerText: 'kept evens because the predicate was even' })).status, 'ok');
    assert.equal(c.pg.modify({ patch: { filter: 'odds' }, modification: 'switch to odds' }).status, 'ok');

    const failed = await c.pg.make({ variation: 'keep odds above ten' });
    assert.equal(failed.status, 'ok');
    assert.equal(c.pg.snapshot().primm.makeAttempts[0]?.passed, false);
    assert.deepEqual(c.pg.assess().missingSteps, ['make']);

    const retried = await c.pg.make({ variation: 'keep odds, checked', patch: { kept: 3 } });
    assert.equal(retried.status, 'ok');
    assert.equal(c.pg.snapshot().primm.makeAttempts.length, 2);
    assert.equal(c.pg.snapshot().primm.makeAttempts[1]?.attempt, 2);
    assert.equal(c.pg.snapshot().primm.makeAttempts[1]?.passed, true);
    // The make patch landed in the disposable playground state only.
    assert.equal(c.session.snapshot().currentState['kept'], 3);
    const done = c.pg.assess();
    assert.equal(done.complete, true);
    assert.deepEqual(done.missingSteps, []);
    assert.deepEqual(done.satisfiedSteps, ['predict', 'run', 'investigate', 'modify', 'make']);
  } finally {
    c.cleanup();
  }
});

test('builder refuses duplicate/empty starter cells and a non-session, delegating pack checks to primm', () => {
  const h = playgroundSession();
  try {
    const { ctx } = countingCtx(() => 0);
    const dup = createPlaygroundPrimm(
      { session: h.session, starterCells: [{ id: 'a', source: 'x' }, { id: 'a', source: 'y' }] },
      pack(),
      SPEC,
      { checkContext: ctx },
    );
    assert.equal(dup.status, 'refused');
    if (dup.status === 'refused') assert.match(dup.detail, /duplicate/);

    const empty = createPlaygroundPrimm(
      { session: h.session, starterCells: [{ id: 'a', source: '  ' }] },
      pack(),
      SPEC,
      { checkContext: ctx },
    );
    assert.equal(empty.status, 'refused');

    const badSession = createPlaygroundPrimm(
      { session: {} as never, starterCells: [] },
      pack(),
      SPEC,
      { checkContext: ctx },
    );
    assert.equal(badSession.status, 'refused');
    if (badSession.status === 'refused') assert.match(badSession.detail, /session/);

    const badPack = createPlaygroundPrimm(
      { session: h.session, starterCells: [] },
      pack(),
      { ...SPEC, reflectionId: 'exercise.nope' },
      { checkContext: ctx },
    );
    assert.equal(badPack.status, 'refused');
    if (badPack.status === 'refused') assert.equal(badPack.reason, 'invalid-composition');
  } finally {
    h.cleanup();
  }
});
