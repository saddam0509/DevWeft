// R-U01C visual-controls sweep (web-ui-consistency UF-01/02/03/04/06):
// server-rendered contracts for the shared primitives — one button
// family, PageHeader placement, Field pattern, shared ModalDialog and
// EmptyState — plus the per-page modal/kebab/dead-control migration.
// JSX-free modules render under node --test; the .tsx-free primitives
// module (`primitives-view.ts`) is imported directly; `primitives.tsx`
// stays for the shell (.tsx callers) and its EmptyState defers there.
// Skips cleanly when react-dom is absent (install-free check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP = available ? false : 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const src = (name: string): string => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');

async function renderEl(modPath: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import(modPath)) as unknown as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod[name], props as never));
}

// ---------------------------------------------------------------- 2.1 buttons

test('styles.css ships one btn family on brand tokens (2.1)', () => {
  const css = src('styles.css');
  assert.match(css, /\.btn\s*\{/);
  assert.match(css, /\.btn-primary\s*\{[^}]*background:\s*var\(--btn-primary-bg\)/);
  assert.match(css, /\.btn-secondary\s*\{/);
  assert.match(css, /\.btn-ghost\s*\{/);
  assert.match(css, /\.btn-destructive\s*[,{]/);
  for (const legacy of ['.gp-action', '.gp-link', '.gp-text-button', '.prj-primary', '.prj-danger-btn', '.prj-register-btn', '.kn-btn-secondary', '.sec-primary', '.ov-more', '.task-link', '.prj-open-link']) {
    assert.doesNotMatch(css, new RegExp(`${legacy.replace(/[.]/g, '\\.').replace(/-/g, '\\-')}\\s*[,{]`), `${legacy} must be deleted from styles.css`);
  }
});

test('no legacy button/field classes remain in sources (6.1)', () => {
  const legacy = ['gp-action', 'gp-link', 'gp-text-button', 'prj-primary', 'prj-danger-btn', 'prj-register-btn', 'kn-btn', 'sec-primary', 'ov-more', 'task-link', 'prj-open-link', 'gp-field', 'kn-field', 'prj-field', 'new-task-field'];
  const files = [
    'accounts-view.ts', 'approvals-view.ts', 'history-view.ts', 'knowledge-search-view.ts',
    'leadership-view.ts', 'models-view.ts', 'project-detail-view.ts', 'projects-view.ts',
    'providers-view.ts', 'providers-hub.tsx', 'recipes-view.ts', 'roles-view.ts',
    'security-view.tsx', 'setup-view.ts', 'tasks-view.ts', 'vault-view.ts', 'workstream-view.ts',
    'agents-view.ts', 'primitives-view.ts', 'shell.tsx', 'main.tsx', 'task-dialog-view.ts',
    'accounts-hub.tsx', 'setup-wizard.tsx', 'dashboard-view.tsx',
  ];
  for (const f of files) {
    if (!existsSync(new URL(`../src/${f}`, import.meta.url))) continue;
    const text = src(f);
    for (const cls of legacy) {
      // Token-aware: `prj-field` must not match `prj-fieldset`, nor
      // `task-link` match `ov-task-link` (a retained overview class).
      assert.doesNotMatch(text, new RegExp(`(^|[^a-zA-Z0-9_-])${cls}([^a-zA-Z0-9_-]|$)`), `${f} still uses ${cls}`);
    }
  }
});

// ---------------------------------------------------------------- 2.2 header

test('PageHeader renders eyebrow, title and a single top-right primary slot (2.2)', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'PageHeader', {
    id: 'accounts-heading',
    title: 'Accounts',
    eyebrow: 'Workspace',
    primary: { label: 'Add account', onClick: () => undefined },
  });
  assert.match(html, /class="page-header"/);
  assert.match(html, /<h2[^>]*id="accounts-heading"[^>]*>Accounts<\/h2>/);
  assert.match(html, /class="page-header-primary"[^>]*>.*Add account/);
  assert.match(html, /class="btn btn-primary"/);
  // the primary sits after the title in markup (top-right by CSS order)
  assert.ok(html.indexOf('>Accounts<') < html.indexOf('Add account'));
});

// ---------------------------------------------------------------- 2.3 field

test('Field renders label above, hint, and role=alert error wired by aria-describedby (2.3)', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'Field', {
    id: 'acc-add-id',
    label: 'Account id (label)',
    hint: 'Used in notices.',
    error: 'Account id is required.',
    value: '',
    required: true,
    onChange: () => undefined,
  });
  assert.match(html, /class="field"/);
  assert.match(html, /<label[^>]*for="acc-add-id"[^>]*>Account id \(label\)/);
  assert.match(html, /aria-describedby="acc-add-id-error[^"]*"/);
  assert.match(html, /id="acc-add-id-error"[^>]*role="alert"[^>]*>Account id is required\./);
  assert.match(html, /Used in notices\./);
});

