import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eligible } from '../models/index.ts';
import type { Candidate, ModelEntry } from '../models/index.ts';
import { explain, rank } from './index.ts';
import type { RankContext, RankedCandidate } from './index.ts';

// Synthetic catalogue entries, same shape eligible.test.ts uses. Ranking reads
// only these declared fields plus optional `capabilities` tags on the entry.
const NOW = Date.parse('2026-12-10T12:00:00Z');

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const smallCtxEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 32000 } };

const cand = (provider: string, model: string, entry: ModelEntry, over: Partial<Candidate> = {}): Candidate => ({
  provider,
  model,
  entry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
  ...over,
});

const ctx = (over: Partial<RankContext> = {}): RankContext => ({
  role: 'worker',
  minContext: 32000,
  now: NOW,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
  requiredCapabilities: [],
  preferenceOrder: [],
  passRates: {},
  headroom: {},
  ...over,
});

const keys = (rs: readonly RankedCandidate[]) => rs.map((r) => r.key);

// --- Requirement: Ranking runs only on the eligible set ---

test('ineligible high-merit candidate is excluded', () => {
  // The denied candidate carries every merit advantage; rank() must still drop it.
  const denied = cand('acme', 'star', { ...freeToolEntry, capabilities: ['vision', 'tools-pro'] });
  const plain = cand('acme', 'plain', freeToolEntry);
  const deniedCtx = ctx({
    requiredCapabilities: ['vision', 'tools-pro', 'tool-calls'],
    preferenceOrder: ['acme/star', 'acme/plain'],
    passRates: { 'acme/star': 1, 'acme/plain': 0 },
    headroom: { 'acme/star': 1, 'acme/plain': 0 },
    project: { trainingConsent: false, deny: ['acme/star'] },
  });
  const rs = rank([denied, plain], deniedCtx);
  assert.deepEqual(keys(rs), ['acme/plain']);
  assert.equal(rs[0]!.candidate, plain);
});

test('ranking adds no candidate: empty eligible set returns an empty list', () => {
  assert.deepEqual(rank([], ctx()), []);
  const paid = cand('acme', 'paid-1', paidToolEntry);
  assert.deepEqual(rank([paid], ctx()), []);
  const denied = cand('acme', 'd1', freeToolEntry);
  const deniedCtx = ctx({ project: { trainingConsent: false, deny: ['acme/d1'] } });
  assert.deepEqual(rank([denied], deniedCtx), []);
});

test('merit ranking runs only on the eligible set (provider-eligibility)', () => {
  // A denied model that would merit-rank first stays ineligible and unranked.
  const c = cand('acme', 'tool-1', { ...freeToolEntry, meritScore: 999 } as ModelEntry);
  const deniedCtx = ctx({ project: { trainingConsent: false, deny: ['acme/tool-1'] } });
  assert.deepEqual(eligible(c, deniedCtx).reasons, ['denied']);
  assert.deepEqual(rank([c], deniedCtx), []);
});

// --- Requirement: Ranking order is deterministic with stable ties ---

test('equal scores resolve deterministically by preference index, then key', () => {
  const b = cand('bravo', 'm1', freeToolEntry);
  const a = cand('alpha', 'm1', freeToolEntry);
  // No preference order: preference values tie (both 0), so the key decides.
  const rs = rank([b, a], ctx());
  assert.deepEqual(keys(rs), ['alpha/m1', 'bravo/m1']);
  assert.deepEqual(keys(rank([a, b], ctx())), ['alpha/m1', 'bravo/m1']);
  // Named order wins the tie over the key.
  const named = ctx({ preferenceOrder: ['bravo/m1', 'alpha/m1'] });
  assert.deepEqual(keys(rank([a, b], named)), ['bravo/m1', 'alpha/m1']);
});

test('identical inputs give identical ranking on repeated calls', () => {
  const cs = [
    cand('bravo', 'm2', { ...freeToolEntry, capabilities: ['x'] }),
    cand('alpha', 'm1', freeToolEntry),
    cand('charlie', 'm3', { ...freeToolEntry, limit: { context: 64000 } }),
  ];
  const x = ctx({
    requiredCapabilities: ['x'],
    preferenceOrder: ['charlie/m3', 'bravo/m2'],
    passRates: { 'alpha/m1': 0.3 },
    headroom: { 'bravo/m2': 0.8 },
  });
  const first = rank(cs, x);
  const second = rank(cs, x);
  assert.deepEqual(second, first);
  assert.equal(JSON.stringify(second), JSON.stringify(first));
  // Input order does not matter: the order is total.
  const shuffled = rank([cs[2]!, cs[0]!, cs[1]!], x);
  assert.deepEqual(shuffled, first);
});

