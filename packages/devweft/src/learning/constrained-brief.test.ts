// Constrained-brief validation (learning-ai-engineering task 2.1,
// DW-026/DW-021/DW-025; EDU-09; ADR-021/026; design D2): a delegation
// exercise requires goal, files allowed, permissions, spend bound and
// acceptance checks — plus generation limits and the assistance level —
// before any worker action. An incomplete brief ("fix the bug") is shown
// with each named gap, is never dispatched, and no exercise comes into
// existence from it. The dispatch seam is a counting fake: a refused brief
// must reach it zero times.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BRIEF_ELEMENTS,
  validateConstrainedBrief,
  createConstrainedBriefs,
} from './constrained-brief.ts';
import type { ConstrainedBriefInput } from './constrained-brief.ts';

const COMPLETE: ConstrainedBriefInput = {
  goal: 'Fix the failing login test in the auth module',
  filesAllowed: ['src/auth/login.ts', 'src/auth/login.test.ts'],
  permissions: ['read', 'write'],
  spendBound: { freeOnly: true },
  acceptanceChecks: [{ check: 'tests-pass' }],
  generationLimits: { maxIterations: 3, maxOutputChars: 20000 },
  assistanceLevel: 'practice-with-hints',
};

function gapElements(outcome: { gaps: readonly { element: string }[] }): string[] {
  return outcome.gaps.map((g) => g.element);
}

test('2.1 dispatchable brief: a complete constrained brief validates with every element shown', () => {
  const dispatched: string[] = [];
  const briefs = createConstrainedBriefs({
    now: () => 1700000000000,
    onDispatch: (record) => {
      dispatched.push(record.briefId);
    },
  });

  const submitted = briefs.submit('instance-1', COMPLETE);
  assert.equal(submitted.status, 'ok');
  if (submitted.status !== 'ok') return;
  const record = submitted.value;
  assert.equal(record.instanceId, 'instance-1');
  assert.equal(record.dispatchable, true);
  assert.equal(record.brief.goal, COMPLETE.goal);
  assert.deepEqual([...record.brief.filesAllowed], COMPLETE.filesAllowed);
  assert.deepEqual([...record.brief.permissions], COMPLETE.permissions);
  assert.deepEqual({ ...record.brief.spendBound }, { freeOnly: true, maxCostMinorUnits: null });
  assert.deepEqual(record.brief.acceptanceChecks.map((c) => c.check), ['tests-pass']);
  assert.deepEqual({ ...record.brief.generationLimits }, { maxIterations: 3, maxOutputChars: 20000 });
  assert.equal(record.brief.assistanceLevel, 'practice-with-hints');
  assert.equal(record.submittedAt, 1700000000000);

  // Dispatch is the explicit act after validation; it fires exactly once.
  const dispatchedOutcome = briefs.dispatch(record.briefId);
  assert.equal(dispatchedOutcome.status, 'ok');
  assert.deepEqual(dispatched, [record.briefId]);
});

test('2.1 bare instruction: "fix the bug" is refused naming each gap, nothing stored, zero dispatches', () => {
  let dispatchCalls = 0;
  const briefs = createConstrainedBriefs({
    onDispatch: () => {
      dispatchCalls++;
    },
  });

  const validation = validateConstrainedBrief({ goal: 'fix the bug' });
  assert.equal(validation.status, 'incomplete');
  assert.equal(validation.dispatchable, false);
  // Every missing element is named, in canonical order.
  assert.deepEqual(gapElements(validation), [
    'filesAllowed',
    'permissions',
    'spendBound',
    'acceptanceChecks',
    'generationLimits',
    'assistanceLevel',
  ]);
  assert.ok(validation.gaps.every((g) => g.kind === 'missing'));

  const submitted = briefs.submit('instance-1', { goal: 'fix the bug' });
  assert.equal(submitted.status, 'refused');
  if (submitted.status !== 'refused') return;
  assert.equal(submitted.reason, 'incomplete-brief');
  assert.deepEqual((submitted.gaps ?? []).map((g) => g.element), gapElements(validation));

  // Invalid briefs are refused before any exercise exists: nothing stored,
  // nothing dispatched, and there is nothing to dispatch later.
  assert.equal(briefs.getBrief('brief-1'), null);
  assert.deepEqual(briefs.listBriefs(), []);
  assert.equal(dispatchCalls, 0);
});

test('2.1 invalid elements are named individually, never silently repaired', () => {
  const cases: Array<{ label: string; mutate: (b: Record<string, unknown>) => void; element: string }> = [
    {
      label: 'escaping file path',
      mutate: (b) => { b['filesAllowed'] = ['../secrets.txt']; },
      element: 'filesAllowed',
    },
    {
      label: 'absolute file path',
      mutate: (b) => { b['filesAllowed'] = ['/etc/passwd']; },
      element: 'filesAllowed',
    },
    {
      label: 'unknown permission',
      mutate: (b) => { b['permissions'] = ['read', 'delete-production']; },
      element: 'permissions',
    },
    {
      label: 'unbounded spend (not free-only, no cap)',
      mutate: (b) => { b['spendBound'] = { freeOnly: false }; },
      element: 'spendBound',
    },
    {
      label: 'unregistered acceptance check',
      mutate: (b) => { b['acceptanceChecks'] = [{ check: 'make-it-so' }]; },
      element: 'acceptanceChecks',
    },
    {
      label: 'zero generation iterations',
      mutate: (b) => { b['generationLimits'] = { maxIterations: 0 }; },
      element: 'generationLimits',
    },
    {
      label: 'unknown assistance level',
      mutate: (b) => { b['assistanceLevel'] = 'autonomous'; },
      element: 'assistanceLevel',
    },
    {
      label: 'whitespace-only goal',
      mutate: (b) => { b['goal'] = '   '; },
      element: 'goal',
    },
  ];

  for (const c of cases) {
    const input = { ...(COMPLETE as unknown as Record<string, unknown>) };
    c.mutate(input);
    const validation = validateConstrainedBrief(input as ConstrainedBriefInput);
    assert.equal(validation.status, 'incomplete', `${c.label}: must be incomplete`);
    assert.ok(
      validation.gaps.some((g) => g.element === c.element),
      `${c.label}: must name the ${c.element} gap, got ${JSON.stringify(validation.gaps)}`,
    );
    assert.equal(validation.dispatchable, false, `${c.label}: must not be dispatchable`);
  }
});

test('2.1 canonical element order is stable for display', () => {
  assert.deepEqual([...BRIEF_ELEMENTS], [
    'goal',
    'filesAllowed',
    'permissions',
    'spendBound',
    'acceptanceChecks',
    'generationLimits',
    'assistanceLevel',
  ]);
});

test('2.1 dispatch of an unknown or never-stored brief refuses without calling the sink', () => {
  let dispatchCalls = 0;
  const briefs = createConstrainedBriefs({
    onDispatch: () => {
      dispatchCalls++;
    },
  });
  const outcome = briefs.dispatch('brief-999');
  assert.equal(outcome.status, 'refused');
  if (outcome.status !== 'refused') return;
  assert.equal(outcome.reason, 'unknown-brief');
  assert.equal(dispatchCalls, 0);
});

test('2.1 a capped non-free spend bound validates (bounded, never unbounded)', () => {
  const validation = validateConstrainedBrief({
    ...COMPLETE,
    spendBound: { freeOnly: false, maxCostMinorUnits: 500 },
  });
  assert.equal(validation.status, 'complete');
  if (validation.status !== 'complete') return;
  assert.equal(validation.brief.spendBound.maxCostMinorUnits, 500);
});
