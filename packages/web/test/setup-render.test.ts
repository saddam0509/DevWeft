// Setup wizard render (M10-03): server-rendered states for every step.
// Covers loading/empty/error/success, auth-required gating, the
// confirm flows, malicious text inertness, and scope gating. Skips
// cleanly when react-dom is absent (root npm run check is install-free).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import { defaultProgress, type DiscoveryReport } from '../src/setup-model.ts';
import type { RouterSourcesApi } from '../src/router-model.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';
const MALICIOUS = '<script>alert(1)</script>';

const REPORT: DiscoveryReport = {
  scannedAt: '2026-12-11T10:00:00Z',
  agents: [
    { id: 'opencode', name: 'OpenCode', installed: true, path: '~/.local/bin/opencode', version: '1.2.3', signedIn: null, models: ['opencode/big-pickle'] },
    { id: 'codex', name: 'Codex', installed: false, path: null, version: null, signedIn: null, models: [] },
  ],
  gateways: [
    { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, authRequired: true, models: [] },
    { id: 'magpie', name: 'Magpie', url: null, reachable: false, models: [] },
  ],
  localServers: [
    { id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1', sizeGb: 4.7 }] },
  ],
  envKeys: [{ variable: 'OPENAI_API_KEY', provider: 'openai' }],
  device: { cpuCores: 8, memoryGb: 16, gpu: null, recommendedWorkers: 4 },
};

async function renderWizard(overrides: Record<string, unknown> = {}): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/setup-view.ts');
  const props = {
    step: 'detect',
    progress: defaultProgress(),
    skipped: new Set<string>(),
    canWrite: true,
    discovery: REPORT,
    discoveryFailure: null,
    discoveryLoading: false,
    recipes: [{ id: 'free-student', name: 'Free student', tagline: 'Start free', audience: 'student', costClass: 'free', evidenceDate: '2026-12-01' }],
    recipesFailure: null,
    selectedRecipeId: null,
    recipeDetail: null,
    plan: null,
    planFailure: null,
    planLoading: false,
    keyGatewayId: null,
    savedFingerprint: null,
    keyFailure: null,
    keySucceeded: false,
    testResults: {},
    testFailures: {},
    testingId: null,
    plugins: [
      {
        id: 'tokeneconomizer',
        name: 'TokenEconomizer',
        licence: 'MIT',
        summary: 'Cuts wasted tokens.',
        changes: ['Adds session hooks', 'State in ~/.tokeneconomizer'],
        agents: [
          { agent: 'claude-code', installed: false, installable: true, reason: null },
          { agent: 'codex', installed: null, installable: false, reason: 'plugin list unsupported' },
        ],
      },
    ],
    pluginsFailure: null,
    confirmingInstall: null,
    installResult: null,
    installFailure: null,
    preview: {
      computedAt: '2026-12-11T10:05:00Z',
      roles: [
        { role: 'coder', active: 'omniroute/coding-free-fallback', reason: 'ranked free', fallbacks: [{ model: 'local/llama3.1', eligible: true, reasons: [] }] },
        { role: 'docs', active: null, reason: 'no eligible model', fallbacks: [{ model: 'magpie/x', eligible: false, reasons: ['price-unknown'] }] },
      ],
    },
    previewFailure: null,
    previewLoading: false,
    confirmingApply: false,
    confirmOverlay: false,
    applyFailure: null,
    applied: false,
    notice: null,
    onGoToStep: () => undefined,
    onSkip: () => undefined,
    onContinue: () => undefined,
    onStartOver: () => undefined,
    onRescan: () => undefined,
    onToggleSection: () => undefined,
    onSelectRecipe: () => undefined,
    onPlanRecipe: () => undefined,
    onBeginApply: () => undefined,
    onConfirmApply: () => undefined,
    onCancelApply: () => undefined,
    onConfirmOverlayChange: () => undefined,
    onSelectKeyGateway: () => undefined,
    onSaveKey: () => undefined,
    onTestProvider: () => undefined,
    onBeginInstall: () => undefined,
    onConfirmInstall: () => undefined,
    onCancelInstall: () => undefined,
    onOpenVault: () => undefined,
    ...overrides,
  };
  return renderToStaticMarkup(React.createElement(mod.SetupWizardView, props));
}

test('detect step renders agent, gateway and local cards with needs-key badge (scenario: Rescan button rescans discovery)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard();
  assert.match(html, /OpenCode/);
  assert.match(html, /Not installed/);
  assert.match(html, /OmniRoute/);
  assert.match(html, /Needs a key/);
  assert.match(html, /Ollama \(local\)/);
  assert.match(html, /Rescan/);
});

