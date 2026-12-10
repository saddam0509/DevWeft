import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { Platform } from '../platform/index.ts';
import { eligible } from '../models/index.ts';
import type { EligibilityContext } from '../models/index.ts';
import {
  loadSnapshotFile,
  replaceSnapshotFromFile,
  catalogueCandidates,
  catalogueStatus,
  catalogueDoctorCheck,
  refreshCatalogue,
  readCatalogueRefreshEnabled,
  SNAPSHOT_FILENAME,
} from './index.ts';
import type { LiveListing } from './index.ts';

const FIXTURE = {
  acme: {
    models: {
      'free-model': { cost: { input: 0, output: 0 }, limit: { context: 64000 }, tool_call: true, reasoning: true },
      'paid-model': { cost: { input: 2, output: 4 }, limit: { context: 64000 }, tool_call: true },
    },
  },
  globex: {
    models: {
      'tier-model': { cost: { input: 0, output: 0 }, limit: { context: 64000 }, tool_call: true },
    },
  },
};

const listing: LiveListing = {
  async list(provider: string): Promise<ReadonlySet<string>> {
    if (provider === 'acme') return new Set(['free-model']);
    if (provider === 'globex') return new Set(['tier-model']);
    return new Set();
  },
};

const ctx: EligibilityContext = {
  role: 'worker',
  minContext: 32000,
  now: 1000,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
};

function tmp(): { dir: string; configRoot: string } {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cat-'));
  const configRoot = join(dir, 'config');
  mkdirSync(configRoot, { recursive: true });
  return { dir, configRoot };
}

