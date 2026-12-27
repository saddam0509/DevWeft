import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import type { Config } from '../config/index.ts';
import { eligible } from '../models/index.ts';
import type { EligibilityContext, ReviewedOverlayEntry } from '../models/index.ts';
import { addAccount, recordSignIn, recordLimitPause, clearLimitPause } from '../accounts/index.ts';
import type { Gateway, GatewayRouteRequest } from '../gateway/index.ts';
import type { ListingSource } from '../listing/index.ts';
import { buildCandidates, candidateVerdicts } from './candidates.ts';
import { ServeHandler } from './serve.ts';

// M2-08a task 1.3: candidate pipeline over an in-memory store with stub
// listing and gateway sources. Every provider-eligibility and
// provider-accounts scenario of this change has a named test below.

const NOW = Date.parse('2026-12-10T12:00:00Z');
const dirs: string[] = [];
const stores: Store[] = [];

afterEach(() => {
  // Windows keeps an open SQLite file locked, so close before removing.
  for (const s of stores.splice(0)) s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function freshStore(): Store {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-candidates-'));
  dirs.push(dir);
  const store = openStore(join(dir, 'devweft.db'), { now: () => NOW });
  stores.push(store);
  return store;
}

function makeConfig(runners: string[]): Config {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-candidates-cfg-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'config'), { recursive: true });
  const userFile = join(dir, 'config', 'config.json');
  writeFileSync(userFile, JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1',
    allowedRunners: runners,
  }));
  return loadConfig({ userFile });
}

const ctx: EligibilityContext = {
  role: 'worker',
  minContext: 1000,
  now: NOW,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
};

const freeEntry = { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true, reasoning: true };
const paidEntry = { cost: { input: 2, output: 4 }, limit: { context: 128000 }, tool_call: true, reasoning: true };

const listingOf = (models: string[]): ListingSource => async () => ({ models, source: 'runner' });
const noListing: ListingSource = async () => ({ models: [], source: 'runner' });

function seedFreeModel(store: Store, provider = 'acme', model = 'free-model'): void {
  store.replaceCatalogueSnapshot([{ provider, model, entry: freeEntry }], NOW);
  store.replaceOverlayRows([{ provider, model, access: 'local', source: 'local', verifiedBy: 'test' }]);
}

test('Evidence-backed candidate is eligible and ranked (scenario: Evidence-backed candidate is eligible and ranked)', async () => {
  const store = freshStore();
  seedFreeModel(store);
  const result = await buildCandidates(store, makeConfig(['acme/free-model']), listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(eligible(candidate, ctx).eligible, true);
  assert.deepEqual(result.ranked.map((c) => `${c.provider}/${c.model}`), ['acme/free-model']);
  assert.equal(candidate.listingSource, 'runner');
  assert.deepEqual(candidate.resolution?.sources, { catalogue: true, liveListing: true, overlay: true });
});

test('Missing listing keeps the candidate ineligible (scenario: Missing listing keeps the candidate ineligible)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: freeEntry }], NOW);
  store.replaceOverlayRows([{ provider: 'acme', model: null, access: 'local', source: 'local', verifiedBy: 'test' }]);
  const result = await buildCandidates(store, makeConfig(['acme/free-model']), noListing, undefined, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  const verdict = eligible(candidate, ctx);
  assert.equal(verdict.eligible, false);
  assert.ok(verdict.reasons.includes('not-listed'));
});

test('Limit pause from the accounts store applies (scenario: Limit pause from the accounts store applies)', async () => {
  const store = freshStore();
  seedFreeModel(store);
  addAccount(store, { id: 'acc-acme', provider: 'acme' });
  recordSignIn(store, 'acc-acme', NOW);
  recordLimitPause(store, 'acc-acme', NOW + 60 * 60 * 1000, 'official-store-endpoint');
  const paused = await buildCandidates(store, makeConfig(['acme/free-model']), listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW });
  const verdict = eligible(paused.candidates[0] as never, ctx);
  assert.equal(verdict.eligible, false);
  assert.ok(verdict.reasons.includes('limit-paused'));
});

