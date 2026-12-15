import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from './index.ts';
import type { StoredResourceRecord } from './index.ts';
import { SEED_RESOURCES } from '../resources/index.ts';

const NOW = Date.UTC(2026, 11, 15);

function validRecord(overrides: Partial<StoredResourceRecord> = {}): StoredResourceRecord {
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
    regions: ['global'],
    commercial_use: true,
    data_policy: 'provider terms apply',
    expires_at: null,
    last_verified_at: NOW - 1000,
    source_urls: ['https://www.cloudflare.com/plans/'],
    trust_state: 'trusted',
    alternatives: ['local static preview'],
    approval_scope: null,
    ...overrides,
  };
}

test('resource records round-trip through the store (scenario: Resource records hold non-secret reviewed evidence)', () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(validRecord());
    const row = store.getResourceRecord('cloudflare-pages-free');
    assert.ok(row);
    assert.equal(row.provider, 'Cloudflare');
    assert.equal(row.cost_class, 'free tier');
    assert.deepEqual(row.source_urls, ['https://www.cloudflare.com/plans/']);
    assert.deepEqual(row.alternatives, ['local static preview']);
    assert.equal(row.expires_at, null);

    store.insertResourceRecord(validRecord({ resource_id: 'supabase-free', provider: 'Supabase' }));
    const all = store.listResourceRecords();
    assert.equal(all.length, 2);
    assert.deepEqual(all.map((r) => r.resource_id), ['cloudflare-pages-free', 'supabase-free']);

    const updated = store.updateResourceRecord('cloudflare-pages-free', { plan: 'Pages (reviewed)' });
    assert.equal(updated.plan, 'Pages (reviewed)');
    assert.equal(store.deleteResourceRecord('supabase-free'), true);
    assert.equal(store.getResourceRecord('supabase-free'), null);
  } finally {
    store.close();
  }
});

test('secret-looking fields are refused by the store (scenario: No secret is stored in a resource record)', () => {
  const store = openStore(':memory:');
  try {
    const dirty = { ...validRecord(), api_key: 'sk-live-123' } as unknown as StoredResourceRecord;
    assert.throws(() => store.insertResourceRecord(dirty), /secret/i);
    const secretValue = validRecord({ plan: 'Bearer abcdefghijklmnopqrstuvwxyz0123456789' });
    assert.throws(() => store.insertResourceRecord(secretValue), /secret/i);
  } finally {
    store.close();
  }
});

test('invalid cost class is refused by the store (scenario: Every resource has exactly one cost class)', () => {
  const store = openStore(':memory:');
  try {
    assert.throws(() => store.insertResourceRecord(validRecord({ cost_class: 'free' })), /cost_class/);
  } finally {
    store.close();
  }
});

test('replace-all swap is atomic and preserves previous rows on refusal (scenario: Refresh never migrates silently)', () => {
  const store = openStore(':memory:');
  try {
    store.insertResourceRecord(validRecord());
    assert.throws(
      () => store.replaceResourceRecords([validRecord({ resource_id: 'bad', cost_class: 'nope' })]),
      /cost_class/,
    );
    assert.deepEqual(store.listResourceRecords().map((r) => r.resource_id), ['cloudflare-pages-free']);
    store.replaceResourceRecords([validRecord({ resource_id: 'supabase-free', provider: 'Supabase' })]);
    assert.deepEqual(store.listResourceRecords().map((r) => r.resource_id), ['supabase-free']);
  } finally {
    store.close();
  }
});

test('seed catalogue persists and reads back (scenario: Every seed entry has sources and a review date)', () => {
  const store = openStore(':memory:');
  try {
    for (const seed of SEED_RESOURCES) {
      store.insertResourceRecord({
        ...seed,
        currency: seed.currency ?? null,
        known_limits: seed.known_limits ?? null,
        usage_status: seed.usage_status ?? null,
        requires_card: seed.requires_card ?? null,
        regions: seed.regions ?? null,
        commercial_use: seed.commercial_use ?? null,
        data_policy: seed.data_policy ?? null,
        expires_at: seed.expires_at ?? null,
        alternatives: seed.alternatives ?? null,
        approval_scope: seed.approval_scope ?? null,
      });
    }
    assert.equal(store.listResourceRecords().length, SEED_RESOURCES.length);
  } finally {
    store.close();
  }
});
