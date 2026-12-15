import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_MAX_MODELS_PER_SESSION,
  ARENA_MAX_RUNS_PER_SESSION,
  ARENA_ONE_SAMPLE_LABEL,
  createCountingArenaRunner,
  createModelArena,
  pinArenaTaskPack,
  presentArenaReport,
} from './model-arena.ts';
import type { ArenaTaskPack } from './model-arena.ts';
import { createRedactor } from '../log/index.ts';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';

// Model Arena pinned pack + identical runs + honest one-sample reporting +
// no-spend fence (learning-ai-engineering tasks 4.1-4.3 core, DW-026/DW-025/
// DW-023/DW-022; EDU-10; AC-28/AC-20; ADR-021/022/026/033/041; design D5-D7):
// FAKE/counted model calls only through an injected runner — no real provider
// calls, no spend, no publishing in this slice.

const NOW = Date.parse('2026-12-08T12:00:00Z');

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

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

const freeA = () => candidate({ provider: 'acme', model: 'tool-1', entry: freeToolEntry });
const freeB = () => candidate({ provider: 'beta', model: 'tool-2', entry: freeToolEntry });
const paidCand = () => candidate({ provider: 'acme', model: 'paid-1', entry: paidToolEntry });

const PACK: ArenaTaskPack = {
  id: 'arena-pack-1',
  version: '1.0.0',
  prompt: 'Write the answer file.',
  contextBundle: 'context: the answer belongs in answer.txt',
  rubricRef: 'rubric-1',
  workspaceFixture: { 'starter.txt': 'start' },
  tests: [{ id: 'answer-present', path: 'answer.txt', contains: '42' }],
};

const quotaOk = () => ({ remainingFreeQuota: 100, estimatedCost: 10, unit: 'calls' });

function arenaWith(runnerImpl: Parameters<typeof createCountingArenaRunner>[0], over: {
  candidates?: Candidate[];
  quotaProvider?: (() => { remainingFreeQuota: number | null; estimatedCost: number | null; unit: string } | null);
  fixtureKeys?: string[];
  redactor?: ReturnType<typeof createRedactor>;
} = {}) {
  const runner = createCountingArenaRunner(runnerImpl);
  const arena = createModelArena({
    candidates: over.candidates ?? [freeA(), freeB()],
    eligibility: freeOnlyCtx(),
    runner: runner.run,
    quotaProvider: over.quotaProvider ?? quotaOk,
    fixtureKeys: over.fixtureKeys ?? [],
    redactor: over.redactor,
  });
  return { arena, runner };
}

// --- pinning: one pack pinned by id/version/digest ---

test('pinning: digest is stable for structurally equal packs and changes with the prompt; invalid packs are refused', () => {
  const a = pinArenaTaskPack(PACK);
  const b = pinArenaTaskPack(structuredClone(PACK));
  assert.equal(a.id, 'arena-pack-1');
  assert.equal(a.version, '1.0.0');
  assert.equal(a.digest, b.digest);
  assert.match(a.digest, /^[0-9a-f]{64}$/);
  const changed = pinArenaTaskPack({ ...structuredClone(PACK), prompt: 'Different.' });
  assert.notEqual(changed.digest, a.digest);
  assert.throws(() => pinArenaTaskPack({ ...PACK, prompt: '  ' }), /prompt/);
  assert.throws(() => pinArenaTaskPack({ ...PACK, tests: [] }), /test/);
});

// --- 4.1 AC-28: two fixtures compared on the same task, identical inputs ---

