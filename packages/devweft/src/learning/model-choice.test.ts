import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODEL_CHOICE_LABEL,
  createCountingProviderFake,
  createModelChoice,
  presentModelChoice,
} from './model-choice.ts';
import type { ModelChoiceCandidate, ModelChoiceOutcome } from './model-choice.ts';
import { eligible } from '../models/index.ts';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';

// Model-choice surface (learning-ai-engineering task 3.2, DW-025/DW-023;
// EDU-09; AC-40; ADR-021; design D3): candidates rendered with
// `models.eligible()` verdicts and canonical reasons — never a raw model
// list. Unknown price fails closed under free-only; no provider fact
// beyond the catalogue; context/training-consent shown before any call.

const NOW = Date.parse('2026-12-08T12:00:00Z');

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const noCostEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(over: Partial<Candidate> & { provider: string; model: string; entry: ModelEntry }): Candidate {
  return {
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
    ...over,
  };
}

function freeOnlyCtx(over: Partial<EligibilityContext> = {}): EligibilityContext {
  return {
    role: 'worker',
    minContext: 32000,
    now: NOW,
    policy: { spend: 'free-only', approvedUnknown: new Set() },
    project: { trainingConsent: false },
    ...over,
  };
}

const freeCand = () => candidate({ provider: 'acme', model: 'tool-1', entry: freeToolEntry });
const paidCand = () => candidate({ provider: 'acme', model: 'paid-1', entry: paidToolEntry });
const unknownCand = () => candidate({ provider: 'beta', model: 'mystery-1', entry: noCostEntry });

// --- eligible-choice scenario (task 3.2 verify) ---

test('eligible-choice scenario: free candidate choosable, other reasons shown in catalogue terms', () => {
  const ctx = freeOnlyCtx();
  const surface = createModelChoice({ candidates: [freeCand(), paidCand()], eligibility: ctx });
  const view = surface.listCandidates();
  assert.equal(view.label, MODEL_CHOICE_LABEL);
  assert.equal(view.spendPolicy, 'free-only');
  assert.equal(view.candidates.length, 2);
  const free = view.candidates.find((c) => c.key === 'acme/tool-1');
  const paid = view.candidates.find((c) => c.key === 'acme/paid-1');
  assert.ok(free && paid);
  assert.equal(free.eligible, true);
  assert.deepEqual(free.reasons, []);
  assert.equal(free.priceClass, 'free');
  assert.equal(paid.eligible, false);
  assert.deepEqual(paid.reasons, ['spend-paid']);
  // Verdicts are the settled seam's, verbatim — checked against eligible() itself.
  assert.deepEqual(paid.reasons, eligible(paidCand(), ctx).reasons);
  assert.equal(free.contextShown, true);
  assert.equal(free.trainingConsent, 'not-required');
});

test('rows carry only catalogue facts: provider/model, price class, access, listed, eligibility, context, consent', () => {
  const ctx = freeOnlyCtx();
  const surface = createModelChoice({ candidates: [freeCand()], eligibility: ctx });
  const [row] = surface.listCandidates().candidates;
  assert.ok(row);
  assert.deepEqual(Object.keys(row).sort(), [
    'access',
    'contextLimit',
    'contextShown',
    'eligible',
    'key',
    'listed',
    'priceClass',
    'provider',
    'model',
    'reasons',
    'trainingConsent',
  ].sort());
  assert.equal(row.provider, 'acme');
  assert.equal(row.model, 'tool-1');
  assert.equal(row.access, 'api-key');
  assert.equal(row.listed, true);
  assert.equal(row.contextLimit, 128000);
});

test('choosing an eligible model records the choice with its context and consent shown before any call', async () => {
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [freeCand()],
    eligibility: freeOnlyCtx(),
    providerCall: fake.generate,
  });
  const outcome: ModelChoiceOutcome = await surface.choose('acme/tool-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'chosen');
  if (outcome.status === 'chosen') {
    assert.equal(outcome.key, 'acme/tool-1');
    assert.equal(outcome.provider, 'acme');
    assert.equal(outcome.model, 'tool-1');
    assert.equal(outcome.text, 'fake provider reply');
    assert.equal(outcome.contextShownBeforeCall, true);
    assert.equal(outcome.trainingConsent, 'not-required');
  }
  assert.deepEqual(fake.calls, [{ provider: 'acme', model: 'tool-1' }]);
});

// --- AC-40 unknown-price refusal with a counting fake (task 3.2 verify) ---

test('AC-40: unknown-price model is listed ineligible naming spend-unknown and choosing it makes no call', async () => {
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [freeCand(), unknownCand()],
    eligibility: freeOnlyCtx(),
    providerCall: fake.generate,
  });
  const view = surface.listCandidates();
  const unknown = view.candidates.find((c) => c.key === 'beta/mystery-1');
  assert.ok(unknown);
  assert.equal(unknown.eligible, false);
  assert.deepEqual(unknown.reasons, ['spend-unknown']);
  assert.equal(unknown.priceClass, 'unknown');

  const outcome = await surface.choose('beta/mystery-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'ineligible');
    assert.deepEqual(outcome.reasons, ['spend-unknown']);
  }
  assert.equal(fake.calls.length, 0, 'no provider call on refusal');
});

