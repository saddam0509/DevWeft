import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  BUNDLED_RECIPE_IDS,
  buildExportRecipe,
  buildOverlayEntry,
  bundledRecipes,
  planRecipe,
  recipeIds,
  validateRecipe,
} from './index.ts';
import type { MachineState, Recipe } from './index.ts';
import { loadReviewedOverlay } from '../models/index.ts';
import { validateConfigObject } from '../config/index.ts';
import { defaultRolesConfig, validateRolesConfig } from '../roles/index.ts';

// M9-05 (#88, ADR-041 decision 4): recipe schema, plan purity,
// unverified-free handling and secret-free export. Machine state is a
// plain fixture — no discovery, no network.

const freeStudent = bundledRecipes().find((r) => r.id === 'free-student') as Recipe;
// offline-private carries requires and overlayEntries, so every
// mutation below can address a real nested object.
const mutationBase = bundledRecipes().find((r) => r.id === 'offline-private') as Recipe;

function machine(over: Partial<MachineState> = {}): MachineState {
  return {
    config: {
      allowedRunners: [],
      spendPolicy: 'budget',
      learning: false,
      maxWorkers: 2,
      gatewayBaseUrl: '',
    },
    roles: defaultRolesConfig(),
    overlayKeys: [],
    present: new Set<string>(),
    ...over,
  };
}

test('exactly the five bundled recipes ship and validate', () => {
  assert.deepEqual([...BUNDLED_RECIPE_IDS].sort(), [
    'free-student', 'magpie-gateway', 'offline-private', 'omniroute-gateway', 'subscription-power-user',
  ]);
  const recipes = bundledRecipes();
  assert.deepEqual(recipeIds(recipes).sort(), [...BUNDLED_RECIPE_IDS].sort());
  for (const recipe of recipes) {
    assert.deepEqual(validateRecipe(recipe), [], `${recipe.id} must validate`);
    assert.match(recipe.evidenceDate, /^\d{4}-\d{2}-\d{2}$/, `${recipe.id} evidenceDate`);
    for (const entry of recipe.overlayEntries) {
      assert.ok(entry.evidence.length > 0, `${recipe.id}/${entry.model} evidence`);
      // Claimed-free non-local entries cite a public primary source;
      // local access is free by class (ADR-021) and cites the rule.
      if (entry.claimedFree && entry.access !== 'local') {
        assert.ok(entry.evidenceUrl !== null && entry.evidenceUrl.startsWith('https://'), `${recipe.id}/${entry.model} evidenceUrl`);
      }
    }
    assert.deepEqual(validateRolesConfig(recipe.roles), [], `${recipe.id} roles`);
    const issues = validateConfigObject('recipe.json', { $schema: 'urn:devweft:schema:config:v1', ...recipe.config });
    assert.deepEqual(issues, [], `${recipe.id} config must validate: ${JSON.stringify(issues)}`);
  }
});

test('schema validation refuses unknown keys at every level', () => {
  const base = JSON.parse(JSON.stringify(mutationBase)) as Record<string, unknown>;
  const mutations: Array<[string, (r: Record<string, any>) => void]> = [
    ['top-level', (r) => { r.bogus = 1; }],
    ['requires-entry', (r) => { r.requires[0].port = 20128; }],
    ['entry', (r) => { r.overlayEntries[0].cost = 0; }],
    ['bad-audience', (r) => { r.audience = 'alien'; }],
    ['bad-costclass', (r) => { r.costClass = 'cheap'; }],
    ['bad-require-kind', (r) => { r.requires[0].kind = 'satellite'; }],
    ['empty-evidence', (r) => { r.overlayEntries[0].evidence = ''; }],
    ['bad-url', (r) => { r.overlayEntries[0].evidenceUrl = 'ftp://x'; }],
    ['unknown-config-key', (r) => { r.config = { ...r.config, teleport: true }; }],
    ['secret-config-key', (r) => { r.config = { ...r.config, apiToken: 'x' }; }],
    ['invalid-config-value', (r) => { r.config = { ...r.config, spendPolicy: 'sometimes' }; }],
    ['bad-roles', (r) => { r.roles = { version: 1, assignments: [{ role: 'boss', enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } }] }; }],
  ];
  for (const [name, mutate] of mutations) {
    const copy = JSON.parse(JSON.stringify(base)) as Record<string, any>;
    mutate(copy);
    const issues = validateRecipe(copy);
    assert.ok(issues.length > 0, `${name} must be refused`);
  }
});

