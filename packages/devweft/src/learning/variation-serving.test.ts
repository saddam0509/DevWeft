// R-Q08c5 task 3.2 (learning-retention-and-knowledge; EDU-19; ADR-026/041;
// design D3): variation serving — authored variation primitives first; any
// model-generated variation eligible-only via the settled `models.eligible()`
// seam and labelled, never generated at assistance level `independent`
// (proven with the counting fake: zero provider calls); answering records an
// ordinary attempt; a surface-identical "variation" is refused so an earlier
// answer cannot simply be replayed. Real temporary Store; no network/model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { openStore, type Store } from '../store/index.ts';
import { createLearningInstances, type LearningInstances } from './instances.ts';
import { createAssistance, type Assistance } from './assistance.ts';
import { createCountingGenerateFake } from './mentor-wiring.ts';
import type { PrimitivePack } from './primitives.ts';
import {
  createVariationServing,
  type VariationServingOutcome,
  type VariationProposal,
} from './variation-serving.ts';

const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function cand(over: Partial<Candidate> = {}): Candidate {
  return {
    provider: 'acme', model: 'free-1', entry: freeEntry, listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false }, account: { signedIn: true }, ...over,
  };
}
const FREE = cand();
const FREE2 = cand({ model: 'free-2' });
const PAID = cand({ model: 'paid-1', entry: paidEntry });

const NOW = 1_700_000_000_000;
const eligibility = {
  role: 'worker' as const, minContext: 32000, now: NOW,
  policy: { spend: 'free-only' as const, approvedUnknown: new Set<string>() },
  project: { trainingConsent: false },
};

const BASE_ID = 'git-basics.commit';
const VAR_ID = 'git-basics.commit-branch';

const pack: PrimitivePack = {
  schemaVersion: 1,
  id: 'git-basics',
  scale: null,
  estimateMinutes: null,
  primitives: [
    { id: 'git-basics.intro', kind: 'content-block', requires: [], prereq: [], body: { title: 'Intro' } },
    {
      id: BASE_ID, kind: 'challenge', requires: [], prereq: [],
      body: { title: 'Commit file a.txt on main', text: 'Stage a.txt and commit it.' },
    },
    {
      id: VAR_ID, kind: 'challenge', requires: [], prereq: [],
      body: {
        title: 'Commit file b.txt on a feature branch',
        text: 'Create branch topic, stage b.txt and commit it there.',
        variationOf: BASE_ID,
      },
    },
  ],
};

const packWithoutVariation: PrimitivePack = {
  ...pack,
  primitives: pack.primitives.filter((p) => p.id !== VAR_ID),
};

const packWithReplayingVariation: PrimitivePack = {
  ...pack,
  primitives: pack.primitives.map((p) =>
    p.id === VAR_ID
      ? { ...p, body: { title: 'Commit file a.txt on main', text: 'Stage a.txt and commit it.', variationOf: BASE_ID } }
      : p,
  ),
};

function setup(options: { assistanceMode?: string } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-var-serving-'));
  const store: Store = openStore(join(dir, 'devweft.db'));
  const instances: LearningInstances = createLearningInstances(store);
  const assistance: Assistance = createAssistance({
    instances,
    checkpoint: (instanceId, patch) => { store.setLearningInstanceCheckpoint(instanceId, patch); },
  });
  const created = instances.createInstance({
    instanceId: 'inst-1',
    packId: 'git-basics',
    packVersion: '1.2.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-git'],
    assistanceMode: (options.assistanceMode ?? 'practice-with-hints') as never,
    projectRef: 'proj-1',
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'git-basics.intro', kind: 'content-block' },
      { id: BASE_ID, kind: 'challenge' },
      { id: VAR_ID, kind: 'challenge' },
    ],
    checkpointPrimitiveIds: [BASE_ID],
  });
  assert.equal(created.status, 'ok');
  return { dir, store, instances, assistance };
}

function teardown(s: ReturnType<typeof setup>): void {
  s.store.close();
  rmSync(s.dir, { recursive: true, force: true });
}

