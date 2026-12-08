#!/usr/bin/env node
// DevWeft model-eligibility gate (DW-ADR-010 remainder). Deterministic controller filter over the
// models.dev catalogue + a DevWeft overlay + live listings + account state. No network, no deps.
// Usage: node eligibility_gate.mjs <models.dev api.json>
import { readFileSync } from 'node:fs';

const MUT = process.env.MUT ?? '';
const AUTHORISED_ACCESS = new Set(['local', 'api-key', 'free-tier', 'subscription-cli']);

// price: 'free' | 'paid' | 'unknown'. Missing or partial cost is unknown, never free.
export function priceClass(entry, access) {
  if (access === 'local') return 'free';
  const c = entry?.cost;
  if (MUT === 'price' && !c) return 'free';
  if (!c || typeof c.input !== 'number' || typeof c.output !== 'number') return 'unknown';
  return c.input === 0 && c.output === 0 ? 'free' : 'paid';
}

/**
 * candidate: { provider, model, entry (models.dev), listed, overlay: { access, trainsOnPrompts }, account: { signedIn, pausedUntil } }
 * ctx: { role, minContext, requireReasoning, now, policy: { spend: 'free-only'|'budget', approvedUnknown: Set<key> },
 *        project: { trainingConsent, allow?: string[], deny?: string[] } }
 * Returns the list of reasons it is NOT eligible; empty means eligible.
 */
export function ineligibility(c, ctx) {
  const key = `${c.provider}/${c.model}`;
  const why = [];
  const access = c.overlay?.access;
  if (MUT !== 'access' && !AUTHORISED_ACCESS.has(access)) why.push('access-unverified');
  if (MUT !== 'listed' && !c.listed) why.push('not-listed');
  const price = priceClass(c.entry, access);
  if (ctx.policy.spend === 'free-only' && price !== 'free') why.push(`spend-${price}`);
  if (ctx.policy.spend === 'budget' && price === 'unknown' && !ctx.policy.approvedUnknown?.has(key)) why.push('price-unknown-unapproved');
  if (MUT !== 'tool' && ctx.role === 'worker' && c.entry?.tool_call !== true) why.push('no-tool-calls');
  if (MUT !== 'context' && (c.entry?.limit?.context ?? 0) < (ctx.minContext ?? 0)) why.push('context-too-small');
  if (ctx.requireReasoning && c.entry?.reasoning !== true) why.push('no-reasoning');
  // Free tiers whose training use is not stated count as may-train.
  const mayTrain = c.overlay?.trainsOnPrompts ?? (access === 'free-tier');
  if (MUT !== 'training' && mayTrain && !ctx.project.trainingConsent) why.push('training-consent-missing');
  if (c.account && !c.account.signedIn) why.push('signed-out');
  if (MUT !== 'pause' && c.account?.pausedUntil && c.account.pausedUntil > ctx.now) why.push('limit-paused');
  if (MUT !== 'deny' && ctx.project.deny?.includes(key)) why.push('denied');
  if (ctx.project.allow?.length && !ctx.project.allow.includes(key)) why.push('not-allowed');
  return why;
}

// Task-level recovery after an account hits its limit: never another account of the same provider.
export function recoveryCandidates(failed, candidates, ctx) {
  return candidates.filter((c) => ineligibility(c, ctx).length === 0 && (MUT === 'recovery' || c.provider !== failed.provider));
}

// ---------------- gate ----------------
const catalog = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const all = Object.entries(catalog).flatMap(([p, pv]) => Object.entries(pv.models ?? {}).map(([m, e]) => ({ provider: p, model: m, entry: e })));
const pick = (pred, label) => {
  const found = all.find(pred);
  if (!found) throw new Error(`no real model for: ${label}`);
  return found;
};
// Real entries chosen by property, so the test exercises today's catalogue rather than invented data.
const freeTool = pick((x) => x.entry.cost?.input === 0 && x.entry.cost?.output === 0 && x.entry.tool_call === true && (x.entry.limit?.context ?? 0) >= 32000, 'zero-price tool model');
const paidTool = pick((x) => x.entry.cost?.input > 0 && x.entry.tool_call === true && x.entry.reasoning === true && (x.entry.limit?.context ?? 0) >= 32000 && x.provider !== freeTool.provider, 'paid reasoning tool model');
const noCost = pick((x) => !x.entry.cost && x.entry.tool_call === true && (x.entry.limit?.context ?? 0) >= 32000, 'unpriced tool model');
const noTool = pick((x) => x.entry.tool_call === false && x.entry.cost?.input === 0 && x.entry.cost?.output === 0, 'zero-price model without tool calls');
const smallCtx = pick((x) => (x.entry.limit?.context ?? 0) > 0 && x.entry.limit.context < 16000 && x.entry.tool_call === true, 'small-context tool model');