test('plan is pure: changes, missing-with-fix, unverifiedFree; nothing written', () => {
  // offline-private carries overlay entries, so all three change kinds
  // must be named; free-student carries none by design.
  const recipe = bundledRecipes().find((r) => r.id === 'offline-private') as Recipe;
  const before = JSON.stringify(recipe);
  const plan = planRecipe(recipe, machine(), { now: () => Date.parse('2026-12-11T10:00:00Z') });
  assert.equal(JSON.stringify(recipe), before, 'plan must not mutate the recipe');
  assert.ok(plan.planId.length > 0);
  assert.equal(plan.recipeId, 'offline-private');
  const kinds = new Set(plan.changes.map((c) => c.kind));
  assert.ok(kinds.has('config'), 'config changes named');
  assert.ok(plan.changes.some((c) => c.key === 'spendPolicy' && c.to === (recipe.config as any).spendPolicy));
  assert.ok(plan.changes.some((c) => c.kind === 'overlay'), 'overlay changes named');
  for (const missing of plan.missing) {
    assert.ok(missing.fix.length > 0, `missing ${missing.id} carries a fix`);
  }
  // Determinism: same machine state -> same change shape.
  const again = planRecipe(recipe, machine(), { now: () => Date.parse('2026-12-11T10:00:00Z') });
  assert.deepEqual(
    again.changes.map((c) => `${c.kind}:${c.key}:${JSON.stringify(c.to)}`),
    plan.changes.map((c) => `${c.kind}:${c.key}:${JSON.stringify(c.to)}`),
  );
});

test('plan reports missing requirements with fixes against a fake machine', () => {
  const plan = planRecipe(freeStudent, machine(), {});
  // Every unsatisfied non-optional requirement is named with a fix.
  for (const req of freeStudent.requires) {
    if (req.optional) continue;
    const state = machine();
    if (!state.present.has(`${req.kind}:${req.id}`)) {
      assert.ok(plan.missing.some((m) => m.id === req.id), `missing ${req.id}`);
    }
  }
  const satisfied = planRecipe(freeStudent, machine({
    present: new Set(freeStudent.requires.map((r) => `${r.kind}:${r.id}`)),
  }), {});
  // The runner entry is not a requirement: it needs a discovery listing (tested below).
  assert.deepEqual(satisfied.missing.filter((m) => m.kind !== 'runner'), []);
});

test('an agent the discovery report found installed off PATH satisfies the recipe requirement', () => {
  const agentReqs = freeStudent.requires.filter((r) => r.kind === 'agent' && !r.optional);
  assert.ok(agentReqs.length > 0, 'free-student requires an agent');
  const report = {
    scannedAt: 't', gateways: [], localServers: [], envKeys: [],
    device: { cpuCores: 8, memoryGb: 30, gpu: null, recommendedWorkers: 2 },
    agents: agentReqs.map((r) => ({ id: r.id, name: r.id, installed: true, path: '~/.opencode/bin/opencode', version: '1', signedIn: null, models: [] })),
  } as unknown as NonNullable<Parameters<typeof planRecipe>[1]['discovery']>;
  const plan = planRecipe(freeStudent, machine({ discovery: report }), {});
  for (const r of agentReqs) assert.ok(!plan.missing.some((m) => m.id === r.id), `${r.id} found by discovery is not missing`);
  const notInstalled = { ...report, agents: report.agents.map((a) => ({ ...a, installed: false })) };
  const plan2 = planRecipe(freeStudent, machine({ discovery: notInstalled }), {});
  for (const r of agentReqs) assert.ok(plan2.missing.some((m) => m.id === r.id), `${r.id} not installed stays missing`);
});