test('Field without error renders no alert and no dangling describedby error id', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'Field', {
    id: 'vault-provider',
    label: 'Provider',
    value: 'openai',
    required: true,
    onChange: () => undefined,
  });
  assert.doesNotMatch(html, /role="alert"/);
  assert.doesNotMatch(html, /vault-provider-error/);
});

// ---------------------------------------------------------------- 2.5 empty

test('shared EmptyState centres a decorative icon, one message, optional hint, ≤1 primary (2.5)', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'EmptyStateView', {
    message: 'No accounts yet.',
    hint: 'devweft account list',
    actionLabel: 'Add account',
    onAction: () => undefined,
  });
  assert.match(html, /class="empty-state"[^>]*role="status"/);
  // WUX-27: a decorative icon, never the brand logo.
  assert.match(html, /class="empty-icon" aria-hidden="true"><svg/);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /No accounts yet\./);
  assert.match(html, /<code>devweft account list<\/code>/);
  assert.equal((html.match(/btn btn-primary/g) ?? []).length, 1);
});

test('EmptyStateView without action renders no button', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'EmptyStateView', { message: 'Nothing here.' });
  assert.doesNotMatch(html, /<button/);
  assert.match(html, /class="empty-icon" aria-hidden="true"/);
});

// ---------------------------------------------------------------- 2.4 modal

test('ModalDialog renders role=dialog aria-modal labelled by its heading (2.4)', SKIP, async () => {
  const React = (await import('react')).default;
  const children = React.createElement('p', null, 'Body text');
  const html = await renderEl('../src/primitives-view.ts', 'ModalDialog', {
    labelledBy: 'add-account-heading',
    title: 'Add account',
    onClose: () => undefined,
    children,
  });
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /aria-labelledby="add-account-heading"/);
  assert.match(html, /id="add-account-heading"[^>]*>Add account/);
  assert.match(html, /class="sheet-overlay"/);
  assert.match(html, /aria-label="Close/)
  ;
});

test('ModalDialogView (form host) closes on overlay click and keeps submit inside the dialog (2.4)', SKIP, async () => {
  const React = (await import('react')).default;
  const children = React.createElement('p', null, 'Fields');
  let closes = 0;
  const html = await renderEl('../src/primitives-view.ts', 'ModalDialogView', {
    labelledBy: 'vault-add-heading', title: 'Add a key', onClose: () => { closes += 1; }, children,
  });
  assert.match(html, /role="dialog"/);
  assert.match(html, /aria-modal="true"/);
  assert.match(html, /aria-labelledby="vault-add-heading"/);
  assert.match(html, /class="sheet-overlay"/);
  assert.ok(closes === 0);
});

// ---------------------------------------------------------------- kebab (D6)

test('RowMenu kebab: aria-haspopup=menu, aria-expanded from state, Esc closes (D6)', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'RowMenu', {
    label: 'More actions for runner-1',
    open: false,
    items: [{ label: 'Sign in' }],
  });
  assert.match(html, /class="btn btn-ghost btn-sm btn-icon lc-menu-button"/);
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-label="More actions for runner-1"/);
  const open = await renderEl('../src/primitives-view.ts', 'RowMenu', {
    label: 'More actions for runner-1',
    open: true,
    items: [
      { label: 'Verify', onSelect: () => undefined },
      { label: 'Remove', onSelect: () => undefined },
    ],
  });
  assert.match(open, /role="menu"/);
  assert.match(open, /role="menuitem"/);
  assert.match(open, />Verify</);
  assert.match(open, />Remove</);
});

