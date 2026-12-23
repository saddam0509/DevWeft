// Recipes gallery view-model (M10-04): plan formatting, import parse
// and preview, and exact request bodies. Install-free.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canApply,
  createApplyFlight,
  createSelectionToken,
  formatPlanValue,
  importRecipeObject,
  parseRecipeImport,
  planChangeLine,
  planMissingLine,
  recipeApplyBody,
  recipeCardLines,
  recipeImportBody,
  recipeRequiresLabel,
} from '../src/recipes.ts';

test('recipeCardLines names the setup and required items (scenario: Gallery cards render summaries)', () => {
  const lines = recipeCardLines(
    { id: 'free-student', name: 'Free student', tagline: 'Free models first', audience: 'student', costClass: 'free', evidenceDate: '2026-12-11' },
    [{ kind: 'agent', id: 'opencode', optional: false }],
  );
  assert.match(lines[0] ?? '', /Free student — Free models first/);
  assert.match(lines[1] ?? '', /For student · free · evidence 2026-12-11/);
  assert.match(lines[2] ?? '', /Requires: agent opencode/);
});

test('formatPlanValue and plan lines render from/to, missing fixes (scenario: Plan diff is shown before any write)', () => {
  assert.equal(formatPlanValue(undefined), '(unset)');
  assert.equal(formatPlanValue(null), 'null');
  assert.equal(formatPlanValue('free-only'), 'free-only');
  assert.equal(formatPlanValue({ a: 1 }), '{"a":1}');
  assert.equal(
    planChangeLine({ kind: 'config', key: 'spendPolicy', from: 'budget', to: 'free-only' }),
    'config spendPolicy: budget → free-only',
  );
  assert.equal(
    planMissingLine({ kind: 'gateway', id: 'omniroute', fix: 'start OmniRoute' }),
    'gateway omniroute — start OmniRoute',
  );
});

test('recipeRequiresLabel formats requirement kinds and optionality for cards', () => {
  assert.equal(
    recipeRequiresLabel([
      { kind: 'agent', id: 'opencode', optional: false },
      { kind: 'key', id: 'omniroute', optional: true },
    ]),
    'agent opencode, key omniroute (optional)',
  );
  assert.equal(recipeRequiresLabel([]), 'none listed');
});

test('canApply needs a live plan, an open confirmation and no in-flight apply', () => {
  const plan = { planId: 'p1', recipeId: 'free-student', changes: [], missing: [], unverifiedFree: [] };
  assert.equal(canApply(plan, true, false), true);
  assert.equal(canApply(plan, false, false), false);
  assert.equal(canApply(plan, true, true), false);
  assert.equal(canApply(null, true, false), false);
});

test('selection token ties async responses to the current recipe (review correction: stale detail/plan after selection change)', () => {
  const token = createSelectionToken();
  const first = token.next();
  assert.equal(token.isCurrent(first), true);
  // User opens another recipe while the first detail is still in flight.
  const second = token.next();
  assert.equal(token.isCurrent(first), false);
  assert.equal(token.isCurrent(second), true);
  assert.equal(token.current(), second);
  // Closing the detail (null selection) also invalidates in-flight work.
  const closed = token.next();
  assert.equal(token.isCurrent(second), false);
  assert.equal(token.isCurrent(closed), true);
});

test('apply flight refuses a second synchronous begin until end (review correction: duplicate Apply)', () => {
  const flight = createApplyFlight();
  assert.equal(flight.inFlight(), false);
  assert.equal(flight.begin(), true);
  // A second confirm in the same synchronous turn (state not yet
  // flushed) must be refused by the ref guard, not the `applying` flag.
  assert.equal(flight.begin(), false);
  assert.equal(flight.inFlight(), true);
  flight.end();
  assert.equal(flight.inFlight(), false);
  assert.equal(flight.begin(), true);
  flight.end();
});

test('recipeApplyBody carries planId and the overlay choice exactly (scenario: Confirmed apply sends plan id once)', () => {
  assert.deepEqual(recipeApplyBody('plan-1', false), { planId: 'plan-1', confirmOverlay: false });
  assert.deepEqual(recipeApplyBody('plan-1', true), { planId: 'plan-1', confirmOverlay: true });
});

test('parseRecipeImport previews a valid file without claiming validity (scenario: File is previewed before import sends)', () => {
  const text = JSON.stringify({
    id: 'my-recipe',
    name: 'Mine',
    tagline: 't',
    audience: 'learner',
    costClass: 'mixed',
    evidenceDate: '2026-12-11',
    requires: [{ kind: 'agent', id: 'opencode', optional: true }],
    config: { spendPolicy: 'free-only' },
    roles: { version: 1, assignments: [{}, {}] },
    overlayEntries: [{}],
  });
  const preview = parseRecipeImport(text);
  assert.equal(preview.ok, true);
  if (preview.ok) {
    assert.equal(preview.id, 'my-recipe');
    assert.deepEqual(preview.configKeys, ['spendPolicy']);
    assert.equal(preview.rolesAssignments, 2);
    assert.equal(preview.overlayEntries, 1);
    assert.equal(preview.requiresCount, 1);
  }
  assert.deepEqual(importRecipeObject(text), JSON.parse(text));
  assert.deepEqual(recipeImportBody({ id: 'x' }), { recipe: { id: 'x' } });
});

test('parseRecipeImport refuses unparseable and non-object files explicitly (scenario: Unparseable file sends nothing)', () => {
  const bad = parseRecipeImport('{not json');
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.match(bad.error, /Not valid JSON/);
  const arr = parseRecipeImport('[1,2]');
  assert.equal(arr.ok, false);
  assert.equal(importRecipeObject('{not json'), null);
  assert.equal(importRecipeObject('[1]'), null);
});

test('rolesChangeText describes the roles diff in words, not JSON', async () => {
  const { rolesChangeText } = await import('../src/setup-view.ts');
  const role = (role: string, freeOnly: boolean, requireToolCalls: boolean) => ({ role, enabled: true, chain: [], rules: { freeOnly, budgetCeiling: null, requireToolCalls } });
  const from = { version: 1, assignments: [role('architect', false, false), role('coder', false, false)] };
  const to = { version: 1, assignments: [role('architect', true, false), role('coder', true, true)] };
  assert.equal(rolesChangeText(from, to), 'all roles: free models only · coder: must support tool calls');
  assert.equal(rolesChangeText(to, to), 'role rules updated');
  assert.ok(!rolesChangeText(from, to).includes('{'));
});
