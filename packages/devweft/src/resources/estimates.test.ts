import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateResourceCost, isForecastLabel } from './index.ts';
import type { ResourceRecord } from './index.ts';

const NOW = Date.UTC(2026, 11, 15);

function base(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
  return {
    resource_id: 'supabase-free',
    category: 'auth and data',
    provider: 'Supabase',
    plan: 'Free',
    license_or_terms: 'free tier under terms',
    cost_class: 'free tier',
    currency: 'USD',
    known_limits: 'verify at implementation',
    usage_status: 'available',
    requires_card: false,
    last_verified_at: NOW - 1000,
    source_urls: ['https://supabase.com/pricing'],
    trust_state: 'trusted',
    alternatives: ['local server + SQLite'],
    ...overrides,
  };
}

test('estimate carries assumptions and confidence (scenario: Estimate carries assumptions and confidence)', () => {
  const est = estimateResourceCost(base(), { monthlyAmount: 0 });
  assert.equal(est.kind, 'forecast');
  assert.equal(est.amount, 0);
  assert.equal(est.currency, 'USD');
  assert.equal(est.period, 'monthly');
  assert.ok(est.assumptions.length >= 1);
  assert.equal(typeof est.confidence, 'string');
  assert.ok(est.confidence.length > 0);
  assert.equal(typeof est.quota_status, 'string');
});

test('forecast is labelled, never billing (scenario: Forecast is not billing)', () => {
  const est = estimateResourceCost(base(), { monthlyAmount: 0 });
  assert.equal(isForecastLabel(est), true);
  assert.match(est.label, /not actual billing/i);
});

test('unknown price invents no numeric estimate (scenario: Unknown price has no invented estimate)', () => {
  const est = estimateResourceCost(base({ cost_class: 'unknown' }), { monthlyAmount: 42 });
  assert.equal(est.amount, undefined);
  assert.match(est.label, /unknown|verify/i);
});

test('metered price shows the evidenced amount as a forecast (scenario: Estimate carries assumptions and confidence)', () => {
  const est = estimateResourceCost(base({ cost_class: 'metered/paid' }), { monthlyAmount: 12.5 });
  assert.equal(est.amount, 12.5);
  assert.equal(est.kind, 'forecast');
});

test('trial estimate names the expiry gap (scenario: Trial is not shown as permanently free)', () => {
  const est = estimateResourceCost(base({ cost_class: 'trial/credits', expires_at: NOW + 1000 }), { monthlyAmount: 0 });
  assert.equal(est.amount, 0);
  assert.match(est.label, /trial/i);
});