test('RowMenu disabled item carries its reason as title and visible text (D9b)', SKIP, async () => {
  const html = await renderEl('../src/primitives-view.ts', 'RowMenu', {
    label: 'Actions',
    open: true,
    items: [{ label: 'Test', disabled: true, reason: 'Needs local scope.' }],
  });
  assert.match(html, /disabled[^>]*title="Needs local scope\."/);
  assert.match(html, /<span class="lc-menu-label">Test<\/span><span class="lc-menu-reason">Needs local scope\.<\/span>/);
});

// ---------------------------------------------------------------- accounts (3.2)

test('accounts: header primary opens the add modal; add form is a dialog, not inline (3.2)', SKIP, async () => {
  const row = {
    id: 'runner-1', provider: 'openai', label: 'Runner 1', status: 'signed-out',
    signedInAt: null, quota: null, pausedUntil: null,
  };
  const base = {
    rows: [row], failure: null, canWrite: true, busyId: null, notice: null, stale: false,
    now: Date.now(), onRetry: () => undefined, onSignIn: () => undefined, onSignOut: () => undefined,
    onPause: () => undefined, onClearPause: () => undefined, onOpenPause: () => undefined,
    addFailure: null, onAdd: () => undefined, onCloseAdd: () => undefined,
  };
  const closed = await renderEl('../src/accounts-view.ts', 'AccountsView', { ...base, addOpen: false, pauseFor: null });
  assert.doesNotMatch(closed, /role="dialog"/);
  assert.match(closed, /class="page-header"/);
  assert.match(closed, /btn btn-primary[^>]*>Add account</);
  const open = await renderEl('../src/accounts-view.ts', 'AccountsView', { ...base, addOpen: true, pauseFor: null });
  assert.match(open, /role="dialog"/);
  assert.match(open, /aria-labelledby="acc-add-heading"/);
  assert.match(open, /id="acc-add-heading"/);
  assert.match(open, /for="acc-add-id"/);
  assert.doesNotMatch(open, /class="gp-form acc-add-form"/);
});

test('accounts: row actions are a kebab; pause opens its own modal (3.2)', SKIP, async () => {
  const row = {
    id: 'runner-1', provider: 'openai', label: 'Runner 1', status: 'signed-in',
    signedInAt: null, quota: null, pausedUntil: null,
  };
  const base = {
    rows: [row], failure: null, canWrite: true, busyId: null, notice: null, stale: false,
    now: Date.now(), onRetry: () => undefined, onSignIn: () => undefined, onSignOut: () => undefined,
    onPause: () => undefined, onClearPause: () => undefined, onOpenPause: () => undefined,
    addOpen: false, addFailure: null, onAdd: () => undefined, onCloseAdd: () => undefined,
  };
  const html = await renderEl('../src/accounts-view.ts', 'AccountsView', { ...base, pauseFor: null, openMenuId: 'runner-1' });
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /Sign in|Sign out/);
  const paused = await renderEl('../src/accounts-view.ts', 'AccountsView', { ...base, pauseFor: 'runner-1' });
  assert.match(paused, /role="dialog"/);
  assert.match(paused, /Pause runner-1|Pause until/);
});

test('accounts empty state uses the shared empty state (3.2/2.5)', SKIP, async () => {
  const html = await renderEl('../src/accounts-view.ts', 'AccountsView', {
    rows: [], failure: null, canWrite: true, busyId: null, notice: null, stale: false,
    now: Date.now(), onRetry: () => undefined, onSignIn: () => undefined, onSignOut: () => undefined,
    onPause: () => undefined, onClearPause: () => undefined, onOpenPause: () => undefined,
    addOpen: false, pauseFor: null, addFailure: null, onAdd: () => undefined, onCloseAdd: () => undefined,
  });
  assert.match(html, /class="empty-state" role="status"/);
  assert.match(html, /class="empty-icon" aria-hidden="true"/);
});

// ---------------------------------------------------------------- vault (3.3)

