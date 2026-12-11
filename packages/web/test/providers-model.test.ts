// Providers hub model (M10-03): discovery rows, needs-key/health
// labels and overlay badge merging. Pure — no DOM, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { healthLabel, mergeOverlayBadges, providersFromDiscovery } from '../src/providers-model.ts';
import type { DiscoveryReport } from '../src/setup-model.ts';

function report(partial: Partial<DiscoveryReport>): DiscoveryReport {
  return {
    scannedAt: '2026-12-11T10:00:00Z',
    agents: [],
    gateways: [],
    localServers: [],
    envKeys: [],
    device: { cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 4 },
    ...partial,
  };
}

test('providersFromDiscovery lists gateways then local servers with honest counts (scenario: Hub rows carry health, needs-key and overlay badges)', () => {
  const rows = providersFromDiscovery(report({
    gateways: [
      { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['a/x', 'b/y'] },
      { id: 'magpie', name: 'Magpie', url: null, reachable: false, models: [] },
    ],
    localServers: [
      { id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1', sizeGb: 4.7 }] },
    ],
  }));
  assert.deepEqual(rows.map((r) => r.id), ['omniroute', 'magpie', 'ollama']);
  assert.equal(rows[0]?.modelCount, 2);
  assert.equal(rows[1]?.modelCount, 0);
  assert.equal(rows[2]?.name, 'Ollama (local)');
});

test('auth-required gateway is needsKey with an unknown model count (scenario: Hub rows carry health, needs-key and overlay badges)', () => {
  const rows = providersFromDiscovery(report({
    gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, authRequired: true, models: [] }],
  }));
  assert.equal(rows[0]?.needsKey, true);
  assert.equal(rows[0]?.modelCount, null);
  assert.equal(healthLabel(rows[0]!), 'Needs a key');
});

test('healthLabel never guesses: unreachable and reachable counts (scenario: Hub rows carry health, needs-key and overlay badges)', () => {
  const rows = providersFromDiscovery(report({
    gateways: [
      { id: 'omniroute', name: 'OmniRoute', url: null, reachable: false, models: [] },
      { id: 'magpie', name: 'Magpie', url: 'http://127.0.0.1:3425', reachable: true, models: ['m/only'] },
    ],
  }));
  assert.equal(healthLabel(rows[0]!), 'Not reachable');
  assert.equal(healthLabel(rows[1]!), 'Reachable · 1 model');
});

test('mergeOverlayBadges marks reviewed providers and keeps overlay-only providers (scenario: Hub rows carry health, needs-key and overlay badges)', () => {
  const rows = providersFromDiscovery(report({
    gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['omniroute/coding-free-fallback'] }],
  }));
  const merged = mergeOverlayBadges(rows, [
    { provider: 'omniroute', model: 'coding-free-fallback', access: 'free-tier' },
    { provider: 'omniroute', model: null, access: 'api-key' },
    { provider: 'other', model: 'x', access: 'subscription-cli' },
  ]);
  assert.equal(merged[0]?.reviewed, true);
  assert.deepEqual(merged[0]?.overlayAccess, ['free-tier', 'api-key']);
  assert.equal(merged[1]?.id, 'other');
  assert.equal(merged[1]?.reviewed, true);
  assert.deepEqual(merged[1]?.models, ['x']);
});