test('AC-28 two-fixture scenario: identical prompt/context/tests per candidate, sequential, each in its own workspace copy', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    if (input.modelKey === 'acme/tool-1') {
      input.workspace.write('answer.txt', 'the answer is 42');
      input.workspace.write('a-only.txt', 'only A writes this');
      return {
        text: 'A done',
        latencyMs: 5,
        tokens: { input: 11, output: 7 },
        reviewFindings: [
          { origin: 'tool', text: 'host tests ran' },
          { origin: 'model', text: 'self-reported confidence' },
        ],
      };
    }
    input.workspace.write('answer.txt', '42, confidently');
    return { text: 'B done' };
  }, { fixtureKeys: ['acme/tool-1', 'beta/tool-2'] });

  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  assert.equal(runner.calls.length, 2, 'exactly one call per model, sequential, no retry');
  assert.deepEqual(runner.calls.map((c) => c.modelKey), ['acme/tool-1', 'beta/tool-2']);
  // Identical bytes per candidate.
  assert.equal(runner.calls[0]?.prompt, PACK.prompt);
  assert.equal(runner.calls[1]?.prompt, PACK.prompt);
  assert.equal(runner.calls[0]?.contextBundle, PACK.contextBundle);
  assert.equal(runner.calls[1]?.contextBundle, PACK.contextBundle);
  assert.equal(runner.calls[0]?.packDigest, runner.calls[1]?.packDigest);
  assert.equal(runner.calls[0]?.packDigest, pinArenaTaskPack(PACK).digest);

  if (outcome.status === 'ran') {
    const report = outcome.report;
    assert.equal(report.label, ARENA_ONE_SAMPLE_LABEL);
    assert.equal(report.samplesPerModel, 1, 'n is never inflated beyond the one sample');
    assert.equal(report.winner, null);
    assert.equal(report.pinnedPack.digest, pinArenaTaskPack(PACK).digest);
    assert.equal(report.runs.length, 2);
    const [a, b] = report.runs;
    assert.ok(a && b);
    assert.equal(a.status, 'completed');
    assert.equal(b.status, 'completed');
    assert.deepEqual(a.testResults, [{ id: 'answer-present', path: 'answer.txt', status: 'passed', detail: 'contains expected text' }]);
    assert.equal(a.promptDigest, b.promptDigest);
    assert.equal(a.contextDigest, b.contextDigest);
    assert.deepEqual(a.filesWritten, ['a-only.txt', 'answer.txt']);
    assert.deepEqual(b.filesWritten, ['answer.txt']);
    // Workspace isolation: B entered a fresh copy with only the fixture files.
    assert.deepEqual(runner.calls[0]?.filesAtEntry, ['starter.txt']);
    assert.deepEqual(runner.calls[1]?.filesAtEntry, ['starter.txt'], "A's writes cannot reach B's copy");
    // The fixture (the "real project" source) is untouched.
    assert.deepEqual(PACK.workspaceFixture, { 'starter.txt': 'start' });
    // Exposed figures shown; unexposed stay `not reported` (4.2).
    assert.equal(a.latencyMs, 5);
    assert.deepEqual(a.tokens, { input: 11, output: 7 });
    assert.equal(b.latencyMs, 'not reported');
    assert.deepEqual(b.tokens, { input: 'not reported', output: 'not reported' });
    // Origin-labelled review findings preserved verbatim.
    assert.deepEqual(a.reviewFindings, [
      { origin: 'tool', text: 'host tests ran' },
      { origin: 'model', text: 'self-reported confidence' },
    ]);
  }
});

// --- 4.1 refusals with zero calls ---

test('fewer than two eligible models refuses honestly with zero calls and no paid fallback', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }), { candidates: [freeA(), paidCand()] });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'fewer-than-two-eligible');
    assert.match(outcome.detail, /two|2/);
  }
  assert.equal(runner.calls.length, 0);
});

test('forcing an ineligible model is refused naming its reasons, zero calls (no bypass)', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }), { candidates: [freeA(), freeB(), paidCand()] });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'acme/paid-1'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'ineligible-model');
    assert.deepEqual(outcome.reasons, ['spend-paid']);
  }
  assert.equal(runner.calls.length, 0);
});

test('requesting an unknown model key is refused with zero calls', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }));
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'nope/nope'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'unknown-model');
  assert.equal(runner.calls.length, 0);
});

test('a duplicate model key collapses to fewer than two distinct models and refuses', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }));
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'acme/tool-1'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'fewer-than-two-eligible');
  assert.equal(runner.calls.length, 0);
});

test('request over the per-session model cap refuses naming the cap with zero calls', async () => {
  const many = Array.from({ length: ARENA_MAX_MODELS_PER_SESSION + 1 }, (_, i) =>
    candidate({ provider: 'acme', model: `tool-${i + 1}`, entry: freeToolEntry }));
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }), { candidates: many });
  const outcome = await arena.run({ pack: PACK, modelKeys: many.map((c) => `${c.provider}/${c.model}`) });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'over-cap');
    assert.match(outcome.detail, new RegExp(String(ARENA_MAX_MODELS_PER_SESSION)));
  }
  assert.equal(runner.calls.length, 0);
});