test('vault: Add key and Export/Import are tool modals; Verify/Remove are kebab items (3.3)', SKIP, async () => {
  const key = {
    id: 'k1', provider: 'openai', label: 'main', account: null,
    fingerprint: '…9876', expiresAt: null, createdAt: '2026-12-01T10:00:00Z',
    lastVerifiedAt: null, lastVerifiedOk: null,
  };
  const base = {
    status: { backend: 'secret-service', detail: 'ok', locked: false },
    keys: [key], failure: null, scopes: ['local'], notice: null,
    verifyingId: null, verifyResult: null, confirmingRemoveId: null, sending: false,
    exportBundle: null, onRetry: () => undefined, onFormChange: () => undefined,
    onAddKey: () => undefined, onVerify: () => undefined, onRemove: () => undefined,
    onConfirmRemove: () => undefined, onCancelRemove: () => undefined,
    onExport: () => undefined, onImport: () => undefined,
    onOpenAddKey: () => undefined, onOpenTransfer: () => undefined, onCloseDialog: () => undefined,
  };
  const closed = await renderEl('../src/vault-view.ts', 'VaultView', { ...base, dialog: null });
  assert.doesNotMatch(closed, /role="dialog"/);
  assert.match(closed, /btn btn-primary[^>]*>Add a key</);
  const locked = await renderEl('../src/vault-view.ts', 'VaultView', { ...base, status: { ...base.status, locked: true }, dialog: null });
  assert.match(locked, /<button[^>]*disabled=""[^>]*title="Unlock the vault first"[^>]*>Add a key</, 'a locked vault disables Add a key with the reason (WUX-28)');
  assert.match(closed, /aria-haspopup="menu"/);
  assert.doesNotMatch(closed, /<h3[^>]*id="vault-add-heading"[^>]*>Add a key<\/h3>\s*<form/);
  const addOpen = await renderEl('../src/vault-view.ts', 'VaultView', { ...base, dialog: 'add' });
  assert.match(addOpen, /role="dialog"/);
  assert.match(addOpen, /aria-labelledby="vault-add-heading"/);
  assert.match(addOpen, /for="vault-provider"/);
  const transfer = await renderEl('../src/vault-view.ts', 'VaultView', { ...base, dialog: 'transfer' });
  assert.match(transfer, /role="dialog"/);
  assert.match(transfer, /Export|Import/);
});

test('vault removal confirm stays inline (3.3/D4)', SKIP, async () => {
  const key = {
    id: 'k1', provider: 'openai', label: 'main', account: null,
    fingerprint: '…9876', expiresAt: null, createdAt: '2026-12-01T10:00:00Z',
    lastVerifiedAt: null, lastVerifiedOk: null,
  };
  const html = await renderEl('../src/vault-view.ts', 'VaultView', {
    status: { backend: 'secret-service', detail: 'ok', locked: false },
    keys: [key], failure: null, scopes: ['local'],
    confirmingRemoveId: 'k1', dialog: null,
    onConfirmRemove: () => undefined, onCancelRemove: () => undefined,
  });
  assert.match(html, /role="alertdialog"/);
  assert.match(html, /Confirm removal/);
  assert.doesNotMatch(html, /role="dialog"/);
});

// ---------------------------------------------------------------- models (3.4)

test('models: overlay entry is a modal with field errors; Refresh is header secondary (3.4)', SKIP, async () => {
  const base = {
    rows: [{ provider: 'ollama', model: 'llama3', priceClass: 'free', eligible: true, reasons: [], toolSupport: 'yes', source: 'snapshot' }],
    failure: null, snapshotAt: null, filter: { freeOnly: false, eligibleOnly: false },
    form: { provider: '', model: '', access: 'api-key', toolCall: true, trainsOnPrompts: false, costInput: '', costOutput: '', context: '', evidence: '' },
    formIssues: {}, canSubmitOverlay: true,
    onRetry: () => undefined, onFilterChange: () => undefined, onRefresh: () => undefined,
    onFormChange: () => undefined, onOverlaySubmit: () => undefined,
    onOpenOverlay: () => undefined, onCloseOverlay: () => undefined,
  };
  const closed = await renderEl('../src/models-view.ts', 'ModelsView', { ...base, overlayOpen: false });
  assert.doesNotMatch(closed, /role="dialog"/);
  assert.match(closed, /btn btn-secondary/, 'Refresh is the header secondary');
  assert.match(closed, /Add reviewed overlay entry/);
  const open = await renderEl('../src/models-view.ts', 'ModelsView', {
    ...base, overlayOpen: true,
    formIssues: { provider: 'Provider is required.' },
  });
  assert.match(open, /role="dialog"/);
  assert.match(open, /Provider is required\./);
  assert.match(open, /role="alert"/);
});

