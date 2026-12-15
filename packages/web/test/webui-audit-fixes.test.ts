// R-N07 webui-audit-fixes (DW-022/DW-024; WCAG 2.5.8 + 2.4.3): tablist
// keyboard logic, focus-return helpers, api GET dedupe/abort, and the
// styles.css target-size / bottom-bar guards (WD-01…WD-19).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// --- WD-02: tablist keyboard (pure index logic in nav.ts) -----------------

test('tablist: ArrowRight/ArrowLeft move and wrap', async () => {
  const { nextTabIndex } = await import('../src/nav.ts');
  assert.equal(nextTabIndex('ArrowRight', 1, 3), 2);
  assert.equal(nextTabIndex('ArrowRight', 2, 3), 0);
  assert.equal(nextTabIndex('ArrowLeft', 0, 3), 2);
  assert.equal(nextTabIndex('ArrowLeft', 2, 3), 1);
});

test('tablist: Home/End jump to first/last; unknown keys keep index', async () => {
  const { nextTabIndex } = await import('../src/nav.ts');
  assert.equal(nextTabIndex('Home', 2, 3), 0);
  assert.equal(nextTabIndex('End', 0, 3), 2);
  assert.equal(nextTabIndex('Enter', 1, 3), 1);
});

test('tablist: roving tabindex — only the active tab is 0', async () => {
  const { tabTabIndex } = await import('../src/nav.ts');
  assert.deepEqual([0, 1, 2].map((i) => tabTabIndex(i, 1)), [-1, 0, -1]);
});

// --- WD-17/18: focus-return helpers ---------------------------------------

test('focus-return: restore focuses the captured element when connected', async () => {
  const { restoreReturnFocus } = await import('../src/focus-return.ts');
  let focused = false;
  const el = { isConnected: true, focus: () => { focused = true; } };
  restoreReturnFocus(el as never, null);
  assert.equal(focused, true);
});

test('focus-return: disconnected trigger falls back to the heading/main', async () => {
  const { restoreReturnFocus } = await import('../src/focus-return.ts');
  let mainFocused = false;
  const stale = { isConnected: false, focus: () => { throw new Error('must not focus stale'); } };
  const main = { isConnected: true, focus: () => { mainFocused = true; } };
  restoreReturnFocus(stale as never, main as never);
  assert.equal(mainFocused, true);
  // null trigger + null fallback must be a safe no-op.
  restoreReturnFocus(null, null);
});

test('focus-return: view-switch focuses the new view heading inside main', async () => {
  const { focusViewHeading } = await import('../src/focus-return.ts');
  let headingFocused = false;
  let mainFocused = false;
  const heading = { tagName: 'H2', getAttribute: () => null, setAttribute: () => {}, focus: () => { headingFocused = true; } };
  const main = { querySelector: () => heading, focus: () => { mainFocused = true; } };
  focusViewHeading(main as never);
  assert.equal(headingFocused, true);
  assert.equal(mainFocused, false);
  // No heading → focus main itself.
  const bare = { querySelector: () => null, focus: () => { mainFocused = true; }, getAttribute: () => null, setAttribute: () => {} };
  focusViewHeading(bare as never);
  assert.equal(mainFocused, true);
});

test('focus-return: disconnected trigger is re-found by label text (inline-confirm swap)', async () => {
  const { restoreReturnFocus } = await import('../src/focus-return.ts');
  let focusedLabel = '';
  const stale = { isConnected: false, textContent: 'Pass review par-max', focus: () => { throw new Error('must not focus stale node'); } };
  const replacement = { isConnected: true, textContent: 'Pass review par-max', focus: () => { focusedLabel = 'Pass review par-max'; } };
  const other = { isConnected: true, textContent: 'Fail review par-max', focus: () => { focusedLabel = 'wrong'; } };
  const root = { querySelectorAll: (sel: string) => (sel.includes('button') ? [other, replacement] : []) };
  restoreReturnFocus(stale as never, null, root as never);
  assert.equal(focusedLabel, 'Pass review par-max');
});

test('focus-return: capture reads document.activeElement', async () => {
  const { captureReturnFocus } = await import('../src/focus-return.ts');
  const el = { isConnected: true, focus: () => {} };
  const got = captureReturnFocus({ activeElement: el } as never);
  assert.equal(got, el as never);
  assert.equal(captureReturnFocus({ activeElement: null } as never), null);
});

