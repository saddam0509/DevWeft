// Every shell section is live (M12 #104, DW-003/DW-024; ADR-019/041):
// the wave-9 coming-next placeholder path (SECTION_FIXTURES +
// PlaceholderView) is retired, so every SectionId in SECTION_IDS is
// in LIVE_SECTION_IDS, main.tsx mounts each live container with no
// placeholder fall-through and no coming-next copy anywhere under
// packages/web/src, and the .tsx-free pure views behind the formerly
// placeholder sections still server-render their live containers.
// main.tsx cannot be imported under node --test (.tsx), so its
// wiring is pinned at source level — the pattern used by
// evidence-panel.test.ts and review-workflow.test.ts. Dashboard
// route-level fixtures ("fixture-banner") are seam degradation on
// 404/501 for GET /v1/dashboard (dashboard.test.ts), not a section
// placeholder, and are untouched by this change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dependencyAvailable } from './deps.ts';
import {
  AREAS,
  LIVE_SECTION_IDS,
  PLACEHOLDER_SECTION_IDS,
  SECTION_IDS,
  isLiveSection,
} from '../src/sections.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, '..', 'src');

function srcText(name: string): string {
  return readFileSync(join(srcDir, name), 'utf8');
}

// The exact placeholder strings retired by this change. Kept in one
// place so the comment phrase "coming-next" elsewhere in prose does
// not trip the scan — only the shipped UI copy does.
const COMING_NEXT_COPY = [
  /Coming next in wave 9/,
  /coming-next placeholder/,
  /Sections without a backend/,
  /\.coming-next\b/,
  /PlaceholderView/,
  /sectionFixture/,
  /SECTION_FIXTURES/,
];

test('every SectionId is live except the declared SessionTerminal boundary (ADR-044)', async () => {
  const { PLACEHOLDER_SECTION_IDS } = await import('../src/sections.ts');
  // web-premium-shell: `sessions` is the one sanctioned boundary — an
  // explicit "not available yet" state until /v1/sessions lands.
  assert.deepEqual([...PLACEHOLDER_SECTION_IDS], ['sessions']);
  assert.deepEqual([...LIVE_SECTION_IDS, ...PLACEHOLDER_SECTION_IDS].sort(), [...SECTION_IDS].sort());
  for (const id of LIVE_SECTION_IDS) {
    assert.equal(isLiveSection(id), true, `${id} must be live`);
    assert.ok(LIVE_SECTION_IDS.includes(id), `${id} missing from LIVE_SECTION_IDS`);
  }
});

// R-H16 (DESIGN §06 areas, supersedes the R-H01 groups; Learn is the
// ninth area per ADR-041 amendment 1): the nine areas partition
// SECTION_IDS exactly once, so every route stays reachable; the
// phone bar shows the first four areas.
// web-premium-shell (WEB-UX-REVIEW §IA): Project / Workspace / System
// groups; the areas still partition SECTION_IDS exactly once.
test('areas partition SECTION_IDS exactly once (web-premium-shell IA)', async () => {
  const s = await import('../src/sections.ts');
  const all = AREAS.flatMap((a) => [...a.sections]);
  assert.deepEqual([...all].sort(), [...SECTION_IDS].sort());
  assert.equal(new Set(all).size, SECTION_IDS.length);
  assert.deepEqual([...s.BOTTOM_BAR_PRIMARY], ['overview', 'tasks', 'reviews', 'agents']);
  assert.equal(SECTION_IDS.length, 25);
  assert.deepEqual(AREAS.find((a) => a.id === 'learn')!.sections, ['learn']);
  assert.deepEqual(AREAS.find((a) => a.id === 'setup')!.sections, ['setup']);
  assert.deepEqual(AREAS.find((a) => a.id === 'settings')!.sections, [
    'settings', 'security', 'device', 'local', 'integrations', 'about',
  ]);
  assert.deepEqual(AREAS.find((a) => a.id === 'agents')!.sections, ['agents', 'roles', 'sessions']);
});

test('the section-fixture module is deleted, not emptied', () => {
  assert.equal(existsSync(join(srcDir, 'fixtures.ts')), false);
});

test('no shipped source under packages/web/src carries coming-next copy', () => {
  const offenders: string[] = [];
  for (const name of readdirSync(srcDir)) {
    if (!/\.(ts|tsx|css)$/.test(name)) continue;
    const text = srcText(name);
    for (const pattern of COMING_NEXT_COPY) {
      if (pattern.test(text)) offenders.push(`${name}: ${pattern.source}`);
    }
  }
  assert.deepEqual(offenders, []);
});