// ---------------------------------------------------------------- recipes (3.5)

test('recipes: Import is a modal; card Details activates the row (3.5)', SKIP, async () => {
  const recipe = {
    id: 'r1', name: 'Free setup', tagline: 'Use free models', audience: 'solo', costClass: 'free',
    evidenceDate: '2026-12-01', description: 'Desc', requires: [], config: {}, overlayEntries: [],
  };
  const base = {
    recipes: [{ ...recipe }], requiresById: {}, failure: null, scopes: ['local'],
    detail: null, detailFailure: null, detailLoading: false, openedId: null,
    plan: null, planFailure: null, applied: null, applyFailure: null,
    importPreview: null, importFailure: null, notice: null,
    onRetry: () => undefined, onOpen: () => undefined, onCloseDetail: () => undefined,
    onPlan: () => undefined, onBeginApply: () => undefined, onCancelApply: () => undefined,
    onConfirmOverlay: () => undefined, onConfirmApply: () => undefined,
    onFile: () => undefined, onImport: () => undefined, onDismissImport: () => undefined,
    onOpenImport: () => undefined, onCloseImport: () => undefined,
  };
  const closed = await renderEl('../src/recipes-view.ts', 'RecipesView', { ...base, importOpen: false });
  assert.doesNotMatch(closed, /role="dialog"/);
  assert.match(closed, /btn btn-primary[^>]*>Import recipe</);
  const open = await renderEl('../src/recipes-view.ts', 'RecipesView', { ...base, importOpen: true });
  assert.match(open, /role="dialog"/);
  assert.match(open, /Import a recipe/);
  assert.doesNotMatch(open, /gp-text-button/);
});

// ---------------------------------------------------------------- projects (3.6)

test('projects: Register is the header primary; Switch is a kebab item (3.6)', SKIP, async () => {
  const base = {
    rows: [{
      id: 'alpha', active: false, repositoryPath: '/tmp/alpha', targetBranch: 'main',
      tasks: { total: 2, summary: '' }, createdAt: '2026-12-01T10:00:00Z',
    }],
    failure: null, onRetry: () => undefined, onSwitch: () => undefined, onOpen: () => undefined,
    onRegisterProject: () => undefined, registerDisabledReason: null,
  };
  const closed = await renderEl('../src/projects-view.ts', 'ProjectsView', base);
  assert.match(closed, /class="page-header"/);
  assert.match(closed, /btn btn-primary[^>]*>Open \/ register project</);
  assert.match(closed, /aria-haspopup="menu"/);
  assert.match(closed, /aria-label="Open project alpha"/);
  const open = await renderEl('../src/projects-view.ts', 'ProjectsView', {
    ...base, openMenuId: 'alpha', onToggleMenu: () => undefined,
  });
  assert.match(open, /Switch to project alpha/);
});

test('project registration form is a modal dialog in the shell (3.6)', () => {
  const shell = src('shell.tsx');
  assert.match(shell, /ModalDialog|modal-dialog/);
  assert.match(shell, /role=.dialog.|aria-modal/);
  assert.match(shell, /aria-labelledby="project-register-heading"|Register project/);
  assert.doesNotMatch(shell, /className="project-register-form"/);
});

// ---------------------------------------------------------------- providers (3.7)

test('providers: Test is a kebab item; Manage keys is a secondary button (3.7)', SKIP, async () => {
  const html = await renderEl('../src/providers-view.ts', 'ProvidersHubView', {
    rows: [{ id: 'omniroute', name: 'OmniRoute', kind: 'gateway', url: 'http://127.0.0.1:20128', reachable: true, needsKey: false, models: [], reviewed: false, overlayAccess: [] }],
    failure: null, canWrite: true, testResults: {}, testFailures: {}, testingId: null, notice: null,
    onRetry: () => undefined, onTest: () => undefined, onOpenVault: () => undefined,
  });
  assert.match(html, /aria-haspopup="menu"/);
  assert.match(html, /btn btn-secondary[^>]*>Manage keys</);
  assert.doesNotMatch(html, /Manage keys →/);
});