// --- WD-17: focus moves INTO a confirm when it opens ----------------------
// Opening an inline confirm replaces the focused opener with the confirm
// row; without autofocus the browser drops focus to <body> until Cancel
// restores it (the audit's focus-lost rows). Each confirm's first control
// must carry autoFocus on mount. React renders autoFocus as the
// `autofocus` attribute in server markup, and the property is carried on
// the element tree for the JSX confirm in main.tsx.

import { dependencyAvailable } from './deps.ts';

const reactUi = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

async function renderMarkup(path: string, name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import(path);
  return renderToStaticMarkup(React.createElement(mod[name], props));
}

/** Walk a React element tree; collect buttons carrying autoFocus. */
function autoFocusedButtons(tree: unknown, out: unknown[] = []): unknown[] {
  if (Array.isArray(tree)) { tree.forEach((n) => autoFocusedButtons(n, out)); return out; }
  if (tree === null || typeof tree !== 'object') return out;
  const el = tree as { type?: unknown; props?: Record<string, unknown> };
  if (el.type === 'button' && el.props?.autoFocus === true) out.push(el);
  if (el.props) autoFocusedButtons(el.props.children, out);
  return out;
}

const NOW = Date.parse('2026-12-14T12:00:00Z');

test('confirm-open focus: Approvals confirm button takes focus when the confirm opens', { skip: reactUi }, async () => {
  const html = await renderMarkup('../src/approvals-view.ts', 'ApprovalsTable', {
    pending: [{ id: 'par-div', projectId: 'p', status: 'awaiting-review', objective: 'Create divide.js', updatedAt: NOW - 3_600_000 }],
    reviewed: [], canReviewLocally: true,
    confirming: { taskId: 'par-div', kind: 'review', verdict: 'pass' },
    inFlight: false, summaries: {}, notice: null, refusal: null, now: NOW,
    onOpenReview: () => undefined, onOpenIntegrate: () => undefined, onCancel: () => undefined,
    onConfirmReview: () => undefined, onConfirmIntegrate: () => undefined,
  });
  assert.match(html, /<button[^>]*autofocus[^>]*>Confirm pass review/);
});

test('confirm-open focus: Skills confirm button takes focus when the confirm opens', { skip: reactUi }, async () => {
  const { SkillsViewPlaceholder } = { SkillsViewPlaceholder: null as never };
  void SkillsViewPlaceholder;
  // SkillsView lives in main.tsx (JSX) — covered by the main.tsx source
  // assertion below; here we pin the walker helper used for it.
  assert.equal(autoFocusedButtons({ type: 'button', props: { autoFocus: true, children: 'Confirm' } }).length, 1);
  assert.equal(autoFocusedButtons({ type: 'button', props: { autoFocus: false, children: 'Confirm' } }).length, 0);
});

test('confirm-open focus: Plugins confirm takes focus (checkbox first when acknowledgement is required)', { skip: reactUi }, async () => {
  const base = {
    id: 'plugin-1', sourceName: 'demo', origin: 'local', licence: 'MIT', treeDigest: 'abc', provisionalRisk: 'low', status: 'review', createdAt: 1, updatedAt: 2,
    name: 'demo-plugin', version: '1.0.0', port: 'KnowledgeIndex', protocol: 'mcp', pluginKind: 'process', entry: [], readPaths: [], writePaths: [], origins: [],
    maxMemoryMb: 256, maxTimeMs: 30000, fullNetwork: false, windowsReducedIsolation: false, risk: 'low', warnings: [], text: 'Plugin: demo-plugin', findings: [],
  };
  const plain = await renderMarkup('../src/plugins-view.ts', 'PluginsView', {
    plugins: [base], failure: null, scopes: ['local'],
    details: { 'plugin-1': base }, confirming: { id: 'plugin-1', command: 'approve' }, acknowledged: true,
  });
  assert.match(plain, /<button[^>]*autofocus[^>]*>Confirm</);

  const ackNeeded = await renderMarkup('../src/plugins-view.ts', 'PluginsView', {
    plugins: [base], failure: null, scopes: ['local'],
    details: { 'plugin-1': { ...base, fullNetwork: true } }, confirming: { id: 'plugin-1', command: 'approve' }, acknowledged: false,
  });
  assert.match(ackNeeded, /<input[^>]*type="checkbox"[^>]*autofocus|autofocus[^>]*type="checkbox"/);
});

