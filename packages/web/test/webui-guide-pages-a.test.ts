// R-H18 (web-ui "Work, provider and activity pages use the guide's
// table language"): Approvals, Providers and Keys render the brand
// guide's plain tables; actions keep their handlers; Keys never
// renders a secret; Logs has a real empty state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import { mergeOverlayBadges, providersFromDiscovery } from '../src/providers-model.ts';
import type { DiscoveryReport } from '../src/setup-model.ts';

const available = dependencyAvailable('react-dom');
const SKIP = available ? false : 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

async function render(path: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import(path);
  return renderToStaticMarkup(React.createElement(mod[name], props));
}

function headers(html: string): string[] {
  return [...html.matchAll(/<th[^>]*>(.*?)<\/th>/g)].map((m) => m[1]!.replace(/<[^>]+>/g, ''));
}

const NOW = Date.parse('2026-12-14T12:00:00Z');
const PENDING = [{ id: 'par-div', projectId: 'p', status: 'awaiting-review', objective: 'Create divide.js', updatedAt: NOW - 3_600_000 }];
const REVIEWED = [{ id: 'c-div', projectId: 'p', status: 'reviewed', objective: 'Create divide.js again', updatedAt: NOW - 7_200_000 }];

function approvalsProps(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    pending: PENDING, reviewed: REVIEWED, canReviewLocally: true, confirming: null, inFlight: false,
    summaries: {}, notice: null, refusal: null, now: NOW,
    onOpenReview: () => undefined, onOpenIntegrate: () => undefined, onCancel: () => undefined,
    onConfirmReview: () => undefined, onConfirmIntegrate: () => undefined,
    ...overrides,
  };
}

test('approvals render two guide tables: Task | State | Updated with ID · title, coloured state and a REVIEWED label', { skip: SKIP }, async () => {
  const html = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps());
  assert.deepEqual(headers(html), ['Task', 'State', 'Updated', 'Actions', 'Task', 'State', 'Updated', 'Actions']);
  assert.match(html, /par-div · Create divide\.js/);
  assert.match(html, /class="[^"]*ov-tone-review[^"]*"[^>]*>(?:<span class="br-symbol"[^>]*>[^<]*<\/span> )?Awaiting review</);
  assert.match(html, /class="[^"]*ov-tone-ok[^"]*"[^>]*>(?:<span class="br-symbol"[^>]*>[^<]*<\/span> )?Reviewed</);
  assert.match(html, /1 hour ago/);
  assert.match(html, /class="[^"]*gp-label[^"]*"[^>]*>Reviewed</);
  assert.match(html, /ADR-028/);
  assert.doesNotMatch(html, /<ul class="tasks"/);
});

test('approvals row actions are quiet buttons calling the same openers; nothing sends before confirmation', { skip: SKIP }, async () => {
  const calls: string[] = [];
  const React = (await import('react')).default;
  const mod = await import('../src/approvals-view.ts');
  const clickItems = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(clickItems); return; }
    if (!React.isValidElement(node)) return;
    const p = node.props as { open?: boolean; items?: { onSelect?: () => void }[]; children?: unknown };
    if (typeof node.type === 'function' && p.open === true && Array.isArray(p.items)) {
      for (const item of p.items) item.onSelect?.();
    }
    clickItems(p.children);
  };
  const tree = mod.ApprovalsTable(approvalsProps({
    onOpenReview: (id: string, v: string) => calls.push(`review:${id}:${v}`),
    onOpenIntegrate: (id: string) => calls.push(`integrate:${id}`),
  }) as never);
  clickItems(tree);
  assert.deepEqual(calls, [], 'closed menus expose no clickable items — nothing sends');
  const html = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps());
  assert.match(html, /aria-haspopup="menu"/, 'row actions are a kebab (3.2)');
  const openerProps = { onToggleMenu: () => undefined, onOpenReview: (id: string, v: string) => calls.push(`review:${id}:${v}`), onOpenIntegrate: (id: string) => calls.push(`integrate:${id}`) };
  clickItems(mod.ApprovalsTable(approvalsProps({ openMenuId: 'par-div', ...openerProps }) as never));
  clickItems(mod.ApprovalsTable(approvalsProps({ openMenuId: 'c-div', ...openerProps }) as never));
  assert.deepEqual(calls, ['review:par-div:pass', 'review:par-div:fail', 'integrate:c-div']);
  const open = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps({ openMenuId: 'par-div', onToggleMenu: () => undefined }));
  assert.match(open, /Pass review par-div/);
  assert.match(open, /Fail review par-div/);
  const openC = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps({ openMenuId: 'c-div', onToggleMenu: () => undefined }));
  assert.match(openC, /Integrate into ai\/integration c-div/);
});

