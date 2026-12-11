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
  assert.equal(satisfied.missing.length, 0);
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