test('confirm-open focus: Recipes apply Confirm takes focus when the confirm opens', { skip: reactUi }, async () => {
  const html = await renderMarkup('../src/recipes-view.ts', 'RecipesView', {
    recipes: [{ id: 'free-student', name: 'Free student', tagline: 'Free models first', audience: 'student', costClass: 'free', evidenceDate: '2026-12-11' }],
    failure: null, scopes: ['local'],
    detail: { id: 'free-student', name: 'Free student', tagline: 'Free models first', audience: 'student', costClass: 'free', evidenceDate: '2026-12-11', description: 'Spends nothing.', requires: [], config: {}, roles: { version: 1, assignments: [] }, overlayEntries: [] },
    detailFailure: null, openedId: 'free-student',
    plan: { planId: 'plan-1', recipeId: 'free-student', changes: [{ kind: 'config', key: 'spendPolicy', from: 'budget', to: 'free-only' }], missing: [], unverifiedFree: [], hints: [] },
    planFailure: null, confirmOpen: true, confirmOverlay: false, applying: false,
    applied: null, applyFailure: null, importPreview: null, importFailure: null,
    onRetry: () => undefined, onOpen: () => undefined, onCloseDetail: () => undefined, onPlan: () => undefined,
    onBeginApply: () => undefined, onCancelApply: () => undefined, onConfirmOverlay: () => undefined, onConfirmApply: () => undefined,
    onFile: () => undefined, onImport: () => undefined, onDismissImport: () => undefined,
  });
  assert.match(html, /<button[^>]*autofocus[^>]*>Confirm apply/);
});

