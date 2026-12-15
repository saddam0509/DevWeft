// Playground five-action loop (learning-playgrounds task 2.1, DW-026; EDU-03;
// AC-23; ADR-026/041; design D2/D5): the authored simulation model (domain
// profile, seeded state, transition table, per-step text equivalents) and
// the step/predict/modify/reset/observe loop writing action evidence into
// the instance, against a temporary Store and a playground copy. Covers:
// seeded replay equality, viewing-advances-nothing, reset restoring only
// playground scope, and undefined-action refusal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import { treeFingerprint } from './exercise-workspace.ts';
import {
  PLAYGROUND_ACTIONS,
  createPlayground,
  replayPlaygroundSimulation,
  validatePlaygroundSimulation,
} from './playgrounds.ts';
import type { PlaygroundActionOutcome, PlaygroundEvidenceRecord, PlaygroundObservation, PlaygroundSimulation, PlaygroundSnapshot } from './playgrounds.ts';

function apiFlowSimulation(over: Partial<PlaygroundSimulation> = {}): PlaygroundSimulation {
  return {
    playgroundId: 'api-flow-1',
    domainProfile: 'api-request-flow',
    seed: 42,
    initialState: {
      endpoint: '/items',
      method: 'GET',
      filter: 'none',
      requestBuilt: false,
      responseStatus: 0,
      responseBody: '',
    },
    initialTextEquivalent: 'A GET request to /items has not been sent yet.',
    steps: [
      {
        id: 'compose-request',
        patch: { requestBuilt: true },
        textEquivalent: 'The request GET /items is composed and ready to send.',
      },
      {
        id: 'send-request',
        patch: { responseStatus: 200, responseBody: '[{"id":1}]' },
        textEquivalent: 'The server responded 200 with one item.',
      },
      {
        id: 'apply-filter',
        patch: { filter: 'active', responseBody: '[{"id":1,"active":true}]' },
        textEquivalent: 'Filtering to active items returned the same item, now marked active.',
      },
    ],
    ...over,
  };
}

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

interface Harness {
  dir: string;
  root: string;
  projectDir: string;
  projectFingerprint: string;
  store: Store;
  instances: ReturnType<typeof createLearningInstances>;
  cleanup(): void;
}

/** Temporary Store + playground copy root + a fake learner project dir. */
function harness(): Harness {
  const dir = tmpDir('devweft-pg-store-');
  const root = tmpDir('devweft-pg-root-');
  const projectDir = join(dir, 'project');
  mkdirSync(projectDir, { recursive: true });
  writeFileSync(join(projectDir, 'app.ts'), 'export const answer = 42;\n');
  const store = openStore(join(dir, 'devweft.db'));
  const instances = createLearningInstances(store);
  return {
    dir,
    root,
    projectDir,
    projectFingerprint: treeFingerprint(projectDir),
    store,
    instances,
    cleanup() {
      store.close();
      rmSync(dir, { recursive: true, force: true });
      rmSync(root, { recursive: true, force: true });
    },
  };
}

function pinPlaygroundInstance(
  instances: ReturnType<typeof createLearningInstances>,
  instanceId: string,
  primitiveId: string,
): void {
  const created = instances.createInstance({
    instanceId,
    packId: 'playground-pack',
    packVersion: '1.0.0',
    packDigest: 'sha256:pg1',
    lockRef: 'lock-pg1',
    locale: 'en',
    goals: ['api-flow'],
    assistanceMode: 'practice-with-hints',
    projectRef: 'proj-pg',
    rubricVersion: 'rubric-1',
    requiredPrimitives: [{ id: primitiveId, kind: 'playground' }],
  });
  if (created.status !== 'ok') assert.fail(`pin refused: ${created.detail}`);
}

test('closed action set is exactly the five-action loop (design D2)', () => {
  assert.deepEqual([...PLAYGROUND_ACTIONS], ['step', 'predict', 'modify', 'reset', 'observe']);
});