test('Evidence changes take effect without restart (scenario: Evidence changes take effect without restart)', async () => {
  const store = freshStore();
  seedFreeModel(store);
  addAccount(store, { id: 'acc-acme', provider: 'acme' });
  recordSignIn(store, 'acc-acme', NOW);
  recordLimitPause(store, 'acc-acme', NOW + 60 * 60 * 1000, 'official-store-endpoint');
  const config = makeConfig(['acme/free-model']);
  const before = await buildCandidates(store, config, listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW });
  assert.equal(eligible(before.candidates[0] as never, ctx).eligible, false);

  clearLimitPause(store, 'acc-acme');
  const after = await buildCandidates(store, config, listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW });
  assert.equal(eligible(after.candidates[0] as never, ctx).eligible, true);
  assert.deepEqual(after.ranked.map((c) => `${c.provider}/${c.model}`), ['acme/free-model']);
});

test('Runner model list marks models listed (scenario: Runner model list marks models listed)', async () => {
  const store = freshStore();
  const result = await buildCandidates(store, makeConfig(['acme/model-a']), listingOf(['acme/model-a']), undefined, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.listed, true);
  assert.equal(candidate.listingSource, 'runner');
});

test('Listing source failure lists nothing (scenario: Listing source failure lists nothing)', async () => {
  const store = freshStore();
  const failing: ListingSource = async () => ({ error: 'opencode listing failed (exit 2)' });
  const result = await buildCandidates(store, makeConfig(['acme/model-a', 'acme/model-b']), failing, undefined, { ctx, now: () => NOW });
  assert.equal(result.candidates.every((c) => !c.listed), true);
  assert.equal(result.events.length, 1);
  assert.equal(result.events[0]?.kind, 'listing-failed');
  assert.match(result.events[0]?.error ?? '', /failed/);

  const throwing: ListingSource = async () => {
    throw new Error('spawn blew up');
  };
  const thrown = await buildCandidates(store, makeConfig(['acme/model-a']), throwing, undefined, { ctx, now: () => NOW });
  assert.equal(thrown.candidates[0]?.listed, false);
  assert.equal(thrown.events[0]?.kind, 'listing-failed');
});

test('Reviewed overlay entry still counts as listed (scenario: Reviewed overlay entry still counts as listed)', async () => {
  const store = freshStore();
  seedFreeModel(store);
  const result = await buildCandidates(store, makeConfig(['acme/free-model']), noListing, undefined, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.listed, true);
  assert.equal(candidate.listingSource, 'overlay');
  assert.equal(eligible(candidate, ctx).eligible, true);
});

test('No gateway makes no gateway request (scenario: No gateway configured makes no gateway request)', async () => {
  const store = freshStore();
  // Without a gateway (serve creates one only when gatewayBaseUrl is set),
  // the alias carries no route evidence and nothing is requested.
  const result = await buildCandidates(store, makeConfig(['omniroute/my-alias']), listingOf(['omniroute/my-alias']), undefined, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.gatewayRoute, undefined);
});

function stubGateway(route: (alias: string) => GatewayRouteRequest | Promise<GatewayRouteRequest>, calls?: string[]): Gateway {
  return {
    resolveRoute: async (alias: string) => {
      calls?.push(alias);
      return route(alias);
    },
    close: () => {},
  };
}

test('Gateway alias with an ineligible member is ineligible (scenario: Gateway alias with an ineligible member is ineligible)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([
    { provider: 'acme', model: 'free-model', entry: freeEntry },
    { provider: 'globex', model: 'paid-model', entry: paidEntry },
  ], NOW);
  store.replaceOverlayRows([
    { provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' },
    { provider: 'globex', model: 'paid-model', access: 'api-key', source: 'local', verifiedBy: 'test' },
  ]);
  const gateway = stubGateway(() => ({
    alias: 'my-alias',
    members: [
      { provider: 'acme', model: 'free-model', canonicalProvider: 'acme' },
      { provider: 'globex', model: 'paid-model', canonicalProvider: 'globex' },
    ],
  }));
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/my-alias']),
    listingOf(['acme/free-model', 'globex/paid-model']),
    gateway,
    { ctx, now: () => NOW },
  );
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.gatewayRoute?.eligible, false);
  assert.equal(candidate.listed, false);
  const paid = candidate.gatewayRoute?.members.find((m) => m.provider === 'globex');
  assert.ok(paid);
  assert.equal(paid.eligible, false);
  assert.ok(paid.reasons.includes('spend-paid'));
  const free = candidate.gatewayRoute?.members.find((m) => m.provider === 'acme');
  assert.equal(free?.eligible, true);
});

