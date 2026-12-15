// R-Q04e task 3.2 (DW-026; ADR-021/041; design D6): mentor/persona wiring on
// the settled learning-paths contract — eligible-only inference, labelled
// scripted fallback, quota pause at checkpoint with deterministic
// continuation and no paid fallback. No-inference fakes only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { openStore } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import {
  createPersonaWiring,
  createCountingGenerateFake,
  MENTOR_WIRING_LABELS,
  type PersonaBrief,
  type PersonaWiring,
} from './index.ts';

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function cand(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme', model: 'free-1', entry: freeEntry, listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false }, account: { signedIn: true }, ...over,
  };
}
const FREE = cand();
const PAID = cand({ model: 'paid-1', entry: paidEntry });

const BRIEF: PersonaBrief = {
  id: 'sunnybank.manager',
  name: 'Tomasz Nowak (Manager)',
  personaBrief: 'Building manager; concise, concrete, frustrated by chat-log repairs.',
  scriptedAnswers: [
    { question: 'How are repairs logged today?', answer: 'Residents message the group chat.' },
    { question: 'What happens on a missed visit?', answer: 'We hear about it only when the resident complains again.' },
  ],
};

const NOW = 1_700_000_000_000;
const ctx = (over: Partial<Parameters<PersonaWiring['generatePersona']>[0]['eligibility']> = {}) => ({
  role: 'worker' as const, minContext: 32000, now: NOW,
  policy: { spend: 'free-only' as const, approvedUnknown: new Set<string>() },
  project: { trainingConsent: false }, ...over,
});

function wiring(fake = createCountingGenerateFake({ reply: 'as the manager: chat log.' })) {
  return { wiring: createPersonaWiring({ generate: fake.generate }), fake };
}

function tmpInstance() {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-mentor-wiring-'));
  const store = openStore(join(dir, 'db.sqlite'));
  const instances = createLearningInstances(store);
  const created = instances.createInstance({
    instanceId: 'inst-1', packId: 'sunnybank', packVersion: '1.0.0', packDigest: 'sha256:x',
    lockRef: 'lock-1', locale: 'en', goals: [], assistanceMode: 'practice-with-hints',
    projectRef: 'p1', rubricVersion: 'r1',
    requiredPrimitives: [
      { id: 'sunnybank.read', kind: 'content-block' },
      { id: 'sunnybank.persona', kind: 'persona' },
      { id: 'sunnybank.after', kind: 'content-block' },
    ],
  });
  assert.equal(created.status, 'ok');
  return { dir, store, instances };
}

test('closed output labels include ai-suggestion and scripted-persona', () => {
  assert.deepEqual([...MENTOR_WIRING_LABELS], ['ai-suggestion', 'verified', 'learner', 'tool-result', 'scripted-persona']);
});

test('eligible-only: first eligible candidate reached, paid skipped (shared mentor under persona brief)', async () => {
  const { wiring: w, fake } = wiring();
  const out = await w.persona.generatePersona({ brief: BRIEF, question: 'How are repairs logged?', candidates: [PAID, FREE], eligibility: ctx() });
  assert.equal(out.status, 'generated');
  assert.equal(fake.calls.length, 1);
  assert.deepEqual(fake.calls[0], { provider: 'acme', model: 'free-1' });
  assert.match(fake.prompts[0] ?? '', /Tomasz Nowak \(Manager\)/);
  assert.match(fake.prompts[0] ?? '', /concise, concrete/);
  assert.match(fake.prompts[0] ?? '', /How are repairs logged\?/);
  if (out.status === 'generated') {
    assert.equal(out.output.label, 'ai-suggestion');
    assert.equal(out.output.kind, 'persona');
    assert.equal(out.output.proposalOnly, true);
    assert.equal(out.output.model, 'acme/free-1');
    assert.equal(out.output.personaId, 'sunnybank.manager');
    assert.equal(out.output.text, 'as the manager: chat log.');
  }
});