test('session run cap refuses further runs with zero additional calls', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    input.workspace.write('answer.txt', '42');
    return { text: 'ok' };
  });
  const sessions = ARENA_MAX_RUNS_PER_SESSION / 2;
  for (let i = 0; i < sessions; i++) {
    const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
    assert.equal(outcome.status, 'ran');
  }
  assert.equal(runner.calls.length, ARENA_MAX_RUNS_PER_SESSION);
  const extra = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(extra.status, 'refused');
  if (extra.status === 'refused') assert.equal(extra.reason, 'over-cap');
  assert.equal(runner.calls.length, ARENA_MAX_RUNS_PER_SESSION, 'no call for the refused request');
});

test('a concurrent second run while one is in progress is refused with zero extra calls', async () => {
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  const { arena, runner } = arenaWith(async (input) => {
    await gate;
    input.workspace.write('answer.txt', '42');
    return { text: 'ok' };
  });
  const first = arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  const second = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(second.status, 'refused');
  if (second.status === 'refused') assert.equal(second.reason, 'concurrent-run');
  release();
  const firstOutcome = await first;
  assert.equal(firstOutcome.status, 'ran');
  assert.equal(runner.calls.length, 2, 'only the first request called the runner');
});

test('an invalid pack refuses before any call', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }));
  const outcome = await arena.run({ pack: { ...PACK, prompt: '' }, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'invalid-pack');
  assert.equal(runner.calls.length, 0);
});

test('no runner seam refuses honestly instead of inventing a run', async () => {
  const arena = createModelArena({
    candidates: [freeA(), freeB()],
    eligibility: freeOnlyCtx(),
    quotaProvider: quotaOk,
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'no-runner');
});

// --- 4.2 honest reporting ---

test('inconclusive run is shown with its reason and never ranked away; no winner declared', async () => {
  const { arena } = arenaWith(async (input) => {
    if (input.modelKey === 'acme/tool-1') {
      input.workspace.write('answer.txt', '42');
      return { text: 'A ok' };
    }
    return { text: 'B produced prose', inconclusiveReason: 'output was not machine-readable' };
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    const [a, b] = outcome.report.runs;
    assert.ok(a && b);
    assert.equal(a.status, 'completed');
    assert.equal(b.status, 'inconclusive');
    assert.match(b.reason ?? '', /not machine-readable/);
    assert.equal(b.testResults[0]?.status, 'inconclusive');
    assert.equal(outcome.report.winner, null);
    const lines = presentArenaReport(outcome.report).join('\n');
    assert.match(lines, /one sample on one task; not a benchmark/);
    assert.match(lines, /beta\/tool-2/);
    assert.match(lines, /inconclusive/);
    assert.doesNotMatch(lines, /winner is|winner:|best model|ranked 1st/i);
  }
});

test('secrets in runner output are redacted by the shared redactor and appear nowhere', async () => {
  const secretShape = `sk-${'a'.repeat(20)}`;
  const { arena } = arenaWith(async (input) => {
    input.workspace.write('answer.txt', `42 ${secretShape}`);
    return { text: `leaked ${secretShape} here`, reviewFindings: [{ origin: 'model', text: `key ${secretShape}` }] };
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    const serialized = JSON.stringify(outcome.report);
    assert.ok(!serialized.includes(secretShape), 'raw secret nowhere in the report');
    assert.match(serialized, /\[REDACTED:openai-key\]/);
    const lines = presentArenaReport(outcome.report).join('\n');
    assert.ok(!lines.includes(secretShape));
    assert.match(lines, /REDACTED/);
  }
});

test('a failing check is recorded as failed and never retried', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    input.workspace.write('answer.txt', 'wrong number');
    return { text: 'confident but wrong' };
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    assert.equal(outcome.report.runs[0]?.status, 'completed');
    assert.equal(outcome.report.runs[0]?.testResults[0]?.status, 'failed');
  }
  assert.equal(runner.calls.length, 2, 'one call per model: no retry or loop');
});

test('a runner error records that run unavailable and the other run stands', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    if (input.modelKey === 'acme/tool-1') throw new Error('provider exploded');
    input.workspace.write('answer.txt', '42');
    return { text: 'ok' };
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    assert.equal(outcome.report.runs[0]?.status, 'unavailable');
    assert.match(outcome.report.runs[0]?.reason ?? '', /provider exploded/);
    assert.equal(outcome.report.runs[1]?.status, 'completed');
  }
  assert.equal(runner.calls.length, 2);
});

// --- 4.3 no-spend fence: quota shown before any run, unknown fails closed ---

test('remaining free quota is shown before any run (preview makes no call)', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }));
  const preview = arena.previewQuota();
  assert.equal(preview.verdict, 'allowed');
  assert.deepEqual(preview.snapshot, { remainingFreeQuota: 100, estimatedCost: 10, unit: 'calls' });
  assert.equal(runner.calls.length, 0);
});

