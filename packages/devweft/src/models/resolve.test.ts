import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  eligible,
  resolveCandidate,
  resolveCandidates,
  resolveGatewayRoute,
  resolvedRecoveryCandidates,
} from './index.ts';
import type {
  CatalogueEvidence,
  EligibilityContext,
  LiveListingEvidence,
  ModelEntry,
  OverlayEvidence,
  ResolveEvidence,
} from './index.ts';

// M2-02 (#33): pure resolver from typed evidence (catalogue entry, live
// listing, reviewed overlay, gateway route members) to Candidate values.
// Fixtures only — no catalogue persistence, no live gateway, no network.

const NOW = Date.parse('2026-12-10T12:00:00Z');

const freeEntry: ModelEntry = {
  cost: { input: 0, output: 0 },
  tool_call: true,
  reasoning: true,
  limit: { context: 128000 },
};

const catalogue = (over: Partial<CatalogueEvidence> = {}): CatalogueEvidence => ({
  provider: 'acme',
  model: 'tool-1',
  entry: freeEntry,
  ...over,
});
const listing = (over: Partial<LiveListingEvidence> = {}): LiveListingEvidence => ({
  provider: 'acme',
  model: 'tool-1',
  listed: true,
  ...over,
});
const overlayEvidence = (over: Partial<OverlayEvidence> = {}): OverlayEvidence => ({
  provider: 'acme',
  model: 'tool-1',
  overlay: { access: 'api-key', trainsOnPrompts: false },
  ...over,
});
const fullEvidence = (over: Partial<ResolveEvidence> = {}): ResolveEvidence => ({
  catalogue: [catalogue()],
  liveListing: [listing()],
  overlay: [overlayEvidence()],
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

// --- direct resolution: absence of evidence stays visible ---

test('configured model with missing evidence yields ineligibility and infers nothing', () => {
  const resolved = resolveCandidate({ provider: 'acme', model: 'tool-1' }, {});
  assert.deepEqual(resolved.entry, {});
  assert.equal(resolved.listed, false);
  assert.equal(resolved.overlay, undefined);
  assert.deepEqual(resolved.sources, { catalogue: false, liveListing: false, overlay: false });
  assert.equal(resolved.priceClass, 'unknown');
  assert.deepEqual(eligible(resolved, ctx()).reasons, [
    'access-unverified',
    'not-listed',
    'spend-unknown',
    'no-tool-calls',
    'context-too-small',
  ]);
});

test('a provider literally named local does not imply local access or free price', () => {
  const resolved = resolveCandidate({ provider: 'local', model: 'llama' }, {});
  assert.equal(resolved.overlay, undefined);
  assert.equal(resolved.priceClass, 'unknown');
  const reasons = eligible(resolved, ctx()).reasons;
  assert.equal(reasons.includes('access-unverified'), true);
  assert.equal(reasons.includes('spend-unknown'), true);
});

test('complete free evidence resolves an eligible candidate with sources', () => {
  const resolved = resolveCandidate({ provider: 'acme', model: 'tool-1' }, fullEvidence());
  assert.deepEqual(resolved.sources, { catalogue: true, liveListing: true, overlay: true });
  assert.equal(resolved.priceClass, 'free');
  assert.equal(resolved.canonicalProvider, 'acme');
  assert.deepEqual(eligible(resolved, ctx()), { eligible: true, reasons: [] });
});

test('listing without catalogue keeps listed but entry facts stay absent', () => {
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    { liveListing: [listing()], overlay: [overlayEvidence()] },
  );
  assert.equal(resolved.listed, true);
  assert.deepEqual(resolved.entry, {});
  assert.deepEqual(eligible(resolved, ctx()).reasons, [
    'spend-unknown',
    'no-tool-calls',
    'context-too-small',
  ]);
});

test('catalogue without live listing is not-listed (overlay does not imply listing)', () => {
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    { catalogue: [catalogue()], overlay: [overlayEvidence()] },
  );
  assert.equal(resolved.listed, false);
  assert.deepEqual(eligible(resolved, ctx()).reasons, ['not-listed']);
});

test('paid catalogue cost resolves paid and is excluded under free-only', () => {
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    fullEvidence({
      catalogue: [catalogue({ entry: { ...freeEntry, cost: { input: 3, output: 15 } } })],
    }),
  );
  assert.equal(resolved.priceClass, 'paid');
  assert.deepEqual(eligible(resolved, ctx()).reasons, ['spend-paid']);
});