test('approvals confirmation names the item and diff summary; without local scope no controls render', { skip: SKIP }, async () => {
  const confirming = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps({
    confirming: { taskId: 'par-div', kind: 'review', verdict: 'pass' }, summaries: { 'par-div': '+3 −1 lines' },
  }));
  assert.match(confirming, /Pass review par-div\? \+3 −1 lines\./);
  assert.match(confirming, /Confirm pass review/);
  assert.match(confirming, /not a protected-branch merge approval/);
  const readOnly = await render('../src/approvals-view.ts', 'ApprovalsTable', approvalsProps({ canReviewLocally: false }));
  assert.match(readOnly, /cannot review or integrate into ai\/integration \(needs local scope\)/);
  assert.doesNotMatch(readOnly, /Pass review|Fail review|Integrate into ai\/integration c-div/);
});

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

function hubProps(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    rows: mergeOverlayBadges(providersFromDiscovery(REPORT), []), failure: null, canWrite: true,
    testResults: {}, testFailures: {}, testingId: null, notice: null,
    onRetry: () => undefined, onTest: () => undefined, onOpenVault: () => undefined, ...overrides,
  };
}

test('providers render a guide table Provider | Kind | Endpoint | Status | Quota with a quiet Test and a Manage keys link', { skip: SKIP }, async () => {
  const html = await render('../src/providers-view.ts', 'ProvidersHubView', hubProps());
  assert.deepEqual(headers(html), ['Provider', 'Kind', 'Endpoint', 'Status', 'Quota', 'Actions']);
  assert.match(html, /http:\/\/127\.0\.0\.1:20128/);
  assert.match(html, /ov-tone-review[^>]*>(?:<span[^>]*>⚠<\/span> )?Needs a key/);
  assert.match(html, /btn btn-secondary[^>]*>Manage keys</);
  assert.doesNotMatch(html, /setup-card|Open the Vault/);
  assert.match(html, /aria-label="More actions for OmniRoute"/, 'Test is a kebab item (3.7)');
});

test('providers Test still calls onTest with the row id, and Manage keys calls onOpenVault', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const mod = await import('../src/providers-view.ts');
  const calls: string[] = [];
  const tree = mod.ProvidersHubView(hubProps({ onTest: (id: string) => calls.push(`test:${id}`), onOpenVault: () => calls.push('vault') }) as never);
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!React.isValidElement(node)) return;
    const p = node.props as { onClick?: () => void; children?: unknown };
    if (node.type === 'button') p.onClick?.();
    walk(p.children);
  };
  walk(tree);
  assert.deepEqual(calls, ['vault'], 'Test is behind the kebab (3.7) — closed rows fire nothing');
  const openHtml = await render('../src/providers-view.ts', 'ProvidersHubView', hubProps({ openMenuId: 'omniroute', onToggleMenu: () => undefined, onTest: (id: string) => calls.push(`test:${id}`) }));
  const tree2 = mod.ProvidersHubView(hubProps({ openMenuId: 'omniroute', onToggleMenu: () => undefined, onTest: (id: string) => calls.push(`test:${id}`) }) as never);
  const walkItems = (node: unknown): void => {
    if (Array.isArray(node)) { node.forEach(walkItems); return; }
    if (!React.isValidElement(node)) return;
    const p = node.props as { open?: boolean; items?: { onSelect?: () => void }[]; children?: unknown };
    if (typeof node.type === 'function' && p.open === true && Array.isArray(p.items)) {
      for (const item of p.items) item.onSelect?.();
    }
    walkItems(p.children);
  };
  walkItems(tree2);
  assert.match(openHtml, /Test OmniRoute/);
  assert.deepEqual(calls, ['vault', 'test:omniroute']);
});

const SECRET = 'sk-live-super-secret-value-9876';
const KEY = {
  id: 'key-1', provider: 'openai', label: 'main key', account: 'a@example.com',
  fingerprint: '…9876', createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null,
  lastVerifiedAt: null, lastVerifiedOk: null, expiresAt: '2027-03-01T00:00:00Z', remindAt: null, usedBy: [],
  // A stray secret on the row must never reach the markup.
  secret: SECRET,
};

test('keys page is titled Keys with a Provider | Label | Account | Last 4 | Expires table and never a secret', { skip: SKIP }, async () => {
  const html = await render('../src/vault-view.ts', 'VaultView', {
    status: { backend: 'secret-service', detail: 'libsecret available', locked: false },
    keys: [KEY], failure: null, scopes: ['local'],
  });
  assert.match(html, /<h2[^>]*>Keys<\/h2>/);
  assert.deepEqual(headers(html).slice(0, 5), ['Provider', 'Label', 'Account', 'Last 4', 'Expires']);
  assert.match(html, /…9876/);
  assert.match(html, /class="gp-label"[^>]*>Backend</);
  assert.match(html, /btn btn-primary[^>]*>Add a key</, 'add-key is the header primary (3.3)');
  assert.doesNotMatch(html, new RegExp(SECRET));
});

test('logs view shows a real empty state with guide mono lines', () => {
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.match(main, /No log lines yet\. Logs appear here while agents run\./);
  assert.match(main, /className="log-viewport gp-log"/);
});