test('Unreachable gateway leaves the alias unknown (scenario: Unreachable gateway leaves the alias unknown)', async () => {
  const store = freshStore();
  const gateway = stubGateway(async () => ({ alias: 'my-alias', members: undefined }));
  const result = await buildCandidates(store, makeConfig(['omniroute/my-alias']), noListing, gateway, { ctx, now: () => NOW });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.gatewayRoute?.eligible, false);
  assert.deepEqual(candidate.gatewayRoute?.reasons, ['gateway-topology-unknown']);
  assert.equal(candidate.listed, false);

  const throwing = stubGateway(async () => {
    throw new Error('connect ECONNREFUSED');
  });
  const thrown = await buildCandidates(store, makeConfig(['omniroute/my-alias']), noListing, throwing, { ctx, now: () => NOW });
  assert.deepEqual(thrown.candidates[0]?.gatewayRoute?.reasons, ['gateway-topology-unknown']);
});

test('Eligible gateway route marks the alias listed via the gateway (gateway positive path)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: freeEntry }], NOW);
  store.replaceOverlayRows([{ provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' }]);
  const gateway = stubGateway(() => ({
    alias: 'my-alias',
    members: [{ provider: 'acme', model: 'free-model', canonicalProvider: 'acme' }],
  }));
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/my-alias']),
    listingOf(['acme/free-model']),
    gateway,
    { ctx, now: () => NOW },
  );
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(candidate.gatewayRoute?.eligible, true);
  assert.equal(candidate.listed, true);
  assert.equal(candidate.listingSource, 'gateway');
});

test('Two-member free gateway route yields an eligible alias candidate (correction 1, positive twin)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([
    { provider: 'acme', model: 'free-model', entry: freeEntry },
    { provider: 'globex', model: 'free-model', entry: { ...freeEntry, limit: { context: 64000 } } },
  ], NOW);
  store.replaceOverlayRows([
    { provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' },
    { provider: 'globex', model: 'free-model', access: 'free-tier', trainsOnPrompts: false, source: 'local', verifiedBy: 'test' },
  ]);
  const gateway = stubGateway(() => ({
    alias: 'my-alias',
    members: [
      { provider: 'acme', model: 'free-model', canonicalProvider: 'acme' },
      { provider: 'globex', model: 'free-model', canonicalProvider: 'globex' },
    ],
  }));
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/my-alias']),
    listingOf(['acme/free-model', 'globex/free-model']),
    gateway,
    { ctx, now: () => NOW },
  );
  const candidate = result.candidates[0];
  assert.ok(candidate);
  // Worst case over members: max cost, min context, all-member caps/overlay.
  assert.deepEqual(candidate.entry.cost, { input: 0, output: 0 });
  assert.equal(candidate.entry.limit?.context, 64000);
  assert.equal(candidate.entry.tool_call, true);
  assert.equal(candidate.entry.reasoning, true);
  assert.equal(candidate.overlay?.access, 'api-key');
  assert.equal(candidate.overlay?.trainsOnPrompts, undefined);
  assert.equal(eligible(candidate, ctx).eligible, true);
  assert.deepEqual(result.ranked.map((c) => `${c.provider}/${c.model}`), ['omniroute/my-alias']);
});