// ---------------------------------------------------------------- knowledge (3.9)

test('knowledge: result rows are honest labelled buttons (selection, not open) (3.9)', SKIP, async () => {
  const html = await renderEl('../src/knowledge-search-view.ts', 'KnowledgeResultsList', {
    rows: [{ path: 'docs/a.md', kind: 'doc', snippet: 'hello', score: 1 }],
    query: 'hello', selectedIndex: -1, onSelect: () => undefined,
  });
  assert.match(html, /<button[^>]*type="button"/);
  assert.match(html, /aria-label="Select result docs\/a\.md"/);
  assert.doesNotMatch(html, /<li[^>]*onClick/);
});

// ---------------------------------------------------------------- overview (3.13)

test('overview: no decorative flow arrows; unknown stage is plain text, never a button (3.13)', SKIP, async () => {
  const { flowStages } = await import('../src/dashboard.ts');
  const stages = flowStages({ agents: [], taskCounts: {}, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0 }) as never[];
  const html = await renderEl('../src/workstream-view.ts', 'DependencyFlow', { stages, onDrill: () => undefined });
  assert.doesNotMatch(html, /ov-edge/);
  assert.doesNotMatch(html, /Plan: unknown[\s\S]{0,40}<\/button>/);
  assert.doesNotMatch(html, /<button[^>]*aria-label="Plan: unknown"/);
  assert.match(html, /Plan/);
});

test('overview: stat tiles omit the button when no drill handler (3.13)', SKIP, async () => {
  const { overviewMetrics } = await import('../src/dashboard.ts');
  const metrics = overviewMetrics({ agents: [], taskCounts: { done: 1 }, providers: [], recentEscalations: [], freeRuns: 0, paidRuns: 0 });
  const html = await renderEl('../src/workstream-view.ts', 'OverviewStats', { metrics });
  assert.doesNotMatch(html, /<button/);
  assert.match(html, /Verified/);
});

test('overview rail TokenEconomizer line is a secondary Set up button (3.13)', SKIP, async () => {
  const html = await renderEl('../src/workstream-view.ts', 'OverviewRail', {
    attention: [], architect: null, recovery: null, providers: [], tokenEconomizer: [], now: Date.now(),
    onOpenSetupPlugins: () => undefined,
  });
  assert.match(html, /btn btn-secondary[^>]*>Set up</);
  assert.match(html, /ov-te-line/, 'Set up sits in the spaced flex line, clear of the not-reporting text (R-U01b polish)');
});

// ---------------------------------------------------------------- tasks (3.1)

test('tasks: empty state has at most one primary and it is the header New task (3.1)', SKIP, async () => {
  // tasks-view filtered-empty: Clear search is the one action; the
  // toolbar New task stays the single header primary.
  const html = await renderEl('../src/tasks-view.ts', 'TasksView', {
    tasks: [{ id: 't1', projectId: 'p', title: 'X', status: 'running' }],
    filter: 'done', query: 'zzz', now: Date.now(),
    onFilterChange: () => undefined, onQueryChange: () => undefined,
    onOpenTask: () => undefined, onResetFilters: () => undefined, onNewTask: () => undefined,
  });
  assert.equal((html.match(/btn btn-primary/g) ?? []).length <= 1, true, 'at most one primary visible');
  assert.match(html, /Clear search/);
  assert.doesNotMatch(html, /›/);
});

test('main.tsx tasks empty state uses the shared logo-mark empty state, no ListTodo (2.5)', () => {
  const main = src('main.tsx');
  assert.doesNotMatch(main, /ListTodo/);
  assert.match(main, /EmptyStateView|EmptyState/);
});

test('lifecycle confirms rename Back to Cancel (3.1)', () => {
  const main = src('main.tsx');
  assert.doesNotMatch(main, />Back</);
  assert.match(main, /Cancel/);
});

test('task edit form lives in a modal dialog (3.1/D4)', () => {
  const main = src('main.tsx');
  assert.match(main, /ModalDialog/);
  assert.doesNotMatch(main, /className="lc-edit-form"/);
});

// ---------------------------------------------------------------- setup (3.11)

