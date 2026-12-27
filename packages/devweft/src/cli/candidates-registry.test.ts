// R-U02b provider/agent registry joins (ADR-017/021/041; DW-005/010/023):
// the candidate builder stamps `providerDisabled` from the registry row
// (disabled ⇒ `provider-disabled` reason; absent row ⇒ ordinary
// evaluation, unchanged from today) and drops owner attestations whose
// provider origin no longer matches the registered base URL (design §5).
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
import type { ListingSource } from '../listing/index.ts';
import { buildCandidates, BUILD_DISABLED_EVENT, PROVIDER_ATTESTATION_STALE_EVENT } from './candidates.ts';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const dirs: string[] = [];
const stores: Store[] = [];

afterEach(() => {
  // Windows keeps an open SQLite file locked, so close before removing.
  for (const s of stores.splice(0)) s.close();
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function freshStore(): Store {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pacand-'));
  dirs.push(dir);
  const store = openStore(join(dir, 'devweft.db'), { now: () => NOW });
  stores.push(store);
  return store;
}

function makeConfig(runners: string[]): Config {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-pacand-cfg-'));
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

const freeTool = { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true };
const listingOf = (models: string[]): ListingSource => async () => ({ models, source: 'runner' });

test('disabled provider candidate carries provider-disabled; event recorded once (scenario: Otherwise-eligible model on a disabled provider is withheld)', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1', enabled: false });
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx: { ...ctx, policy: { spend: 'budget', approvedUnknown: new Set(['acme/m1']) }, project: { trainingConsent: true } }, now: () => NOW },
  );
  const candidate = built.candidates.find((c) => c.provider === 'acme');
  assert.ok(candidate);
  assert.equal(candidate.providerDisabled, true);
  // Withhold: with every other check satisfied the ONLY reason is the
  // disabled provider (scenario: Otherwise-eligible model withheld).
  const eligibleCandidate = { ...candidate, entry: freeTool, listed: true, overlay: { access: 'free-tier' as const }, account: undefined };
  const consentCtx: EligibilityContext = { ...ctx, project: { trainingConsent: true } };
  assert.deepEqual(eligible(eligibleCandidate, consentCtx).reasons, ['provider-disabled']);
  assert.equal(built.events.filter((e) => e.kind === BUILD_DISABLED_EVENT).length, 1);
});

test('enabled provider and absent row both evaluate normally (scenario: Re-enabled provider evaluates normally again)', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'on', kind: 'custom', baseUrl: 'https://on.example/v1', enabled: true });
  const built = await buildCandidates(store, makeConfig(['on/m1', 'noreg/m1']), listingOf(['on/m1', 'noreg/m1']));
  const on = built.candidates.find((c) => c.provider === 'on');
  const noreg = built.candidates.find((c) => c.provider === 'noreg');
  assert.equal(on?.providerDisabled, undefined);
  assert.equal(noreg?.providerDisabled, undefined);
  assert.equal(built.events.filter((e) => e.kind === BUILD_DISABLED_EVENT).length, 0);
});

const attestation = (provider: string, costZero = true, over: Partial<ReviewedOverlayEntry> = {}): ReviewedOverlayEntry => ({
  provider,
  model: 'm1',
  access: 'api-key',
  toolCall: true,
  cost: costZero ? { input: 0, output: 0 } : undefined,
  reviewedBy: 'owner',
  reviewedAt: '2026-12-10T00:00:00.000Z',
  evidence: 'checked pricing page',
  ...over,
});