test('partial catalogue cost resolves unknown, never free', () => {
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    fullEvidence({
      catalogue: [catalogue({ entry: { ...freeEntry, cost: { input: 0 } } })],
    }),
  );
  assert.equal(resolved.priceClass, 'unknown');
  assert.deepEqual(eligible(resolved, ctx()).reasons, ['spend-unknown']);
});

test('local access established by overlay evidence is free without cost data', () => {
  const noCostEntry: ModelEntry = { tool_call: true, reasoning: true, limit: { context: 128000 } };
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    fullEvidence({
      catalogue: [catalogue({ entry: noCostEntry })],
      overlay: [overlayEvidence({ overlay: { access: 'local', trainsOnPrompts: false } })],
    }),
  );
  assert.equal(resolved.priceClass, 'free');
  assert.deepEqual(eligible(resolved, ctx()), { eligible: true, reasons: [] });
});

test('training consent flows from overlay evidence (free-tier, no statement)', () => {
  const resolved = resolveCandidate(
    { provider: 'acme', model: 'tool-1' },
    fullEvidence({
      overlay: [overlayEvidence({ overlay: { access: 'free-tier' } })],
    }),
  );
  assert.deepEqual(eligible(resolved, ctx()).reasons, ['training-consent-missing']);
  const consentCtx = ctx({ project: { trainingConsent: true } });
  assert.deepEqual(eligible(resolved, consentCtx), { eligible: true, reasons: [] });
});

test('repeated resolution is deterministic', () => {
  const first = resolveCandidate({ provider: 'acme', model: 'tool-1' }, fullEvidence());
  const second = resolveCandidate({ provider: 'acme', model: 'tool-1' }, fullEvidence());
  assert.deepEqual(second, first);
});

test('resolveCandidates resolves each request in order', () => {
  const resolved = resolveCandidates(
    [
      { provider: 'acme', model: 'tool-1' },
      { provider: 'acme', model: 'missing-1' },
    ],
    fullEvidence(),
  );
  assert.equal(resolved.length, 2);
  assert.equal(resolved[0]?.model, 'tool-1');
  assert.deepEqual(resolved[1]?.sources, { catalogue: false, liveListing: false, overlay: false });
});

// --- canonical provider ids for recovery ---

test('canonical provider comes from evidence, not the requested identifier', () => {
  const resolved = resolveCandidate(
    { provider: 'alias-x', model: 'tool-1' },
    {
      catalogue: [{ provider: 'alias-x', model: 'tool-1', entry: freeEntry, canonicalProvider: 'acme' }],
      liveListing: [{ provider: 'alias-x', model: 'tool-1', listed: true }],
      overlay: [overlayEvidence({ provider: 'alias-x' })],
    },
  );
  assert.equal(resolved.provider, 'alias-x');
  assert.equal(resolved.canonicalProvider, 'acme');
  assert.equal(resolved.canonicalProviderSource, 'catalogue');
});

test('reviewed overlay canonical provider wins over catalogue on conflict', () => {
  const resolved = resolveCandidate(
    { provider: 'alias-x', model: 'tool-1' },
    {
      catalogue: [{ provider: 'alias-x', model: 'tool-1', entry: freeEntry, canonicalProvider: 'catalogue-p' }],
      liveListing: [{ provider: 'alias-x', model: 'tool-1', listed: true }],
      overlay: [overlayEvidence({ provider: 'alias-x', canonicalProvider: 'overlay-p' })],
    },
  );
  assert.equal(resolved.canonicalProvider, 'overlay-p');
  assert.equal(resolved.canonicalProviderSource, 'overlay');
});