test('main.tsx mounts every live container and has no placeholder branch', () => {
  const main = srcText('main.tsx');
  assert.doesNotMatch(main, /PlaceholderView/);
  assert.doesNotMatch(main, /sectionFixture/);
  assert.doesNotMatch(main, /isLiveSection/);
  assert.doesNotMatch(main, /Coming next/);
  // Each live section still mounts its container (smoke wiring).
  for (const section of ['providers', 'roles', 'recipes', 'vault', 'settings', 'security', 'device', 'local', 'setup', 'projects', 'agents', 'learn']) {
    assert.match(main, new RegExp(`section === '${section}'`), `main.tsx must route '${section}'`);
  }
  assert.match(main, /<SettingsView/);
  assert.match(main, /<SecurityView/);
  assert.match(main, /<DeviceView/);
  assert.match(main, /<LocalModelsView/);
  assert.match(main, /<ProvidersHub/);
  assert.match(main, /<RolesContainer/);
  assert.match(main, /<RecipesContainer/);
  assert.match(main, /<VaultContainer/);
  assert.match(main, /<SetupWizard/);
  assert.match(main, /<ProjectsPage/);
  assert.match(main, /<AgentsPage/);
});

test('palette tip no longer claims a coming-next placeholder', () => {
  const palette = srcText('palette-view.tsx');
  assert.doesNotMatch(palette, /coming-next/);
  assert.doesNotMatch(palette, /without a backend/i);
  assert.match(palette, /Every section is live/);
});

async function render(modPath: string, exportName: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import(modPath);
  return renderToStaticMarkup(React.createElement((mod as Record<string, never>)[exportName] as never, props));
}

test('providers view renders its live container, never coming-next copy', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/providers-view.ts', 'ProvidersHubView', {
    rows: [],
    failure: null,
    canWrite: true,
    testResults: {},
    testFailures: {},
    testingId: null,
    notice: null,
    onRetry: () => undefined,
    onTest: () => undefined,
    onOpenVault: () => undefined,
  });
  assert.match(html, /Providers/);
  assert.match(html, /Manage keys/);
  assert.doesNotMatch(html, /Coming next|coming-next/i);
});

test('roles view renders its live container, never coming-next copy', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/roles-view.ts', 'RolesView', {
    roles: { version: 1, assignments: [] },
    draft: { version: 1, assignments: [] },
    failure: null,
    scopes: ['local'],
    candidates: [],
    preview: null,
    previewFailure: null,
    chainInputs: {},
  });
  assert.match(html, /Roles/);
  assert.doesNotMatch(html, /Coming next|coming-next/i);
});

test('recipes view renders its live container, never coming-next copy', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/recipes-view.ts', 'RecipesView', {
    recipes: [],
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
  });
  assert.match(html, /Recipes|No recipes loaded yet/);
  assert.doesNotMatch(html, /Coming next|coming-next/i);
});

test('vault view renders its live container, never coming-next copy', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/vault-view.ts', 'VaultView', {
    status: { backend: 'secret-service', detail: 'libsecret available', locked: false },
    keys: [],
    failure: null,
    scopes: ['local'],
  });
  assert.match(html, /No keys in the vault yet/);
  assert.doesNotMatch(html, /Coming next|coming-next/i);
});

// SettingsView lives in settings-view.tsx, which node --test cannot
// import (ERR_UNKNOWN_FILE_EXTENSION .tsx — the documented design
// limit, see evidence-panel.test.ts). Pin its live mount and its
// explicit unavailable states at source level instead; the model
// behaviour behind them is covered by settings.test.ts.
test('sessions routes to the SessionTerminal boundary, not a placeholder (3.3)', async () => {
  // The session route is the one sanctioned boundary (ADR-044): it mounts
  // the explicit not-available placeholder instead of a coming-next stub.
  const main = srcText('main.tsx');
  assert.match(main, /if \(section === 'sessions'\) return <SessionTerminal \/>/);
  const session = srcText('session-terminal.tsx');
  assert.match(session, /export function SessionTerminal/);
  assert.match(session, /Live sessions are not available yet/);
  assert.doesNotMatch(session, /<input|<textarea|<button/);
  assert.deepEqual([...PLACEHOLDER_SECTION_IDS], ['sessions']);
});

test('settings view mounts live with explicit unavailable states, never coming-next copy (source pin)', () => {
  const view = srcText('settings-view.tsx');
  assert.match(view, /export function SettingsView/);
  assert.match(view, /getDoctor\(\)/);
  assert.match(view, /getDiscovery\(\)/);
  assert.match(view, /Doctor unavailable/);
  assert.match(view, /Device summary unavailable|deviceSummaryLine/);
  assert.doesNotMatch(view, /Coming next|coming-next/i);
  const main = srcText('main.tsx');
  assert.match(main, /<SettingsView projectId=/);
});
