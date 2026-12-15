import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AUTHORISED_ACCESS, eligible, priceClass, recoveryCandidates } from './index.ts';
import type { Candidate, EligibilityContext, ModelEntry } from './index.ts';

// Synthetic catalogue entries, shaped like the models.dev entries the filter reads.
// (The Point 1 gate picked real entries by property; these fixed entries keep the
// same cases without needing a catalogue snapshot, which lands in M2.)
const NOW = Date.parse('2026-12-08T12:00:00Z');

const freeToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const paidToolEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: true, reasoning: true, limit: { context: 128000 } };
const noCostEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };
const noToolEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: false, reasoning: false, limit: { context: 128000 } };
const smallCtxEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 8000 } };

const live = (entry: ModelEntry, over: Partial<Candidate> = {}): Candidate => ({
  provider: 'acme',
  model: 'tool-1',
  entry,
  listed: true,
  overlay: { access: 'api-key', trainsOnPrompts: false },
  account: { signedIn: true },
  ...over,
});

const ctx = (over: Partial<EligibilityContext> = {}): EligibilityContext => ({
  role: 'worker',
  minContext: 32000,
  now: NOW,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
  ...over,
});

const reasons = (c: Candidate, x: EligibilityContext = ctx()) => eligible(c, x).reasons;
const has = (c: Candidate, x: EligibilityContext, r: string) => reasons(c, x).includes(r as never);

// --- pure deterministic filter ---

test('free tool model is eligible for a worker under free-only', () => {
  assert.deepEqual(eligible(live(freeToolEntry), ctx()), { eligible: true, reasons: [] });
});

test('same inputs give the same result on repeated calls', () => {
  const c = live(paidToolEntry);
  const first = eligible(c, ctx());
  const second = eligible(c, ctx());
  assert.deepEqual(second, first);
  assert.equal(JSON.stringify(second), JSON.stringify(first));
});

test('eligibility makes no network or model calls (unreachable provider still decides purely)', () => {
  const c = live(freeToolEntry, { provider: 'unreachable.example.invalid' });
  assert.deepEqual(eligible(c, ctx()), { eligible: true, reasons: [] });
});

// --- price classes ---

test('local model with no price data is free', () => {
  assert.equal(priceClass(undefined, 'local'), 'free');
  const c = live(noCostEntry, { overlay: { access: 'local', trainsOnPrompts: false } });
  assert.equal(eligible(c, ctx()).eligible, true);
});

test('missing price classifies as unknown, not free', () => {
  assert.equal(priceClass(undefined, 'api-key'), 'unknown');
  assert.equal(priceClass({}, 'api-key'), 'unknown');
  assert.equal(priceClass({ cost: {} }, 'api-key'), 'unknown');
});

test('partial price classifies as unknown', () => {
  assert.equal(priceClass({ cost: { input: 1 } }, 'api-key'), 'unknown');
  assert.equal(priceClass({ cost: { output: 1 } }, 'api-key'), 'unknown');
});

test('zero costs are free and any positive stated cost is paid', () => {
  assert.equal(priceClass({ cost: { input: 0, output: 0 } }, 'api-key'), 'free');
  assert.equal(priceClass({ cost: { input: 0, output: 5 } }, 'api-key'), 'paid');
  assert.equal(priceClass({ cost: { input: 5, output: 0 } }, 'api-key'), 'paid');
});

// --- spend policy ---

test('paid model excluded under free-only', () => {
  assert.deepEqual(reasons(live(paidToolEntry)), ['spend-paid']);
});

test('unknown-price model excluded under free-only', () => {
  assert.deepEqual(reasons(live(noCostEntry)), ['spend-unknown']);
});

test('unknown-price model excluded under budget without approval', () => {
  const x = ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } });
  assert.deepEqual(reasons(live(noCostEntry), x), ['price-unknown-unapproved']);
});

test('unknown-price model allowed under budget with approval', () => {
  const x = ctx({ policy: { spend: 'budget', approvedUnknown: new Set(['acme/tool-1']) } });
  assert.deepEqual(eligible(live(noCostEntry), x), { eligible: true, reasons: [] });
});

test('paid model under budget gets no spend reason', () => {
  const x = ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } });
  const r = reasons(live(paidToolEntry), x);
  assert.equal(r.includes('spend-paid' as never), false);
  assert.equal(r.includes('spend-unknown' as never), false);
  assert.equal(r.includes('price-unknown-unapproved' as never), false);
  assert.equal(eligible(live(paidToolEntry), x).eligible, true);
});

// --- authorised access ---

test('authorised access classes are exactly local, api-key, free-tier, subscription-cli', () => {
  assert.deepEqual([...AUTHORISED_ACCESS].sort(), ['api-key', 'free-tier', 'local', 'subscription-cli']);
});

test('provider without overlay entry is unverified', () => {
  assert.equal(has(live(freeToolEntry, { overlay: undefined }), ctx(), 'access-unverified'), true);
});