test('Ranked order follows rank() output, not input order (correction 2)', async () => {
  const store = freshStore();
  for (const [provider, model, context] of [
    ['aaa', 'small-model', 4000],
    ['bbb', 'large-model', 256000],
  ] as const) {
    store.replaceCatalogueSnapshot([{ provider, model, entry: { ...freeEntry, limit: { context } } }], NOW);
    store.replaceOverlayRows([{ provider, model, access: 'local', source: 'local', verifiedBy: 'test' }]);
  }
  const result = await buildCandidates(
    store,
    makeConfig(['aaa/small-model', 'bbb/large-model']),
    listingOf(['aaa/small-model', 'bbb/large-model']),
    undefined,
    {
      ctx,
      now: () => NOW,
      rankCtx: {
        ...ctx,
        requiredCapabilities: [],
        preferenceOrder: ['bbb/large-model', 'aaa/small-model'],
        passRates: {},
        headroom: {},
      },
    },
  );
  assert.deepEqual(result.candidates.map((c) => `${c.provider}/${c.model}`), ['aaa/small-model', 'bbb/large-model']);
  assert.deepEqual(result.ranked.map((c) => `${c.provider}/${c.model}`), ['bbb/large-model', 'aaa/small-model']);
});

// M8-05 (item 1b, #79): the startup-loaded reviewed overlay file is
// owner-reviewed evidence in the rebuild. With no stored snapshot/rows the
// file alone (plus the live runner listing) must make the documented
// runbook runner eligible; stored evidence wins where present; a file entry
// without cost stays unknown (fail-closed).
test('Reviewed file evidence fills missing stored evidence (scenario: Reviewed file evidence fills missing stored evidence without a catalogue snapshot)', async () => {
  const store = freshStore(); // no snapshot, no overlay rows
  const entry = {
    provider: 'local', model: 'fake-runner', access: 'local',
    cost: { input: 0, output: 0 }, limit: { context: 32000 }, toolCall: true,
    trainsOnPrompts: false, reviewedBy: 'owner', reviewedAt: '2026-12-09', evidence: 'probe',
  };
  const result = await buildCandidates(store, makeConfig(['local/fake-runner']), listingOf(['local/fake-runner']), undefined, { ctx, now: () => NOW, reviewOverlayEntries: [entry] });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.equal(eligible(candidate, ctx).eligible, true, JSON.stringify(eligible(candidate, ctx).reasons));
  assert.deepEqual(candidate.entry.cost, { input: 0, output: 0 });
  assert.equal(candidate.entry.limit?.context, 32000);
  assert.equal(candidate.entry.tool_call, true);
  assert.equal(candidate.overlay?.access, 'local');
  assert.equal(candidate.listingSource, 'runner');
});

test('Without reviewed file evidence the runbook runner stays ineligible', async () => {
  const store = freshStore();
  const result = await buildCandidates(store, makeConfig(['local/fake-runner']), listingOf(['local/fake-runner']), undefined, { ctx, now: () => NOW });
  const verdict = eligible(result.candidates[0] as never, ctx);
  assert.equal(verdict.eligible, false);
  for (const r of ['access-unverified', 'spend-unknown', 'no-tool-calls'] as const) assert.ok(verdict.reasons.includes(r), verdict.reasons.join(','));
});

test('Reviewed file entry without cost stays unknown under free-only (fail-closed)', async () => {
  const store = freshStore();
  const entry = {
    provider: 'acme', model: 'mystery', access: 'api-key',
    limit: { context: 32000 }, toolCall: true,
    trainsOnPrompts: false, reviewedBy: 'owner', reviewedAt: '2026-12-09', evidence: 'probe',
  };
  const result = await buildCandidates(store, makeConfig(['acme/mystery']), listingOf(['acme/mystery']), undefined, { ctx, now: () => NOW, reviewOverlayEntries: [entry] });
  const verdict = eligible(result.candidates[0] as never, ctx);
  assert.equal(verdict.eligible, false);
  assert.ok(verdict.reasons.includes('spend-unknown'), verdict.reasons.join(','));
  assert.ok(!verdict.reasons.includes('access-unverified'), 'file access evidence still applies');
});

