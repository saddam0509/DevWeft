// Roles designer + Recipes gallery render (M10-04, DW-003/DW-021/DW-022;
// ADR-041/019/018): server-rendered markup from the JSX-free view
// modules. Covers every state (loading, empty, error, success), inert
// server text, scope gating, save refusal, the unsaved guard, the plan
// diff before apply, and the import preview. Skips cleanly when
// react-dom is absent (root `npm run check` is install-free).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const MALICIOUS = '<script>alert(1)</script>';

async function render(modPath: string, exportName: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import(modPath);
  return renderToStaticMarkup(React.createElement((mod as Record<string, never>)[exportName] as never, props));
}

const CONFIG = {
  version: 1 as const,
  assignments: [
    { role: 'coder', enabled: true, chain: ['omniroute/coding-free-fallback'], rules: { freeOnly: true, budgetCeiling: null, requireToolCalls: true } },
    { role: 'architect', enabled: true, chain: [], rules: { freeOnly: false, budgetCeiling: 10, requireToolCalls: false } },
  ],
};

const PREVIEW = {
  computedAt: '2026-12-11T10:00:00Z',
  roles: [
    { role: 'coder', active: 'omniroute/coding-free-fallback', reason: 'chain-primary', fallbacks: [] },
    { role: 'architect', active: null, reason: 'chain-blocked', fallbacks: [{ model: 'acme/x', eligible: false, reasons: ['price-unknown'] }] },
  ],
};

function rolesProps(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    roles: CONFIG,
    draft: CONFIG,
    failure: null,
    scopes: ['local'],
    candidates: [{ id: 'ollama/llama3.1', source: 'discovery' }, { id: 'acme/coder-x', source: 'overlay' }],
    preview: PREVIEW,
    previewFailure: null,
    chainInputs: {},
    ...over,
  };
}

test('roles view renders chains, rules and the preview (scenario: Roles load with chains and rules)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({ editing: 'architect' }));
  assert.match(html, /Coder/);
  assert.match(html, /omniroute\/coding-free-fallback/);
  assert.match(html, /Free only/);
  assert.match(html, /First choice in your chain/); // WUX-33: no internal reason ids
  assert.doesNotMatch(html, /chain-primary/);
  assert.match(html, /Blocked/);
  assert.match(html, /No model in your chain is eligible/);
  assert.match(html, /price-unknown/);
  assert.equal((html.match(/Saved roles shown/g) ?? []).length, 1, 'WUX-33: the save state shows once, in the save bar');
});

test('roles view shows loading and failure states explicitly (scenario: Failure states are explicit with retry)', { skip: available ? false : SKIP_MSG }, async () => {
  const loading = await render('../src/roles-view.ts', 'RolesView', rolesProps({ roles: null, draft: null, preview: null }));
  assert.match(loading, /Loading roles…/);
  const failed = await render('../src/roles-view.ts', 'RolesView', rolesProps({
    failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true },
    onRetry: () => undefined,
  }));
  assert.match(failed, /Controller unreachable/);
  assert.match(failed, /Retry/);
});

test('roles view empty state names the CLI (scenario: Failure states are explicit with retry)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({
    roles: { version: 1, assignments: [] },
    draft: { version: 1, assignments: [] },
  }));
  assert.match(html, /No roles configuration loaded yet/);
  assert.match(html, /devweft roles set coder/);
});

test('a save refusal is shown verbatim with role=alert (scenario: Human-only refusal is shown, draft kept)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({
    saveFailure: 'principal "bot" (remote) may not change account or policy state',
    dirty: true,
  }));
  assert.match(html, /role="alert"/);
  assert.match(html, /may not change account or policy state/);
  assert.match(html, /Unsaved changes/);
});

test('the unsaved guard banner offers stay, reset and leave (scenario: Navigation away with unsaved edits is guarded)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({ guardOpen: true, dirty: true }));
  assert.match(html, /unsaved role changes/);
  assert.match(html, /Stay and keep editing/);
  assert.match(html, /Reset to saved/);
  assert.match(html, /Leave without saving/);
});

test('without local scope the roles view is read-only (presentation gate, server stays authority)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({ scopes: ['read'] }));
  assert.match(html, /shown for review only/);
  assert.doesNotMatch(html, /Save roles/);
});