test('unverified free claims fall back to unknown cost, never zero', () => {
  const synthetic: Recipe = {
    id: 'synthetic',
    name: 'Synthetic',
    tagline: 'test',
    description: 'test recipe',
    audience: 'learner',
    costClass: 'free',
    evidenceDate: '2026-12-11',
    requires: [],
    config: {},
    roles: defaultRolesConfig(),
    overlayEntries: [
      { provider: 'acme', model: 'claim-no-price', access: 'api-key', claimedFree: true, evidence: 'page', evidenceUrl: 'https://example.com/p' },
      { provider: 'acme', model: 'claim-paid-access', access: 'api-key', claimedFree: true, evidence: 'page', evidenceUrl: 'https://example.com/p' },
    ],
  };
  const plan = planRecipe(synthetic, machine(), {});
  assert.deepEqual([...plan.unverifiedFree].sort(), ['acme/claim-no-price', 'acme/claim-paid-access']);
  for (const entry of synthetic.overlayEntries) {
    const built = buildOverlayEntry(entry);
    assert.equal(built.cost, undefined, `${entry.model} must be written with unknown cost`);
  }
  // A local entry is free by class and may state zero cost.
  const local: Recipe['overlayEntries'][number] = {
    provider: 'ollama', model: 'llama', access: 'local', claimedFree: true,
    evidence: 'runs on your machine', evidenceUrl: null,
  };
  const builtLocal = buildOverlayEntry(local);
  assert.deepEqual(builtLocal.cost, { input: 0, output: 0 });
});