test('Stored evidence wins over reviewed file evidence only for fields the file does not state (scenario: Stored evidence wins over reviewed file evidence)', async () => {
  const store = freshStore();
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: paidEntry }], NOW);
  store.replaceOverlayRows([{ provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' }]);
  // The file entry states no cost/limit/access here, so the stored values
  // carry those fields; only trainsOnPrompts comes from the file (F2).
  const entry = {
    provider: 'acme', model: 'free-model', access: 'api-key',
    toolCall: true, trainsOnPrompts: false,
    reviewedBy: 'owner', reviewedAt: '2026-12-09', evidence: 'probe',
  };
  const result = await buildCandidates(store, makeConfig(['acme/free-model']), listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW, reviewOverlayEntries: [entry] });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.deepEqual(candidate.entry.cost, { input: 2, output: 4 }, 'stored cost fills the unstated field');
  assert.equal(candidate.entry.limit?.context, 128000, 'stored limit fills the unstated field');
  assert.equal(candidate.overlay?.access, 'api-key', 'stored access fills the unstated field');
  assert.equal(candidate.overlay?.trainsOnPrompts, false, 'file trainsOnPrompts is used when the stored row states none');
});

test('Reviewed file evidence wins over stored evidence (scenario: Reviewed file evidence wins over stored evidence (F2))', async () => {
  const store = freshStore();
  // R-K20 F2: after an owner file edit a stale stored row must not shadow
  // the reviewed file (ADR-041 decision 3: the file is the source of truth).
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: paidEntry }], NOW);
  store.replaceOverlayRows([{ provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' }]);
  const entry = {
    provider: 'acme', model: 'free-model', access: 'local',
    cost: { input: 0, output: 0 }, limit: { context: 999999 }, toolCall: true,
    trainsOnPrompts: false, reviewedBy: 'owner', reviewedAt: '2026-12-09', evidence: 'probe',
  };
  const result = await buildCandidates(store, makeConfig(['acme/free-model']), listingOf(['acme/free-model']), undefined, { ctx, now: () => NOW, reviewOverlayEntries: [entry] });
  const candidate = result.candidates[0];
  assert.ok(candidate);
  assert.deepEqual(candidate.entry.cost, { input: 0, output: 0 }, 'file cost wins');
  assert.equal(candidate.entry.limit?.context, 999999, 'file limit wins');
  assert.equal(candidate.overlay?.access, 'local', 'file access wins');
  assert.equal(candidate.overlay?.trainsOnPrompts, false);
});

test('File edit plus restart rebuilds stored overlay rows so a trainsOnPrompts fix takes effect (scenario: File edit plus restart takes effect without a manual store edit (F2))', async () => {
  const store = freshStore();
  // A pre-edit stored row with no training statement shadows nothing once
  // serve rebuilds the rows from the reviewed file at start (F2). The
  // handler constructor is the startup path runServe uses.
  store.replaceOverlayRows([{ provider: 'acme', model: 'free-model', access: 'local', source: 'local', verifiedBy: 'test' }]);
  assert.equal(store.listOverlayRows()[0]?.trainsOnPrompts, undefined);
  const dir = mkdtempSync(join(tmpdir(), 'devweft-candidates-configroot-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'config'), { recursive: true });
  const entry = {
    provider: 'acme', model: 'free-model', access: 'local',
    trainsOnPrompts: false, toolCall: true,
    reviewedBy: 'owner', reviewedAt: '2026-12-09', evidence: 'probe',
  };
  new ServeHandler(store, makeConfig(['acme/free-model']), 'cli', dir, join(dir, 'config'), {
    reviewOverlayEntries: [entry],
  });
  const rows = store.listOverlayRows();
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.trainsOnPrompts, false, 'stored row rebuilt from the reviewed file');
});

test('Ineligible candidates stay after the ranked eligible ones (correction 3)', async () => {
  const store = freshStore();
  seedFreeModel(store, 'acme', 'free-model');
  // A second runner with catalogue and provider-wide overlay evidence but
  // no listing anywhere (a provider-wide row is not listing evidence).
  store.replaceCatalogueSnapshot([
    { provider: 'acme', model: 'free-model', entry: freeEntry },
    { provider: 'globex', model: 'ghost-model', entry: freeEntry },
  ], NOW);
  store.replaceOverlayRows([
    { provider: 'acme', model: 'free-model', access: 'local', source: 'local', verifiedBy: 'test' },
    { provider: 'globex', model: null, access: 'local', source: 'local', verifiedBy: 'test' },
  ]);
  const result = await buildCandidates(
    store,
    makeConfig(['globex/ghost-model', 'acme/free-model']),
    listingOf(['acme/free-model']),
    undefined,
    { ctx, now: () => NOW },
  );
  assert.deepEqual(result.candidates.map((c) => `${c.provider}/${c.model}`), ['globex/ghost-model', 'acme/free-model']);
  assert.deepEqual(result.ranked.map((c) => `${c.provider}/${c.model}`), ['acme/free-model', 'globex/ghost-model']);
  const ghost = result.ranked[1];
  assert.ok(ghost);
  assert.ok(eligible(ghost, ctx).reasons.includes('not-listed'));
});

// R-V11 Item 3a: Gateway resolveRoute throws + reviewed overlay toolCall=true in allowedRunners
test('Gateway resolveRoute throws and overlay entry has toolCall=true in allowedRunners → listed with overlay source (R-V11)', async () => {
  const store = freshStore();
  // Store has no catalogue snapshot - gateway must rely on overlay
  store.replaceOverlayRows([{ provider: 'omniroute', model: 'my-alias', access: 'api-key', source: 'local', verifiedBy: 'test' }]);
  // Reviewed overlay entry with toolCall=true
  const reviewEntry: ReviewedOverlayEntry = {
    provider: 'omniroute',
    model: 'my-alias',
    access: 'api-key',
    cost: { input: 0, output: 0 },
    limit: { context: 128000 },
    toolCall: true,
    trainsOnPrompts: false,
    reviewedBy: 'owner',
    reviewedAt: '2026-12-21',
    evidence: 'test evidence',
  };
  // Gateway throws (e.g., 401 unauthenticated) - routeMembers is undefined
  const throwingGateway = stubGateway(() => {
    throw new Error('connect ECONNREFUSED 127.0.0.1:8080');
  });
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/my-alias']),
    noListing,
    throwingGateway,
    { ctx, now: () => NOW, reviewOverlayEntries: [reviewEntry] },
  );
  const candidate = result.candidates[0];
  assert.ok(candidate, 'candidate should exist');
  assert.equal(candidate.listed, true, 'candidate should be listed via overlay rescue');
  assert.equal(candidate.listingSource, 'overlay', 'listingSource should be overlay');
  assert.equal(eligible(candidate, ctx).eligible, true, 'eligible() should pass with finite cost');
  assert.deepEqual(candidate.entry.cost, { input: 0, output: 0 }, 'entry should have finite cost from overlay entry');
  assert.equal(candidate.entry.tool_call, true, 'entry should have tool_call from overlay entry');
  assert.equal(candidate.gatewayRoute?.eligible, false, 'gateway route should remain ineligible (threw)');
  // web-ux-pass-1 U13: the Models view verdict is the scheduler's, rescue included.
  assert.deepEqual(candidateVerdicts(result.candidates, 'free-only', NOW), [
    { provider: 'omniroute', model: 'my-alias', eligible: true, reasons: [], toolCall: true },
  ]);
});

// R-V11 Item 3b: Gateway returns a paid/ineligible member → stays not-listed despite overlay
test('Gateway returns a paid/ineligible member → stays not-listed despite overlay entry in allowedRunners (R-V11)', async () => {
  const store = freshStore();
  // Both free and paid models in catalogue
  store.replaceCatalogueSnapshot([
    { provider: 'acme', model: 'free-model', entry: freeEntry },
    { provider: 'globex', model: 'paid-model', entry: paidEntry },
  ], NOW);
  // Both have overlay evidence
  store.replaceOverlayRows([
    { provider: 'acme', model: 'free-model', access: 'api-key', source: 'local', verifiedBy: 'test' },
    { provider: 'globex', model: 'paid-model', access: 'api-key', source: 'local', verifiedBy: 'test' },
  ]);
  // Reviewed overlay entry for the alias with toolCall=true
  const reviewEntry: ReviewedOverlayEntry = {
    provider: 'omniroute',
    model: 'my-alias',
    access: 'api-key',
    cost: { input: 0, output: 0 },
    limit: { context: 128000 },
    toolCall: true,
    trainsOnPrompts: false,
    reviewedBy: 'owner',
    reviewedAt: '2026-12-21',
    evidence: 'test evidence',
  };
  // Gateway returns members including a paid one - verdict is ineligible under free-only
  const gateway = stubGateway(() => ({
    alias: 'my-alias',
    members: [
      { provider: 'acme', model: 'free-model', canonicalProvider: 'acme' },
      { provider: 'globex', model: 'paid-model', canonicalProvider: 'globex' },
    ],
  }));
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/my-alias']),
    listingOf(['acme/free-model', 'globex/paid-model']),
    gateway,
    { ctx, now: () => NOW, reviewOverlayEntries: [reviewEntry] },
  );
  const candidate = result.candidates[0];
  assert.ok(candidate, 'candidate should exist');
  // SECURITY: Gateway verdict stands when it returns members
  assert.equal(candidate.listed, false, 'candidate should NOT be listed - gateway verdict stands');
  // The paid member should be ineligible under free-only
  const paidMember = candidate.gatewayRoute?.members.find((m) => m.provider === 'globex');
  assert.ok(paidMember, 'paid member should be present in gateway route');
  assert.equal(paidMember.eligible, false, 'paid member should be ineligible under free-only');
});