test('candidate id breaks remaining ties after the key', () => {
  // Same provider/model key, different account ids: total order still decides.
  const withId = (id: string) => cand('acme', 'dup', freeToolEntry, { account: { signedIn: true, id } });
  const rs = rank([withId('b-acc'), withId('a-acc')], ctx());
  assert.deepEqual(rs.map((r) => r.candidate.account?.id), ['a-acc', 'b-acc']);
});

// --- Requirement: Ranking inputs are declared and inspectable ---

test('capability fit raises the capability input', () => {
  const fit = cand('alpha', 'fit', { ...freeToolEntry, capabilities: ['vision'] });
  const unfit = cand('bravo', 'unfit', freeToolEntry);
  const rs = rank([unfit, fit], ctx({ requiredCapabilities: ['vision'] }));
  const byKey = new Map(rs.map((r) => [r.key, r]));
  assert.ok(byKey.get('alpha/fit')!.contributions.capability > byKey.get('bravo/unfit')!.contributions.capability);
});

test('declared capability names read the catalogue booleans and tier', () => {
  const full = cand('alpha', 'full', freeToolEntry);
  const rs = rank([full], ctx({ requiredCapabilities: ['tool-calls', 'reasoning', 'context'] }));
  assert.equal(rs[0]!.contributions.capability, 1);
  // A worker without tool calls never reaches ranking; the name still scores honestly.
  const noTools = rank([cand('alpha', 'arch', { ...freeToolEntry, tool_call: false })], ctx({ role: 'architect', requiredCapabilities: ['tool-calls', 'reasoning', 'context'] }));
  assert.equal(noTools[0]!.contributions.capability, 2 / 3);
});

test('no required capabilities means full capability fit', () => {
  const rs = rank([cand('alpha', 'm1', smallCtxEntry)], ctx());
  assert.equal(rs[0]!.contributions.capability, 1);
});

test('review pass rate contributes; missing history is neutral, never zero', () => {
  const hi = cand('alpha', 'hi', freeToolEntry);
  const lo = cand('bravo', 'lo', freeToolEntry);
  const unknown = cand('charlie', 'unk', freeToolEntry);
  const rs = rank([lo, unknown, hi], ctx({ passRates: { 'alpha/hi': 0.9, 'bravo/lo': 0.1 } }));
  const byKey = new Map(rs.map((r) => [r.key, r]));
  assert.equal(byKey.get('alpha/hi')!.contributions.passRate, 0.9);
  assert.equal(byKey.get('bravo/lo')!.contributions.passRate, 0.1);
  assert.equal(byKey.get('charlie/unk')!.contributions.passRate, 0.5);
});

test('account headroom contributes without affecting eligibility', () => {
  const roomy = cand('alpha', 'roomy', freeToolEntry);
  const tight = cand('bravo', 'tight', freeToolEntry);
  const unknown = cand('charlie', 'unk', freeToolEntry);
  const x = ctx({ headroom: { 'alpha/roomy': 0.95, 'bravo/tight': 0.05 } });
  const rs = rank([tight, unknown, roomy], x);
  const byKey = new Map(rs.map((r) => [r.key, r]));
  assert.equal(byKey.get('alpha/roomy')!.contributions.headroom, 0.95);
  assert.equal(byKey.get('bravo/tight')!.contributions.headroom, 0.05);
  assert.equal(byKey.get('charlie/unk')!.contributions.headroom, 0.5);
  // Headroom never gates: all three remain eligible and ranked.
  assert.deepEqual(keys(rs).sort(), ['alpha/roomy', 'bravo/tight', 'charlie/unk']);
  for (const c of [roomy, tight, unknown]) assert.equal(eligible(c, x).eligible, true);
});

test('catalogue headroom beats fitting exactly at the minimum', () => {
  const atMin = cand('alpha', 'at-min', smallCtxEntry);
  const roomy = cand('bravo', 'roomy', freeToolEntry);
  const rs = rank([atMin, roomy], ctx());
  const byKey = new Map(rs.map((r) => [r.key, r]));
  assert.ok(byKey.get('bravo/roomy')!.contributions.catalogue > byKey.get('alpha/at-min')!.contributions.catalogue);
});

test('earlier preference scores higher; unlisted scores lowest on that input', () => {
  const first = cand('alpha', 'first', freeToolEntry);
  const second = cand('bravo', 'second', freeToolEntry);
  const unlisted = cand('charlie', 'free', freeToolEntry);
  const rs = rank([unlisted, second, first], ctx({ preferenceOrder: ['alpha/first', 'bravo/second'] }));
  const byKey = new Map(rs.map((r) => [r.key, r]));
  assert.ok(byKey.get('alpha/first')!.contributions.preference > byKey.get('bravo/second')!.contributions.preference);
  assert.ok(byKey.get('bravo/second')!.contributions.preference > byKey.get('charlie/free')!.contributions.preference);
  assert.equal(byKey.get('charlie/free')!.contributions.preference, 0);
  assert.equal(byKey.get('alpha/first')!.preferenceIndex, 0);
  assert.equal(byKey.get('charlie/free')!.preferenceIndex, Infinity);
});

