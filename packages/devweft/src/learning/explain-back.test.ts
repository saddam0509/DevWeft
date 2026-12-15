import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Candidate, ModelEntry } from '../models/index.ts';
import {
  createCountingGenerateFake,
  createExplainBack,
  createMemoryExplainBackStore,
  type ExplainBackDeterministicCheck,
  type ExplainBackGenerate,
} from './index.ts';

// learning-assessment-portfolio task 2.2 (DW-022/DW-026; ADR-026/041;
// design D3): explain-back is learner text first (stored verbatim, empty
// refused), deterministic checks run before any model involvement, and an
// optional model comment comes only via the settled `models.eligible()`
// seam, stored labelled and separate from the learner text. Tests use the
// counting fake from mentor-wiring: zero real provider calls.

const NOW = 1_700_000_000_000;

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

const candidate = (entry: ModelEntry, over: Partial<Candidate> = {}): Candidate => ({
  provider: 'acme',
  model: 'free-1',
  entry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
  ...over,
});

const freeCandidate = candidate(freeEntry);
const paidCandidate = candidate(paidEntry, { provider: 'acme', model: 'paid-1' });

// Byte-for-byte tricky learner text: leading/trailing whitespace, tabs,
// unicode and a trailing newline must all survive untouched.
const LEARNER_TEXT = '  The problem is rent arrears.\n\tPermissions: only the manager approves.\nArchitecture: server checks the role. — tests cover it ✓.\n';

const CHECKS: ExplainBackDeterministicCheck[] = [
  { id: 'tests-pass', status: 'passed', detail: '12/12 passed' },
  { id: 'typecheck', status: 'failed', detail: '1 error in x.ts' },
];

const eligibility = {
  role: 'worker' as const,
  minContext: 32000,
  now: NOW,
  policy: { spend: 'free-only' as const, approvedUnknown: new Set<string>() },
  project: { trainingConsent: false },
};

function setup(generate?: ExplainBackGenerate) {
  const store = createMemoryExplainBackStore();
  const explainBack = createExplainBack({ store, now: () => NOW, ...(generate ? { generate } : {}) });
  return { store, explainBack };
}

test('(2.2) empty or whitespace-only explanation is refused, nothing stored, zero provider calls', async () => {
  const fake = createCountingGenerateFake();
  const { store, explainBack } = setup(fake.generate);
  for (const [id, text] of [['eb-empty', ''], ['eb-ws', '   \n\t  ']] as const) {
    const outcome = await explainBack.submitExplainBack({
      id,
      learnerText: text,
      candidates: [freeCandidate],
      eligibility,
      deterministicChecks: CHECKS,
    });
    assert.equal(outcome.status, 'refused');
    if (outcome.status !== 'refused') continue;
    assert.equal(outcome.reason, 'empty-explanation');
    assert.equal(store.load(id), null, 'a refused explanation is never stored');
  }
  assert.equal(fake.calls.length, 0, 'no provider call is made for a refused explanation');
});

test('(2.2) no eligible model: learner text stored verbatim, deterministic checks kept, comment skipped with reason, zero calls', async () => {
  const fake = createCountingGenerateFake();
  const { store, explainBack } = setup(fake.generate);
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-1',
    learnerText: LEARNER_TEXT,
    candidates: [paidCandidate],
    eligibility,
    deterministicChecks: CHECKS,
  });
  assert.equal(outcome.status, 'recorded');
  assert.equal(fake.calls.length, 0, 'no eligible model means zero provider calls');
  if (outcome.status !== 'recorded') return;
  const { record } = outcome;
  assert.equal(record.learnerText, LEARNER_TEXT, 'learner text is byte-for-byte verbatim');
  assert.equal(record.label, 'learner');
  assert.equal(record.submittedAt, NOW);
  assert.deepEqual(record.deterministicChecks, CHECKS, 'deterministic checks are recorded as run');
  assert.equal(record.comment.status, 'skipped');
  if (record.comment.status !== 'skipped') return;
  assert.equal(record.comment.reason, 'no-eligible-model');
  assert.match(record.comment.detail, /spend-paid/, 'the skip reason names the eligibility refusal');
  // Stored record reads back verbatim.
  assert.equal(store.load('eb-1')?.learnerText, LEARNER_TEXT);
});

test('(2.2) no model seam configured: comment skipped, learner text still stored verbatim', async () => {
  const { explainBack } = setup();
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-2',
    learnerText: LEARNER_TEXT,
    candidates: [freeCandidate],
    eligibility,
  });
  assert.equal(outcome.status, 'recorded');
  if (outcome.status !== 'recorded') return;
  assert.equal(outcome.record.learnerText, LEARNER_TEXT);
  assert.equal(outcome.record.comment.status, 'skipped');
  if (outcome.record.comment.status !== 'skipped') return;
  assert.equal(outcome.record.comment.reason, 'no-model-configured');
});

