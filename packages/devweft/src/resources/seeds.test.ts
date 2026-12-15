import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_RESOURCES, validateResourceRecord, isPermanentlyFree } from './index.ts';

const NOW = Date.UTC(2026, 11, 15);

test('every §7.2 seed entry has sources and a review date (scenario: Every seed entry has sources and a review date)', () => {
  const categories = new Set(SEED_RESOURCES.map((s) => s.category));
  for (const need of ['development and design', 'source control', 'frontend hosting', 'auth and data', 'backup', 'tests', 'mobile access', 'operations']) {
    assert.ok(categories.has(need), `missing seed category: ${need}`);
  }
  for (const seed of SEED_RESOURCES) {
    assert.ok(seed.source_urls.length >= 1, `${seed.resource_id} has no source URL`);
    assert.ok(
      seed.last_verified_at > 0 && seed.last_verified_at <= NOW,
      `${seed.resource_id} review date out of range`,
    );
    validateResourceRecord(seed);
  }
});

test('unknown seed limits read verify at implementation, never invented numbers (scenario: Unknown limit is marked for verification)', () => {
  for (const seed of SEED_RESOURCES) {
    const limits = seed.known_limits ?? '';
    assert.match(limits, /verify at implementation/);
    assert.doesNotMatch(limits, /\$\d|\d+\s*(GB|requests|minutes|users)\b/i);
  }
});

test('seed entries are illustrative candidates, not deployments (scenario: Seed entry is illustrative, not a deployment)', () => {
  for (const seed of SEED_RESOURCES) {
    assert.equal(seed.approval_scope, undefined, `${seed.resource_id} must not carry approval`);
  }
});

test('no seed presents a trial or unknown price as permanently free (scenario: Trial is not shown as permanently free)', () => {
  for (const seed of SEED_RESOURCES) {
    if (seed.cost_class === 'trial/credits' || seed.cost_class === 'unknown') {
      assert.equal(isPermanentlyFree(seed), false);
    }
  }
});