test('canonical recovery skips same-canonical-provider aliases and other accounts', () => {
  const aliasCandidate = resolveCandidate(
    { provider: 'omniroute', model: 'tool-1', account: { id: 'acct-2', signedIn: true } },
    {
      catalogue: [{ provider: 'omniroute', model: 'tool-1', entry: freeEntry, canonicalProvider: 'acme' }],
      liveListing: [{ provider: 'omniroute', model: 'tool-1', listed: true }],
      overlay: [overlayEvidence({ provider: 'omniroute' })],
    },
  );
  const directSame = resolveCandidate(
    { provider: 'acme', model: 'tool-1', account: { id: 'acct-9', signedIn: true } },
    fullEvidence(),
  );
  const otherProvider = resolveCandidate(
    { provider: 'beta', model: 'tool-2' },
    {
      catalogue: [{ provider: 'beta', model: 'tool-2', entry: freeEntry }],
      liveListing: [{ provider: 'beta', model: 'tool-2', listed: true }],
      overlay: [{ provider: 'beta', model: 'tool-2', overlay: { access: 'api-key', trainsOnPrompts: false } }],
    },
  );
  const recovery = resolvedRecoveryCandidates('acme', [aliasCandidate, directSame, otherProvider], ctx());
  assert.deepEqual(recovery, [otherProvider]);
});

// --- gateway routes: every selectable member must be eligible ---

const gatewayEvidence = (over: Partial<ResolveEvidence> = {}): ResolveEvidence => ({
  catalogue: [
    { provider: 'gw-acme', model: 'tool-1', entry: freeEntry },
    { provider: 'gw-beta', model: 'tool-2', entry: freeEntry },
  ],
  liveListing: [
    { provider: 'gw-acme', model: 'tool-1', listed: true },
    { provider: 'gw-beta', model: 'tool-2', listed: true },
  ],
  overlay: [
    { provider: 'gw-acme', model: 'tool-1', overlay: { access: 'api-key', trainsOnPrompts: false } },
    { provider: 'gw-beta', model: 'tool-2', overlay: { access: 'api-key', trainsOnPrompts: false } },
  ],
  ...over,
});

const verifiedMembers = [
  { provider: 'gw-acme', model: 'tool-1', canonicalProvider: 'acme' },
  { provider: 'gw-beta', model: 'tool-2', canonicalProvider: 'beta' },
];

test('verified gateway members pass the same policy and are returned with evidence', () => {
  const route = resolveGatewayRoute({ alias: 'free-alias', members: verifiedMembers }, gatewayEvidence(), ctx());
  assert.equal(route.alias, 'free-alias');
  assert.equal(route.eligible, true);
  assert.deepEqual(route.reasons, []);
  assert.equal(route.members.length, 2);
  for (const member of route.members) {
    assert.deepEqual(member.result, { eligible: true, reasons: [] });
    assert.notEqual(member.candidate.provider, 'free-alias');
    assert.deepEqual(member.candidate.sources, { catalogue: true, liveListing: true, overlay: true });
  }
  assert.equal(route.members[0]?.candidate.canonicalProvider, 'acme');
  assert.equal(route.members[0]?.candidate.canonicalProviderSource, 'gateway-member');
});

test('gateway alias hiding a paid fallback is ineligible under free-only', () => {
  const evidence = gatewayEvidence({
    catalogue: [
      { provider: 'gw-acme', model: 'tool-1', entry: freeEntry },
      { provider: 'gw-beta', model: 'tool-2', entry: { ...freeEntry, cost: { input: 3, output: 15 } } },
    ],
  });
  const route = resolveGatewayRoute({ alias: 'free-alias', members: verifiedMembers }, evidence, ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.reasons, []);
  assert.deepEqual(route.members[1]?.result.reasons, ['spend-paid']);
});

test('gateway alias hiding an unknown-price fallback is ineligible under free-only', () => {
  const evidence = gatewayEvidence({
    catalogue: [{ provider: 'gw-acme', model: 'tool-1', entry: freeEntry }],
  });
  const route = resolveGatewayRoute({ alias: 'free-alias', members: verifiedMembers }, evidence, ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.members[1]?.result.reasons, [
    'spend-unknown',
    'no-tool-calls',
    'context-too-small',
  ]);
});

test('gateway member without canonical provider evidence blocks the route', () => {
  const members = [
    { provider: 'gw-acme', model: 'tool-1', canonicalProvider: 'acme' },
    { provider: 'gw-beta', model: 'tool-2' },
  ];
  const route = resolveGatewayRoute({ alias: 'free-alias', members }, gatewayEvidence(), ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.reasons, ['gateway-member-canonical-provider-missing']);
});