test('snapshot file loads models.dev shape (scenario: Snapshot loaded from the owner-supplied file)', () => {
  const { dir, configRoot } = tmp();
  try {
    writeFileSync(join(configRoot, SNAPSHOT_FILENAME), JSON.stringify(FIXTURE), { mode: 0o600 });
    const loaded = loadSnapshotFile(join(configRoot, SNAPSHOT_FILENAME), { now: () => 5000 });
    assert.equal(loaded.ok, true);
    if (!loaded.ok) return;
    assert.equal(loaded.snapshotAt, 5000);
    assert.equal(loaded.entries.length, 3);
    const free = loaded.entries.find((e) => e.provider === 'acme' && e.model === 'free-model');
    assert.equal(free?.entry.tool_call, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('missing snapshot file is catalogue_missing, never an empty catalogue (scenario: Catalogue missing is reported)', () => {
  const { dir, configRoot } = tmp();
  try {
    const loaded = loadSnapshotFile(join(configRoot, SNAPSHOT_FILENAME));
    assert.equal(loaded.ok, false);
    if (!loaded.ok) assert.equal(loaded.reason, 'catalogue_missing');
    const store = openStore(':memory:');
    assert.equal(catalogueStatus(store).status, 'catalogue_missing');
    const check = catalogueDoctorCheck({ configRoot, store });
    assert.equal(check.status, 'fail');
    assert.match(check.detail, /catalogue_missing/);
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('invalid snapshot JSON is refused whole (scenario: Missing catalogue is an explicit failure state)', () => {
  const { dir, configRoot } = tmp();
  try {
    writeFileSync(join(configRoot, SNAPSHOT_FILENAME), '{not json', { mode: 0o600 });
    const loaded = loadSnapshotFile(join(configRoot, SNAPSHOT_FILENAME));
    assert.equal(loaded.ok, false);
    if (!loaded.ok) assert.equal(loaded.reason, 'catalogue-unreadable');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('candidates join snapshot + listing + overlay; unlisted stays not-listed (scenario: Only listed models can be chosen)', async () => {
  const { dir, configRoot } = tmp();
  try {
    writeFileSync(join(configRoot, SNAPSHOT_FILENAME), JSON.stringify(FIXTURE), { mode: 0o600 });
    const store = openStore(':memory:', { now: () => 1000 });
    const loaded = replaceSnapshotFromFile(store, join(configRoot, SNAPSHOT_FILENAME));
    assert.equal(loaded.ok, true);
    store.replaceOverlayRows([
      { provider: 'acme', model: 'free-model', access: 'api-key', trainsOnPrompts: false, source: 'local', verifiedBy: 'owner' },
      { provider: 'globex', model: null, access: 'free-tier', source: 'local', verifiedBy: 'owner' },
    ]);
    const candidates = await catalogueCandidates(store, listing);
    const byKey = new Map(candidates.map((c) => [`${c.provider}/${c.model}`, c]));
    const free = byKey.get('acme/free-model');
    assert.equal(free?.listed, true);
    assert.equal(eligible(free as never, ctx).eligible, true);
    const paid = byKey.get('acme/paid-model');
    assert.equal(paid?.listed, false);
    assert.ok(eligible(paid as never, ctx).reasons.includes('not-listed'));
    // Free-tier provider-wide overlay with no training statement ⇒ may-train.
    const tier = byKey.get('globex/tier-model');
    assert.equal(tier?.overlay?.access, 'free-tier');
    assert.ok(eligible(tier as never, ctx).reasons.includes('training-consent-missing'));
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('listing failure fails closed: model is unlisted, not dropped (scenario: Only listed models can be chosen)', async () => {
  const store = openStore(':memory:', { now: () => 1000 });
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: { tool_call: true } }], 1000);
  const boom: LiveListing = { async list() { throw new Error('provider down'); } };
  const candidates = await catalogueCandidates(store, boom);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0]?.listed, false);
  store.close();
});

test('refresh is off by default and never calls the port (scenario: No refresh by default)', async () => {
  const store = openStore(':memory:', { now: () => 1000 });
  let calls = 0;
  const result = await refreshCatalogue(store, {
    enabled: false,
    now: () => 2000,
    fetchSnapshot: async () => { calls += 1; return FIXTURE; },
  });
  assert.equal(result.refreshed, false);
  assert.equal(result.reason, 'refresh-not-enabled');
  assert.equal(calls, 0);
  store.close();
});

test('opted-in refresh replaces the snapshot and registers the destination (scenario: Opted-in refresh updates the snapshot)', async () => {
  const store = openStore(':memory:', { now: () => 1000 });
  let seenDuringFetch: string[] = [];
  const result = await refreshCatalogue(store, {
    enabled: true,
    now: () => 3000,
    fetchSnapshot: async () => {
      seenDuringFetch = Platform.doctor({}).outboundDestinations;
      return FIXTURE;
    },
  });
  assert.equal(result.refreshed, true);
  assert.equal(store.listCatalogueSnapshot().length, 3);
  assert.equal(store.catalogueSnapshotAt(), 3000);
  assert.ok(seenDuringFetch.includes('https://models.dev/api.json'), 'destination registered before fetch');
  store.close();
});

test('failed refresh preserves the previous snapshot and reports refresh_failure (scenario: Refresh failure preserves the previous snapshot)', async () => {
  const store = openStore(':memory:', { now: () => 1000 });
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: { tool_call: true } }], 1000);
  const result = await refreshCatalogue(store, {
    enabled: true,
    now: () => 2000,
    fetchSnapshot: async () => { throw new Error('no network'); },
  });
  assert.equal(result.refreshed, false);
  assert.equal(result.reason, 'refresh_failure');
  assert.equal(store.listCatalogueSnapshot().length, 1);
  const status = catalogueStatus(store);
  assert.equal(status.status, 'refresh_failure');
  assert.equal(status.snapshotAt, 1000);
  store.close();
});

test('refresh flag parses leniently from raw user config; absent means off (scenario: No refresh by default)', () => {
  const { dir, configRoot } = tmp();
  try {
    assert.equal(readCatalogueRefreshEnabled(join(configRoot, 'config.json')), false);
    writeFileSync(join(configRoot, 'config.json'), JSON.stringify({ catalogueRefresh: true }));
    assert.equal(readCatalogueRefreshEnabled(join(configRoot, 'config.json')), true);
    writeFileSync(join(configRoot, 'config.json'), JSON.stringify({ catalogueRefresh: 'yes' }));
    assert.equal(readCatalogueRefreshEnabled(join(configRoot, 'config.json')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('doctor check is ok with a loaded snapshot (scenario: Bundled snapshot always present in a release)', () => {
  const store = openStore(':memory:', { now: () => 1000 });
  store.replaceCatalogueSnapshot([{ provider: 'acme', model: 'free-model', entry: {} }], 1000);
  const check = catalogueDoctorCheck({ configRoot: '/nonexistent', store });
  assert.equal(check.status, 'ok');
  store.close();
});