test('no eligible model: labelled scripted fallback, zero provider calls', async () => {
  const { wiring: w, fake } = wiring();
  const out = await w.persona.generatePersona({ brief: BRIEF, question: 'How are repairs logged?', candidates: [PAID], eligibility: ctx() });
  assert.equal(fake.calls.length, 0);
  assert.equal(out.status, 'scripted');
  if (out.status === 'scripted') {
    assert.equal(out.label, 'scripted-persona');
    assert.equal(out.kind, 'persona');
    assert.equal(out.proposalOnly, true);
    assert.equal(out.personaId, 'sunnybank.manager');
    assert.equal(out.answers.length, 2);
    assert.equal(out.answers[0]?.answer, 'Residents message the group chat.');
  }
});

test('scripted answers are deep-copied: outcomes cannot mutate the brief', async () => {
  const { wiring: w } = wiring();
  const out = await w.persona.generatePersona({ brief: BRIEF, question: 'q?', candidates: [], eligibility: ctx() });
  assert.equal(out.status, 'scripted');
  if (out.status === 'scripted') out.answers[0]!.answer = 'tampered';
  assert.equal(BRIEF.scriptedAnswers[0]?.answer, 'Residents message the group chat.');
});

test('scripted dialogue: authored answers matched by normalised topic, no calls ever', async () => {
  const { wiring: w, fake } = wiring();
  const out = await w.persona.scriptedDialogue(BRIEF, '  WHAT HAPPENS ON A MISSED VISIT? ');
  assert.equal(fake.calls.length, 0);
  assert.equal(out.status, 'ok');
  if (out.status === 'ok') {
    assert.equal(out.output.label, 'scripted-persona');
    assert.equal(out.output.kind, 'persona');
    assert.equal(out.output.proposalOnly, true);
    assert.match(out.output.text, /complains again/);
  }
  const miss = w.persona.scriptedDialogue(BRIEF, 'unrelated topic');
  assert.equal(miss.status, 'refused');
  if (miss.status === 'refused') assert.equal(miss.reason, 'no-scripted-answer');
});

test('persona primitive is not an agent: no execution/approval/dispatch surface', () => {
  const { wiring: w } = wiring();
  for (const k of ['execute', 'run', 'approve', 'dispatch', 'send']) assert.equal(k in w.persona, false, k);
  for (const k of ['execute', 'run', 'approve', 'dispatch', 'send']) assert.equal(k in w.mentor, false, k);
});

test('mentor hint via wiring is eligible-only and labelled ai-suggestion', async () => {
  const { wiring: w, fake } = wiring(createCountingGenerateFake({ reply: 'try the commit shape' }));
  const out = await w.mentor.hint('git-basics.commit', { candidates: [PAID, FREE], eligibility: ctx() });
  assert.equal(out.status, 'ok');
  assert.equal(fake.calls.length, 1);
  assert.equal(fake.calls[0]?.model, 'free-1');
  if (out.status === 'ok') {
    assert.equal(out.output.label, 'ai-suggestion');
    assert.equal(out.output.proposalOnly, true);
  }
});