test('CORRECTION 1: planner takes the gateway URL from discovery (20128 fallback only when unreachable)', () => {
  const recipe = bundledRecipes().find((r) => r.id === 'omniroute-gateway') as Recipe;
  const base = (discovery: MachineState['discovery']): MachineState => ({
    config: { gatewayBaseUrl: '' },
    roles: defaultRolesConfig(),
    overlayKeys: [],
    present: new Set<string>(),
    discovery,
  });
  const report = (gateway: { reachable: boolean; authRequired?: boolean; url: string | null }): MachineState['discovery'] => ({
    scannedAt: '2026-12-11T10:00:00.000Z',
    agents: [],
    gateways: [{ id: 'omniroute' as const, name: 'OmniRoute', models: [], ...gateway }],
    localServers: [],
    envKeys: [],
    device: { cpuCores: 4, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
  });

  // Reachable: discovered URL, no missing entry, no hint.
  const reachable = planRecipe(recipe, base(report({ reachable: true, url: 'http://127.0.0.1:8080' })), {});
  const gwChange = reachable.changes.find((c) => c.kind === 'config' && c.key === 'gatewayBaseUrl');
  assert.equal(gwChange?.to, 'http://127.0.0.1:8080', 'discovered URL replaces the recipe default');
  assert.equal(gwChange?.from, '', 'current (unset) value is named');
  assert.equal(reachable.missing.length, 0, 'reachable gateway satisfies the requirement');
  assert.equal(reachable.hints, undefined, 'no hint without authRequired');

  // Auth-required: still discovered URL, no missing, plus the key hint.
  const authed = planRecipe(recipe, base(report({ reachable: true, authRequired: true, url: 'http://127.0.0.1:8080' })), {});
  assert.equal(authed.changes.find((c) => c.key === 'gatewayBaseUrl')?.to, 'http://127.0.0.1:8080');
  assert.equal(authed.missing.length, 0);
  assert.deepEqual(authed.hints, ['needs a key: devweft key add omniroute']);

  // Unreachable: recipe default stands and the missing entry stays.
  const down = planRecipe(recipe, base(report({ reachable: false, url: null })), {});
  assert.equal(down.changes.find((c) => c.key === 'gatewayBaseUrl')?.to, 'http://127.0.0.1:20128', 'fallback to the recipe default');
  assert.ok(down.missing.some((m) => m.kind === 'gateway' && m.id === 'omniroute'));
  assert.equal(down.hints, undefined);

  // No discovery report at all: the pre-correction behaviour.
  const noReport = planRecipe(recipe, base(null), {});
  assert.equal(noReport.changes.find((c) => c.key === 'gatewayBaseUrl')?.to, 'http://127.0.0.1:20128');
  assert.ok(noReport.missing.some((m) => m.id === 'omniroute'));
});

test('CORRECTION 1: Magpie and local servers resolve through discovery too', () => {
  const magpie = bundledRecipes().find((r) => r.id === 'magpie-gateway') as Recipe;
  const offline = bundledRecipes().find((r) => r.id === 'offline-private') as Recipe;
  const machineState = (discovery: MachineState['discovery']): MachineState => ({
    config: { gatewayBaseUrl: '' },
    roles: defaultRolesConfig(),
    overlayKeys: [],
    present: new Set<string>(),
    discovery,
  });
  const report = {
    scannedAt: '2026-12-11T10:00:00.000Z',
    agents: [],
    gateways: [{ id: 'magpie' as const, name: 'Magpie', url: 'http://127.0.0.1:3425', reachable: true, authRequired: true, models: [] }],
    localServers: [
      { id: 'ollama' as const, url: 'http://127.0.0.1:11434', reachable: false, models: [] },
      { id: 'lmstudio' as const, url: 'http://127.0.0.1:1234', reachable: true, authRequired: true, models: [] },
    ],
    envKeys: [],
    device: { cpuCores: 4, memoryGb: 16, gpu: null, recommendedWorkers: 2 },
  } satisfies MachineState['discovery'];

  const magpiePlan = planRecipe(magpie, machineState(report), {});
  assert.equal(magpiePlan.changes.find((c) => c.key === 'gatewayBaseUrl')?.to, 'http://127.0.0.1:3425', 'discovered Magpie URL is carried');
  assert.equal(magpiePlan.missing.length, 0);
  assert.deepEqual(magpiePlan.hints, ['needs a key: devweft key add magpie']);

  // offline-private's local servers are optional: an unreachable Ollama
  // is not missing, a reachable auth-required LM Studio adds its hint.
  const offlinePlan = planRecipe(offline, machineState(report), {});
  assert.deepEqual(offlinePlan.hints, ['needs a key: devweft key add lmstudio']);
  assert.equal(offlinePlan.missing.length, 0);

  // A required local server: reachable satisfies, unreachable is missing.
  const needsOllama: Recipe = {
    ...offline,
    id: 'needs-ollama',
    requires: [{ kind: 'local-server', id: 'ollama', optional: false }],
  };
  const down = planRecipe(needsOllama, machineState(report), {});
  assert.ok(down.missing.some((m) => m.id === 'ollama'), 'unreachable local server stays missing');
  const up = planRecipe(needsOllama, machineState({
    ...report,
    localServers: [{ id: 'ollama', url: 'http://127.0.0.1:11434', reachable: true, models: [] }],
  }), {});
  assert.equal(up.missing.length, 0, 'reachable local server satisfies');
});

test('CORRECTION 1: buildOverlayEntry stamps the confirmation, never the recipe', () => {
  const entry = {
    provider: 'omniroute', model: 'coding-free-fallback', access: 'local',
    claimedFree: true, evidence: 'register fact', evidenceUrl: null,
  };
  const stamped = buildOverlayEntry(entry, {
    reviewedBy: 'owner',
    reviewedAt: '2026-12-11T10:00:00.000Z',
    recipeId: 'omniroute-gateway',
  });
  assert.equal(stamped.reviewedBy, 'owner');
  assert.equal(stamped.reviewedAt, '2026-12-11T10:00:00.000Z');
  assert.match(stamped.evidence, /recipe:omniroute-gateway/);
  assert.match(stamped.evidence, /register fact/);
  // Unstamped (plan preview / schema probe) keeps its placeholders and
  // is never written by the confirmed writer.
  const preview = buildOverlayEntry(entry);
  assert.equal(preview.reviewedBy, 'recipe');
  assert.equal(preview.reviewedAt, '1970-01-01T00:00:00.000Z');
});

test('export contains no secrets and validates as a recipe', () => {
  const exported = buildExportRecipe({
    config: { spendPolicy: 'free-only', allowedRunners: ['acme/x'] },
    roles: defaultRolesConfig(),
    overlayEntries: [],
    now: () => Date.parse('2026-12-11T00:00:00Z'),
  });
  assert.deepEqual(validateRecipe(exported), []);
  const text = JSON.stringify(exported);
  // No secret-shaped keys or values: the export carries config keys,
  // roles and overlay evidence only.
  assert.doesNotMatch(text, /"[^"]*(token|password|credential|api[-_]?key)[^"]*"\s*:/i);
});

test('bundled recipe JSON files on disk match the loaded recipes', () => {
  const dir = join(import.meta.dirname, '..', '..', 'recipes');
  for (const id of BUNDLED_RECIPE_IDS) {
    const onDisk = JSON.parse(readFileSync(join(dir, `${id}.json`), 'utf8')) as Recipe;
    assert.deepEqual(validateRecipe(onDisk), [], `${id} on disk validates`);
  }
});

test('bundled recipes round-trip: planned overlay entries load cleanly', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-recipes-'));
  try {
    const path = join(dir, 'reviewed-overlay.json');
    for (const recipe of bundledRecipes()) {
      for (const entry of recipe.overlayEntries) {
        const built = buildOverlayEntry(entry);
        writeFileSync(path, JSON.stringify({ schema: 'urn:devweft:schema:reviewed-overlay:v1', entries: [built] }, null, 2) + '\n', { mode: 0o600 });
        const loaded = loadReviewedOverlay(path);
        assert.equal(loaded.refused, undefined, `${recipe.id}/${entry.model}: ${JSON.stringify(loaded.refused)}`);
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// free-recipe-runner: planning picks a discovered, evidence-bound runner.

function withAgent(models: string[], installed = true): MachineState {
  return machine({
    discovery: { agents: [{ id: 'opencode', installed, models }], gateways: [], localServers: [] } as unknown as MachineState['discovery'],
  });
}
const [candA, candB] = (freeStudent.runnerCandidates ?? []).map((c) => `${c.provider}/${c.model}`) as [string, string];
const runnerChanges = (m: MachineState) => planRecipe(freeStudent, m, { now: () => 0 }).changes.filter((c) => c.runner);

test('first candidate in recipe order that discovery lists becomes the runner', () => {
  const m = withAgent([candB, candA]);
  const picked = runnerChanges(m);
  assert.deepEqual(picked.map((c) => [c.kind, c.key]), [['overlay', candA]]);
  assert.equal(picked[0]?.runner?.source, 'https://opencode.ai/docs/zen/');
  assert.ok(!planRecipe(freeStudent, m).missing.some((x) => x.kind === 'runner'));
  assert.deepEqual(runnerChanges(m), picked, 'deterministic');
  // Stored but not yet allowed still needs the apply; stored and allowed does not.
  assert.equal(runnerChanges({ ...m, overlayKeys: [candA] }).length, 1);
  const done = { ...m, overlayKeys: [candA], config: { ...m.config, allowedRunners: [candA] } };
  assert.equal(runnerChanges(done).length, 0);
  assert.ok(!planRecipe(freeStudent, done).missing.some((x) => x.kind === 'runner'));
});

test('no listed candidate, or agent not installed, or no discovery: runner is missing with a fix', () => {
  for (const m of [withAgent(['openai/gpt-5']), withAgent([candA], false), machine()]) {
    assert.equal(runnerChanges(m).length, 0);
    const miss = planRecipe(freeStudent, m).missing.find((x) => x.kind === 'runner');
    assert.match(miss?.fix ?? '', /opencode models/);
  }
});

test('runner candidates are evidence-bound and schema-checked', () => {
  const bad = (change: Record<string, unknown>) => {
    const r = structuredClone(freeStudent) as unknown as { runnerCandidates: Array<Record<string, unknown>> };
    Object.assign(r.runnerCandidates[0] as object, change);
    return validateRecipe(r);
  };
  assert.ok(bad({ evidenceUrl: null }).some((i) => /runnerCandidates\[0\].*evidenceUrl/.test(i)));
  assert.ok(bad({ evidenceUrl: null, access: 'local' }).length > 0, 'local access does not excuse a candidate');
  assert.ok(bad({ evidence: '' }).length > 0);
  assert.ok(bad({ port: 1 }).some((i) => /unknown key "port"/.test(i)));
  assert.ok(validateRecipe({ ...freeStudent, runnerCandidates: {} }).includes('runnerCandidates must be an array'));
  const disk = JSON.parse(readFileSync(join(import.meta.dirname, '..', '..', 'recipes', 'free-student.json'), 'utf8')) as Recipe;
  assert.deepEqual(disk.runnerCandidates, freeStudent.runnerCandidates, 'disk and embedded candidates match');
});

test('roles that differ only by a defaulted egmReview are not a plan change', () => {
  const withDefaults = { ...freeStudent.roles, assignments: freeStudent.roles.assignments.map((a) => ({ ...a, rules: { ...a.rules, egmReview: 'off' as const } })) };
  const plan = planRecipe(freeStudent, machine({ roles: withDefaults }), {});
  assert.ok(!plan.changes.some((c) => c.kind === 'roles'), 'no spurious roles change');
});