test('web-session access is never authorised', () => {
  const c = live(freeToolEntry, { overlay: { access: 'web-session', trainsOnPrompts: false } });
  assert.equal(has(c, ctx(), 'access-unverified'), true);
});

test('human-reviewed local overlay entry approves a model before upstream verification', () => {
  // No upstream verification has happened; the local overlay entry alone suffices.
  const c = live(freeToolEntry, { overlay: { access: 'api-key', trainsOnPrompts: false } });
  assert.equal(has(c, ctx(), 'access-unverified'), false);
  assert.equal(eligible(c, ctx()).eligible, true);
});

// --- listed only ---

test('unlisted model is excluded', () => {
  assert.equal(has(live(freeToolEntry, { listed: false }), ctx(), 'not-listed'), true);
});

// --- capability fits the role ---

test('worker needs tool calls', () => {
  assert.equal(has(live(noToolEntry), ctx(), 'no-tool-calls'), true);
});

test('architect without tool calls is allowed', () => {
  const x = ctx({ role: 'architect' });
  assert.equal(has(live(noToolEntry), x, 'no-tool-calls'), false);
  assert.equal(eligible(live(noToolEntry), x).eligible, true);
});

test('small context is excluded', () => {
  assert.equal(has(live(smallCtxEntry), ctx(), 'context-too-small'), true);
});

test('missing reasoning when required', () => {
  const c = live({ ...freeToolEntry, reasoning: false });
  const x = ctx({ role: 'architect', requireReasoning: true });
  assert.equal(has(c, x, 'no-reasoning'), true);
});

test('reasoning not required by default', () => {
  const c = live({ ...freeToolEntry, reasoning: false });
  assert.equal(has(c, ctx(), 'no-reasoning'), false);
});

// --- training consent ---

test('free tier without statement needs consent', () => {
  const c = live(freeToolEntry, { overlay: { access: 'free-tier' } });
  assert.equal(has(c, ctx(), 'training-consent-missing'), true);
});

test('overlay-stated training on an api-key provider needs consent', () => {
  const c = live(freeToolEntry, { overlay: { access: 'api-key', trainsOnPrompts: true } });
  assert.equal(has(c, ctx(), 'training-consent-missing'), true);
});

test('consent given makes the may-train model eligible', () => {
  const c = live(freeToolEntry, { overlay: { access: 'free-tier' } });
  const x = ctx({ project: { trainingConsent: true } });
  assert.equal(has(c, x, 'training-consent-missing'), false);
  assert.equal(eligible(c, x).eligible, true);
});

test('free-tier eligible with consent (gate case)', () => {
  const c = live(freeToolEntry, { overlay: { access: 'free-tier' } });
  assert.equal(eligible(c, ctx({ project: { trainingConsent: true } })).eligible, true);
});

// --- account state ---

test('signed-out account is excluded', () => {
  const c = live(freeToolEntry, { account: { signedIn: false } });
  assert.equal(has(c, ctx(), 'signed-out'), true);
});

test('limit-paused account is excluded', () => {
  const c = live(freeToolEntry, { account: { signedIn: true, pausedUntil: NOW + 60_000 } });
  assert.equal(has(c, ctx(), 'limit-paused'), true);
});

test('expired pause is eligible', () => {
  const c = live(freeToolEntry, { account: { signedIn: true, pausedUntil: NOW - 1 } });
  assert.equal(has(c, ctx(), 'limit-paused'), false);
  assert.equal(eligible(c, ctx()).eligible, true);
});

test('pause expiring exactly now does not block', () => {
  const c = live(freeToolEntry, { account: { signedIn: true, pausedUntil: NOW } });
  assert.equal(has(c, ctx(), 'limit-paused'), false);
});

test('absent account produces no account reason', () => {
  const c = live(freeToolEntry, { account: undefined });
  const r = reasons(c);
  assert.equal(r.includes('signed-out' as never), false);
  assert.equal(r.includes('limit-paused' as never), false);
  assert.equal(eligible(c, ctx()).eligible, true);
});

// --- allow / deny lists ---

test('deny list excludes', () => {
  const x = ctx({ project: { trainingConsent: false, deny: ['acme/tool-1'] } });
  assert.equal(has(live(freeToolEntry), x, 'denied'), true);
});

test('key in both allow and deny gives denied only (deny wins)', () => {
  const x = ctx({ project: { trainingConsent: false, allow: ['acme/tool-1'], deny: ['acme/tool-1'] } });
  assert.deepEqual(reasons(live(freeToolEntry), x), ['denied']);
});

test('allow list restricts', () => {
  const x = ctx({ project: { trainingConsent: false, allow: ['other/model'] } });
  assert.equal(has(live(freeToolEntry), x, 'not-allowed'), true);
});

test('allow list containing the key does not block', () => {
  const x = ctx({ project: { trainingConsent: false, allow: ['acme/tool-1'] } });
  assert.equal(eligible(live(freeToolEntry), x).eligible, true);
});

// --- closed set, all reported, canonical order ---

