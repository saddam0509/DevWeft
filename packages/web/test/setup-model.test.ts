// Setup wizard model (M10-03): usable-provider detection, needs-key
// gate, test outcomes, plan rendering, request bodies and secret-free
// resume logic. Pure — no DOM, no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canLeaveStep,
  defaultProgress,
  firstRunBannerVisible,
  formatPlanValue,
  freeModelsStep,
  gatewaysNeedingKey,
  hasUsableProvider,
  isCurrentSelection,
  nextStepIndex,
  parseProgress,
  planWritesOverlay,
  pluginInstallBody,
  providerTestBody,
  recipeApplyBody,
  recordTested,
  resolveProgress,
  serializeProgress,
  setupStepStates,
  testOutcome,
  vaultKeyBody,
  viewProgressAtStep,
  wizardSteps,
  type ConnectionTestResult,
  type DiscoveryReport,
  type RecipePlan,
  verdictText,
} from '../src/setup-model.ts';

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

const GATEWAY_OPEN = { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, models: ['omniroute/coding-free-fallback'] };
const GATEWAY_LOCKED = { id: 'omniroute', name: 'OmniRoute', url: 'http://127.0.0.1:20128', reachable: true, authRequired: true, models: [] as string[] };
const LOCAL_OPEN = { id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [{ id: 'llama3.1', sizeGb: 4.7 }] };

test('hasUsableProvider is true for a reachable gateway with models (scenario: Usable provider hides the banner)', () => {
  assert.equal(hasUsableProvider(report({ gateways: [GATEWAY_OPEN] })), true);
  assert.equal(firstRunBannerVisible(report({ gateways: [GATEWAY_OPEN] })), false);
});

test('hasUsableProvider is true for a reachable local server with models (scenario: Usable provider hides the banner)', () => {
  assert.equal(hasUsableProvider(report({ localServers: [LOCAL_OPEN] })), true);
});

test('an auth-required gateway is reachable but not usable (scenario: No usable provider shows the banner)', () => {
  const r = report({ gateways: [GATEWAY_LOCKED] });
  assert.equal(hasUsableProvider(r), false);
  assert.equal(firstRunBannerVisible(r), true);
});

test('empty discovery shows the first-run banner (scenario: No usable provider shows the banner)', () => {
  assert.equal(firstRunBannerVisible(report({})), true);
});

test('no banner while discovery is loading or failed (scenario: No usable provider shows the banner)', () => {
  assert.equal(firstRunBannerVisible(null), false);
});

test('gatewaysNeedingKey returns only auth-required gateways (scenario: Key step is skipped without an auth-required gateway)', () => {
  assert.deepEqual(gatewaysNeedingKey(report({ gateways: [GATEWAY_OPEN, GATEWAY_LOCKED] })).map((g) => g.id), ['omniroute']);
  assert.deepEqual(gatewaysNeedingKey(report({ gateways: [GATEWAY_OPEN] })), []);
});

test('testOutcome ok carries latency (scenario: Test outcome distinguishes ok, rejected and unreachable)', () => {
  const r: ConnectionTestResult = { ok: true, latencyMs: 42, detail: '3 models listed', checkedAt: '2026-12-11T10:00:00Z' };
  const o = testOutcome(r);
  assert.equal(o.kind, 'ok');
  assert.match(o.label, /Connected in 42 ms/);
  assert.equal(o.detail, '3 models listed');
});

test('testOutcome rejected names 401/403 and missing keys (scenario: Test outcome distinguishes ok, rejected and unreachable)', () => {
  assert.equal(testOutcome({ ok: false, latencyMs: null, detail: 'rejected (401): bad key', checkedAt: '' }).kind, 'rejected');
  assert.equal(testOutcome({ ok: false, latencyMs: null, detail: 'key rejected by provider', checkedAt: '' }).kind, 'rejected');
  assert.equal(testOutcome({ ok: false, latencyMs: null, detail: 'no key configured for provider', checkedAt: '' }).kind, 'rejected');
});

test('testOutcome unreachable names connection failures (scenario: Test outcome distinguishes ok, rejected and unreachable)', () => {
  assert.equal(testOutcome({ ok: false, latencyMs: null, detail: 'unreachable: connect ECONNREFUSED 127.0.0.1', checkedAt: '' }).kind, 'unreachable');
  assert.equal(testOutcome({ ok: false, latencyMs: null, detail: 'timed out after 10 s', checkedAt: '' }).kind, 'unreachable');
});

