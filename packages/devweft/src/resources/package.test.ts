import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../store/index.ts';
import type { StoredResourceRecord } from '../store/index.ts';
import { refreshResourceCatalogue, listResourceCatalogue, resourceCatalogueStatus } from './package.ts';
import type { ResourceRecord } from './index.ts';

const NOW = Date.UTC(2026, 11, 15);

function asStored(r: ResourceRecord): StoredResourceRecord {
  return {
    resource_id: r.resource_id,
    category: r.category,
    provider: r.provider,
    plan: r.plan,
    license_or_terms: r.license_or_terms,
    cost_class: r.cost_class,
    currency: r.currency ?? null,
    known_limits: r.known_limits ?? null,
    usage_status: r.usage_status ?? null,
    requires_card: r.requires_card ?? null,
    regions: r.regions ?? null,
    commercial_use: r.commercial_use ?? null,
    data_policy: r.data_policy ?? null,
    expires_at: r.expires_at ?? null,
    last_verified_at: r.last_verified_at,
    source_urls: r.source_urls,
    trust_state: r.trust_state,
    alternatives: r.alternatives ?? null,
    approval_scope: r.approval_scope ?? null,
  };
}

function fixture(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
  return {
    resource_id: 'cloudflare-pages-free',
    category: 'frontend hosting',
    provider: 'Cloudflare',
    plan: 'Pages Free',
    license_or_terms: 'free tier under reviewed terms',
    cost_class: 'free tier',
    currency: 'USD',
    known_limits: 'verify at implementation',
    usage_status: 'available',
    requires_card: false,
    last_verified_at: NOW - 1000,
    source_urls: ['https://www.cloudflare.com/plans/'],
    trust_state: 'trusted',
    alternatives: ['local static preview'],
    ...overrides,
  };
}

test('no refresh without opt-in: fetch port never called (scenario: No refresh without opt-in)', async () => {
  const store = openStore(':memory:');
  try {
    let calls = 0;
    const out = await refreshResourceCatalogue(store, {
      enabled: false,
      fetchRecords: async () => { calls += 1; return [fixture()]; },
    });
    assert.equal(out.refreshed, false);
    assert.equal(out.reason, 'refresh-not-enabled');
    assert.equal(calls, 0);
    assert.equal(store.listResourceRecords().length, 0);
  } finally { store.close(); }
});

test('opted-in refresh lands proposed updates with change warnings (scenario: Material change warns before any replacement)', async () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(asStored(fixture()));
    const changed = fixture({ known_limits: '500 requests/day (verified)', plan: 'Pages Free (new)' });
    const out = await refreshResourceCatalogue(store, {
      enabled: true,
      fetchRecords: async () => [changed],
    });
    assert.equal(out.refreshed, true);
    if (!out.refreshed) return;
    assert.ok(out.warnings.length >= 1, 'changed evidence must warn before adoption');
    assert.match(out.warnings.join(' '), /known_limits|plan/);
    // Not adopted silently: previous record still in force.
    assert.equal(store.getResourceRecord('cloudflare-pages-free')?.plan, 'Pages Free');
    assert.equal(store.getResourceRecord('cloudflare-pages-free')?.known_limits, 'verify at implementation');
  } finally { store.close(); }
});

test('refresh failure preserves the previous catalogue (scenario: Refresh never migrates silently)', async () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(asStored(fixture()));
    const out = await refreshResourceCatalogue(store, {
      enabled: true,
      fetchRecords: async () => { throw new Error('network down'); },
    });
    assert.equal(out.refreshed, false);
    assert.equal(out.reason, 'refresh_failure');
    assert.deepEqual(store.listResourceRecords().map((r) => r.resource_id), ['cloudflare-pages-free']);
  } finally { store.close(); }
});

test('unchanged refresh reports no warnings and adopts nothing new (scenario: Material change warns before any replacement)', async () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(asStored(fixture()));
    const out = await refreshResourceCatalogue(store, {
      enabled: true,
      fetchRecords: async () => [fixture()],
    });
    assert.equal(out.refreshed, true);
    if (!out.refreshed) return;
    assert.deepEqual(out.warnings, []);
    assert.equal(store.listResourceRecords().length, 1);
  } finally { store.close(); }
});

test('read-only catalogue views return records without credentials (scenario: Resource records hold non-secret reviewed evidence)', () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(asStored(fixture()));
    const view = listResourceCatalogue(store);
    assert.equal(view.length, 1);
    assert.equal(view[0]?.resource_id, 'cloudflare-pages-free');
    const status = resourceCatalogueStatus(store);
    assert.equal(status.status, 'ok');
    assert.equal(status.records, 1);
    const empty = openStore(':memory:');
    try {
      assert.equal(resourceCatalogueStatus(empty).status, 'catalogue_missing');
    } finally { empty.close(); }
  } finally { store.close(); }
});
