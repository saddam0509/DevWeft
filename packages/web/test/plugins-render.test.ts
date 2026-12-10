// Plugins view render (M8-03, DW-012/DW-022; ADR-034/019/018):
// server-rendered markup from the view's row/detail components. Covers
// the acceptance list: list renders; controls hidden without scope;
// full-network acknowledgement gates Confirm; malicious plugin text
// inert; API failure shows the explicit error state. Skips cleanly
// when react-dom is absent (root npm run check is install-free).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const MALICIOUS = '<script>alert(1)</script>';

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/plugins-view.ts');
  return renderToStaticMarkup(React.createElement(mod.PluginsView, props));
}

test('the plugin list renders state, digest and licence (scenario: Plugin detail shows declared capabilities and findings)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    plugins: [{ id: 'plugin-1', sourceName: 'demo', origin: 'local', licence: 'MIT', treeDigest: 'abc123', provisionalRisk: 'low', status: 'review', createdAt: 1, updatedAt: 2 }],
    failure: null,
    scopes: ['local'],
  });
  assert.match(html, /plugin-1/);
  assert.match(html, /review/);
  assert.match(html, /abc123/);
  assert.match(html, /MIT/);
});

test('no plugin controls render without the approval scope (scenario: Unscoped plugin approval sends nothing)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    plugins: [{ id: 'plugin-1', sourceName: 'demo', origin: 'local', licence: 'MIT', treeDigest: 'abc123', provisionalRisk: 'low', status: 'review', createdAt: 1, updatedAt: 2 }],
    failure: null,
    scopes: ['read'],
  });
  assert.doesNotMatch(html, /<button[^>]*>Approve/);
  assert.doesNotMatch(html, /<button[^>]*>Reject/);
  assert.doesNotMatch(html, /<button[^>]*>Revoke/);
  assert.match(html, /shown for review only/);
});

test('malicious plugin text renders inert — no raw HTML reaches the markup (scenario: Malicious plugin text stays inert)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    plugins: [{ id: 'plugin-1', sourceName: MALICIOUS, origin: 'local', licence: MALICIOUS, treeDigest: 'abc123', provisionalRisk: 'low', status: 'review', createdAt: 1, updatedAt: 2 }],
    failure: null,
    scopes: ['local'],
    details: {
      'plugin-1': {
        id: 'plugin-1',
        sourceName: MALICIOUS,
        origin: 'local',
        licence: MALICIOUS,
        treeDigest: 'abc123',
        provisionalRisk: 'low',
        status: 'review',
        createdAt: 1,
        updatedAt: 2,
        name: MALICIOUS,
        version: '1.0.0',
        port: 'KnowledgeIndex',
        protocol: 'mcp',
        pluginKind: 'process',
        entry: [],
        readPaths: [],
        writePaths: [],
        origins: ['https://example.com'],
        maxMemoryMb: 256,
        maxTimeMs: 30000,
        fullNetwork: true,
        windowsReducedIsolation: false,
        risk: 'high',
        warnings: [MALICIOUS],
        text: MALICIOUS,
        findings: [{ severity: 'high', code: 'X1', filePath: 'a.js', line: 1, message: MALICIOUS }],
      },
    },
    confirming: { id: 'plugin-1', command: 'approve' },
  });
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;script&gt;/);
});

