// Providers hub render (M10-03): server-rendered badges, test button,
// vault link and explicit states. Skips cleanly without react-dom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import { mergeOverlayBadges, providersFromDiscovery } from '../src/providers-model.ts';
import type { DiscoveryReport } from '../src/setup-model.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const REPORT: DiscoveryReport = {
  scannedAt: '2026-12-11T10:00:00Z',
  agents: [],
  gateways: [
    { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, authRequired: true, models: [] },
    { id: 'magpie', name: 'Magpie', url: 'http://127.0.0.1:3425', reachable: true, models: ['magpie/free'] },
  ],
  localServers: [],
  envKeys: [],
  device: { cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 4 },
};

async function renderHub(overrides: Record<string, unknown> = {}): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/providers-view.ts');
  const rows = mergeOverlayBadges(providersFromDiscovery(REPORT), [
    { provider: 'magpie', model: 'free', access: 'free-tier' },
  ]);
  const props = {
    rows,
    failure: null,
    canWrite: true,
    testResults: {},
    testFailures: {},
    testingId: null,
    notice: null,
    onRetry: () => undefined,
    onTest: () => undefined,
    onOpenVault: () => undefined,
    ...overrides,
  };
  return renderToStaticMarkup(React.createElement(mod.ProvidersHubView, props));
}

test('hub rows carry health, needs-key and reviewed badges (scenario: Hub rows carry health, needs-key and overlay badges)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub();
  assert.match(html, /Needs a key/);
  assert.match(html, /Reachable · 1 model/);
  assert.match(html, /Reviewed overlay \(free-tier\)/);
  assert.match(html, /btn btn-secondary[^>]*>Manage keys</);
  assert.match(html, /More actions for OmniRoute/, 'Test lives in the row kebab (3.7)');
});

test('hub test outcome shows on the row (scenario: Per-provider Test reports the server outcome)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub({
    testResults: { magpie: { ok: true, latencyMs: 12, detail: '1 policy listed' as string, checkedAt: 't' } },
  });
  assert.match(html, /Connected in 12 ms/);
});

test('hub empty state is contextual with a CLI hint (scenario: Hub empty and error states are contextual)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub({ rows: [] });
  assert.match(html, /No providers detected/);
  assert.match(html, /devweft setup detect --refresh/);
});

test('hub failure shows the classified message (scenario: Hub empty and error states are contextual)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub({
    failure: { kind: 'not-admitted', message: 'Not admitted. Re-run `devweft ui` to open a fresh session.', retryable: false },
  });
  assert.match(html, /Not admitted/);
  assert.match(html, /devweft ui/);
});

test('hub read-only session hides Test and explains (scenario: Per-provider Test reports the server outcome)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub({ canWrite: false });
  assert.doesNotMatch(html, /aria-label="Test OmniRoute"/);
  assert.match(html, /Read-only session/);
});

// R-H01 / OP-8: no quota percent exists on the hub contract — every
// row states it plainly instead of implying a health figure.
test('every hub row shows "quota — unknown", never a percentage (scenario: Unknown quota is labelled, not percentaged)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderHub();
  assert.match(html, /aria-label="quota — unknown"[^>]*>unknown</);
  assert.doesNotMatch(html, /quota used \d+%|quota: \d+%/);
});

test('WUX-11: Connections lists the coding CLIs with install, cost and worker state', { skip: available ? false : SKIP_MSG }, async () => {
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  const { CliConnectionsView } = await import('../src/providers-view.ts');
  const html = renderToStaticMarkup(createElement(CliConnectionsView, { onOpenAgents: () => {}, rows: [
    { id: 'opencode', label: 'OpenCode', binary: 'opencode', installed: true, version: '2.6.6', paid: false, models: 33, worker: 'enabled' },
    { id: 'agy', label: 'Antigravity', binary: 'agy', installed: true, version: '1.6.4', paid: true, models: 8, worker: 'none' },
    { id: 'gemini-cli', label: 'Gemini CLI', binary: 'gemini', installed: false, version: null, paid: false, models: 0, worker: 'none' },
  ] }));
  assert.match(html, /Coding CLIs on this machine/);
  assert.match(html, /OpenCode<\/span><span[^>]*> opencode/);
  assert.match(html, /v2\.6\.6/);
  assert.match(html, /Worker enabled/);
  assert.match(html, /Your subscription/);
  assert.match(html, /Not a worker/);
  assert.match(html, /Not installed/);
  assert.equal((html.match(/Worker enabled|Worker disabled|Not a worker/g) ?? []).length, 2, 'no worker badge for a CLI that is not installed');
  const loading = renderToStaticMarkup(createElement(CliConnectionsView, { rows: null, onOpenAgents: () => {} }));
  assert.match(loading, /Loading CLIs/);
});
