// Playground accessibility + surface presentation
// (learning-playgrounds tasks 5.1/5.2, DW-026/DW-021; EDU-03; AC-23/AC-20;
// ADR-026/041; design D5/D7): the canonical surface view-model both surfaces
// consume — every visual step focusable and labelled with its authored
// text equivalent, live-region announcements, no colour-only state,
// reduced-motion respect, seeded/fallback labelling, five-action controls,
// per-attempt assistance incl. `independent` with a counting fake proving
// zero provider calls, and a quota pause that leaves the work resumable.
// Tests run against a temporary Store; no network, no inference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, type Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import { createAssistance } from './assistance.ts';
import { createFakeMentorModel, createMentor } from './mentor.ts';
import { createPlayground } from './playgrounds.ts';
import type { PlaygroundSimulation } from './playgrounds.ts';
import {
  PLAYGROUND_ACTION_LABELS,
  PLAYGROUND_ACTION_KEYS,
  playgroundSurfaceView,
  playgroundActionForKey,
  nextPlaygroundFocus,
  seededStateLabel,
  fallbackLabel,
  playgroundPlainLines,
} from './playground-surface.ts';

function sim(): PlaygroundSimulation {
  return {
    playgroundId: 'api-flow-1',
    domainProfile: 'api-request-flow',
    seed: 42,
    initialState: { endpoint: '/items', method: 'GET', requestBuilt: false, responseStatus: 0 },
    initialTextEquivalent: 'A GET request to /items has not been sent yet.',
    steps: [
      { id: 'compose-request', patch: { requestBuilt: true }, textEquivalent: 'The request GET /items is composed and ready to send.' },
      { id: 'send-request', patch: { responseStatus: 200 }, textEquivalent: 'The server responded 200 with one item.' },
    ],
  };
}