test('(2.2) eligible fake: comment labelled and separate, learner text unchanged byte-for-byte, exactly one call', async () => {
  const fake = createCountingGenerateFake({ reply: 'Clear explanation; mention the permission check site.' });
  const { store, explainBack } = setup(fake.generate);
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-3',
    learnerText: LEARNER_TEXT,
    candidates: [paidCandidate, freeCandidate],
    eligibility,
    deterministicChecks: CHECKS,
  });
  assert.equal(outcome.status, 'recorded');
  assert.equal(fake.calls.length, 1, 'exactly one call, to the eligible model only');
  assert.equal(fake.calls[0]?.model, 'free-1', 'the paid candidate ahead of it is skipped');
  assert.match(fake.prompts[0] ?? '', /rent arrears/, 'the prompt carries the learner explanation');
  if (outcome.status !== 'recorded') return;
  const { record } = outcome;
  assert.equal(record.learnerText, LEARNER_TEXT, 'the comment path never mutates learner text');
  assert.equal(record.comment.status, 'commented');
  if (record.comment.status !== 'commented') return;
  assert.equal(record.comment.label, 'generated', 'the comment is labelled model-generated');
  assert.equal(record.comment.model, 'acme/free-1');
  assert.equal(record.comment.generatedAt, NOW);
  assert.equal(record.comment.text, 'Clear explanation; mention the permission check site.');
  assert.equal(record.comment.proposalOnly, true);
  // Stored separately: the stored learner text is untouched and the comment
  // lives only in its own field.
  const stored = store.load('eb-3');
  assert.equal(stored?.learnerText, LEARNER_TEXT);
  assert.deepEqual(stored?.comment, record.comment);
});

test('(2.2) deterministic checks run before any model call', async () => {
  const events: string[] = [];
  const generate: ExplainBackGenerate = async () => {
    events.push('generate');
    return 'a comment';
  };
  const { explainBack } = setup(generate);
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-4',
    learnerText: LEARNER_TEXT,
    candidates: [freeCandidate],
    eligibility,
    runDeterministicChecks: async () => {
      events.push('checks');
      return CHECKS;
    },
  });
  assert.equal(outcome.status, 'recorded');
  assert.deepEqual(events, ['checks', 'generate'], 'deterministic checks run first');
  if (outcome.status !== 'recorded') return;
  assert.deepEqual(outcome.record.deterministicChecks, CHECKS);
  assert.equal(outcome.record.comment.status, 'commented');
});

test('(2.2) provider rejection: comment skipped with reason, no retry, learner text intact', async () => {
  const fake = createCountingGenerateFake({ failWith: new Error('429 quota exhausted') });
  const { explainBack } = setup(fake.generate);
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-5',
    learnerText: LEARNER_TEXT,
    candidates: [freeCandidate, paidCandidate],
    eligibility,
    deterministicChecks: CHECKS,
  });
  assert.equal(outcome.status, 'recorded');
  assert.equal(fake.calls.length, 1, 'the one eligible model was tried once; no paid retry');
  if (outcome.status !== 'recorded') return;
  assert.equal(outcome.record.learnerText, LEARNER_TEXT);
  assert.equal(outcome.record.comment.status, 'skipped');
  if (outcome.record.comment.status !== 'skipped') return;
  assert.equal(outcome.record.comment.reason, 'model-unavailable');
  assert.match(outcome.record.comment.detail, /429/);
});

test('(2.2) duplicate id is refused and the original verbatim text is preserved', async () => {
  const fake = createCountingGenerateFake({ reply: 'note' });
  const { store, explainBack } = setup(fake.generate);
  const first = await explainBack.submitExplainBack({
    id: 'eb-6',
    learnerText: LEARNER_TEXT,
    candidates: [],
    eligibility,
  });
  assert.equal(first.status, 'recorded');
  const second = await explainBack.submitExplainBack({
    id: 'eb-6',
    learnerText: 'a different, later explanation',
    candidates: [freeCandidate],
    eligibility,
  });
  assert.equal(second.status, 'refused');
  if (second.status !== 'refused') return;
  assert.equal(second.reason, 'duplicate-id');
  assert.equal(store.load('eb-6')?.learnerText, LEARNER_TEXT, 'stored learner text is immutable');
  assert.equal(fake.calls.length, 0, 'a refused duplicate never reaches a model');
});

test('(2.2) stored records are copies: mutating a returned record cannot corrupt the store', async () => {
  const fake = createCountingGenerateFake({ reply: 'note' });
  const { store, explainBack } = setup(fake.generate);
  const outcome = await explainBack.submitExplainBack({
    id: 'eb-7',
    learnerText: LEARNER_TEXT,
    candidates: [freeCandidate],
    eligibility,
    deterministicChecks: CHECKS.map((c) => ({ ...c })),
  });
  assert.equal(outcome.status, 'recorded');
  if (outcome.status !== 'recorded') return;
  outcome.record.deterministicChecks[0]!.status = 'failed';
  if (outcome.record.comment.status === 'commented') outcome.record.comment.text = 'tampered';
  const stored = store.load('eb-7');
  assert.equal(stored?.learnerText, LEARNER_TEXT);
  assert.equal(stored?.deterministicChecks[0]?.status, 'passed');
  assert.equal(stored?.comment.status, 'commented');
  if (stored?.comment.status === 'commented') assert.equal(stored.comment.text, 'note');
});