test('formatPlanValue renders diff-style values (scenario: Recipe plan shows changes, missing items and unverified free models before apply)', () => {
  assert.equal(formatPlanValue(null), '—');
  assert.equal(formatPlanValue(undefined), '—');
  assert.equal(formatPlanValue(''), '—');
  assert.equal(formatPlanValue('omniroute/coding-free-fallback'), 'omniroute/coding-free-fallback');
  assert.equal(formatPlanValue(0), '0');
  assert.equal(formatPlanValue(false), 'false');
  assert.equal(formatPlanValue({ a: 1 }), '{"a":1}');
});

const PLAN: RecipePlan = {
  planId: 'plan-1',
  recipeId: 'free-student',
  changes: [
    { kind: 'config', key: 'gatewayBaseUrl', from: null, to: 'http://127.0.0.1:20128' },
    { kind: 'overlay', key: 'omniroute/coding-free-fallback', from: null, to: 'free-tier' },
  ],
  missing: [{ kind: 'gateway', id: 'omniroute', fix: 'devweft key add omniroute' }],
  unverifiedFree: ['magpie/x'],
};

test('planWritesOverlay detects overlay changes (scenario: Apply is sent only after explicit confirmation with the planned ids)', () => {
  assert.equal(planWritesOverlay(PLAN), true);
  assert.equal(planWritesOverlay({ ...PLAN, changes: PLAN.changes.filter((c) => c.kind !== 'overlay') }), false);
});

test('request bodies match the wire contracts exactly', () => {
  assert.deepEqual(recipeApplyBody(PLAN, true), { planId: 'plan-1', confirmOverlay: true });
  assert.deepEqual(recipeApplyBody(PLAN, false), { planId: 'plan-1', confirmOverlay: false });
  assert.deepEqual(vaultKeyBody('omniroute', 'OmniRoute', 'sk-secret'), { provider: 'omniroute', label: 'OmniRoute', secret: 'sk-secret' });
  assert.deepEqual(providerTestBody('key-1'), { keyId: 'key-1' });
  assert.deepEqual(providerTestBody(undefined), {});
  assert.deepEqual(providerTestBody(null), {});
  assert.deepEqual(pluginInstallBody('claude-code'), { agent: 'claude-code', confirm: true });
});

test('progress round-trips and never contains a secret (scenario: Wizard progress resumes without secrets)', () => {
  const p = resolveProgress({ ...defaultProgress(), stepIndex: 2, currentStepIndex: 2, recipeId: 'free-student', keyProvider: 'omniroute', keyFingerprint: '…a9F2', testedProviders: ['omniroute'] });
  const stored = serializeProgress(p);
  assert.doesNotMatch(stored, /secret/i);
  const restored = parseProgress(stored);
  assert.equal(restored.stepIndex, 2);
  assert.equal(restored.currentStepIndex, 2);
  assert.equal(restored.recipeId, 'free-student');
  assert.equal(restored.keyFingerprint, '…a9F2');
  assert.deepEqual(restored.testedProviders, ['omniroute']);
});

test('parseProgress tolerates corrupt or partial storage (scenario: Wizard progress resumes without secrets)', () => {
  assert.deepEqual(parseProgress('not json'), defaultProgress());
  assert.deepEqual(parseProgress(null), defaultProgress());
  assert.equal(parseProgress('{"stepIndex":99}').stepIndex, 7);
  assert.equal(parseProgress('{"stepIndex":-1}').stepIndex, 0);
  assert.deepEqual(parseProgress('{"testedProviders":["a",42,null]}').testedProviders, ['a']);
});

test('setupStepStates marks done, skipped, current and todo (scenario: Keyboard-only wizard completion path)', () => {
  const states = setupStepStates(3, new Set(['key']), false);
  assert.equal(states[0]?.state, 'done');
  assert.equal(states[1]?.state, 'done');
  assert.equal(states[2]?.state, 'done');
  assert.equal(states[3]?.state, 'current');
  assert.equal(states[4]?.state, 'skipped');
  assert.equal(states[5]?.state, 'todo');
  const doneStates = setupStepStates(6, new Set(['key']), true);
  assert.ok(doneStates.every((s) => s.state === 'done' || s.state === 'skipped'));
  assert.equal(doneStates.find((s) => s.id === 'key')?.state, 'skipped');
});

test('steps are never trapped and next clamps (scenario: Wizard progress resumes without secrets)', () => {
  assert.deepEqual([...wizardSteps()], ['detect', 'profile', 'free', 'recipe', 'key', 'plugins', 'quality', 'done']);
  assert.equal(canLeaveStep(0), true);
  assert.equal(nextStepIndex(0), 1);
  assert.equal(nextStepIndex(7), 7);
});

test('recordTested dedupes tested providers', () => {
  const once = recordTested(defaultProgress(), 'omniroute');
  const twice = recordTested(once, 'omniroute');
  assert.deepEqual(twice.testedProviders, ['omniroute']);
});

