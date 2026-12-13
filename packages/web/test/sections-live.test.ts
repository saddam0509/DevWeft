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
  LIVE_SECTION_IDS,
  SECTION_GROUPS,
  SECTION_IDS,
  SECTION_PINNED_FIRST,
  SECTION_PINNED_LAST,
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

test('every SectionId is in LIVE_SECTION_IDS (no placeholder ids remain)', () => {
  assert.deepEqual([...LIVE_SECTION_IDS].sort(), [...SECTION_IDS].sort());
  for (const id of SECTION_IDS) {
    assert.equal(isLiveSection(id), true, `${id} must be live`);
    assert.ok(LIVE_SECTION_IDS.includes(id), `${id} missing from LIVE_SECTION_IDS`);
  }
});

// R-H01 / MM-14 (DESIGN §06 groups): grouping is presentation only —
// the union of pinned + grouped sections must be exactly SECTION_IDS
// with no duplicates and no losses (every route stays reachable).
test('section groups partition SECTION_IDS exactly once (R-H01)', () => {
  const grouped = SECTION_GROUPS.flatMap((g) => [...g.sections]);
  const all = [...SECTION_PINNED_FIRST, ...grouped, ...SECTION_PINNED_LAST];
  assert.deepEqual([...all].sort(), [...SECTION_IDS].sort());
  assert.equal(new Set(all).size, SECTION_IDS.length);
  assert.deepEqual(SECTION_GROUPS.map((g) => g.label),
    ['Work', 'Agents & providers', 'Knowledge', 'Activity', 'Settings']);
});

// R-H06: Projects first in Work, Agents first in Agents & providers;
// the phone bar's five primary items are unchanged (More reaches them).
test('Projects and Agents lead their groups and stay out of the bottom bar (R-H06)', async () => {
  const s = await import('../src/sections.ts');
  assert.equal(SECTION_GROUPS.find((g) => g.id === 'work')!.sections[0], 'projects');
  assert.equal(SECTION_GROUPS.find((g) => g.id === 'agents-providers')!.sections[0], 'agents');
  assert.deepEqual([...s.BOTTOM_BAR_PRIMARY], ['dashboard', 'tasks', 'logs', 'approvals', 'skills']);
  assert.ok(s.BOTTOM_BAR_REST.includes('projects') && s.BOTTOM_BAR_REST.includes('agents'));
  assert.equal(SECTION_IDS.length, 15);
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
  for (const section of ['providers', 'roles', 'recipes', 'vault', 'settings', 'setup', 'projects', 'agents']) {
    assert.match(main, new RegExp(`section === '${section}'`), `main.tsx must route '${section}'`);
  }
  assert.match(main, /<SettingsView/);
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
  assert.match(html, /Open the Vault/);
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