test('malicious role text renders inert (scenario: Malicious server text stays inert)', { skip: available ? false : SKIP_MSG }, async () => {
  const malicious = {
    version: 1 as const,
    assignments: [{ role: 'coder', enabled: true, chain: [MALICIOUS], rules: { freeOnly: false, budgetCeiling: null, requireToolCalls: false } }],
  };
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({ roles: malicious, draft: malicious }));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('chain controls are labelled and keyboard reachable (scenario: Keyboard reorder without drag)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps({ editing: 'coder' }));
  assert.match(html, /aria-label="Move omniroute\/coding-free-fallback down in the coder chain"/);
  assert.match(html, /aria-label="Remove omniroute\/coding-free-fallback from the coder chain"/);
  assert.match(html, /aria-label="Model to add to the coder chain"/);
});

// R-H19: the six role cards became one guide table with a quiet Edit
// action that expands an inline editor row holding the same controls.
test('roles: a Role | Resolution | Active model | Budget table, editors collapsed', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', rolesProps());
  const heads = [...html.matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ['Role', 'Resolution', 'Active model', 'Budget', '']);
  assert.equal((html.match(/class="role-row"/g) ?? []).length, 2);
  assert.match(html, /aria-expanded="false"[^>]*>Edit</);
  assert.doesNotMatch(html, /Model to add to the coder chain/, 'editor collapsed until Edit');
  assert.doesNotMatch(html, /role-card|roles-grid/);
  assert.match(html, /Ranked eligible/);
  assert.match(html, /No ceiling/);
});

test('roles: the expanded editor wires the same handlers', { skip: available ? false : SKIP_MSG }, async () => {
  const React = (await import('react')).default;
  const { RolesView } = await import('../src/roles-view.ts');
  const calls: string[] = [];
  const props = rolesProps({
    editing: 'coder',
    onAdd: (r: string, m: string) => calls.push(`add:${r}:${m}`),
    onEnabled: (r: string, v: boolean) => calls.push(`enabled:${r}:${v}`),
    onBudgetCeiling: (r: string, v: string) => calls.push(`budget:${r}:${v}`),
  });
  // Walk the element tree (no DOM): find controls by id and fire their handlers.
  const { renderToStaticMarkup } = await import('react-dom/server');
  const html = renderToStaticMarkup(React.createElement(RolesView as never, props as never));
  assert.match(html, /id="roles-add-coder"/);
  assert.match(html, /id="roles-budget-coder"/);
  assert.match(html, /id="roles-enabled-coder"/);
  assert.match(html, /aria-expanded="true"[^>]*>Close</);
  assert.match(html, /class="role-editor-row"/);
  const { roleEditor } = await import('../src/roles-view.ts');
  const tree = roleEditor(CONFIG.assignments[0] as never, true, props.candidates as never, {}, undefined, props as never);
  const find = (node: unknown, id: string): { props: Record<string, (e: unknown) => void> } | null => {
    if (node === null || typeof node !== 'object') return null;
    if (Array.isArray(node)) { for (const n of node) { const f = find(n, id); if (f) return f; } return null; }
    const el = node as { props?: Record<string, unknown> };
    if (el.props?.id === id) return el as never;
    return find(el.props?.children, id);
  };
  find(tree, 'roles-add-coder')!.props.onChange!({ target: { value: 'ollama/llama3.1' } });
  find(tree, 'roles-enabled-coder')!.props.onChange!({ target: { checked: false } });
  find(tree, 'roles-budget-coder')!.props.onChange!({ target: { value: '5' } });
  assert.deepEqual(calls, ['add:coder:ollama/llama3.1', 'enabled:coder:false', 'budget:coder:5']);
});