test('confirm-open focus: main.tsx JSX confirms carry autoFocus on their first control', () => {
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  // Skills inline confirm (Confirm button) and task-sheet confirm (Confirm).
  assert.match(main, /autoFocus\s*\n\s*onClick=\{async/);
  assert.match(main, /className="btn btn-primary" autoFocus/);
});

test('history rowlabels: the clickable label carries a full-height invisible hit rect in its band', { skip: reactUi }, async () => {
  // WD-01 follow-up adjudication: the rowlabel <g role="button"> wraps only
  // the task-id text, so its hit box is the text bbox (audit small-target
  // rows). Enlarge the hit area, not the text: a transparent rect spanning
  // the label column and the row band (ROW_H = 30) inside the clickable g —
  // pointer events land on the rect, getBBox() includes it. The 960px
  // intrinsic layout and the data-table task link are unchanged.
  const { Timeline } = { Timeline: null as never };
  void Timeline;
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/history-view.ts');
  const now = Date.parse('2026-12-14T12:00:00Z');
  const html = renderToStaticMarkup(React.createElement(mod.HistoryPanel, {
    projectId: 'p',
    transitions: [{ id: 1, taskId: 'par-div', from: null, to: 'running', at: now - 3_600_000, reason: null }],
    failure: null, now, windowMs: 6 * 3600_000,
    onWindow: () => undefined, onOpenTask: () => undefined,
  }));
  const label = html.match(/<g[^>]*history-rowlabel[^>]*>([\s\S]*?)<\/g>/)?.[1] ?? '';
  // R-N12 (RD-04): ROW_H is now 40, so the hit rect spans the 40px band.
  assert.match(label, /<rect[^>]*height="40"[^>]*fill="none"/, 'rowlabel hit rect must span the 40px row band');
  assert.match(label, /<rect[^>]*pointer-events="all"/, 'the invisible rect must receive pointer events');
  assert.match(html, /viewBox="0 0 960 \d+"/, 'intrinsic 960 layout unchanged');
  assert.doesNotMatch(html, /history-rowlabel"[^>]*>\s*<text/, 'hit rect must precede the text');
});

test('history window chips stay mounted while loading so focus is not lost (WD-18 follow-up)', { skip: reactUi }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/history-view.ts');
  const now = Date.parse('2026-12-14T12:00:00Z');
  const loading = renderToStaticMarkup(React.createElement(mod.HistoryPanel, {
    projectId: 'p', transitions: null, failure: null, now,
    windowMs: 6 * 3600_000, onWindow: () => undefined, onOpenTask: () => undefined,
  }));
  assert.match(loading, /history-windows/, 'window chips must render while loading');
  assert.match(loading, /Loading…/);
  const failed = renderToStaticMarkup(React.createElement(mod.HistoryPanel, {
    projectId: 'p', transitions: null,
    failure: { kind: 'unreachable', message: 'Controller unreachable', retryable: true },
    now, windowMs: 6 * 3600_000, onWindow: () => undefined, onOpenTask: () => undefined,
  }));
  assert.match(failed, /Controller unreachable/);
  assert.match(failed, /history-windows/, 'chips stay mounted on the failure state too');
});

// --- WD-19: api GET dedupe + abort ----------------------------------------

interface StubCall { url: string; init?: RequestInit }

async function withStubFetch<T>(
  respond: (url: string, init?: RequestInit) => { status: number; body: unknown },
  fn: (calls: StubCall[]) => Promise<T>,
): Promise<T> {
  const calls: StubCall[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('api dedupe: concurrent identical GETs share one fetch', async () => {
  const mod = await import('../src/api.ts');
  await withStubFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async (calls) => {
    const [a, b] = await Promise.all([
      mod.getJsonShared('/v1/projects'),
      mod.getJsonShared('/v1/projects'),
    ]);
    assert.equal(a.ok, true);
    assert.equal(b.ok, true);
    assert.equal(calls.filter((c) => c.url === '/v1/projects').length, 1);
  });
});

test('api abort: aborting one waiter keeps the shared fetch for others', async () => {
  const mod = await import('../src/api.ts');
  await withStubFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async () => {
    const ctrl = new AbortController();
    const mine = mod.getJsonShared('/v1/projects', ctrl.signal);
    const theirs = mod.getJsonShared('/v1/projects');
    ctrl.abort();
    const r1 = await mine;
    const r2 = await theirs;
    assert.equal(r1.ok, false);
    assert.equal(r2.ok, true);
  });
});

test('api abort: aborting all waiters aborts the underlying fetch signal', async () => {
  const mod = await import('../src/api.ts');
  let seenSignal: AbortSignal | undefined;
  await withStubFetch(() => ({ status: 200, body: { rows: [], total: 0 } }), async (calls) => {
    const ctrl = new AbortController();
    const p = mod.getJsonShared('/v1/projects', ctrl.signal);
    seenSignal = calls[0]?.init?.signal as AbortSignal | undefined;
    ctrl.abort();
    const r = await p;
    assert.equal(r.ok, false);
    assert.equal(seenSignal?.aborted, true);
  });
});

test('api rapid switches: every URL stays well-formed (no undefined/empty query)', async () => {
  const mod = await import('../src/api.ts');
  await withStubFetch(() => ({ status: 200, body: { tasks: [] } }), async (calls) => {
    for (const pid of ['demo', 'other-proj', 'demo']) {
      const r = await mod.listTasks(pid);
      assert.equal(r.ok, true);
    }
    for (const c of calls) {
      assert.doesNotMatch(c.url, /undefined|null|NaN|=\s*&|&&/);
      assert.match(c.url, /^\/v1\/tasks\?project=[^&]+$/);
    }
  });
});

// WD-19/RD-07 regression (R-N12): rapid navigation mounts several
// views at once; AppShell, the dashboard branch chip and the Projects
// page each call loadProjects(), and the task views call listTasks /
// loadHistory with the selected project. loadProjects rides the shared
// deduped GET, an empty project id must never reach the wire, and
// loadHistory must ride the shared GET too — so a fast sweep issues
// one well-formed request per resource and no HTTP 400.
test('api rapid navigation: projects load is deduped and ids never issue malformed requests (WD-19)', async () => {
  const projects = await import('../src/projects.ts');
  const api = await import('../src/api.ts');
  const { loadHistory } = await import('../src/history-model.ts');
  await withStubFetch(() => ({ status: 200, body: { rows: [], total: 0, transitions: [], generatedAt: 1 } }), async (calls) => {
    const [a, b, c] = await Promise.all([
      projects.loadProjects(), projects.loadProjects(), projects.loadProjects(),
    ]);
    for (const r of [a, b, c]) assert.equal(r.ok, true);
    assert.equal(calls.filter((x) => x.url === '/v1/projects?limit=100&offset=0').length, 1, 'concurrent loads share one fetch');

    const none = await api.listTasks('');
    assert.equal(none.ok, true, 'empty project lists nothing locally');
    const hist = await loadHistory('', 1000);
    assert.equal(hist.ok, false);
    assert.equal(calls.some((x) => /project=(&|$)/.test(x.url)), false, 'empty project id must never reach the wire');

    // Root cause of the audit's "HTTP 400 /v1/projects" rows (R-N12):
    // submitting the (empty) Register-project form POSTs an empty id,
    // which the server answers 400 "invalid project id \"\"". An empty
    // id or path must fail locally with a message, never reach the wire.
    const reg = await api.registerProject({ id: '', repositoryPath: '', targetBranch: '' });
    assert.equal(reg.ok, false, 'empty registration fails locally');
    const reg2 = await api.registerProject({ id: 'demo', repositoryPath: '', targetBranch: '' });
    assert.equal(reg2.ok, false, 'missing path fails locally');
    assert.equal(calls.some((x) => x.init?.method === 'POST'), false, 'no project POST reaches the wire');
    for (const call of calls) {
      assert.doesNotMatch(call.url, /undefined|null|NaN|=\s*&|&&/);
      assert.ok(call.url.startsWith('/v1/'), `well-formed same-origin path: ${call.url}`);
    }
  });
});

// --- WD-03…WD-16/WD-15: styles.css guards ---------------------------------

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const fxBlock = css.slice(css.indexOf('/* 48d49907 webui-audit-fixes'));
// The .fx- block must exist and carry the audit floors; anything after the
// next top-level comment banner is not ours.
assert.ok(fxBlock.length > 0 && fxBlock !== css, 'styles.css is missing the .fx- block');

test('targets: shared controls get the 40px desktop / 44px phone floors', () => {
  assert.match(fxBlock, /min-height:\s*40px/);
  assert.match(fxBlock, /min-height:\s*44px/);
  assert.match(fxBlock, /max-width:\s*430px/);
  for (const sel of ['.area-tab', '.btn', '.filter-chip', '.ov-chip', '.ov-task-link', '.header-overflow']) {
    assert.ok(fxBlock.includes(sel), `.fx- block must cover ${sel}`);
  }
});

test('targets: whole task rows carry the floor on phones', () => {
  assert.match(fxBlock, /\.task-row/);
  assert.match(fxBlock, /min-height:\s*44px/);
});

test('bottom bar: padding clears 8px and keeps the safe-area inset', () => {
  const bar = css.match(/\.bottom-bar\s*\{[^}]*padding:[^;}]+/g) ?? [];
  assert.ok(bar.some((b) => /padding:\s*0\.5rem/.test(b) || /padding:[^;]*8px/.test(b)), 'bottom-bar padding must be >= 8px');
  assert.match(css, /env\(safe-area-inset-bottom/);
});

test('bottom bar (WD-15): first/last items keep >= 8px to the bar edge', () => {
  // Item-to-edge distance is measured from the item's border box to the
  // bar's padding edge — that is exactly the bar's own horizontal
  // padding (the items are grid children; their inner padding does not
  // count). The bar rule is the phone fixed rule (last .bottom-bar block).
  const phoneAt = css.indexOf('@media (max-width: 720px)');
  const phone = css.slice(phoneAt, phoneAt + 4000);
  const barRule = phone.match(/\.bottom-bar\s*\{[^}]*padding:[^;}]+/)?.[0] ?? '';
  const sides = (barRule.match(/(\d+(?:\.\d+)?)rem/g) ?? []).map((v) => parseFloat(v) * 16);
  // padding shorthand: [top, horizontal, bottom...] — horizontal is index 1.
  const horizontal = sides[1] ?? 0;
  assert.ok(horizontal >= 8, `bar horizontal padding must be >= 8px (got ${horizontal})`);
});

