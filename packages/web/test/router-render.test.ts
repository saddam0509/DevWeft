// Free router page render (task 7.2): server-rendered states and rows.
// Skips cleanly without react-dom (root npm run check is install-free).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import type { RouterSourceRow } from '../src/router-view.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

function row(partial: Partial<RouterSourceRow>): RouterSourceRow {
  return {
    id: 'src',
    label: 'Source',
    tierLabel: 'Free provider',
    statusLabel: 'Ready',
    statusTone: 'ok',
    actionLabel: null,
    action: null,
    usageText: '0 of 50 requests today',
    usageShare: null,
    limitsNote: '',
    verifiedText: 'Limits checked 2026-12-01',
    warning: null,
    consentReasons: [],
    priority: null,
    links: [],
    ...partial,
  };
}

const baseProps = {
  rows: [row({ label: 'Kilo', tierLabel: 'Free provider', statusLabel: 'Ready', statusTone: 'ok', usageText: '3 of 50 requests today' })],
  error: null,
  mode: 'auto' as const,
  endpoint: { baseUrl: 'http://127.0.0.1:42107/v1', tokenMasked: 'sk-…abcd', snippets: [{ id: 'opencode', label: 'OpenCode', code: 'provider.devweft' }] },
  routerOff: null,
  snapshotDate: '2026-12-01',
  onMode: () => {},
  onAction: () => {},
  onToggle: () => {},
  onMove: () => {},
  onReorder: () => {},
  onCopyToken: () => {},
  onRetry: () => {},
};

async function renderPage(overrides: Record<string, unknown> = {}): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/router-view.ts');
  const props = { ...baseProps, ...overrides };
  return renderToStaticMarkup(React.createElement(mod.RouterPage, props));
}

test('router page renders loading skeleton', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({ rows: null });
  assert.match(html, /Loading free router/);
  assert.match(html, /Free router/);
});

test('router page shows error with Retry', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({ rows: null, error: 'Connection refused' });
  assert.match(html, /Could not load free router sources/);
  assert.match(html, /Connection refused/);
  assert.match(html, /Retry/);
});

test('router page empty state when no sources', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({ rows: [] });
  assert.match(html, /No free sources yet/);
  assert.match(html, /Turn on Kilo or add a key for a free provider/);
});

test('ready row shows label, tier and ready badge', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    rows: [row({ label: 'Kilo', tierLabel: 'Free provider', statusLabel: 'Ready', statusTone: 'ok', actionLabel: null, action: null })],
  });
  assert.match(html, /Kilo/);
  assert.match(html, /Free provider/);
  assert.match(html, /Ready/);
});

test('needs-consent row shows badge, Review terms action and consent reasons', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    rows: [row({
      label: 'Kilo',
      statusLabel: 'Needs your OK',
      statusTone: 'warn',
      actionLabel: 'Review terms',
      action: 'consent',
      consentReasons: ['may train on prompts', 'restricted in your region'],
    })],
  });
  assert.match(html, /Needs your OK/);
  assert.match(html, /Review terms/);
  assert.match(html, /may train on prompts/);
  assert.match(html, /restricted in your region/);
});

test('manual mode move buttons: first up and last down disabled', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    mode: 'manual',
    rows: [
      row({ id: 'first', label: 'First', statusTone: 'ok', statusLabel: 'Ready' }),
      row({ id: 'last', label: 'Last', statusTone: 'ok', statusLabel: 'Ready' }),
    ],
  });
  assert.match(html, /aria-label="Move First up"/);
  assert.match(html, /aria-label="Move Last down"/);
  assert.match(html, /disabled[^>]*>Move up</);
  assert.match(html, /disabled[^>]*>Move down</);
});

test('auto mode has no move buttons', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    mode: 'auto',
    rows: [row({ label: 'Source', statusTone: 'ok', statusLabel: 'Ready' })],
  });
  assert.match(html, /Ordered by availability/);
  assert.doesNotMatch(html, /Move up/);
  assert.doesNotMatch(html, /Move down/);
});