function tmp(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

test('5.1 keyboard surface: every visual step focusable, labelled with its text equivalent, one focus order', () => {
  const view = playgroundSurfaceView(sim(), { stepIndex: 0, reducedMotion: true });
  assert.equal(view.playgroundId, 'api-flow-1');
  assert.equal(view.seed, 42);
  // Initial seeded stop + one stop per authored step, all keyboard reachable.
  assert.deepEqual([...view.focusOrder], ['initial', 'step:compose-request', 'step:send-request']);
  assert.equal(view.steps.length, 3);
  for (const s of view.steps) {
    assert.equal(s.keyboardReachable, true, s.stepId);
    assert.ok(s.textEquivalent.trim() !== '', `${s.stepId} carries its D5 text equivalent`);
    assert.ok(s.label.trim() !== '', `${s.stepId} label`);
  }
  assert.equal(view.steps[0]!.textEquivalent, 'A GET request to /items has not been sent yet.');
  assert.equal(view.steps[1]!.textEquivalent, 'The request GET /items is composed and ready to send.');
  assert.equal(view.steps[2]!.textEquivalent, 'The server responded 200 with one item.');
  // Current = seeded stop; state in words, never colour alone.
  assert.equal(view.currentStepId, 'initial');
  assert.equal(view.currentTextEquivalent, 'A GET request to /items has not been sent yet.');
  assert.match(view.stateLabel, /seeded|initial/i);
  // Reduced motion: instant, settled state still named.
  assert.equal(view.reducedMotion, true);
  assert.equal(view.motionDurationMs, 0);
  // Live-region announcement names the stop without moving focus.
  assert.equal(view.announceStepId, 'initial');
  assert.match(view.announce, /not been sent yet/);
  assert.match(view.announce, /seed/i);
  // Full motion keeps the settled panel duration.
  assert.equal(playgroundSurfaceView(sim(), { stepIndex: 0, reducedMotion: false }).motionDurationMs, 240);
});

test('5.1 keyboard navigation: closed key map + clamped focus order (selection-only, advances nothing)', () => {
  assert.deepEqual([...PLAYGROUND_ACTION_KEYS], [
    { key: 's', action: 'step' },
    { key: 'p', action: 'predict' },
    { key: 'm', action: 'modify' },
    { key: 'r', action: 'reset' },
    { key: 'o', action: 'observe' },
  ]);
  assert.equal(playgroundActionForKey('s'), 'step');
  assert.equal(playgroundActionForKey('p'), 'predict');
  assert.equal(playgroundActionForKey('m'), 'modify');
  assert.equal(playgroundActionForKey('r'), 'reset');
  assert.equal(playgroundActionForKey('o'), 'observe');
  assert.equal(playgroundActionForKey('x'), null);
  assert.equal(playgroundActionForKey(''), null);
  assert.equal(playgroundActionForKey('S'), 'step', 'shift-tolerant');
  // Focus navigation is clamped and never wraps; unknown focus -> first stop.
  const order = ['initial', 'step:compose-request', 'step:send-request'];
  assert.equal(nextPlaygroundFocus(order, 'initial', 1), 'step:compose-request');
  assert.equal(nextPlaygroundFocus(order, 'initial', -1), 'initial');
  assert.equal(nextPlaygroundFocus(order, 'step:send-request', 1), 'step:send-request');
  assert.equal(nextPlaygroundFocus(order, 'nope', 1), 'initial');
  assert.equal(nextPlaygroundFocus([], 'initial', 1), null);
  // Five-action controls labelled in words + their keyboard equivalents.
  assert.deepEqual({ ...PLAYGROUND_ACTION_LABELS }, {
    step: 'Step', predict: 'Predict', modify: 'Modify', reset: 'Reset', observe: 'Observe',
  });
});

test('5.1 colour-only signal never stands alone: state words + merge scenario naming', () => {
  const gitSim: PlaygroundSimulation = {
    playgroundId: 'git-branch-1',
    domainProfile: 'git-graph',
    seed: 7,
    initialState: { branch: 'main', merged: false },
    initialTextEquivalent: 'On branch main, nothing is merged yet.',
    steps: [
      { id: 'merge-feature', patch: { merged: true }, textEquivalent: 'Feature branch merged into main: the merge commit is now at the tip of main.' },
    ],
  };
  const atMerge = playgroundSurfaceView(gitSim, { stepIndex: 1, reducedMotion: true });
  assert.equal(atMerge.currentStepId, 'step:merge-feature');
  assert.match(atMerge.currentTextEquivalent, /merged/);
  assert.match(atMerge.stateLabel, /merged/);
  assert.match(atMerge.announce, /merged/);
  // Reduced motion suppresses animation without losing the state words.
  assert.equal(atMerge.motionDurationMs, 0);
  assert.match(atMerge.stateLabel, /merged/);
  // Every step's state is a word pair (pattern/label), not colour alone:
  // the surface exposes a label per step even before it is current.
  for (const s of atMerge.steps) assert.ok(s.stateLabel.trim() !== '', s.stepId);
});

test('5.1 AC-23: keyboard-only run completes with the same evidence as a pointer run', () => {
  const root = tmp('devweft-pg-keys-');
  const dir = tmp('devweft-pg-store-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const created = instances.createInstance({
      instanceId: 'inst-keys',
      packId: 'playground-pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:pg1',
      lockRef: 'lock-pg1',
      locale: 'en',
      goals: ['api-flow'],
      assistanceMode: 'practice-with-hints',
      projectRef: 'proj-pg',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'api-flow-1.playground', kind: 'playground' }],
    });
    assert.equal(created.status, 'ok');
    const built = createPlayground(
      { sessionId: 'sess-keys', simulation: sim() },
      { playgroundRoot: root, instances, instanceId: 'inst-keys', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;
    // Drive ONLY by key presses through the closed map: p, m, s, s.
    const press = (key: string, input: { prediction?: string; patch?: Record<string, unknown> } = {}) => {
      const action = playgroundActionForKey(key);
      assert.ok(action !== null, `key ${key} maps to an action`);
      return pg.act(action!, input);
    };
    assert.equal(press('p', { prediction: 'the response will be 200' }).status, 'ok');
    assert.equal(press('m', { patch: { method: 'POST' } }).status, 'ok');
    assert.equal(press('s').status, 'ok');
    assert.equal(press('s').status, 'ok');
    // Keyboard completion reaches the same verified feedback as a pointer run.
    assert.equal(pg.snapshot().derived.complete, true);
    assert.equal(pg.snapshot().currentState['responseStatus'], 200);
    const inst = instances.getInstance('inst-keys');
    assert.equal(inst.status, 'ok');
    if (inst.status === 'ok') assert.equal(inst.value.derived.progress.verifiedRequired, 1);
    // Each step announced its text equivalent during the run.
    const surface = playgroundSurfaceView(sim(), { stepIndex: pg.snapshot().stepIndex, reducedMotion: true });
    assert.match(surface.announce, /responded 200/);
    // Reset by key restores the seeded state and withdraws that verification.
    assert.equal(press('r').status, 'ok');
    assert.equal(pg.snapshot().stepIndex, 0);
    assert.equal(pg.snapshot().derived.complete, false);
  } finally {
    store.close();
    rmSync(root, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

test('5.2 seeded-state and fallback labelling (offline text alternative names the missing runtime)', () => {
  assert.match(seededStateLabel(42), /seed 42/);
  assert.match(seededStateLabel(42), /seeded/i);
  assert.match(fallbackLabel('Pyodide'), /Pyodide/);
  assert.match(fallbackLabel('Pyodide'), /text alternative/i);
  assert.match(fallbackLabel(null), /deterministic text alternative/i);
  const view = playgroundSurfaceView(sim(), {
    stepIndex: 0,
    reducedMotion: false,
    fallbackRuntime: 'Pyodide',
  });
  assert.equal(view.fallbackLabel, fallbackLabel('Pyodide'));
  assert.match(view.fallbackLabel!, /Pyodide/);
  // No runtime named => the authored deterministic surface, no fallback claim.
  const plain = playgroundSurfaceView(sim(), { stepIndex: 0, reducedMotion: false });
  assert.equal(plain.fallbackLabel, null);
  assert.match(plain.seededLabel!, /seed 42/);
});

test('5.2 TUI text equivalents come from the same authored source (plain lines)', () => {
  const lines = playgroundPlainLines(sim(), { stepIndex: 1, reducedMotion: true });
  const text = lines.join('\n');
  // The initial line is the authored initial text equivalent verbatim...
  assert.match(text, /not been sent yet/);
  // ...the current step line is the authored step text equivalent verbatim.
  assert.match(text, /composed and ready to send/);
  assert.match(text, /seed 42/);
  assert.match(text, /Step \(s\)/);
  assert.match(text, /Predict \(p\)/);
  assert.match(text, /Modify \(m\)/);
  assert.match(text, /Reset \(r\)/);
  assert.match(text, /Observe \(o\)/);
  // No ANSI escapes survive.
  assert.doesNotMatch(text, /\x1b\[/);
  // Fallback naming on the TUI surface too.
  const fb = playgroundPlainLines(sim(), { stepIndex: 0, reducedMotion: true, fallbackRuntime: 'Blockly' }).join('\n');
  assert.match(fb, /Blockly/);
  assert.match(fb, /text alternative/i);
});

test('5.2 per-attempt assistance: independent records every attempt with zero provider calls (counting fake)', async () => {
  const dir = tmp('devweft-pg-assist-');
  const root = tmp('devweft-pg-root-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const created = instances.createInstance({
      instanceId: 'inst-assist',
      packId: 'playground-pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:pg1',
      lockRef: 'lock-pg1',
      locale: 'en',
      goals: ['api-flow'],
      assistanceMode: 'independent',
      projectRef: 'proj-pg',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'api-flow-1.playground', kind: 'playground' }],
    });
    assert.equal(created.status, 'ok');
    const fake = createFakeMentorModel();
    const assist = createAssistance({
      instances,
      mentor: createMentor({ model: fake }),
      checkpoint: (id, patch) => store.setLearningInstanceCheckpoint(id, patch),
    });
    const built = createPlayground(
      { sessionId: 'sess-assist', simulation: sim() },
      {
        playgroundRoot: root,
        instances,
        instanceId: 'inst-assist',
        primitiveId: 'api-flow-1.playground',
        // The host injects the settled assistance seam's effective level.
        assistanceLevel: () => assist.effectiveLevel('inst-assist'),
      },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;

    // An independent learner asks for a hint: refused before any model call.
    const hint = await assist.requestHint({ instanceId: 'inst-assist', primitiveId: 'api-flow-1.playground' });
    assert.equal(hint.status, 'refused');
    if (hint.status === 'refused') assert.equal(hint.reason, 'independent-mode');
    assert.equal(fake.calls.length, 0, 'independent makes zero provider calls');

    // Deterministic five-action work still runs and each action is recorded
    // at the effective level (independent), with zero provider calls.
    pg.predict({ prediction: 'the response will be 200' });
    pg.modify({ patch: { method: 'POST' } });
    pg.step();
    pg.step();
    assert.equal(fake.calls.length, 0);
    // Completion still verifies on recorded evidence (no model required).
    assert.equal(pg.snapshot().derived.complete, true);

    // The per-attempt history records independent for every attempt.
    const snap = instances.getInstance('inst-assist');
    assert.equal(snap.status, 'ok');
    if (snap.status === 'ok') {
      assert.ok(snap.value.attempts.length >= 1, 'attempts recorded');
      for (const a of snap.value.attempts) assert.equal(a.assistanceMode, 'independent');
    }
    const history = assist.attemptHistory('inst-assist');
    assert.equal(history.status, 'ok');
    if (history.status === 'ok') {
      for (const row of history.value) assert.equal(row.assistanceMode, 'independent');
    }
  } finally {
    store.close();
    rmSync(root, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});

test('5.2 AC-20 quota pause: deterministic work continues, AI step labelled paused, state resumable', async () => {
  const dir = tmp('devweft-pg-quota-');
  const root = tmp('devweft-pg-qroot-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const created = instances.createInstance({
      instanceId: 'inst-quota',
      packId: 'playground-pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:pg1',
      lockRef: 'lock-pg1',
      locale: 'en',
      goals: ['api-flow'],
      assistanceMode: 'practice-with-hints',
      projectRef: 'proj-pg',
      rubricVersion: 'rubric-1',
      requiredPrimitives: [{ id: 'api-flow-1.playground', kind: 'playground' }],
    });
    assert.equal(created.status, 'ok');
    // Counting fake that fails its first call (quota-style refusal).
    const fake = createFakeMentorModel({ failNextCalls: 1 });
    const assist = createAssistance({
      instances,
      mentor: createMentor({ model: fake }),
      checkpoint: (id, patch) => store.setLearningInstanceCheckpoint(id, patch),
    });
    const built = createPlayground(
      { sessionId: 'sess-quota', simulation: sim() },
      { playgroundRoot: root, instances, instanceId: 'inst-quota', primitiveId: 'api-flow-1.playground' },
    );
    assert.equal(built.status, 'ready');
    if (built.status !== 'ready') return;
    const pg = built.session;

    pg.predict({ prediction: 'the response will be 200' });
    pg.step();
    const before = pg.snapshot();
    assert.equal(before.stepIndex, 1);

    // The AI step pauses fail-closed: refused and labelled, never paid-fallback.
    const hint = await assist.requestHint({ instanceId: 'inst-quota', primitiveId: 'api-flow-1.playground' });
    assert.equal(hint.status, 'refused');
    if (hint.status === 'refused') {
      assert.equal(hint.reason, 'model-unavailable');
      assert.match(hint.detail, /unavailable/i);
    }
    assert.equal(fake.calls.length, 1, 'exactly the one eligible call was tried');

    // Checkpoint and playground state are preserved; deterministic actions continue.
    assert.deepEqual(pg.snapshot().currentState, before.currentState);
    assert.equal(pg.snapshot().stepIndex, before.stepIndex);
    assert.equal(pg.step().status, 'ok');
    assert.equal(pg.snapshot().stepIndex, 2);
    assert.equal(pg.snapshot().derived.complete, false, 'modify still missing — work stays resumable, not invented complete');
    // Record the missing modify deterministically; completion then derives.
    assert.equal(pg.modify({ patch: { method: 'POST' } }).status, 'ok');
    assert.equal(pg.snapshot().derived.complete, true);
  } finally {
    store.close();
    rmSync(root, { recursive: true, force: true });
    rmSync(dir, { recursive: true, force: true });
  }
});