// R-V11 Item 3c: Overlay entry not in allowedRunners → no candidate
test('Overlay entry not in allowedRunners → gateway throws → candidate not listed (R-V11)', async () => {
  const store = freshStore();
  // No catalogue snapshot, no overlay row for the alias
  const reviewEntry: ReviewedOverlayEntry = {
    provider: 'omniroute',
    model: 'my-alias',
    access: 'api-key',
    cost: { input: 0, output: 0 },
    limit: { context: 128000 },
    toolCall: true,
    trainsOnPrompts: false,
    reviewedBy: 'owner',
    reviewedAt: '2026-12-21',
    evidence: 'test evidence',
  };
  // Gateway throws
  const throwingGateway = stubGateway(() => {
    throw new Error('connect ECONNREFUSED');
  });
  // Note: reviewEntry is provided but the model is NOT in allowedRunners
  // allowedRunners has a different model
  const result = await buildCandidates(
    store,
    makeConfig(['omniroute/other-alias']), // 'my-alias' is NOT in allowedRunners
    noListing,
    throwingGateway,
    { ctx, now: () => NOW, reviewOverlayEntries: [reviewEntry] },
  );
  // The other-alias should be ineligible (no listing, no overlay)
  const candidate = result.candidates[0];
  assert.ok(candidate, 'candidate should exist');
  assert.equal(candidate.listed, false, 'candidate should not be listed - no listing and no overlay in allowedRunners');
  const verdict = eligible(candidate, ctx);
  assert.ok(verdict.reasons.includes('not-listed'));
});

// free-model-router 8.4: the router's built-in evidence lists `devweft/*` for
// workers while it runs with a usable source; without it they stay unlisted.
test('devweft/* worker candidates follow the router evidence', async () => {
  const { routerReviewedEntries } = await import('../router/index.ts');
  const wctx: EligibilityContext = { ...ctx, minContext: 0 };
  const store = freshStore();
  const on = routerReviewedEntries({ running: true, usable: true, mayTrain: false, today: '2026-12-25' });
  const built = await buildCandidates(store, makeConfig(['devweft/auto']), listingOf([]), undefined, { ctx: wctx, now: () => NOW, reviewOverlayEntries: on });
  assert.equal(eligible(built.candidates[0] as never, wctx).eligible, true, JSON.stringify(eligible(built.candidates[0] as never, wctx).reasons));
  const off = await buildCandidates(store, makeConfig(['devweft/auto']), listingOf([]), undefined, { ctx: wctx, now: () => NOW, reviewOverlayEntries: routerReviewedEntries({ running: false, usable: true, mayTrain: false, today: '2026-12-25' }) });
  assert.ok(eligible(off.candidates[0] as never, wctx).reasons.includes('not-listed'));
});