const NOW = Date.parse('2026-12-08T12:00:00Z');
const live = (x, over = {}) => ({ ...x, listed: true, overlay: { access: 'api-key', trainsOnPrompts: false }, account: { signedIn: true }, ...over });
const ctx = (over = {}) => ({ role: 'worker', minContext: 32000, now: NOW, policy: { spend: 'free-only', approvedUnknown: new Set() }, project: { trainingConsent: false }, ...over });
const ok = (c, x) => ineligibility(c, x).length === 0;
const has = (c, x, r) => ineligibility(c, x).includes(r);

const results = [];
const check = (name, pass) => results.push([name, !!pass]);
check('free-tool-model-eligible-for-worker', ok(live(freeTool), ctx()));
check('paid-excluded-under-free-only', has(live(paidTool), ctx(), 'spend-paid'));
check('unpriced-excluded-under-free-only', has(live(noCost), ctx(), 'spend-unknown'));
check('unpriced-excluded-under-budget-without-approval', has(live(noCost), ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } }), 'price-unknown-unapproved'));
check('unpriced-allowed-under-budget-with-approval', ok(live(noCost), ctx({ policy: { spend: 'budget', approvedUnknown: new Set([`${noCost.provider}/${noCost.model}`]) } })));
check('local-access-counts-as-free', ok(live(noCost, { overlay: { access: 'local', trainsOnPrompts: false } }), ctx()));
check('worker-needs-tool-calls', has(live(noTool), ctx(), 'no-tool-calls'));
check('architect-without-tools-allowed', !has(live(noTool), ctx({ role: 'architect', minContext: 0 }), 'no-tool-calls'));
check('architect-reasoning-required-when-set', has(live(freeTool, { entry: { ...freeTool.entry, reasoning: false } }), ctx({ role: 'architect', requireReasoning: true }), 'no-reasoning'));
check('small-context-excluded', has(live(smallCtx), ctx(), 'context-too-small'));
check('unlisted-model-excluded', has(live(freeTool, { listed: false }), ctx(), 'not-listed'));
check('provider-without-overlay-excluded', has(live(freeTool, { overlay: undefined }), ctx(), 'access-unverified'));
check('web-session-access-excluded', has(live(freeTool, { overlay: { access: 'web-session' } }), ctx(), 'access-unverified'));
check('free-tier-unknown-training-needs-consent', has(live(freeTool, { overlay: { access: 'free-tier' } }), ctx(), 'training-consent-missing'));
check('free-tier-eligible-with-consent', ok(live(freeTool, { overlay: { access: 'free-tier' } }), ctx({ project: { trainingConsent: true } })));
check('limit-paused-account-excluded', has(live(freeTool, { account: { signedIn: true, pausedUntil: NOW + 60_000 } }), ctx(), 'limit-paused'));
check('expired-pause-eligible', ok(live(freeTool, { account: { signedIn: true, pausedUntil: NOW - 1 } }), ctx()));
check('signed-out-account-excluded', has(live(freeTool, { account: { signedIn: false } }), ctx(), 'signed-out'));
check('deny-list-wins', has(live(freeTool), ctx({ project: { trainingConsent: false, deny: [`${freeTool.provider}/${freeTool.model}`] } }), 'denied'));
check('allow-list-restricts', has(live(freeTool), ctx({ project: { trainingConsent: false, allow: ['other/model'] } }), 'not-allowed'));
const failed = { provider: freeTool.provider, account: 'work' };
const sameProviderOtherAccount = live(freeTool, { account: { signedIn: true, id: 'personal' } });
const otherProvider = live({ ...freeTool, provider: `${freeTool.provider}-other` });
const rec = recoveryCandidates(failed, [sameProviderOtherAccount, otherProvider], ctx());
check('recovery-skips-same-provider-accounts', !rec.includes(sameProviderOtherAccount));
check('recovery-allows-other-provider', rec.includes(otherProvider));
check('deterministic', JSON.stringify(ineligibility(live(paidTool), ctx())) === JSON.stringify(ineligibility(live(paidTool), ctx())));

if (!MUT) {
  for (const [n, p] of results) console.log(`${p ? 'PASS' : 'FAIL'} ${n}`);
  console.log(`baseline ${results.filter(([, p]) => p).length}/${results.length}`);
  // Catalogue facts with every provider treated as a verified API-key provider (upper bound).
  const asApi = all.map((x) => live(x));
  const count = (x) => asApi.filter((c) => ok(c, x)).length;
  console.log(JSON.stringify({
    providers: Object.keys(catalog).length, models: all.length,
    freeOnlyWorkers: count(ctx()), freeOnlyWorkers128k: count(ctx({ minContext: 128000 })),
    budgetWorkersNoUnknown: count(ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } })),
    picked: { freeTool: `${freeTool.provider}/${freeTool.model}`, paidTool: `${paidTool.provider}/${paidTool.model}`, noCost: `${noCost.provider}/${noCost.model}`, noTool: `${noTool.provider}/${noTool.model}`, smallCtx: `${smallCtx.provider}/${smallCtx.model}` },
  }));
  process.exitCode = results.every(([, p]) => p) ? 0 : 1;
} else {
  console.log(JSON.stringify(results.filter(([, p]) => !p).map(([n]) => n)));
}