test('resolveProgress keeps current <= furthest and clamps both (correction: revisit earlier steps, preserve furthest/resume)', () => {
  // Stored furthest (stepIndex) is the durable resume target; the
  // current view step may sit below it when the user revisits an
  // earlier step — it must never exceed the furthest reached.
  const revisited = resolveProgress({ ...defaultProgress(), stepIndex: 3, currentStepIndex: 1 });
  assert.equal(revisited.stepIndex, 3);
  assert.equal(revisited.currentStepIndex, 1);
  // A current beyond the furthest is pulled back to the furthest.
  const ahead = resolveProgress({ ...defaultProgress(), stepIndex: 1, currentStepIndex: 4 });
  assert.equal(ahead.stepIndex, 1);
  assert.equal(ahead.currentStepIndex, 1);
  // Legacy stored progress carried only stepIndex (the resume target):
  // parse defaults current to it (pinned in the parse test below).
  // Out-of-range values clamp into the step order.
  const wild = resolveProgress({ ...defaultProgress(), stepIndex: 99, currentStepIndex: -3 });
  assert.equal(wild.stepIndex, 7);
  assert.equal(wild.currentStepIndex, 0);
});

test('parseProgress preserves furthest + current and defaults current from stepIndex (correction: revisit earlier steps)', () => {
  const stored = '{"stepIndex":3,"currentStepIndex":1,"recipeId":"r1"}';
  const parsed = parseProgress(stored);
  assert.equal(parsed.stepIndex, 3);
  assert.equal(parsed.currentStepIndex, 1);
  assert.equal(parsed.recipeId, 'r1');
  // Legacy shape without currentStepIndex resumes at the furthest step.
  const legacy = parseProgress('{"stepIndex":2}');
  assert.equal(legacy.stepIndex, 2);
  assert.equal(legacy.currentStepIndex, 2);
  // A current beyond the stored furthest is clamped on parse.
  const ahead = parseProgress('{"stepIndex":1,"currentStepIndex":4}');
  assert.equal(ahead.currentStepIndex, 1);
});

test('viewProgressAtStep opens the plugins step without wiping durable progress (M12-01)', () => {
  // Durable progress mid-wizard: furthest = key (4), viewed = key.
  const stored = resolveProgress({
    ...defaultProgress(),
    stepIndex: 4,
    currentStepIndex: 4,
    recipeId: 'free-student',
    appliedRecipeId: 'free-student',
    keyProvider: 'omniroute',
    keyFingerprint: '…a9F2',
    testedProviders: ['omniroute'],
    collapsedSections: ['agents'],
  });
  const viewed = viewProgressAtStep(stored, 'plugins');
  // The viewed step becomes plugins (index 5) and the furthest step
  // grows to reach it so `resolveProgress` does not clamp it back.
  assert.equal(viewed.currentStepIndex, 5);
  assert.equal(viewed.stepIndex, 5);
  // Every durable answer survives the deep-link jump.
  assert.equal(viewed.recipeId, 'free-student');
  assert.equal(viewed.appliedRecipeId, 'free-student');
  assert.equal(viewed.keyProvider, 'omniroute');
  assert.equal(viewed.keyFingerprint, '…a9F2');
  assert.deepEqual(viewed.testedProviders, ['omniroute']);
  assert.deepEqual(viewed.collapsedSections, ['agents']);
  assert.equal(viewed.done, false);
  // Serializes through the existing shape (no new fields, no secrets).
  const roundTripped = parseProgress(serializeProgress(viewed));
  assert.equal(roundTripped.currentStepIndex, 5);
  assert.equal(roundTripped.recipeId, 'free-student');
});

test('viewProgressAtStep from a fresh start and backwards preserves answers (M12-01)', () => {
  const fresh = viewProgressAtStep(defaultProgress(), 'plugins');
  assert.equal(fresh.currentStepIndex, 5);
  assert.equal(fresh.stepIndex, 5);
  assert.equal(fresh.recipeId, null);
  // Jumping back to an earlier step never rewinds the furthest step.
  const ahead = resolveProgress({ ...defaultProgress(), stepIndex: 5, currentStepIndex: 5, recipeId: 'r1' });
  const back = viewProgressAtStep(ahead, 'detect');
  assert.equal(back.currentStepIndex, 0);
  assert.equal(back.stepIndex, 5);
  assert.equal(back.recipeId, 'r1');
});

test('isCurrentSelection guards async recipe responses against stale requests (correction: stale plan/detail must not restore a prior selection)', () => {
  // The response identifies the recipe it was requested for; it is
  // current only while that recipe is still the selected one.
  assert.equal(isCurrentSelection('free-student', 'free-student'), true);
  // User picked another recipe while the first request was in flight:
  // the late response must be dropped, not applied.
  assert.equal(isCurrentSelection('free-student', 'offline-privacy'), false);
  // No selection yet: nothing is current.
  assert.equal(isCurrentSelection('free-student', null), false);
});