test('validation refuses a step without a text equivalent, naming the field', () => {
  const sim = apiFlowSimulation();
  const broken = {
    ...sim,
    steps: sim.steps.map((s, i) => (i === 1 ? { ...s, textEquivalent: '  ' } : s)),
  };
  const outcome = validatePlaygroundSimulation(broken);
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.match(outcome.detail, /steps\[1\]\.textEquivalent/);
  }
});

test('validation refuses duplicate step ids, empty steps and a non-object patch', () => {
  const dup = apiFlowSimulation({
    steps: [
      { id: 'a', patch: { x: 1 }, textEquivalent: 'one' },
      { id: 'a', patch: { x: 2 }, textEquivalent: 'two' },
    ],
  });
  const dupOutcome = validatePlaygroundSimulation(dup);
  assert.equal(dupOutcome.status, 'refused');
  if (dupOutcome.status === 'refused') assert.match(dupOutcome.detail, /duplicate step id "a"/);

  const emptyOutcome = validatePlaygroundSimulation(apiFlowSimulation({ steps: [] }));
  assert.equal(emptyOutcome.status, 'refused');
  if (emptyOutcome.status === 'refused') assert.match(emptyOutcome.detail, /steps/);

  const badPatch = validatePlaygroundSimulation({
    ...apiFlowSimulation(),
    steps: [{ id: 'a', patch: [1, 2], textEquivalent: 'one' }],
  });
  assert.equal(badPatch.status, 'refused');
  if (badPatch.status === 'refused') assert.match(badPatch.detail, /steps\[0\]\.patch/);
});