test('manual mode shows manual help text', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    mode: 'manual',
    rows: [row({ label: 'Source', statusTone: 'ok', statusLabel: 'Ready' })],
  });
  assert.match(html, /Sources are tried top to bottom/);
});

test('routerOff reason shown with no token', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    endpoint: null,
    routerOff: 'Port 42107 is already in use',
  });
  assert.match(html, /Port 42107 is already in use/);
  assert.doesNotMatch(html, /Base URL/);
  assert.doesNotMatch(html, /Router token/);
  assert.doesNotMatch(html, /Copy token/);
});

test('snippets rendered in CodeBlock', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    endpoint: { baseUrl: 'http://127.0.0.1:42107/v1', tokenMasked: 'sk-…abcd', snippets: [{ id: 'opencode', label: 'OpenCode', code: 'provider.devweft' }] },
  });
  assert.match(html, /provider\.devweft/);
  assert.match(html, /OpenCode/);
});

test('progress bar only when a usage share exists', { skip: available ? false : SKIP_MSG }, async () => {
  const noShare = await renderPage({ rows: [row({ usageText: '0 requests today', usageShare: null })] });
  assert.doesNotMatch(noShare, /<progress/);
  const withShare = await renderPage({ rows: [row({ usageText: '3 of 50 requests today', usageShare: 0.06 })] });
  assert.match(withShare, /<progress/);
  assert.match(withShare, /aria-label="Source usage today"/);
});

test('links have rel noopener noreferrer', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    rows: [row({ links: [{ label: 'Docs', href: 'https://example.com/docs' }] })],
  });
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /Docs/);
});

test('endpoint card shows base URL, masked token and copy button', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    endpoint: { baseUrl: 'http://127.0.0.1:42107/v1', tokenMasked: 'sk-…abcd', snippets: [] },
  });
  assert.match(html, /http:\/\/127\.0\.0\.1:42107\/v1/);
  assert.match(html, /sk-…abcd/);
  assert.match(html, /Copy token/);
});

test('warning shown when present', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderPage({
    rows: [row({ label: 'Kilo', statusTone: 'warn', statusLabel: 'Needs your OK', warning: 'DSH warns about OpenCode lane' })],
  });
  assert.match(html, /DSH warns about OpenCode lane/);
});

// free-model-router 7.6 (OA-50): drag-to-reorder in My order.
test('My order rows get a drag handle and keep Move up/down; Automatic has no handle', { skip: available ? false : SKIP_MSG }, async () => {
  const rows = [row({ id: 'groq', label: 'Groq' }), row({ id: 'kilo', label: 'Kilo' })];
  const manual = await renderPage({ rows, mode: 'manual' });
  assert.match(manual, /aria-label="Drag Groq to reorder"/);
  assert.match(manual, /aria-roledescription="sortable"/);
  assert.match(manual, /Move Kilo up/);
  assert.match(manual, /Drag a row by its handle/);
  const auto = await renderPage({ rows, mode: 'auto' });
  assert.doesNotMatch(auto, /fr-drag-handle/);
});

test('reorderIds moves one id and ignores no-op drops', { skip: available ? false : SKIP_MSG }, async () => {
  const { reorderIds } = await import('../src/router-sortable.ts');
  assert.deepEqual(reorderIds(['a', 'b', 'c'], 'c', 'a'), ['c', 'a', 'b']);
  assert.deepEqual(reorderIds(['a', 'b', 'c'], 'a', 'c'), ['b', 'c', 'a']);
  assert.equal(reorderIds(['a', 'b'], 'a', 'a'), null);
  assert.equal(reorderIds(['a', 'b'], 'a', null), null);
  assert.equal(reorderIds(['a', 'b'], 'x', 'a'), null);
});