test('weights scale contributions and are declared in ctx', () => {
  const c = cand('alpha', 'm1', freeToolEntry);
  const rs = rank([c], ctx({ passRates: { 'alpha/m1': 0.4 }, weights: { passRate: 2 } }));
  assert.equal(rs[0]!.contributions.passRate, 0.8);
});

test('out-of-range caller numbers are clamped into [0, 1] before weighting', () => {
  const c = cand('alpha', 'm1', freeToolEntry);
  const rs = rank([c], ctx({ passRates: { 'alpha/m1': 1.4 }, headroom: { 'alpha/m1': -0.2 } }));
  assert.equal(rs[0]!.contributions.passRate, 1);
  assert.equal(rs[0]!.contributions.headroom, 0);
});

// --- Requirement: Ranking is explainable ---

test('contributions sum to the score', () => {
  const cs = [
    cand('alpha', 'm1', freeToolEntry),
    cand('bravo', 'm2', { ...freeToolEntry, limit: { context: 64000 }, capabilities: ['x'] }),
  ];
  const rs = rank(cs, ctx({ requiredCapabilities: ['x'], passRates: { 'alpha/m1': 0.25 }, headroom: { 'bravo/m2': 0.75 }, weights: { catalogue: 0.5 } }));
  for (const r of rs) {
    const sum = r.contributions.capability + r.contributions.catalogue + r.contributions.passRate + r.contributions.preference + r.contributions.headroom;
    assert.equal(r.score, sum);
  }
});

test('explain reports contributions and the deciding tie-break keys', () => {
  const a = cand('alpha', 'm1', freeToolEntry);
  const b = cand('bravo', 'm1', freeToolEntry);
  const rs = rank([b, a], ctx());
  const exB = explain(rs[1]!, rs);
  assert.equal(exB.key, 'bravo/m1');
  assert.deepEqual(exB.contributions, rs[1]!.contributions);
  assert.equal(exB.score, rs[1]!.score);
  assert.ok(exB.tieBreak.includes('key'));
  const exA = explain(rs[0]!, rs);
  assert.ok(exA.tieBreak.includes('key'));
});

test('explanation names score when score alone decides', () => {
  const strong = cand('alpha', 'strong', { ...freeToolEntry, capabilities: ['vision'] });
  const weak = cand('bravo', 'weak', freeToolEntry);
  const rs = rank([weak, strong], ctx({ requiredCapabilities: ['vision'] }));
  assert.deepEqual(keys(rs), ['alpha/strong', 'bravo/weak']);
  assert.deepEqual(explain(rs[0]!, rs).tieBreak, ['score']);
  assert.deepEqual(explain(rs[1]!, rs).tieBreak, ['score']);
});

test('explanation needs no model call (unreachable provider still explains purely)', () => {
  const c = cand('unreachable.example.invalid', 'm1', freeToolEntry);
  const rs = rank([c], ctx());
  const ex = explain(rs[0]!, rs);
  assert.equal(ex.key, 'unreachable.example.invalid/m1');
  assert.equal(ex.score, rs[0]!.score);
});

// --- Requirement: Free-only single-model mode ranks one model sequentially ---

test('single-model ranking returns one entry', () => {
  const only = cand('alpha', 'only', freeToolEntry);
  const rs = rank([only], ctx({ policy: { spend: 'free-only', approvedUnknown: new Set() } }));
  assert.deepEqual(keys(rs), ['alpha/only']);
});

test('no paid fallback is introduced: a paid candidate is never ranked', () => {
  const free = cand('alpha', 'free', freeToolEntry);
  const paidStar = cand('bravo', 'paid-star', { ...paidToolEntry, capabilities: ['vision'] });
  const x = ctx({
    requiredCapabilities: ['vision'],
    preferenceOrder: ['bravo/paid-star', 'alpha/free'],
    passRates: { 'bravo/paid-star': 1, 'alpha/free': 0 },
    headroom: { 'bravo/paid-star': 1, 'alpha/free': 0 },
  });
  // Under free-only the paid candidate is ineligible, so only the one model ranks.
  assert.deepEqual(keys(rank([free, paidStar], x)), ['alpha/free']);
});

// --- purity ---

test('rank does not mutate its inputs', () => {
  const cs = [cand('bravo', 'm1', freeToolEntry), cand('alpha', 'm1', freeToolEntry)];
  const snapshot = JSON.stringify(cs);
  const x = ctx({ preferenceOrder: ['bravo/m1'] });
  rank(cs, x);
  assert.equal(JSON.stringify(cs), snapshot);
});
