import { test } from 'node:test';
import assert from 'node:assert/strict';
import { preflight, alternativesFor, pauseScopeFor } from './index.ts';
import type { ResourceRecord } from './index.ts';

const NOW = Date.UTC(2026, 11, 15);

function base(overrides: Partial<ResourceRecord> = {}): ResourceRecord {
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
    approval_scope: 'deploy:cloudflare-pages-free',
    ...overrides,
  };
}

test('uncertain terms block provisioning with a named reason (scenario: Uncertain terms block provisioning)', () => {
  const out = preflight(base({ cost_class: 'unknown' }), { action: 'provision', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'terms-uncertain');
});

test('unevidenced terms block provisioning (scenario: Uncertain terms block provisioning)', () => {
  const out = preflight(base({ source_urls: [] }), { action: 'provision', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'terms-uncertain');
});

test('exhausted quota blocks use (scenario: Exhausted quota blocks use)', () => {
  const out = preflight(base({ usage_status: 'exhausted' }), { action: 'use', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'quota-exhausted');
});

test('possible paid fallback blocks free-only use (scenario: Possible paid fallback blocks free-only use)', () => {
  const out = preflight(base(), { action: 'provision', now: NOW, paidFallbackPossible: true, freeOnly: true });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'paid-fallback-possible');
});

test('paid fallback does not block when free-only is off (scenario: Possible paid fallback blocks free-only use)', () => {
  const out = preflight(base(), { action: 'provision', now: NOW, paidFallbackPossible: true, freeOnly: false });
  assert.equal(out.allowed, true);
});

test('stale evidence blocks automated trust (scenario: Stale evidence blocks automated trust)', () => {
  const out = preflight(base({ last_verified_at: NOW - 400 * 86_400_000 }), { action: 'provision', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'evidence-stale');
});

test('expired trial blocks free-only provisioning (scenario: Expired trial evidence is not eligible)', () => {
  const out = preflight(base({ cost_class: 'trial/credits', expires_at: NOW - 1 }), { action: 'provision', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'trial-expired');
});

test('missing approval blocks external creation but local preview stays available (scenario: No approval, no cloud creation)', () => {
  const noApproval = base();
  delete noApproval.approval_scope;
  const out = preflight(noApproval, { action: 'provision', now: NOW });
  assert.equal(out.allowed, false);
  assert.equal(out.reason, 'approval-missing');
  const local = preflight(noApproval, { action: 'local-preview', now: NOW });
  assert.equal(local.allowed, true);
  assert.deepEqual(local.alternatives, alternativesFor(noApproval));
});

test('recorded approval permits only the scoped action (scenario: Recorded approval permits the scoped action only)', () => {
  const ok = preflight(base(), { action: 'provision', approvalScope: 'deploy:cloudflare-pages-free', now: NOW });
  assert.equal(ok.allowed, true);
  const wrong = preflight(base(), { action: 'provision', approvalScope: 'deploy:other-resource', now: NOW });
  assert.equal(wrong.allowed, false);
  assert.equal(wrong.reason, 'approval-missing');
});

test('verified free resource with approval passes preflight (scenario: Verified free resource with approval passes preflight)', () => {
  const out = preflight(base(), { action: 'provision', approvalScope: 'deploy:cloudflare-pages-free', now: NOW });
  assert.equal(out.allowed, true);
  assert.equal(out.reason, undefined);
  assert.ok(out.evidence.length >= 1);
});

test('manual/local alternative is always shown (scenario: Alternative is shown for every need)', () => {
  const noAlts = base();
  delete noAlts.alternatives;
  const alts = alternativesFor(noAlts);
  assert.ok(alts.length >= 1);
  assert.match(alts.join(' '), /local|manual/i);
});

test('exhaustion pauses only affected work (scenario: Exhaustion pauses only affected work)', () => {
  assert.deepEqual(pauseScopeFor(base({ usage_status: 'exhausted' })), ['cloudflare-pages-free']);
  assert.deepEqual(pauseScopeFor(base()), []);
});

test('no account cycling on exhaustion (scenario: No account cycling on exhaustion)', () => {
  const alts = alternativesFor(base({ usage_status: 'exhausted' }));
  assert.doesNotMatch(alts.join(' '), /another account|rotate account|cycle/i);
});