test('attestation whose attested origin no longer matches is dropped: candidate returns to spend-unknown (scenario: Base URL change invalidates the attestation)', async () => {
  const store = freshStore();
  // Provider registered at an origin, attested for THAT origin: the
  // attested origin is stamped on the row at attestation time (review
  // item 1), independently of any key binding.
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', attestedOrigin: 'https://api.acme.example', enabled: true });
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const ok = built.candidates.find((c) => c.provider === 'acme');
  assert.ok(ok);
  assert.deepEqual(ok.entry.cost, { input: 0, output: 0 }, 'matching attestation still applies');
  assert.equal(built.events.filter((e) => e.kind === PROVIDER_ATTESTATION_STALE_EVENT).length, 0);

  // baseUrl moves to a new origin (API clears attestedOrigin then; here
  // the row still carries the old stamp): the attestation no longer joins.
  store.updateProvider('acme', { baseUrl: 'https://api.other.example/v1' });
  const moved = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const stale = moved.candidates.find((c) => c.provider === 'acme');
  assert.ok(stale);
  assert.equal(stale.entry.cost, undefined, 'entry itself stays but no longer matches');
  const reasons = eligible({ ...stale, listed: true }, ctx).reasons;
  assert.ok(reasons.includes('spend-unknown'), `reasons were ${reasons.join(',')}`);
  assert.equal(moved.events.filter((e) => e.kind === PROVIDER_ATTESTATION_STALE_EVENT).length, 1);
});

// Review item 1 regression: the old code borrowed `keyOrigin` and treated
// a null origin (no key, or right after a baseUrl change unbound it) as a
// match — a free-only bypass. Attest, then change baseUrl with NO key:
// the candidate must fall back to spend-unknown, never eligible.
test('attested then baseUrl changed with no key: spend-unknown, not eligible (review item 1)', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', attestedOrigin: 'https://api.acme.example', enabled: true });
  const before = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const ok = before.candidates.find((c) => c.provider === 'acme');
  assert.deepEqual(ok?.entry.cost, { input: 0, output: 0 });

  // The API unbinds the key and clears attestedOrigin on an origin change.
  store.updateProvider('acme', { baseUrl: 'https://api.other.example/v1', keyId: null, keyOrigin: null, attestedOrigin: null });
  const after = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const candidate = after.candidates.find((c) => c.provider === 'acme');
  assert.ok(candidate);
  assert.equal(candidate.entry.cost, undefined, 'null attested origin never matches');
  const verdict = eligible({ ...candidate, listed: true }, ctx);
  assert.equal(verdict.eligible, false);
  assert.ok(verdict.reasons.includes('spend-unknown'), `reasons were ${verdict.reasons.join(',')}`);
  assert.equal(after.events.filter((e) => e.kind === PROVIDER_ATTESTATION_STALE_EVENT).length, 1);
});

test('registered provider with no attested origin never joins an attestation (review item 1)', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', enabled: true });
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const candidate = built.candidates.find((c) => c.provider === 'acme');
  assert.equal(candidate?.entry.cost, undefined);
  assert.equal(built.events.filter((e) => e.kind === PROVIDER_ATTESTATION_STALE_EVENT).length, 1);
});

test('owner-declared custom model is listed-unpriced: spend-unknown under free-only, source custom (scenario: Declared custom model is unknown-priced)', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', enabled: true });
  store.setCustomModels('acme', ['m1', 'm2']);
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1', 'acme/m2']),
    listingOf([]),
    undefined,
    { ctx, now: () => NOW },
  );
  for (const model of ['m1', 'm2']) {
    const c = built.candidates.find((x) => x.provider === 'acme' && x.model === model);
    assert.ok(c, `${model} candidate exists`);
    assert.equal(c.listed, true, `${model} is listed by declaration`);
    assert.equal(c.listingSource, 'custom');
    assert.equal(c.entry.cost, undefined, 'no cost stated — price unknown');
    const verdict = eligible(c, ctx);
    assert.equal(verdict.eligible, false);
    assert.ok(verdict.reasons.includes('spend-unknown'), `reasons were ${verdict.reasons.join(',')}`);
    assert.ok(!verdict.reasons.includes('not-listed'));
  }
});

test('runner listing still wins over custom declaration for the same model', async () => {
  const store = freshStore();
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.acme.example/v1', enabled: true });
  store.setCustomModels('acme', ['m1']);
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW },
  );
  const c = built.candidates.find((x) => x.provider === 'acme');
  assert.equal(c?.listingSource, 'runner');
});