test('insufficient quota estimate refuses before any call; deterministic preview stays available', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }), {
    quotaProvider: () => ({ remainingFreeQuota: 5, estimatedCost: 10, unit: 'calls' }),
  });
  const preview = arena.previewQuota();
  assert.equal(preview.verdict, 'refused');
  assert.equal(preview.reason, 'quota-insufficient');
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') {
    assert.equal(outcome.reason, 'quota-insufficient');
    assert.match(outcome.detail, /5/);
  }
  assert.equal(runner.calls.length, 0, 'zero calls when quota says no');
  // Deterministic work (candidate/preview surface) stays available.
  assert.equal(arena.preview(PACK).candidates.length, 2);
});

test('unknown quota estimate fails closed before any call', async () => {
  const { arena, runner } = arenaWith(async () => ({ text: 'x' }), { quotaProvider: () => null });
  const preview = arena.previewQuota();
  assert.equal(preview.verdict, 'refused');
  assert.equal(preview.reason, 'quota-unknown');
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'quota-unknown');
  assert.equal(runner.calls.length, 0);
});

test('no quota provider configured fails closed (unknown) with zero calls', async () => {
  const runner = createCountingArenaRunner(async () => ({ text: 'x' }));
  const arena = createModelArena({ candidates: [freeA(), freeB()], eligibility: freeOnlyCtx(), runner: runner.run });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'refused');
  if (outcome.status === 'refused') assert.equal(outcome.reason, 'quota-unknown');
  assert.equal(runner.calls.length, 0);
});

test('AC-20: quota exhaustion mid-run pauses only the AI step — later models not called, no paid fallback', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    if (input.modelKey === 'acme/tool-1') throw new Error('quota exhausted for acme/tool-1');
    input.workspace.write('answer.txt', '42');
    return { text: 'ok' };
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    assert.equal(outcome.report.pausedAtCheckpoint, true);
    assert.equal(outcome.report.deterministicWorkAvailable, true);
    assert.equal(outcome.report.runs[0]?.status, 'unavailable');
    assert.match(outcome.report.runs[0]?.reason ?? '', /quota/i);
    assert.equal(outcome.report.runs[1]?.status, 'unavailable');
    assert.match(outcome.report.runs[1]?.reason ?? '', /not run/);
  }
  assert.equal(runner.calls.length, 1, 'second model never called after the quota pause; no fallback call');
  // Deterministic surface still works after the pause.
  assert.equal(arena.previewQuota().snapshot?.remainingFreeQuota, 100);
});

test('offline fake-fixture path completes and runs are labelled as fixtures', async () => {
  const { arena, runner } = arenaWith(async (input) => {
    input.workspace.write('answer.txt', '42');
    return { text: 'fake reply' };
  }, { candidates: [paidCand(), freeA(), freeB()], fixtureKeys: ['acme/tool-1', 'beta/tool-2'] });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    assert.ok(outcome.report.runs.every((r) => r.fixture === true), 'fixture runs labelled as fixtures');
    assert.ok(outcome.report.runs.every((r) => r.status === 'completed'));
  }
  assert.equal(runner.calls.length, 2, 'in-process fake only: no network, no real provider');
});

// --- construction fences ---

test('a budget spend policy is refused at construction: the Arena is free-only by construction', () => {
  assert.throws(
    () => createModelArena({
      candidates: [freeA()],
      eligibility: freeOnlyCtx({ policy: { spend: 'budget', approvedUnknown: new Set() } }),
      quotaProvider: quotaOk,
    }),
    /free-only/,
  );
});

test('duplicate candidate keys refuse fail-closed at construction', () => {
  assert.throws(
    () => createModelArena({ candidates: [freeA(), freeA()], eligibility: freeOnlyCtx(), quotaProvider: quotaOk }),
    /duplicate/,
  );
});

test('the shared redactor is the default seam: a registered secret in output is redacted without new shapes', async () => {
  const redactor = createRedactor();
  redactor.registerSecret('registered-secret-value');
  const { arena } = arenaWith(async (input) => {
    input.workspace.write('answer.txt', '42');
    return { text: 'value registered-secret-value leaked' };
  }, { redactor });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status === 'ran') {
    assert.ok(!JSON.stringify(outcome.report).includes('registered-secret-value'));
    assert.match(JSON.stringify(outcome.report), /REDACTED/);
  }
});