// R-H19: detection results are guide tables; model lists collapse to "N models" + a Show models disclosure.
test('detect results are tables and model lists collapse', { skip: available ? false : SKIP_MSG }, async () => {
  const many = { ...REPORT, agents: [{ ...REPORT.agents[0]!, models: Array.from({ length: 40 }, (_, i) => `p/m${i}`) }, REPORT.agents[1]!] };
  const html = await renderWizard({ discovery: many });
  const heads = [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(heads.slice(0, 5), ['Agent', 'Version', 'Path', 'Status', 'Models']);
  assert.ok(heads.includes('Gateway') && heads.includes('Server'));
  assert.match(html, />40 models</);
  assert.match(html, /<details[^>]*><summary[^>]*>Show models<\/summary>/);
  assert.doesNotMatch(html, /Models: /, 'never a wall of model ids');
  assert.doesNotMatch(html, /setup-card/);
});

test('detect loading keeps a status summary (scenario: Loading keeps a screen-reader summary)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ discovery: null, discoveryLoading: true });
  assert.match(html, /Loading detection results/);
  assert.match(html, /role="status"/);
});

test('detect failure shows the server message with retry (scenario: Hub empty and error states are contextual)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    discovery: null,
    discoveryFailure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true },
  });
  assert.match(html, /Controller unreachable/);
  assert.match(html, /Retry detection/);
});

// R-H01 / OP-2: first-use terms are glossed where they appear
// (scenario: Wizard glosses first-use terms).
test('detect step glosses gateway, overlay and lease at first use (scenario: Wizard glosses first-use terms)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard();
  assert.match(html, /gateway connect[s]? DevWeft to model|connects DevWeft to model providers/i);
  assert.match(html, /overlay is your reviewed/);
  assert.match(html, /lease is a time-limited claim/);
});

test('recipe plan renders diff-style changes, missing items and unverified free (scenario: Recipe plan shows changes, missing items and unverified free models before apply)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'recipe',
    selectedRecipeId: 'free-student',
    plan: {
      planId: 'plan-1',
      recipeId: 'free-student',
      changes: [
        { kind: 'config', key: 'gatewayBaseUrl', from: null, to: 'http://127.0.0.1:20128' },
        { kind: 'overlay', key: 'omniroute/coding-free-fallback', from: null, to: 'free-tier' },
      ],
      missing: [{ kind: 'gateway', id: 'omniroute', fix: 'devweft key add omniroute' }],
      unverifiedFree: ['magpie/x'],
      hints: ['OmniRoute answered but needs a key.'],
    },
  });
  assert.match(html, /gatewayBaseUrl/);
  assert.match(html, /—/);
  assert.match(html, /Missing gateway: omniroute/);
  assert.match(html, /Unverified free claims/);
  assert.match(html, /Apply free-student/);
});

test('apply confirmation names the overlay write and gates on the checkbox (scenario: Apply is sent only after explicit confirmation with the planned ids)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'recipe',
    selectedRecipeId: 'free-student',
    confirmingApply: true,
    confirmOverlay: false,
    plan: {
      planId: 'plan-1',
      recipeId: 'free-student',
      changes: [{ kind: 'overlay', key: 'omniroute/coding-free-fallback', from: null, to: 'free-tier' }],
      missing: [],
      unverifiedFree: [],
    },
  });
  assert.match(html, /writes reviewed overlay entries/);
  assert.match(html, /setup-confirm-overlay/);
  assert.match(html, /Confirm apply/);
});

test('key step shows a password field only for auth-required gateways (scenario: Key step is skipped without an auth-required gateway)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'key' });
  assert.match(html, /type="password"/);
  assert.match(html, /Key for OmniRoute/);
  assert.match(html, /Test OmniRoute/);
});

test('key step without an auth-required gateway renders no password field (scenario: Key step is skipped without an auth-required gateway)', { skip: available ? false : SKIP_MSG }, async () => {
  const open = await renderWizard({
    step: 'key',
    discovery: {
      ...REPORT,
      gateways: [{ id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['omniroute/coding-free-fallback'] }],
    },
  });
  assert.doesNotMatch(open, /type="password"/);
  assert.match(open, /No gateway needs a key/);
});

test('key step success shows last-4 only, never a secret (scenario: Key is sent once and shown as last-4 only)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'key', savedFingerprint: '…a9F2', keySucceeded: true });
  assert.match(html, /Key saved for OmniRoute \(…a9F2\)/);
});