function serving(s: ReturnType<typeof setup>, fake: ReturnType<typeof createCountingGenerateFake>) {
  return createVariationServing({ instances: s.instances, assistance: s.assistance, generate: fake.generate });
}

function outcomeDetail(outcome: VariationServingOutcome): string {
  return outcome.status === 'refused' ? `${outcome.reason}: ${outcome.detail}` : outcome.status;
}

function servedOk(outcome: VariationServingOutcome): import('./variation-serving.ts').AuthoredVariation {
  if (outcome.status !== 'served') assert.fail(`expected served, got ${outcomeDetail(outcome)}`);
  return outcome.variation;
}

function proposalOf(outcome: VariationServingOutcome): VariationProposal {
  if (outcome.status !== 'proposed') assert.fail(`expected proposed, got ${outcomeDetail(outcome)}`);
  return outcome.proposal;
}

function refusedReason(outcome: VariationServingOutcome): string {
  if (outcome.status !== 'refused') assert.fail(`expected refused, got ${outcome.status}`);
  return (outcome as { reason: string }).reason;
}

test('authored variation primitives are served first, labelled, with zero model calls', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ reply: 'generated summary' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack,
      candidates: [FREE], eligibility,
    });
    const variation = servedOk(outcome) as unknown as Record<string, unknown>;
    assert.equal(variation['origin'], 'authored');
    assert.equal(variation['label'], 'authored');
    assert.equal(variation['primitiveId'], VAR_ID);
    assert.equal(variation['variationOf'], BASE_ID);
    assert.match(String(variation['surface']), /feature branch/);
    assert.equal(fake.calls.length, 0);
  } finally { teardown(s); }
});

test('authored variation still serves at independent (scripted content, zero calls)', async () => {
  const s = setup();
  try {
    const switched = s.assistance.switchLevel('inst-1', 'independent');
    assert.equal(switched.status, 'ok');
    const fake = createCountingGenerateFake({ reply: 'generated summary' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack,
      candidates: [FREE], eligibility,
    });
    assert.equal(servedOk(outcome).origin, 'authored');
    assert.equal(fake.calls.length, 0);
  } finally { teardown(s); }
});

test('no call at independent: model generation refused before any candidate is called', async () => {
  const s = setup();
  try {
    const switched = s.assistance.switchLevel('inst-1', 'independent');
    assert.equal(switched.status, 'ok');
    const fake = createCountingGenerateFake({ reply: 'a fresh surface' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithoutVariation,
      candidates: [FREE], eligibility,
    });
    assert.equal(refusedReason(outcome), 'independent-mode');
    assert.equal(fake.calls.length, 0);
  } finally { teardown(s); }
});

test('a surface-identical authored "variation" cannot replay the old answer', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ reply: 'generated' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithReplayingVariation,
      candidates: [FREE], eligibility,
    });
    assert.equal(refusedReason(outcome), 'replays-base');
    assert.equal(fake.calls.length, 0);
  } finally { teardown(s); }
});

test('answering an authored variation records an ordinary attempt at the effective level', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake();
    const svc = serving(s, fake);
    const variation = servedOk(await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack,
      candidates: [FREE], eligibility,
    }));
    const answered = svc.answerVariation({
      instanceId: 'inst-1', variation, answer: 'git checkout -b topic && git add b.txt && git commit',
      outcome: 'passed', evidenceRefs: ['validator:git-commit'],
    });
    if (answered.status !== 'ok') assert.fail(`expected ok, got refused/${answered.reason}: ${answered.detail}`);
    const attempt = (answered as { attempt: Record<string, unknown> }).attempt;
    // Ordinary attempt path: recorded on the pinned variation primitive at
    // the instance's effective assistance level.
    assert.equal(attempt['primitiveId'], VAR_ID);
    assert.equal(attempt['assistanceMode'], 'practice-with-hints');
    assert.equal(attempt['outcome'], 'passed');
    const history = s.assistance.attemptHistory('inst-1');
    assert.equal(history.status, 'ok');
    if (history.status === 'ok') assert.equal(history.value.length, 1);
  } finally { teardown(s); }
});