test('choosing a paid model under free-only refuses naming spend-paid with zero calls', async () => {
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [paidCand()],
    eligibility: freeOnlyCtx(),
    providerCall: fake.generate,
  });
  const outcome = await surface.choose('acme/paid-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.deepEqual(outcome.reasons, ['spend-paid']);
  assert.equal(fake.calls.length, 0);
});

test('choosing an unknown key refuses with zero calls', async () => {
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [freeCand()],
    eligibility: freeOnlyCtx(),
    providerCall: fake.generate,
  });
  const outcome = await surface.choose('nope/nope', { prompt: 'hello' });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'unknown-candidate');
  assert.equal(fake.calls.length, 0);
});

// --- training consent / context shown before any call (D3) ---

test('may-train candidate without consent is ineligible (training-consent-missing) and the row says consent is required', () => {
  const mayTrain = candidate({
    provider: 'gamma',
    model: 'free-tier-1',
    entry: freeToolEntry,
    overlay: { access: 'free-tier' }, // trainsOnPrompts unstated = may-train
  });
  const surface = createModelChoice({ candidates: [mayTrain], eligibility: freeOnlyCtx() });
  const [row] = surface.listCandidates().candidates;
  assert.ok(row);
  assert.equal(row.eligible, false);
  assert.deepEqual(row.reasons, ['training-consent-missing']);
  assert.equal(row.trainingConsent, 'consent-required');
});

test('with training consent the may-train candidate is eligible and the choice records consent shown', async () => {
  const mayTrain = candidate({
    provider: 'gamma',
    model: 'free-tier-1',
    entry: freeToolEntry,
    overlay: { access: 'free-tier' },
  });
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [mayTrain],
    eligibility: freeOnlyCtx({ project: { trainingConsent: true } }),
    providerCall: fake.generate,
  });
  const [row] = surface.listCandidates().candidates;
  assert.equal(row?.eligible, true);
  assert.equal(row?.trainingConsent, 'consent-granted');
  const outcome = await surface.choose('gamma/free-tier-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'chosen');
  if (outcome.status === 'chosen') assert.equal(outcome.trainingConsent, 'consent-granted');
  assert.equal(fake.calls.length, 1);
});

// --- free-only is forced by the surface, never caller-widened (D3) ---

test('a budget spend policy is refused at construction: the surface is free-only by construction', () => {
  assert.throws(
    () =>
      createModelChoice({
        candidates: [freeCand()],
        eligibility: freeOnlyCtx({ policy: { spend: 'budget', approvedUnknown: new Set(['beta/mystery-1']) } }),
      }),
    /free-only/,
  );
});

test('approvedUnknown under free-only cannot admit an unknown-price model (no bypass)', async () => {
  const fake = createCountingProviderFake();
  const surface = createModelChoice({
    candidates: [unknownCand()],
    eligibility: freeOnlyCtx({ policy: { spend: 'free-only', approvedUnknown: new Set(['beta/mystery-1']) } }),
    providerCall: fake.generate,
  });
  const [row] = surface.listCandidates().candidates;
  assert.equal(row?.eligible, false);
  assert.deepEqual(row?.reasons, ['spend-unknown']);
  const outcome = await surface.choose('beta/mystery-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'refused');
  assert.equal(fake.calls.length, 0);
});

// --- presentation + determinism ---

test('presentation renders eligibility reasons verbatim and invents no provider fact', () => {
  const view = createModelChoice({
    candidates: [freeCand(), unknownCand()],
    eligibility: freeOnlyCtx(),
  }).listCandidates();
  const lines = presentModelChoice(view);
  const text = lines.join('\n');
  assert.match(text, /acme\/tool-1/);
  assert.match(text, /✓ eligible|eligible/);
  assert.match(text, /beta\/mystery-1/);
  assert.match(text, /spend-unknown/);
  // No invented facts beyond the catalogue: no prices, latencies, rankings.
  assert.doesNotMatch(text, /\$|latency|faster|best|top-rated|recommend/i);
});

test('listing is deterministic: same candidates and context give the same rows', () => {
  const make = () =>
    createModelChoice({ candidates: [paidCand(), freeCand()], eligibility: freeOnlyCtx() }).listCandidates();
  assert.deepEqual(make(), make());
});

test('no provider call seam: choosing an eligible model without one refuses honestly instead of inventing a reply', async () => {
  const surface = createModelChoice({ candidates: [freeCand()], eligibility: freeOnlyCtx() });
  const outcome = await surface.choose('acme/tool-1', { prompt: 'hello' });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'no-provider-call-seam');
});

test('duplicate candidate keys refuse fail-closed at construction', () => {
  assert.throws(
    () => createModelChoice({ candidates: [freeCand(), freeCand()], eligibility: freeOnlyCtx() }),
    /duplicate/,
  );
});