test('full-network approval requires the acknowledgement before Confirm is enabled (scenario: No acknowledgement, no approve request)', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    id: 'plugin-1',
    sourceName: 'demo',
    origin: 'local',
    licence: 'MIT',
    treeDigest: 'abc123',
    provisionalRisk: 'low',
    status: 'review',
    createdAt: 1,
    updatedAt: 2,
    name: 'demo-plugin',
    version: '1.0.0',
    port: 'KnowledgeIndex',
    protocol: 'mcp',
    pluginKind: 'process',
    entry: [],
    readPaths: [],
    writePaths: [],
    origins: ['https://example.com'],
    maxMemoryMb: 256,
    maxTimeMs: 30000,
    fullNetwork: true,
    windowsReducedIsolation: false,
    risk: 'medium',
    warnings: ['This plugin declares network origins (https://example.com), but DevWeft cannot restrict network to those origins: the plugin gets full network access.'],
    text: 'WARNING: full network access.',
    findings: [],
  };
  const unacked = await renderView({
    plugins: [base],
    failure: null,
    scopes: ['local'],
    details: { 'plugin-1': base },
    confirming: { id: 'plugin-1', command: 'approve' },
    acknowledged: false,
  });
  assert.match(unacked, /full network access/);
  assert.match(unacked, /<button[^>]*disabled/);
  assert.match(unacked, /<input[^>]*type="checkbox"/);

  const acked = await renderView({
    plugins: [base],
    failure: null,
    scopes: ['local'],
    details: { 'plugin-1': base },
    confirming: { id: 'plugin-1', command: 'approve' },
    acknowledged: true,
  });
  assert.doesNotMatch(acked, /<button[^>]*disabled/);
});

test('an approve-only session sees plugins read-only — no decision controls (M8-03 review: approve-only remote cannot be offered what the endpoint refuses)', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    id: 'plugin-1',
    sourceName: 'demo',
    origin: 'local',
    licence: 'MIT',
    treeDigest: 'abc123',
    provisionalRisk: 'low',
    status: 'review',
    createdAt: 1,
    updatedAt: 2,
  };
  const html = await renderView({
    plugins: [base],
    failure: null,
    scopes: ['read', 'approve'],
    details: { 'plugin-1': { ...base, name: 'demo-plugin', version: '1.0.0', port: 'KnowledgeIndex', protocol: 'mcp', pluginKind: 'process', entry: [], readPaths: [], writePaths: [], origins: [], maxMemoryMb: 256, maxTimeMs: 30000, fullNetwork: false, windowsReducedIsolation: false, risk: 'low', warnings: [], text: 'Plugin: demo-plugin', findings: [] } },
  });
  assert.doesNotMatch(html, /<button[^>]*>Approve/);
  assert.doesNotMatch(html, /<button[^>]*>Reject/);
  assert.doesNotMatch(html, /<button[^>]*>Revoke/);
  assert.match(html, /needs local scope/);
  assert.match(html, /shown for review only/);
});

test('Confirm is disabled while a decision POST is in flight — rapid repeats send one request (M8-03 final review: exactly one command POST)', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    id: 'plugin-1',
    sourceName: 'demo',
    origin: 'local',
    licence: 'MIT',
    treeDigest: 'abc123',
    provisionalRisk: 'low',
    status: 'review',
    createdAt: 1,
    updatedAt: 2,
    name: 'demo-plugin',
    version: '1.0.0',
    port: 'KnowledgeIndex',
    protocol: 'mcp',
    pluginKind: 'process',
    entry: [],
    readPaths: [],
    writePaths: [],
    origins: [],
    maxMemoryMb: 256,
    maxTimeMs: 30000,
    fullNetwork: false,
    windowsReducedIsolation: false,
    risk: 'low',
    warnings: [],
    text: 'Plugin: demo-plugin',
    findings: [],
  };
  const idle = await renderView({
    plugins: [base],
    failure: null,
    scopes: ['local'],
    details: { 'plugin-1': base },
    confirming: { id: 'plugin-1', command: 'approve' },
    sending: false,
  });
  assert.doesNotMatch(idle, /<button[^>]*disabled[^>]*>Confirm/);
  const sendingHtml = await renderView({
    plugins: [base],
    failure: null,
    scopes: ['local'],
    details: { 'plugin-1': base },
    confirming: { id: 'plugin-1', command: 'approve' },
    sending: true,
  });
  assert.match(sendingHtml, /<button[^>]*disabled[^>]*>Confirm/);
});

test('an API failure renders the explicit error state, never a blank view (scenario: Plugin list failure is explicit, not blank)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    plugins: null,
    failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true },
    scopes: ['local'],
    onRetry: () => undefined,
  });
  assert.match(html, /Controller unreachable/);
  assert.match(html, /Retry/);
});