test('model-generated variation is eligible-only, labelled, and host-reviewed before serving', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ reply: 'Commit c.txt on branch hotfix instead.' });
    const svc = serving(s, fake);
    const proposal = proposalOf(await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithoutVariation,
      candidates: [FREE], eligibility,
    }));
    assert.equal(proposal.label, 'model-generated');
    assert.equal(proposal.origin, 'model-generated');
    assert.equal(proposal.model, 'acme/free-1');
    assert.equal(proposal.reviewState, 'pending-host-review');
    assert.equal(fake.calls.length, 1);

    // Unreviewed generated content is never servable/answerable.
    const early = svc.answerVariation({
      instanceId: 'inst-1', variation: proposal as never, answer: 'git add c.txt',
      outcome: 'attempted',
    });
    assert.equal(early.status, 'refused');
    if (early.status === 'refused') assert.equal(early.reason, 'awaiting-host-review');

    const reviewed = svc.approveGeneratedVariation(proposal, { reviewer: 'host-tomasz' });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') return;
    assert.equal(reviewed.value.reviewState, 'host-reviewed');
    assert.equal(reviewed.value.reviewedBy, 'host-tomasz');

    const answered = svc.answerVariation({
      instanceId: 'inst-1', variation: reviewed.value, answer: 'git add c.txt && git commit',
      outcome: 'attempted',
    });
    assert.equal(answered.status, 'ok');
  } finally { teardown(s); }
});

test('paid-only candidates make zero calls and refuse model-unavailable (no paid fallback)', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ reply: 'generated' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithoutVariation,
      candidates: [PAID], eligibility,
    });
    assert.equal(refusedReason(outcome), 'model-unavailable');
    assert.equal(fake.calls.length, 0);
  } finally { teardown(s); }
});

test('provider failure on the chosen eligible model uses exactly one call, never a second route', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ failWith: new Error('quota exhausted') });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithoutVariation,
      candidates: [FREE, FREE2], eligibility,
    });
    assert.equal(refusedReason(outcome), 'model-unavailable');
    assert.equal(fake.calls.length, 1);
    assert.equal(fake.calls[0]?.model, 'free-1');
  } finally { teardown(s); }
});

test('a generated surface identical to the base refuses as replays-base (one eligible call)', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake({ reply: 'Commit file a.txt on main\nStage a.txt and commit it.' });
    const svc = serving(s, fake);
    const outcome = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack: packWithoutVariation,
      candidates: [FREE], eligibility,
    });
    assert.equal(refusedReason(outcome), 'replays-base');
    assert.equal(fake.calls.length, 1);
  } finally { teardown(s); }
});

test('unknown instance, unknown base and empty answers refuse honestly', async () => {
  const s = setup();
  try {
    const fake = createCountingGenerateFake();
    const svc = serving(s, fake);
    const noInstance = await svc.serveVariation({
      instanceId: 'nope', basePrimitiveId: BASE_ID, pack,
      candidates: [FREE], eligibility,
    });
    assert.equal(refusedReason(noInstance), 'no-instance');

    const noBase = await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: 'git-basics.nope', pack,
      candidates: [FREE], eligibility,
    });
    assert.equal(refusedReason(noBase), 'unknown-primitive');
    assert.equal(fake.calls.length, 0);

    const variation = servedOk(await svc.serveVariation({
      instanceId: 'inst-1', basePrimitiveId: BASE_ID, pack,
      candidates: [FREE], eligibility,
    }));
    const empty = svc.answerVariation({
      instanceId: 'inst-1', variation, answer: '   ', outcome: 'attempted',
    });
    assert.equal(empty.status, 'refused');
    if (empty.status === 'refused') assert.equal(empty.reason, 'invalid-input');
  } finally { teardown(s); }
});
