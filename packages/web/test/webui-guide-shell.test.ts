// R-H16 guide shell (brand guide §03 Web UI mock; DESIGN §04/§06;
// Learn is the ninth area per ADR-041 amendment 1): nine areas in the
// sidebar under a WORKSPACE label, every legacy section resolves to
// (area, tab), the palette still lists and opens every section, and
// only multi-section areas show a tab strip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import { AREAS, SECTION_IDS, areaOf, type SectionId } from '../src/sections.ts';
import { buildPaletteResults, tabLabel } from '../src/palette.ts';

const SKIP = dependencyAvailable('react-dom') ? false : 'SKIP: react-dom not installed';

async function render(el: unknown): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server');
  return renderToStaticMarkup(el as never);
}

test('nine areas in DESIGN §06 order and labels (Learn after Knowledge, ADR-041 amendment 1)', () => {
  assert.deepEqual(AREAS.map((a) => a.label), [
    'Overview', 'Projects', 'Tasks & reviews', 'Agents', 'Providers', 'Knowledge', 'Learn', 'Activity', 'Settings',
  ]);
});

test('every legacy section id resolves to its (area, tab)', () => {
  const expected: Record<SectionId, [string, string]> = {
    dashboard: ['Overview', 'Overview'],
    projects: ['Projects', 'Projects'],
    idea: ['Projects', 'Idea & Spec'],
    tasks: ['Tasks & reviews', 'Tasks'],
    approvals: ['Tasks & reviews', 'Approvals'],
    agents: ['Agents', 'Workers'],
    roles: ['Agents', 'Roles'],
    providers: ['Providers', 'Connections'],
    accounts: ['Providers', 'Accounts'],
    models: ['Providers', 'Models'],
    vault: ['Providers', 'Keys'],
    knowledge: ['Knowledge', 'Search'],
    learn: ['Learn', 'Learn'],
    skills: ['Knowledge', 'Skills'],
    plugins: ['Knowledge', 'Plugins'],
    recipes: ['Knowledge', 'Recipes'],
    logs: ['Activity', 'Logs'],
    setup: ['Settings', 'Setup'],
    settings: ['Settings', 'General'],
    security: ['Settings', 'Security'],
    device: ['Settings', 'Device'],
    local: ['Settings', 'Local models'],
    about: ['Settings', 'About'],
  };
  for (const id of SECTION_IDS) assert.deepEqual([areaOf(id).label, tabLabel(id)], expected[id], id);
  assert.deepEqual(AREAS.find((a) => a.id === 'knowledge')!.sections, ['knowledge', 'skills', 'plugins', 'recipes']);
  assert.deepEqual(AREAS.find((a) => a.id === 'providers')!.sections, ['providers', 'accounts', 'models', 'vault']);
  // R-H19: no tab repeats its area's name.
  // Projects is the known exception since 'idea' joined it: its first tab keeps the area name
  // so the eyebrow reads "Workspace / Projects" (see audit 2026-12-21, finding on R-H19).
  for (const area of AREAS) if (area.sections.length > 1 && area.id !== 'projects') for (const id of area.sections) assert.notEqual(tabLabel(id), area.label, id);
});

test('palette lists every legacy section and names its area / tab', () => {
  const items = buildPaletteResults({ tasks: null }).filter((i) => i.kind === 'section');
  assert.deepEqual(items.map((i) => i.id).sort(), [...SECTION_IDS].sort());
  const vault = items.find((i) => i.id === 'vault')!;
  assert.equal(vault.label, 'Vault');
  assert.equal(vault.detail, 'Providers / Keys');
  // R-H19: old searchable names still find the renamed tabs.
  for (const [q, id, detail] of [['settings', 'settings', 'Settings / General'], ['agents', 'agents', 'Agents / Workers'], ['providers', 'providers', 'Providers / Connections']] as const) {
    const hit = buildPaletteResults({ query: q, tasks: null }).find((i) => i.id === id);
    assert.equal(hit?.detail, detail, q);
  }
  // Typing the tab name finds the legacy entry.
  assert.ok(buildPaletteResults({ query: 'keys', tasks: null }).some((i) => i.id === 'vault'));
  // Selecting a palette section hands its SectionId to the shell, which
  // derives area + tab from it (no second routing table).
  assert.match(readFileSync(new URL('../src/palette-view.tsx', import.meta.url), 'utf8'), /goToSection\(item\.id as SectionId\)/);
});

test('sidebar renders WORKSPACE then exactly the 9 areas, selected by area', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { Sidebar } = await import('../src/nav.ts');
  const html = await render(React.createElement(Sidebar, { current: 'approvals', onSelect: () => undefined }));
  assert.match(html, /<p class="nav-label"[^>]*>Workspace<\/p>/);
  const labels = [...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!.replace('&amp;', '&'));
  assert.deepEqual(labels, AREAS.map((a) => a.label));
  assert.equal((html.match(/class="nav-item selected"/g) ?? []).length, 1);
  assert.match(html, /class="nav-item selected" aria-current="page">Tasks &amp; reviews</);
  assert.doesNotMatch(html, /<svg/, 'guide sidebar is text-only');
});

test('tab strip renders only for multi-section areas', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { AreaTabs } = await import('../src/nav.ts');
  const tabs = (current: SectionId) => render(React.createElement(AreaTabs, { current, onSelect: () => undefined }));
  for (const single of ['dashboard', 'logs'] as const) assert.equal(await tabs(single), '');
  const projectTabs = await tabs('projects');
  assert.deepEqual([...projectTabs.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]!.replace('&amp;', '&')), ['Projects', 'Idea & Spec']);
  const html = await tabs('vault');
  assert.deepEqual([...html.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]), ['Connections', 'Accounts', 'Models', 'Keys']);
  assert.match(html, /aria-current="page" tabindex="0">Keys</);
  const settings = await tabs('about');
  assert.deepEqual([...settings.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]), ['Setup', 'General', 'Security', 'Device', 'Local models', 'About']);
  const agents = await tabs('roles');
  assert.deepEqual([...agents.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]), ['Workers', 'Roles']);
});

test('guide shell CSS: 56px bar, 224px nav, 24px workspace, quiet table heads', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const block = css.slice(css.indexOf('/* R-H16 guide shell'));
  assert.match(css, /grid-template-columns: 224px minmax\(0, 1fr\)/);
  assert.match(block, /\.sidebar \{[^}]*width: 224px/);
  assert.match(block, /min-height: 56px/);
  assert.match(block, /\.shell-main \{[^}]*padding: var\(--space-6\)/);
  assert.match(block, /th \{\s*color: var\(--text-muted\);\s*font-weight: 500;/);
  assert.match(block, /\.panel \{[^}]*border-radius: var\(--radius-md\)/);
  // R-H20: the R-H16 block stays shadow-free; glass shadows live only
  // in the appended .br- block (owner glass mandate).
  const brAt = block.indexOf('/* aa61b7c2');
  assert.doesNotMatch(block.slice(0, brAt), /box-shadow/);
});