test('AC-20: quota-paused candidates pause labelled, zero calls, checkpoint preserved byte-identical, deterministic continuation', async () => {
  const { dir, store, instances } = tmpInstance();
  try {
    const prior = instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'sunnybank.read', verified: true, evidenceRefs: ['ev-1'],
    });
    assert.equal(prior.status, 'ok');
    const before = instances.getInstance('inst-1');
    assert.equal(before.status, 'ok');
    const beforeRow = before.status === 'ok' ? JSON.stringify(before.value.instance) : '';

    const paused = cand({ account: { signedIn: true, pausedUntil: NOW + 60_000 } });
    const { wiring: w, fake } = wiring();
    const out = await w.mentorPausedAtCheckpoint({
      instances, instanceId: 'inst-1', primitiveId: 'sunnybank.persona',
      brief: BRIEF, question: 'How are repairs logged?', candidates: [paused, PAID], eligibility: ctx(),
    });
    assert.equal(fake.calls.length, 0, 'no call to the paused model, no paid fallback');
    assert.equal(out.status, 'paused');
    if (out.status === 'paused') {
      assert.equal(out.reason, 'quota-exhausted');
      assert.match(out.detail, /quota|limit/i);
      assert.match(out.detail, /checkpoint/i);
      assert.equal(out.checkpoint.primitiveId, 'sunnybank.persona');
      assert.equal(out.checkpoint.nextEligiblePrimitiveId, 'sunnybank.persona');
      assert.equal(out.checkpoint.state, before.status === 'ok' ? before.value.derived.state : '');
      assert.equal(out.checkpoint.verifiedRequired, 1);
      assert.equal(out.scripted.label, 'scripted-persona');
      assert.equal(out.scripted.answers.length, 2);
      assert.equal(out.continuation.nextEligiblePrimitiveId, 'sunnybank.persona');
      assert.match(JSON.stringify(out.continuation), /sunnybank\.read/);
    }
    const after = instances.getInstance('inst-1');
    assert.equal(after.status, 'ok');
    if (after.status === 'ok') assert.equal(JSON.stringify(after.value.instance), beforeRow, 'checkpoint row byte-identical: pause wrote nothing');
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('AC-20 continuation: deterministic primitives still verify while AI is paused', async () => {
  const { dir, store, instances } = tmpInstance();
  try {
    assert.equal(instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'sunnybank.read', verified: true, evidenceRefs: ['ev-1'],
    }).status, 'ok');
    const v = instances.recordPrimitiveVerification({
      instanceId: 'inst-1', primitiveId: 'sunnybank.after', verified: true, evidenceRefs: ['ev-2'],
    });
    assert.equal(v.status, 'ok');
    if (v.status === 'ok') assert.equal(v.value.derived.nextEligiblePrimitiveId, 'sunnybank.persona');
  } finally { store.close(); rmSync(dir, { recursive: true, force: true }); }
});

test('provider rejection pauses fail-closed: no paid retry, no second candidate tried', async () => {
  const fake = createCountingGenerateFake({ failWith: new Error('429 quota exhausted') });
  const w = createPersonaWiring({ generate: fake.generate });
  const out = await w.persona.generatePersona({ brief: BRIEF, question: 'q?', candidates: [FREE, PAID], eligibility: ctx() });
  assert.equal(fake.calls.length, 1, 'exactly the chosen eligible model was tried');
  assert.equal(out.status, 'paused');
  if (out.status === 'paused') {
    assert.equal(out.reason, 'quota-exhausted');
    assert.match(out.detail, /429/);
    assert.equal(out.scripted.label, 'scripted-persona');
  }
});

test('mentor hint with no eligible candidate falls back to labelled hint-set script, zero calls', async () => {
  const { wiring: w, fake } = wiring();
  const out = await w.mentor.hint('git-basics.commit', {
    candidates: [PAID], eligibility: ctx(),
    scriptedHint: { text: 'Check the prompt before committing.', source: 'hint-set:git-basics.commit' },
  });
  assert.equal(fake.calls.length, 0);
  assert.equal(out.status, 'ok');
  if (out.status === 'ok') {
    assert.equal(out.output.servedBy, 'scripted-fallback');
    assert.equal(out.output.label, 'ai-suggestion');
    assert.equal(out.output.proposalOnly, true);
  }
});

test('mentor direct help through wiring jumps to walkthrough once', async () => {
  const { wiring: w, fake } = wiring(createCountingGenerateFake({ reply: 'walk text' }));
  const out = await w.mentor.directHelp('planning', { candidates: [FREE], eligibility: ctx() });
  assert.equal(out.status, 'ok');
  assert.equal(fake.calls.length, 1);
  if (out.status === 'ok') assert.equal(out.output.level, 'walkthrough');
});

test('invalid inputs refused, never coerced; unknown instance refused', async () => {
  const { wiring: w } = wiring();
  await assert.rejects(
    () => w.persona.generatePersona({ brief: { ...BRIEF, id: '' }, question: 'q', candidates: [FREE], eligibility: ctx() }),
    /persona/,
  );
  const out = await w.mentorPausedAtCheckpoint({
    instances: {
      getInstance: () => ({ status: 'refused', reason: 'no-instance', detail: 'gone' }),
    } as never,
    instanceId: 'x', primitiveId: 'y', brief: BRIEF, question: 'q', candidates: [FREE], eligibility: ctx(),
  });
  assert.equal(out.status, 'refused');
});