test('test outcome rejected is shown on the key step (scenario: Test outcome distinguishes ok, rejected and unreachable)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'key',
    testResults: { omniroute: { ok: false, latencyMs: null, detail: 'The endpoint rejected the key (HTTP 401/403).', checkedAt: 't' } },
  });
  assert.match(html, /Key rejected or missing/);
});

test('plugins step lists disclosed changes and install buttons only when installable (scenario: Install requires the confirm dialog)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'plugins' });
  assert.match(html, /Adds session hooks/);
  assert.match(html, /Install TokenEconomizer for claude-code/);
  assert.match(html, /not installable/);
});

test('install confirm dialog names plugin and agent before any request (scenario: Install requires the confirm dialog)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'plugins', confirmingInstall: { pluginId: 'tokeneconomizer', agent: 'claude-code' } });
  assert.match(html, /role="dialog"/);
  assert.match(html, /Install TokenEconomizer for claude-code\?/);
  assert.match(html, /Confirm install/);
});

test('install result shows the commands that ran (scenario: Confirmed install shows the commands that ran)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'plugins',
    installResult: { ok: true, detail: 'Installed tokeneconomizer for claude-code', commands: [['claude', 'plugin', 'install', 'tokeneconomizer@tokeneconomizer']] },
  });
  assert.match(html, /Commands run: claude plugin install/);
});

test('done step shows active model and blocked reason per role (scenario: Done step shows which model each role will use and why any role is blocked)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'done' });
  assert.match(html, /Will use omniroute\/coding-free-fallback/);
  assert.match(html, /Blocked — no model available/);
  assert.match(html, /price-unknown/);
});

test('malicious discovery text renders inert (scenario: Malicious plugin text stays inert)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    discovery: {
      ...REPORT,
      agents: [{ id: 'opencode', name: MALICIOUS, installed: true, path: null, version: MALICIOUS, signedIn: null, models: [MALICIOUS] }],
    },
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('read-only session sees no write buttons (scenario: Unscoped plugin approval sends nothing)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ canWrite: false });
  assert.doesNotMatch(html, /Rescan/);
  assert.doesNotMatch(html, /aria-label="Test OmniRoute"/);
});

test('recipe plan shows the chosen runner with its free source (free-recipe-runner)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'recipe',
    selectedRecipeId: 'free-student',
    plan: {
      planId: 'plan-1',
      recipeId: 'free-student',
      changes: [{ kind: 'overlay', key: 'opencode/hy4-flash-free', from: null, to: { cost: { input: 0, output: 0 } }, runner: { source: 'https://opencode.ai/docs/zen/' } }],
      missing: [],
      unverifiedFree: [],
    },
  });
  assert.match(html, /Runner<\/span>: <code>opencode\/hy4-flash-free<\/code> \(free — https:\/\/opencode\.ai\/docs\/zen\/\)/);
});