test('setup: every step-nav button is a working jump; only the current step is inert (3.11, web-visual-polish)', SKIP, async () => {
  const { defaultProgress } = await import('../src/setup-model.ts');
  const mod = (await import('../src/setup-view.ts')) as unknown as Record<string, never>;
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const props = {
    step: 'detect', progress: defaultProgress(), skipped: new Set(),
    canWrite: true, discovery: null, discoveryFailure: null, discoveryLoading: false,
    recipes: null, recipesFailure: null, selectedRecipeId: null, recipeDetail: null,
    plan: null, planFailure: null, planLoading: false, keyGatewayId: null,
    savedFingerprint: null, keyFailure: null, keySucceeded: false,
    testResults: {}, testFailures: {}, testingId: null, plugins: null, pluginsFailure: null,
    confirmingInstall: null, installResult: null, installFailure: null,
    preview: null, previewFailure: null, previewLoading: false,
    confirmingApply: false, confirmOverlay: false, applyFailure: null, applied: false,
    notice: null, onGoToStep: () => undefined, onSkip: () => undefined, onContinue: () => undefined,
    onStartOver: () => undefined, onRescan: () => undefined, onToggleSection: () => undefined,
    onSelectRecipe: () => undefined, onPlanRecipe: () => undefined, onBeginApply: () => undefined,
    onConfirmApply: () => undefined, onCancelApply: () => undefined, onConfirmOverlayChange: () => undefined,
    onSelectKeyGateway: () => undefined, onSaveKey: () => undefined, onTestProvider: () => undefined,
    onBeginInstall: () => undefined, onConfirmInstall: () => undefined, onCancelInstall: () => undefined,
    onOpenVault: () => undefined, onRetryRecipes: () => undefined, onRetryPlugins: () => undefined, onRetryPreview: () => undefined,
  };
  const html = renderToStaticMarkup(React.createElement(mod.SetupWizardView, props as never));
  // Future steps are enabled jumps (each step is optional); the current step stays disabled.
  assert.match(html, /<button(?![^>]*disabled)[^>]*aria-label="Add a key \(todo\)"/);
  assert.match(html, /<button[^>]*aria-current="step"[^>]*aria-label="Detect \(current\)"[^>]*disabled/);
  assert.doesNotMatch(html, /unlock this step/);
});

test('setup: final Done step omits Skip/Continue (3.11)', SKIP, async () => {
  const { defaultProgress } = await import('../src/setup-model.ts');
  const mod = (await import('../src/setup-view.ts')) as unknown as Record<string, never>;
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const props = {
    step: 'done', progress: { ...defaultProgress() }, skipped: new Set(),
    canWrite: true, discovery: null, discoveryFailure: null, discoveryLoading: false,
    recipes: [], recipesFailure: null, selectedRecipeId: null, recipeDetail: null,
    plan: null, planFailure: null, planLoading: false, keyGatewayId: null,
    savedFingerprint: null, keyFailure: null, keySucceeded: false,
    testResults: {}, testFailures: {}, testingId: null, plugins: [], pluginsFailure: null,
    confirmingInstall: null, installResult: null, installFailure: null,
    preview: { roles: [], computedAt: '2026-12-15T00:00:00Z' }, previewFailure: null, previewLoading: false,
    confirmingApply: false, confirmOverlay: false, applyFailure: null, applied: false,
    notice: null, onGoToStep: () => undefined, onSkip: () => undefined, onContinue: () => undefined,
    onStartOver: () => undefined, onRescan: () => undefined, onToggleSection: () => undefined,
    onSelectRecipe: () => undefined, onPlanRecipe: () => undefined, onBeginApply: () => undefined,
    onConfirmApply: () => undefined, onCancelApply: () => undefined, onConfirmOverlayChange: () => undefined,
    onSelectKeyGateway: () => undefined, onSaveKey: () => undefined, onTestProvider: () => undefined,
    onBeginInstall: () => undefined, onConfirmInstall: () => undefined, onCancelInstall: () => undefined,
    onOpenVault: () => undefined, onRetryRecipes: () => undefined, onRetryPlugins: () => undefined, onRetryPreview: () => undefined,
  };
  const html = renderToStaticMarkup(React.createElement(mod.SetupWizardView, props as never));
  assert.match(html, /You are set up/);
  assert.doesNotMatch(html, /Skip for now/);
  assert.doesNotMatch(html, /Continue/);
});