test('five-action loop records evidence with before/after and text equivalents (scenario: API request flow stepped and observed)', () => {
  const h = harness();
  try {
    pinPlaygroundInstance(h.instances, 'inst-pg', 'api-flow-1.playground');
    const built = createPlayground(
      { sessionId: 'sess-1', simulation: apiFlowSimulation() },
      { playgroundRoot: h.root, instances: h.instances, instanceId: 'inst-pg', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;

    const predicted = pg.predict({ prediction: 'the response will be 200 with one item' });
    assert.equal(predicted.status, 'ok');
    // Prediction records evidence but reveals nothing and advances nothing.
    assert.equal(pg.snapshot().stepIndex, 0);
    assert.deepEqual(pg.snapshot().currentState, apiFlowSimulation().initialState);

    const modified = pg.modify({ patch: { method: 'POST' } });
    assert.equal(modified.status, 'ok');
    assert.equal(pg.snapshot().currentState['method'], 'POST');
    assert.equal(pg.snapshot().stepIndex, 0);

    for (let i = 0; i < 3; i += 1) {
      const stepped = pg.step();
      assert.equal(stepped.status, 'ok');
    }
    const snap = pg.snapshot();
    assert.equal(snap.currentState['responseStatus'], 200);
    assert.equal(snap.currentState['filter'], 'active');

    const evidence = snap.evidence;
    const byAction = (a: string) => evidence.filter((e) => e.action === a);
    assert.equal(byAction('predict').length, 1);
    assert.equal(byAction('modify').length, 1);
    assert.equal(byAction('step').length, 3);
    for (const rec of evidence) {
      assert.equal(rec.playgroundId, 'api-flow-1');
      assert.equal(rec.seed, 42);
      assert.equal(typeof rec.textEquivalent, 'string');
      assert.ok(rec.textEquivalent.length > 0);
      assert.ok('before' in rec && 'after' in rec);
    }
    const firstStep = byAction('step')[0]!;
    assert.equal(firstStep.before['requestBuilt'], false);
    assert.equal(firstStep.after['requestBuilt'], true);
    assert.match(firstStep.textEquivalent, /ready to send/);

    // Completion derives only from recorded evidence, and verifies the
    // pinned playground primitive in the instance.
    assert.equal(snap.derived.complete, true);
    assert.deepEqual(snap.derived.missingEvidence, []);
    const inst = h.instances.getInstance('inst-pg');
    assert.equal(inst.status, 'ok');
    if (inst.status === 'ok') {
      assert.equal(inst.value.derived.progress.verifiedRequired, 1);
      assert.equal(inst.value.derived.progress.percent, 100);
      assert.ok(inst.value.attempts.length >= 1);
    }
    // The playground copy on disk mirrors the session state.
    const copyPath = join(h.root, 'sess-1', 'playground.json');
    assert.ok(existsSync(copyPath));
    const copy = JSON.parse(readFileSync(copyPath, 'utf8')) as { currentState: Record<string, unknown> };
    assert.equal(copy.currentState['filter'], 'active');
  } finally {
    h.cleanup();
  }
});

test('seeded replay equality: same seed and actions replay the same states', () => {
  const sim = apiFlowSimulation();
  const actions = [
    { action: 'predict', prediction: '200 with one item' },
    { action: 'modify', patch: { method: 'POST' } },
    { action: 'step' },
    { action: 'observe' },
    { action: 'step' },
    { action: 'reset' },
    { action: 'step' },
    { action: 'step' },
    { action: 'step' },
  ] as const;

  const first = replayPlaygroundSimulation(sim, actions);
  const second = replayPlaygroundSimulation(sim, actions);
  assert.equal(first.status, 'ok');
  assert.equal(second.status, 'ok');
  if (first.status !== 'ok' || second.status !== 'ok') return;
  assert.deepEqual(first.value.states, second.value.states);
  assert.deepEqual(first.value.finalState, second.value.finalState);
  assert.equal(first.value.finalState['responseStatus'], 200);

  // A live session driven by the same actions lands on the same final state.
  const h = harness();
  try {
    const built = createPlayground(
      { sessionId: 'sess-replay', simulation: sim },
      { playgroundRoot: h.root },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    for (const a of actions) {
      const payload: { prediction?: string; patch?: Record<string, unknown> } = {};
      if ('prediction' in a) payload.prediction = a.prediction;
      if ('patch' in a) payload.patch = { ...a.patch };
      const applied: PlaygroundActionOutcome<PlaygroundEvidenceRecord | PlaygroundObservation | PlaygroundSnapshot> = built.session.act(a.action, payload);
      assert.equal(applied.status, 'ok', `${a.action} refused`);
    }
    assert.deepEqual(built.session.snapshot().currentState, first.value.finalState);
  } finally {
    h.cleanup();
  }
});

test('viewing advances nothing: observing every step leaves progress unchanged and names the missing evidence', () => {
  const h = harness();
  try {
    pinPlaygroundInstance(h.instances, 'inst-view', 'api-flow-1.playground');
    const built = createPlayground(
      { sessionId: 'sess-view', simulation: apiFlowSimulation() },
      { playgroundRoot: h.root, instances: h.instances, instanceId: 'inst-view', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;

    const observed = pg.observe();
    assert.equal(observed.status, 'ok');
    if (observed.status === 'ok') {
      assert.match(observed.value.textEquivalent, /not been sent yet/);
      assert.deepEqual(observed.value.state, apiFlowSimulation().initialState);
    }
    pg.observe();
    pg.observe();

    const snap = pg.snapshot();
    assert.equal(snap.stepIndex, 0);
    assert.deepEqual(snap.currentState, apiFlowSimulation().initialState);
    assert.equal(snap.derived.complete, false);
    assert.ok(snap.derived.missingEvidence.some((m) => m.includes('predict:')));
    assert.ok(snap.derived.missingEvidence.some((m) => m.includes('modify:')));
    assert.ok(snap.derived.missingEvidence.some((m) => m.includes('step:')));

    const inst = h.instances.getInstance('inst-view');
    assert.equal(inst.status, 'ok');
    if (inst.status === 'ok') {
      assert.equal(inst.value.derived.progress.percent, 0);
      assert.equal(inst.value.derived.progress.verifiedRequired, 0);
      // Viewing is not an attempt: no instance attempt rows were written.
      assert.equal(inst.value.attempts.length, 0);
    }
  } finally {
    h.cleanup();
  }
});

test('reset restores only the playground scope (scenario: Reset restores only the playground)', () => {
  const h = harness();
  try {
    pinPlaygroundInstance(h.instances, 'inst-a', 'api-flow-1.playground');
    pinPlaygroundInstance(h.instances, 'inst-b', 'other.playground');
    // Sibling instance carries its own attempt history that must survive.
    const sibling = h.instances.recordAttempt({
      instanceId: 'inst-b',
      primitiveId: 'other.playground',
      outcome: 'attempted',
      detail: 'sibling work',
    });
    assert.equal(sibling.status, 'ok');

    const built = createPlayground(
      { sessionId: 'sess-reset', simulation: apiFlowSimulation() },
      { playgroundRoot: h.root, instances: h.instances, instanceId: 'inst-a', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;
    pg.predict({ prediction: '200' });
    pg.modify({ patch: { method: 'POST' } });
    pg.step();
    pg.step();
    pg.step();
    assert.equal(pg.snapshot().derived.complete, true);

    const reset = pg.reset();
    assert.equal(reset.status, 'ok');
    const snap = pg.snapshot();
    assert.equal(snap.stepIndex, 0);
    assert.deepEqual(snap.currentState, apiFlowSimulation().initialState);
    assert.equal(snap.derived.complete, false);
    assert.ok(snap.derived.missingEvidence.length >= 3);

    // The playground copy is back at the seeded state.
    const copy = JSON.parse(readFileSync(join(h.root, 'sess-reset', 'playground.json'), 'utf8')) as {
      currentState: Record<string, unknown>;
      stepIndex: number;
    };
    assert.equal(copy.stepIndex, 0);
    assert.deepEqual(copy.currentState, apiFlowSimulation().initialState);

    // Instance verification for this playground is withdrawn...
    const instA = h.instances.getInstance('inst-a');
    assert.equal(instA.status, 'ok');
    if (instA.status === 'ok') assert.equal(instA.value.derived.progress.percent, 0);

    // ...while the sibling instance and the learner project are untouched.
    const instB = h.instances.getInstance('inst-b');
    assert.equal(instB.status, 'ok');
    if (instB.status === 'ok') assert.equal(instB.value.attempts.length, 1);
    assert.equal(treeFingerprint(h.projectDir), h.projectFingerprint);
  } finally {
    h.cleanup();
  }
});

test('undefined action is refused fail-closed, naming the action, and records nothing', () => {
  const h = harness();
  try {
    pinPlaygroundInstance(h.instances, 'inst-u', 'api-flow-1.playground');
    const built = createPlayground(
      { sessionId: 'sess-u', simulation: apiFlowSimulation() },
      { playgroundRoot: h.root, instances: h.instances, instanceId: 'inst-u', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;
    pg.step();
    const before = pg.snapshot();

    const refused = pg.act('teleport', {});
    assert.equal(refused.status, 'refused');
    if (refused.status === 'refused') {
      assert.equal(refused.reason, 'undefined-action');
      assert.match(refused.detail, /teleport/);
    }
    const after = pg.snapshot();
    assert.deepEqual(after.currentState, before.currentState);
    assert.equal(after.stepIndex, before.stepIndex);
    assert.equal(after.evidence.length, before.evidence.length);

    // Modify with a field the simulation never defined is refused too.
    const badModify = pg.modify({ patch: { dropTable: true } });
    assert.equal(badModify.status, 'refused');
    if (badModify.status === 'refused') assert.match(badModify.detail, /dropTable/);
    assert.equal(pg.snapshot().evidence.length, before.evidence.length);

    // Stepping past the authored transition table is refused, never invented.
    pg.step();
    pg.step();
    const pastEnd = pg.step();
    assert.equal(pastEnd.status, 'refused');
    if (pastEnd.status === 'refused') assert.equal(pastEnd.reason, 'no-next-step');
  } finally {
    h.cleanup();
  }
});

test('createPlayground refuses an invalid simulation and an unsafe session id', () => {
  const h = harness();
  try {
    const bad = createPlayground(
      { sessionId: 'sess-x', simulation: apiFlowSimulation({ domainProfile: '' }) },
      { playgroundRoot: h.root },
    );
    assert.equal(bad.status, 'refused');

    const unsafe = createPlayground(
      { sessionId: '../escape', simulation: apiFlowSimulation() },
      { playgroundRoot: h.root },
    );
    assert.equal(unsafe.status, 'refused');
    assert.ok(!existsSync(join(h.dir, 'escape')));
  } finally {
    h.cleanup();
  }
});