test('verdictText does not repeat a verdict the detail already opens with', () => {
  assert.equal(verdictText('Connected', 'Connected to ollama; 1 model listed.'), 'Connected to ollama; 1 model listed.');
  assert.equal(verdictText('Connected (12 ms)', 'Connected to ollama.'), 'Connected to ollama. (12 ms)');
  assert.equal(verdictText('Rejected', 'HTTP 401'), 'Rejected: HTTP 401');
});

function apiRow(overrides: Partial<import('../src/router-model.ts').RouterSourceApi> = {}): import('../src/router-model.ts').RouterSourceApi {
  return {
    id: 'src-1',
    label: 'Source one',
    tier: 'builtin',
    auth: 'none',
    enabled: true,
    connected: true,
    status: 'ready',
    consentNeeded: false,
    consented: false,
    consentReasons: [],
    terms: '',
    warning: null,
    limitsNote: '50 requests/day',
    verifiedOn: null,
    limits: { rpd: 50, tpd: null },
    usageToday: { requests: 2, tokens: 100 },
    priority: null,
    coolingUntil: null,
    lockReason: null,
    modelCount: 3,
    signupUrl: null,
    keyUrl: null,
    docsUrl: 'https://example.com/docs',
    ...overrides,
  };
}

function apiWithSources(sources: import('../src/router-model.ts').RouterSourceApi[]): import('../src/router-model.ts').RouterSourcesApi {
  return { mode: 'auto', sources, snapshotDate: '2026-12-01' };
}

test('freeModelsStep is unavailable when api is null', () => {
  const r = freeModelsStep(null, 1000);
  assert.equal(r.available, false);
  assert.equal(r.kilo, null);
  assert.deepEqual(r.top, []);
  assert.equal(r.readyCount, 0);
});

test('freeModelsStep kilo: only when action is consent', () => {
  const kiloConsent = apiRow({ id: 'kilo', label: 'Kilo', status: 'needs-consent', consentReasons: ['may train on prompts'] });
  const kiloOk = apiRow({ id: 'kilo', label: 'Kilo', status: 'ready' });
  const api = apiWithSources([kiloConsent, apiRow({ id: 'other', label: 'Other', status: 'ready' })]);
  const r1 = freeModelsStep(api, 1000);
  assert.equal(r1.kilo?.id, 'kilo');
  assert.deepEqual(r1.kilo?.consentReasons, ['may train on prompts']);

  const api2 = apiWithSources([kiloOk, apiRow({ id: 'other', label: 'Other', status: 'ready' })]);
  const r2 = freeModelsStep(api2, 1000);
  assert.equal(r2.kilo, null);
});

test('freeModelsStep top capped at 4, ok first, keeps routerRows order', () => {
  const rows = [
    apiRow({ id: 'b', label: 'B', status: 'off' }),
    apiRow({ id: 'c', label: 'C', status: 'ready' }),
    apiRow({ id: 'd', label: 'D', status: 'off' }),
    apiRow({ id: 'e', label: 'E', status: 'ready' }),
    apiRow({ id: 'f', label: 'F', status: 'off' }),
    apiRow({ id: 'g', label: 'G', status: 'ready' }),
  ];
  const api = apiWithSources(rows);
  const r = freeModelsStep(api, 1000);
  assert.equal(r.top.length, 4);
  // ok rows first (c, e, g), then off rows in api order (b, d).
  assert.deepEqual(r.top.map((x) => x.id), ['c', 'e', 'g', 'b']);
  assert.equal(r.readyCount, 3);
});

test('freeModelsStep excludes kilo from top', () => {
  const kilo = apiRow({ id: 'kilo', label: 'Kilo', status: 'needs-consent', consentReasons: ['reasons'] });
  const api = apiWithSources([kilo, apiRow({ id: 'a', label: 'A', status: 'ready' })]);
  const r = freeModelsStep(api, 1000);
  assert.deepEqual(r.top.map((x) => x.id), ['a']);
});

test('router runners: detect and add devweft/auto and devweft/coding without dropping entries (7.7)', async () => {
  const { routerRunnersAllowed, withRouterRunners } = await import('../src/setup-model.ts');
  assert.equal(routerRunnersAllowed([]), false);
  assert.equal(routerRunnersAllowed(['devweft/auto']), false);
  assert.deepEqual(withRouterRunners(['omniroute/x', 'devweft/auto']), ['omniroute/x', 'devweft/auto', 'devweft/coding']);
  assert.equal(routerRunnersAllowed(withRouterRunners(['a/b'])), true);
});