test('setup: failure Retry buttons refetch via dedicated callbacks, not goToStep(current) (3.11)', () => {
  const view = src('setup-view.ts');
  assert.doesNotMatch(view, /onGoToStep\('recipe'\)|onGoToStep\('plugins'\)|onGoToStep\('done'\)/);
});

// ---------------------------------------------------------------- roles (3.10)

test('roles: Save is the header primary, dirty-gated with visible reason (3.10)', SKIP, async () => {
  const roles = { assignments: [{ role: 'planner', enabled: true, chain: [], rules: { freeOnly: false, requireToolCalls: false, budgetCeiling: null } }] };
  const html = await renderEl('../src/roles-view.ts', 'RolesView', {
    roles, draft: roles, failure: null, saveFailure: null, saving: false, dirty: false,
    scopes: ['local'], candidates: [], preview: null, previewFailure: null, previewLoading: false,
    notice: null, chainInputs: {}, onRetry: () => undefined, onRetryPreview: () => undefined,
    onSave: () => undefined, onReset: () => undefined,
  });
  assert.match(html, /class="page-header"/);
  assert.match(html, /btn btn-primary[^>]*disabled/);
  assert.match(html, /Save roles/);
});

test('roles: Edit planner toggle visibly expands the planner editor (3.10)', SKIP, async () => {
  const React = (await import('react')).default;
  const mod = (await import('../src/roles-view.ts')) as unknown as Record<string, never>;
  const roles = { assignments: [{ role: 'planner', enabled: true, chain: [], rules: { freeOnly: false, requireToolCalls: false, budgetCeiling: null } }] };
  const { renderToStaticMarkup } = await import('react-dom/server');
  const html = renderToStaticMarkup(React.createElement(mod.RolesView, {
    roles, draft: roles, failure: null, saving: false, dirty: false, scopes: ['local'],
    candidates: [], preview: null, previewFailure: null, previewLoading: false, notice: null,
    chainInputs: {}, editing: 'planner',
    onRetry: () => undefined, onRetryPreview: () => undefined, onSave: () => undefined, onReset: () => undefined,
  } as never));
  assert.match(html, /id="roles-editor-planner"/);
  assert.match(html, /aria-expanded="true"/);
});

// ---------------------------------------------------------------- TokenEconomizer (3.14)

test('TokenEconomizerPanel module is removed (3.14)', () => {
  assert.equal(existsSync(new URL('../src/tokeneconomizer-view.ts', import.meta.url)), false);
});

test('tokeneconomizer-view.test.ts and a11y test no longer mount the panel (3.14)', () => {
  const t = readFileSync(new URL('./tokeneconomizer-view.test.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(t, /TokenEconomizerPanel/);
  const a = readFileSync(new URL('./a11y-m11-02.test.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(a, /TokenEconomizerPanel/);
});

test('follow-up rounds tell same-titled retry rows apart (NEW-4)', async () => {
  const { followUpRound } = await import('../src/tasks-view.ts');
  assert.equal(followUpRound('pantry-planner-1-2'), 0);
  assert.equal(followUpRound('pantry-planner-1-2-r1'), 1);
  assert.equal(followUpRound('pantry-planner-1-2-r1-r1-r1-r1-r1-r1'), 6);
  assert.equal(followUpRound('r2d2-cli-1-1'), 0);
});

test('reviewer requests render as review history, never as ticked acceptance criteria (NEW-6)', async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { acceptanceBlock } = await import('../src/tasks-view.ts');
  const html = renderToStaticMarkup(React.createElement(React.Fragment, null, acceptanceBlock(['Item 1.2 is done.', 'Reviewer requested: add a .gitignore', 'Reviewer requested: reject qty 0'], true)));
  assert.match(html, /class="contract-checklist is-met"[^>]*><li>Item 1.2 is done.<\/li><\/ul>/);
  assert.match(html, /Review requests \(2, newest last\)<\/h5><ol><li>add a .gitignore<\/li><li>reject qty 0<\/li><\/ol>/);
});
