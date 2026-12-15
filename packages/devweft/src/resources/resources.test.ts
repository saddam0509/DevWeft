import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COST_CLASSES,
  REVIEW_HORIZON_MS,
  validateResourceRecord,
  deriveTrustState,
  resourceAgeMs,
  isPermanentlyFree,
  trialExpiryLabel,
  redactSecrets,
  findSecretLikeFields,
} from './index.ts';
import type { ResourceRecord } from './index.ts';

const NOW = Date.UTC(2026, 11, 15); // 2026-12-15

function base(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
  return {
    resource_id: 'cloudflare-pages-free',
    category: 'frontend hosting',
    provider: 'Cloudflare',
    plan: 'Pages Free',
    license_or_terms: 'free tier under terms',
    cost_class: 'free tier',
    currency: 'USD',
    known_limits: 'verify at implementation',
    usage_status: 'available',
    requires_card: false,
    regions: ['global'],
    commercial_use: true,
    data_policy: 'provider terms apply',
    last_verified_at: NOW - 1000,
    source_urls: ['https://www.cloudflare.com/plans/'],
    trust_state: 'trusted',
    alternatives: ['local static preview'],
    ...overrides,
  };
}

test('closed cost-class set has exactly the seven brief values (scenario: Every resource has exactly one cost class)', () => {
  assert.deepEqual([...COST_CLASSES].sort(), [
    'already-owned subscription',
    'free tier',
    'local/open-source',
    'metered/paid',
    'trial/credits',
    'unavailable',
    'unknown',
  ]);
});

test('record outside the closed cost-class set is refused (scenario: Every resource has exactly one cost class)', () => {
  assert.throws(() => validateResourceRecord(base({ cost_class: 'free' as ResourceRecord['cost_class'] })), /cost_class/);
});

test('trial is never presented as permanently free (scenario: Trial is not shown as permanently free)', () => {
  const rec = base({ cost_class: 'trial/credits', expires_at: NOW + 86_400_000 });
  assert.equal(isPermanentlyFree(rec), false);
  assert.match(trialExpiryLabel(rec, NOW) ?? '', /trial/i);
  assert.match(trialExpiryLabel(rec, NOW) ?? '', /expires|expiry/i);
});

test('unknown price is never presented as free (scenario: Unknown price is never free)', () => {
  assert.equal(isPermanentlyFree(base({ cost_class: 'unknown' })), false);
  assert.equal(isPermanentlyFree(base({ cost_class: 'metered/paid' })), false);
  assert.equal(isPermanentlyFree(base({ cost_class: 'unavailable' })), false);
});

test('only local/open-source and evidenced free tier can read as permanently free (scenario: Every resource has exactly one cost class)', () => {
  assert.equal(isPermanentlyFree(base({ cost_class: 'local/open-source' })), true);
  assert.equal(isPermanentlyFree(base({ cost_class: 'free tier' })), true);
  assert.equal(isPermanentlyFree(base({ cost_class: 'already-owned subscription' })), false);
});

test('empty source_urls derives untrusted, never trusted (scenario: Record without source URLs is not trusted)', () => {
  const rec = base({ source_urls: [] });
  assert.equal(deriveTrustState(rec, NOW), 'untrusted');
});

test('missing last_verified_at derives untrusted (scenario: Record without source URLs is not trusted)', () => {
  const rec = base({ last_verified_at: 0 });
  assert.equal(deriveTrustState(rec, NOW), 'untrusted');
});

test('stale evidence derives stale with age, never as verified (scenario: Stale evidence blocks automated trust)', () => {
  const rec = base({ last_verified_at: NOW - REVIEW_HORIZON_MS - 1 });
  assert.equal(deriveTrustState(rec, NOW), 'stale');
  assert.ok((resourceAgeMs(rec, NOW) ?? 0) > REVIEW_HORIZON_MS);
});

test('fresh evidenced record derives trusted (scenario: Resource records hold non-secret reviewed evidence)', () => {
  assert.equal(deriveTrustState(base(), NOW), 'trusted');
});

test('expired trial is not trusted for free-only use (scenario: Expired trial evidence is not eligible)', () => {
  const rec = base({ cost_class: 'trial/credits', expires_at: NOW - 1 });
  assert.notEqual(deriveTrustState(rec, NOW), 'trusted');
});

test('secret-like fields are refused at validation (scenario: No secret is stored in a resource record)', () => {
  const withSecret = { ...base(), api_key: 'sk-live-123' } as unknown as ResourceRecord;
  assert.throws(() => validateResourceRecord(withSecret), /secret|credential|api_key/i);
  assert.ok(findSecretLikeFields(withSecret).length >= 1);
});

test('secret-looking values are refused at validation (scenario: No secret is stored in a resource record)', () => {
  const rec = base({ plan: 'Bearer abcdefghijklmnopqrstuvwxyz0123456789' });
  assert.throws(() => validateResourceRecord(rec), /secret/i);
});

test('redactSecrets strips secret-like fields and values (scenario: No secret is stored in a resource record)', () => {
  const dirty = { ...base(), token: 'x', known_limits: 'password=hunter2' } as unknown as ResourceRecord;
  const clean = redactSecrets(dirty) as unknown as Record<string, unknown>;
  assert.equal('token' in clean, false);
  assert.doesNotMatch(String(clean['known_limits'] ?? ''), /hunter2/);
});

test('a well-formed record validates (scenario: Resource records hold non-secret reviewed evidence)', () => {
  validateResourceRecord(base());
  validateResourceRecord(base({ source_urls: [], last_verified_at: 0, trust_state: 'untrusted' }));
});