const RECIPE_SUMMARY = { id: 'free-student', name: 'Free student', tagline: 'Free models first', audience: 'student', costClass: 'free', evidenceDate: '2026-12-11' };
const RECIPE_DETAIL = {
  ...RECIPE_SUMMARY,
  description: 'Spends nothing by default.',
  requires: [{ kind: 'agent', id: 'opencode', optional: false }],
  config: { spendPolicy: 'free-only' },
  roles: { version: 1, assignments: [] },
  overlayEntries: [{ provider: 'ollama', model: 'llama3.1', access: 'local', claimedFree: true, evidence: 'local access class', evidenceUrl: null }],
};
const PLAN = {
  planId: 'plan-1',
  recipeId: 'free-student',
  changes: [{ kind: 'config', key: 'spendPolicy', from: 'budget', to: 'free-only' }],
  missing: [{ kind: 'gateway', id: 'omniroute', fix: 'start OmniRoute' }],
  unverifiedFree: ['acme/mystery'],
  hints: ['needs a key: devweft key add omniroute'],
};

function recipesProps(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    recipes: [RECIPE_SUMMARY],
    failure: null,
    scopes: ['local'],
    detail: null,
    detailFailure: null,
    openedId: null,
    plan: null,
    planFailure: null,
    confirmOpen: false,
    applied: null,
    applyFailure: null,
    importPreview: null,
    importFailure: null,
    ...over,
  };
}

test('recipes gallery renders cards and the empty state with a CLI hint (scenario: Gallery cards render summaries)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/recipes-view.ts', 'RecipesView', recipesProps());
  assert.match(html, /Free student — Free models first/);
  assert.match(html, /For student · free · evidence 2026-12-11/);
  // Summaries carry no requirements; the card shows the label loaded
  // from the detail, falling back to "see details" until it arrives.
  const withReq = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    requiresById: { 'free-student': 'agent opencode' },
  }));
  assert.match(withReq, /Requires: agent opencode/);
  const empty = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({ recipes: [] }));
  assert.match(empty, /No recipes loaded yet/);
  assert.match(empty, /devweft recipe import/);
});

test('recipe detail shows the plan diff before apply (scenario: Plan diff is shown before any write)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    detail: RECIPE_DETAIL,
    openedId: 'free-student',
    plan: PLAN,
    confirmOpen: true,
  }));
  assert.match(html, /Spends nothing by default/);
  assert.match(html, /config spendPolicy: budget → free-only/);
  assert.match(html, /gateway omniroute — start OmniRoute/);
  assert.match(html, /acme\/mystery/);
  assert.match(html, /Also write the reviewed overlay entries/);
  assert.match(html, /Confirm apply/);
});

test('recipes loading and failure states are explicit (scenario: Failure states are explicit with retry)', { skip: available ? false : SKIP_MSG }, async () => {
  const loading = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({ recipes: null }));
  assert.match(loading, /Loading recipes…/);
  const failed = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    failure: { kind: 'error', message: 'recipes view unavailable', retryable: false },
  }));
  assert.match(failed, /recipes view unavailable/);
});

test('import preview and parse error render before anything is sent (scenario: File is previewed before import sends)', { skip: available ? false : SKIP_MSG }, async () => {
  const previewed = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    importOpen: true, onOpenImport: () => undefined, onCloseImport: () => undefined,
    importPreview: {
      ok: true, id: 'mine', name: 'Mine', tagline: 't', audience: 'learner', costClass: 'mixed',
      evidenceDate: '2026-12-11', requiresCount: 1, configKeys: ['spendPolicy'], rolesAssignments: 6, overlayEntries: 0,
    },
    importFileName: 'mine.json',
  }));
  assert.match(previewed, /Import this recipe/);
  assert.match(previewed, /sets config keys: spendPolicy/);
  const bad = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    importOpen: true, onOpenImport: () => undefined, onCloseImport: () => undefined,
    importPreview: { ok: false, error: 'Not valid JSON: Unexpected token' },
  }));
  assert.match(bad, /Not valid JSON/);
  assert.doesNotMatch(bad, /Import this recipe/);
});

test('malicious recipe text renders inert (scenario: Malicious server text stays inert)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    recipes: [{ ...RECIPE_SUMMARY, name: MALICIOUS }],
  }));
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>/);
});

test('a stale plan refusal is shown verbatim (scenario: Stale plan refusal is surfaced)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/recipes-view.ts', 'RecipesView', recipesProps({
    detail: RECIPE_DETAIL,
    openedId: 'free-student',
    applyFailure: 'unknown or expired planId',
  }));
  assert.match(html, /unknown or expired planId/);
});