test('multiple failures reported together in canonical order', () => {
  const c = live(paidToolEntry, { listed: false, account: { signedIn: false } });
  assert.deepEqual(reasons(c), ['not-listed', 'spend-paid', 'signed-out']);
});

test('all applicable reasons reported together in canonical order, closed set only', () => {
  const failingEntry: ModelEntry = { cost: { input: 3, output: 15 }, tool_call: false, reasoning: false, limit: { context: 100 } };
  const c = live(failingEntry, {
    listed: false,
    overlay: { access: 'web-session', trainsOnPrompts: true },
    account: { signedIn: false, pausedUntil: NOW + 60_000 },
  });
  const x = ctx({
    requireReasoning: true,
    project: { trainingConsent: false, allow: ['other/model'], deny: ['acme/tool-1'] },
  });
  assert.deepEqual(reasons(c, x), [
    'access-unverified',
    'not-listed',
    'spend-paid',
    'no-tool-calls',
    'context-too-small',
    'no-reasoning',
    'training-consent-missing',
    'signed-out',
    'limit-paused',
    'denied',
  ]);
});

// --- recovery candidates ---

test('recovery skips same-provider other account and allows another provider', () => {
  const failed = { provider: 'acme' };
  const sameProviderOtherAccount = live(freeToolEntry, { account: { signedIn: true, id: 'personal' } });
  const otherProvider = live(freeToolEntry, { provider: 'otherco', model: 'tool-9' });
  const rec = recoveryCandidates(failed, [sameProviderOtherAccount, otherProvider], ctx());
  assert.equal(rec.includes(sameProviderOtherAccount), false);
  assert.equal(rec.includes(otherProvider), true);
  assert.deepEqual(rec, [otherProvider]);
});

test('recovery set is empty when all are ineligible or same provider', () => {
  const failed = { provider: 'acme' };
  const sameProvider = live(freeToolEntry);
  const ineligibleOther = live(paidToolEntry, { provider: 'otherco', model: 'paid-1' });
  assert.deepEqual(recoveryCandidates(failed, [sameProvider, ineligibleOther], ctx()), []);
});

// --- outside eligible(): ceilings and merit ---

test('paid model under budget has no spend reason regardless of ceiling (ceilings live outside eligible)', () => {
  // ctx.policy carries only spend + approvedUnknown; there is deliberately no
  // amount or ceiling field for eligible() to consult.
  const x = ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } });
  assert.equal(eligible(live(paidToolEntry), x).eligible, true);
});

test('high-merit but ineligible model stays ineligible', () => {
  const c = live({ ...freeToolEntry, meritScore: 999 } as ModelEntry);
  const x = ctx({ project: { trainingConsent: false, deny: ['acme/tool-1'] } });
  assert.deepEqual(reasons(c, x), ['denied']);
});

// --- R-U02b provider-disabled gate (ADR-021 extension, design §2) ---

test('disabled provider reports exactly [provider-disabled] when otherwise eligible (scenario: Otherwise-eligible model on a disabled provider is withheld)', () => {
  const c = live(freeToolEntry, { providerDisabled: true });
  assert.deepEqual(eligible(c, ctx()), { eligible: false, reasons: ['provider-disabled'] });
});

test('provider-disabled sits after signed-out in canonical order (scenario: Disabled provider reports provider-disabled in position)', () => {
  const c = live(freeToolEntry, { providerDisabled: true, account: { signedIn: false } });
  assert.deepEqual(reasons(c, ctx()), ['signed-out', 'provider-disabled']);
});

test('provider-disabled absent means ordinary evaluation (scenario: Re-enabled provider evaluates normally again)', () => {
  const c = live(freeToolEntry, { providerDisabled: false });
  assert.deepEqual(eligible(c, ctx()), { eligible: true, reasons: [] });
  const enabled = live(freeToolEntry);
  assert.deepEqual(eligible(enabled, ctx()), { eligible: true, reasons: [] });
});

test('recovery never moves work to a disabled provider (scenario: Recovery never moves work to a disabled provider)', () => {
  const failed = { provider: 'acme' };
  const disabledOther = live(freeToolEntry, { provider: 'otherco', model: 'tool-9', providerDisabled: true });
  const enabledOther = live(freeToolEntry, { provider: 'thirdco', model: 'tool-3' });
  const rec = recoveryCandidates(failed, [disabledOther, enabledOther], ctx());
  assert.deepEqual(rec, [enabledOther]);
});

test('all applicable reasons are reported together with provider-disabled in position (scenario: All applicable reasons reported together)', () => {
  const c = live(paidToolEntry, {
    providerDisabled: true,
    listed: false,
    account: { signedIn: false },
    overlay: { access: 'mystery', trainsOnPrompts: true },
  });
  const x = ctx({ project: { trainingConsent: false, deny: [] } });
  assert.deepEqual(reasons(c, x), [
    'access-unverified',
    'not-listed',
    'spend-paid',
    'training-consent-missing',
    'signed-out',
    'provider-disabled',
  ]);
});