test('unknown gateway topology blocks the route', () => {
  const route = resolveGatewayRoute({ alias: 'free-alias' }, gatewayEvidence(), ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.reasons, ['gateway-topology-unknown']);
  assert.deepEqual(route.members, []);
});

test('empty gateway route blocks the route', () => {
  const route = resolveGatewayRoute({ alias: 'free-alias', members: [] }, gatewayEvidence(), ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.reasons, ['gateway-route-empty']);
  assert.deepEqual(route.members, []);
});

test('unlisted gateway member blocks the route', () => {
  const evidence = gatewayEvidence({
    liveListing: [
      { provider: 'gw-acme', model: 'tool-1', listed: true },
      { provider: 'gw-beta', model: 'tool-2', listed: false },
    ],
  });
  const route = resolveGatewayRoute({ alias: 'free-alias', members: verifiedMembers }, evidence, ctx());
  assert.equal(route.eligible, false);
  assert.deepEqual(route.members[1]?.result.reasons, ['not-listed']);
});

test('member training consent gates the whole gateway route', () => {
  const evidence = gatewayEvidence({
    overlay: [
      { provider: 'gw-acme', model: 'tool-1', overlay: { access: 'api-key', trainsOnPrompts: false } },
      { provider: 'gw-beta', model: 'tool-2', overlay: { access: 'free-tier' } },
    ],
  });
  const noConsent = resolveGatewayRoute({ alias: 'free-alias', members: verifiedMembers }, evidence, ctx());
  assert.equal(noConsent.eligible, false);
  assert.deepEqual(noConsent.members[1]?.result.reasons, ['training-consent-missing']);

  const consentCtx = ctx({ project: { trainingConsent: true } });
  const withConsent = resolveGatewayRoute(
    { alias: 'free-alias', members: verifiedMembers },
    evidence,
    consentCtx,
  );
  assert.equal(withConsent.eligible, true);
});

test('route eligibility follows the current policy (paid member passes under budget)', () => {
  const evidence = gatewayEvidence({
    catalogue: [
      { provider: 'gw-acme', model: 'tool-1', entry: { ...freeEntry, cost: { input: 3, output: 15 } } },
      { provider: 'gw-beta', model: 'tool-2', entry: { ...freeEntry, cost: { input: 3, output: 15 } } },
    ],
  });
  const budgetCtx = ctx({ policy: { spend: 'budget', approvedUnknown: new Set() } });
  const route = resolveGatewayRoute({ alias: 'any-alias', members: verifiedMembers }, evidence, budgetCtx);
  assert.equal(route.eligible, true);
});

test('canonical same-provider recovery over gateway members skips alias duplicates', () => {
  const members = [
    { provider: 'gw-acme', model: 'tool-1', canonicalProvider: 'acme' },
    { provider: 'gw-acme-2', model: 'tool-1', canonicalProvider: 'acme' },
    { provider: 'gw-beta', model: 'tool-2', canonicalProvider: 'beta' },
  ];
  const evidence = gatewayEvidence({
    catalogue: [
      { provider: 'gw-acme', model: 'tool-1', entry: freeEntry },
      { provider: 'gw-acme-2', model: 'tool-1', entry: freeEntry },
      { provider: 'gw-beta', model: 'tool-2', entry: freeEntry },
    ],
    liveListing: [
      { provider: 'gw-acme', model: 'tool-1', listed: true },
      { provider: 'gw-acme-2', model: 'tool-1', listed: true },
      { provider: 'gw-beta', model: 'tool-2', listed: true },
    ],
    overlay: [
      { provider: 'gw-acme', model: 'tool-1', overlay: { access: 'api-key', trainsOnPrompts: false } },
      { provider: 'gw-acme-2', model: 'tool-1', overlay: { access: 'api-key', trainsOnPrompts: false } },
      { provider: 'gw-beta', model: 'tool-2', overlay: { access: 'api-key', trainsOnPrompts: false } },
    ],
  });
  const route = resolveGatewayRoute({ alias: 'free-alias', members }, evidence, ctx());
  assert.equal(route.eligible, true);
  const memberCandidates = route.members.map((m) => m.candidate);
  const recovery = resolvedRecoveryCandidates('acme', memberCandidates, ctx());
  assert.equal(recovery.length, 1);
  assert.equal(recovery[0]?.canonicalProvider, 'beta');
});