// Re-review item 1 (the architect's exact sequence): attest A at X,
// change baseUrl to Y (A correctly dropped), attest B at Y — A must stay
// spend-unknown at Y. The single per-provider stamp used before let B's
// attestation re-stamp the provider to Y and resurrect A's stale 0/0.
test('per-model attested origin: attesting B at Y never resurrects A (re-review item 1)', async () => {
  const store = freshStore();
  const X = 'https://api.acme.example';
  const Y = 'https://api.other.example';
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: `${X}/v1`, attestedOrigin: X, enabled: true });
  const attestA = attestation('acme', true, { model: 'a', attestedOrigin: X });
  const attestB = attestation('acme', true, { model: 'b', attestedOrigin: Y });
  const both = (entries: ReviewedOverlayEntry[]) => buildCandidates(
    store,
    makeConfig(['acme/a', 'acme/b']),
    listingOf(['acme/a', 'acme/b']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: entries },
  );

  // 1. At X, A's attestation applies (0/0).
  const atX = await both([attestA]);
  assert.deepEqual(atX.candidates.find((c) => c.model === 'a')?.entry.cost, { input: 0, output: 0 });

  // 2. baseUrl moves to Y: A's attestation is correctly dropped.
  store.updateProvider('acme', { baseUrl: `${Y}/v1`, keyId: null, keyOrigin: null, attestedOrigin: null });
  const moved = await both([attestA]);
  const aMoved = moved.candidates.find((c) => c.model === 'a');
  assert.ok(aMoved);
  assert.equal(aMoved.entry.cost, undefined, 'A dropped after the origin change');
  assert.ok(eligible({ ...aMoved, listed: true }, ctx).reasons.includes('spend-unknown'));

  // 3. B attested at Y: B applies; A STAYS spend-unknown (no resurrection).
  const afterB = await both([attestA, attestB]);
  const aAfter = afterB.candidates.find((c) => c.model === 'a');
  const bAfter = afterB.candidates.find((c) => c.model === 'b');
  assert.ok(aAfter && bAfter);
  assert.deepEqual(bAfter.entry.cost, { input: 0, output: 0 }, 'B attested at the current origin applies');
  assert.equal(aAfter.entry.cost, undefined, 'A is NOT resurrected by B attesting at Y');
  const verdictA = eligible({ ...aAfter, listed: true }, ctx);
  assert.equal(verdictA.eligible, false);
  assert.ok(verdictA.reasons.includes('spend-unknown'), `reasons were ${verdictA.reasons.join(',')}`);
  assert.equal(afterB.events.filter((e) => e.kind === PROVIDER_ATTESTATION_STALE_EVENT).length, 1);
});

test('per-entry attested origin wins over the provider-row stamp (re-review item 1)', async () => {
  const store = freshStore();
  // Row stamp says X (stale, from a later attestation of another model);
  // this entry was attested at Y and the provider now sits at Y: it joins
  // on ITS stamp, not the row's.
  store.insertProvider({ id: 'acme', kind: 'custom', baseUrl: 'https://api.other.example/v1', attestedOrigin: 'https://api.acme.example', enabled: true });
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme', true, { attestedOrigin: 'https://api.other.example' })] },
  );
  const candidate = built.candidates.find((c) => c.provider === 'acme');
  assert.deepEqual(candidate?.entry.cost, { input: 0, output: 0 }, 'entry stamp matches current origin');
});

test('a provider with no origin binding keeps its attestation (no registered row, catalogue-only path unchanged)', async () => {
  const store = freshStore();
  const built = await buildCandidates(
    store,
    makeConfig(['acme/m1']),
    listingOf(['acme/m1']),
    undefined,
    { ctx, now: () => NOW, reviewOverlayEntries: [attestation('acme')] },
  );
  const candidate = built.candidates.find((c) => c.provider === 'acme');
  assert.deepEqual(candidate?.entry.cost, { input: 0, output: 0 });
});