const FREE_API: RouterSourcesApi = {
  mode: 'auto',
  sources: [
    {
      id: 'kilo',
      label: 'Kilo',
      tier: 'builtin',
      auth: 'none',
      enabled: true,
      connected: true,
      status: 'needs-consent',
      consentNeeded: true,
      consented: false,
      consentReasons: ['may train on prompts', 'region limit'],
      terms: 'https://kilo.ai/terms',
      warning: null,
      limitsNote: 'keyless, rate-limited',
      verifiedOn: '2026-12-01',
      limits: { rpd: 50, tpd: null },
      usageToday: { requests: 2, tokens: 100 },
      priority: null,
      coolingUntil: null,
      lockReason: null,
      modelCount: 3,
      signupUrl: null,
      keyUrl: null,
      docsUrl: 'https://kilo.ai/docs',
    },
    { id: 's1', label: 'Source one', tier: 'builtin', auth: 'none', enabled: true, connected: true, status: 'ready', consentNeeded: false, consented: false, consentReasons: [], terms: '', warning: null, limitsNote: '100 req/day', verifiedOn: '2026-12-01', limits: { rpd: 100, tpd: null }, usageToday: { requests: 1, tokens: 50 }, priority: null, coolingUntil: null, lockReason: null, modelCount: 2, signupUrl: null, keyUrl: null, docsUrl: 'https://s1.example.com/docs' },
    { id: 's2', label: 'Source two', tier: 'builtin', auth: 'none', enabled: true, connected: true, status: 'ready', consentNeeded: false, consented: false, consentReasons: [], terms: '', warning: null, limitsNote: '200 req/day', verifiedOn: '2026-12-01', limits: { rpd: 200, tpd: null }, usageToday: { requests: 3, tokens: 200 }, priority: null, coolingUntil: null, lockReason: null, modelCount: 2, signupUrl: null, keyUrl: null, docsUrl: 'https://s2.example.com/docs' },
    { id: 's3', label: 'Source three', tier: 'builtin', auth: 'none', enabled: true, connected: true, status: 'ready', consentNeeded: false, consented: false, consentReasons: [], terms: '', warning: null, limitsNote: '300 req/day', verifiedOn: '2026-12-01', limits: { rpd: 300, tpd: null }, usageToday: { requests: 4, tokens: 300 }, priority: null, coolingUntil: null, lockReason: null, modelCount: 2, signupUrl: null, keyUrl: null, docsUrl: 'https://s3.example.com/docs' },
    { id: 's4', label: 'Source four', tier: 'builtin', auth: 'none', enabled: true, connected: true, status: 'ready', consentNeeded: false, consented: false, consentReasons: [], terms: '', warning: null, limitsNote: '400 req/day', verifiedOn: '2026-12-01', limits: { rpd: 400, tpd: null }, usageToday: { requests: 5, tokens: 400 }, priority: null, coolingUntil: null, lockReason: null, modelCount: 2, signupUrl: null, keyUrl: null, docsUrl: 'https://s4.example.com/docs' },
    { id: 's5', label: 'Source five', tier: 'builtin', auth: 'none', enabled: true, connected: true, status: 'ready', consentNeeded: false, consented: false, consentReasons: [], terms: '', warning: null, limitsNote: '500 req/day', verifiedOn: '2026-12-01', limits: { rpd: 500, tpd: null }, usageToday: { requests: 6, tokens: 500 }, priority: null, coolingUntil: null, lockReason: null, modelCount: 2, signupUrl: null, keyUrl: null, docsUrl: 'https://s5.example.com/docs' },
  ],
  snapshotDate: '2026-12-01',
};

test('free step shows heading, Review terms, capped rows, summary and Open Free router', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'free',
    freeRouter: FREE_API,
    now: 1000,
    onFreeRouterAction: () => undefined,
    onOpenFreeRouter: () => undefined,
  });
  assert.match(html, /Free models/);
  assert.match(html, /Review terms/);
  assert.match(html, /Kilo/);
  assert.match(html, /may train on prompts/);
  // top capped at 4 with Kilo excluded.
  assert.match(html, /Source one/);
  assert.match(html, /Source two/);
  assert.match(html, /Source three/);
  assert.match(html, /Source four/);
  assert.doesNotMatch(html, /Source five/);
  assert.match(html, /5 sources ready/);
  assert.match(html, /Open Free router/);
  assert.match(html, /aria-label="Free sources"/);
});

test('free step offers to allow the router for workers only when it is not allowed (7.7)', { skip: available ? false : SKIP_MSG }, async () => {
  const base = { step: 'free' as const, freeRouter: FREE_API, now: 1000 };
  const off = await renderWizard({ ...base, routerWorkersAllowed: false });
  assert.match(off, /Let workers use the free router/);
  assert.match(off, /Allow for workers/);
  const on = await renderWizard({ ...base, routerWorkersAllowed: true });
  assert.doesNotMatch(on, /Allow for workers/);
  assert.match(on, /Workers use the free router\./);
  assert.doesNotMatch(await renderWizard({ ...base, routerWorkersAllowed: null }), /Allow for workers|Workers use the free router/);
});

test('free step shows unavailable note when freeRouter is null', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({
    step: 'free',
    freeRouter: null,
    now: 1000,
    onFreeRouterAction: () => undefined,
    onOpenFreeRouter: () => undefined,
  });
  assert.match(html, /The free router is not running/);
  assert.doesNotMatch(html, /Review terms/);
});

test('WUX-30: the step footer puts Start over first (left) and Continue last', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderWizard({ step: 'detect' });
  const footer = html.slice(html.indexOf('setup-step-footer'));
  const at = (label: string) => footer.indexOf(label);
  assert.ok(at('Start over') >= 0 && at('Skip for now') >= 0 && at('Continue') >= 0);
  assert.ok(at('Start over') < at('Skip for now') && at('Skip for now') < at('Continue'), 'Start over, Skip, Continue');
  assert.match(footer, /btn btn-ghost setup-start-over/);
});