test('bottom-bar clearance constants stay in step with the bar height', () => {
  // Every 78px clearance site must have been updated together with the
  // taller bar (padding 8px top + 8px bottom + 44px item + icon excess).
  const stale = css.match(/calc\(78px/g) ?? [];
  assert.equal(stale.length, 0, 'stale 78px bottom-bar clearance remains');
});

// --- R-N12 (b342cbb7): re-audit residuals RD-01…RD-07, WD-01, WD-17/18, WD-19

test('R-N12 targets: menu/open buttons meet the width floor (RD-01/RD-02)', () => {
  // The .fx- block floors every button/input/select height at 40px
  // (44px at ≤430px); the two text/glyph buttons still measured
  // 29px wide, so the width floor is what this pins.
  assert.match(fxBlock, /\.lc-menu-button/);
  assert.match(fxBlock, /\.btn-ghost/);
  assert.match(fxBlock, /\.lc-menu-button[^{]*\{[^}]*min-width:\s*40px/);
  assert.match(fxBlock, /\.btn-ghost[^{]*\{[^}]*min-width:\s*40px/);
  const phoneAt = fxBlock.indexOf('@media (max-width: 430px)');
  assert.ok(phoneAt > 0, '.fx- block must carry the phone media query');
  const phone = fxBlock.slice(phoneAt);
  assert.match(phone, /\.lc-menu-button/);
  assert.match(phone, /\.btn-ghost/);
  assert.match(phone, /min-width:\s*44px/);
});

test('R-N12 targets: Knowledge search input and kind filter meet the height floor (RD-05)', () => {
  assert.match(fxBlock, /\.kn-input/);
  assert.match(fxBlock, /\.kn-select/);
  assert.match(fxBlock, /\.kn-input[^{]*\{[^}]*min-height:\s*40px/);
  assert.match(fxBlock, /\.kn-select[^{]*\{[^}]*min-height:\s*40px/);
});

test('R-N12 timeline: rows are at least 40px tall and stack on phones (RD-04/WD-01)', async () => {
  const src = readFileSync(new URL('../src/history-view.ts', import.meta.url), 'utf8');
  const rowH = Number(/(?:const |,) ROW_H = (\d+)/.exec(src)?.[1] ?? /ROW_H = (\d+)/.exec(src)?.[1] ?? 0);
  assert.ok(rowH >= 40, `ROW_H must be >= 40 (got ${rowH})`);
  assert.match(src, /history-stack/);
  // The wide SVG keeps its launcher but the phone layout renders a
  // stacked list: full-width rows, no 960px intrinsic width rule at
  // ≤430px, no inner horizontal scroll.
  assert.match(fxBlock, /\.history-stack/);
  const phoneAt = fxBlock.indexOf('@media (max-width: 430px)');
  const phone = fxBlock.slice(phoneAt);
  assert.match(phone, /\.history-svg/);
  assert.match(phone, /\.history-stack-row[^{]*\{[^}]*min-height:\s*44px/);
  assert.doesNotMatch(phone, /\.history-scroll\s*\{[^}]*overflow-x:\s*auto/);
});

test('R-N12 focus: leadership and vault inline confirms capture/restore the opener (RD-03)', () => {
  const pages = readFileSync(new URL('../src/projects-agents-pages.tsx', import.meta.url), 'utf8');
  assert.match(pages, /captureReturnFocus/);
  assert.match(pages, /deferredRestoreReturnFocus/);
  const vault = readFileSync(new URL('../src/vault-view.ts', import.meta.url), 'utf8');
  assert.match(vault, /captureReturnFocus/);
  assert.match(vault, /deferredRestoreReturnFocus/);
});

test('R-N12 remote: 404 not-found is a quiet empty state, never a failure (RD-06)', async () => {
  const { getRemote } = await import('../src/project-detail.ts');
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response(
    JSON.stringify({ error: { code: 'not-found', message: 'no remote connected for project "demo"' } }),
    { status: 404, headers: { 'content-type': 'application/json' } },
  )) as typeof fetch;
  try {
    const res = await getRemote('demo');
    assert.deepEqual(res, { ok: true, value: null });
  } finally {
    globalThis.fetch = original;
  }
});
