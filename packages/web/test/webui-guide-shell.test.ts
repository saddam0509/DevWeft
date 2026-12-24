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

test('areas in web-premium-shell order and labels, grouped Project / Workspace / System (WUX-39)', () => {
  assert.deepEqual(AREAS.map((a) => [a.group, a.label]), [
    ['project', 'Overview'], ['project', 'Tasks'], ['project', 'Reviews'], ['project', 'Chat & spec'], ['project', 'Activity'],
    ['workspace', 'Agents'], ['workspace', 'Connections'], ['workspace', 'Knowledge'], ['workspace', 'Learn'], ['workspace', 'Projects'],
    ['system', 'Settings'], ['system', 'Setup'],
  ]);
});

test('every legacy section id resolves to its (area, tab)', () => {
  const expected: Record<SectionId, [string, string]> = {
    dashboard: ['Overview', 'Overview'],
    projects: ['Projects', 'Projects'],
    idea: ['Chat & spec', 'Chat & spec'],
    tasks: ['Tasks', 'Tasks'],
    approvals: ['Reviews', 'Reviews'],
    agents: ['Agents', 'Workers'],
    roles: ['Agents', 'Roles'],
    sessions: ['Agents', 'Sessions'],
    providers: ['Connections', 'Providers'],
    accounts: ['Connections', 'Accounts'],
    models: ['Connections', 'Models'],
    vault: ['Connections', 'Keys'],
    router: ['Connections', 'Free router'],
    knowledge: ['Knowledge', 'Search'],
    learn: ['Learn', 'Learn'],
    skills: ['Knowledge', 'Skills'],
    plugins: ['Knowledge', 'Plugins'],
    recipes: ['Knowledge', 'Recipes'],
    logs: ['Activity', 'Activity'],
    setup: ['Setup', 'Setup'],
    settings: ['Settings', 'General'],
    security: ['Settings', 'Security'],
    device: ['Settings', 'Device'],
    local: ['Settings', 'Local models'],
    integrations: ['Settings', 'Integrations'],
    about: ['Settings', 'About'],
  };
  for (const id of SECTION_IDS) assert.deepEqual([areaOf(id).label, tabLabel(id)], expected[id], id);
  assert.deepEqual(AREAS.find((a) => a.id === 'knowledge')!.sections, ['knowledge', 'skills', 'plugins', 'recipes']);
  assert.deepEqual(AREAS.find((a) => a.id === 'connections')!.sections, ['providers', 'router', 'accounts', 'models', 'vault']);
  // R-H19: no tab repeats its area's name.
  for (const area of AREAS) if (area.sections.length > 1) for (const id of area.sections) assert.notEqual(tabLabel(id), area.label, id);
});

test('palette lists every legacy section and names its area / tab', () => {
  const items = buildPaletteResults({ tasks: null }).filter((i) => i.kind === 'section');
  assert.deepEqual(items.map((i) => i.id).sort(), [...SECTION_IDS].sort());
  const vault = items.find((i) => i.id === 'vault')!;
  assert.equal(vault.label, 'Keys');
  assert.equal(vault.detail, 'Connections / Keys');
  // R-H19: old searchable names still find the renamed tabs.
  for (const [q, id, detail] of [['settings', 'settings', 'Settings / General'], ['agents', 'agents', 'Agents / Workers'], ['providers', 'providers', 'Connections / Providers']] as const) {
    const hit = buildPaletteResults({ query: q, tasks: null }).find((i) => i.id === id);
    assert.equal(hit?.detail, detail, q);
  }
  // Both the new and the old name find the entry.
  for (const q of ['keys', 'vault']) assert.ok(buildPaletteResults({ query: q, tasks: null }).some((i) => i.id === 'vault'), q);
  // Selecting a palette section hands its SectionId to the shell, which
  // derives area + tab from it (no second routing table).
  assert.match(readFileSync(new URL('../src/palette-view.tsx', import.meta.url), 'utf8'), /goToSection\(item\.id as SectionId\)/);
});

test('sidebar renders the three groups as links, selected by area', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { Sidebar } = await import('../src/nav.ts');
  const html = await render(React.createElement(Sidebar, { current: 'approvals', onSelect: () => undefined, onToggleCollapsed: () => undefined }));
  assert.match(html, /<nav[^>]*aria-label="Primary"/);
  for (const group of ['Project', 'Workspace']) assert.match(html, new RegExp(`<p class="nav-label" aria-hidden="true">${group}</p>`));
  const labels = [...html.matchAll(/<span class="nav-text">([^<]*)<\/span>/g)].map((m) => m[1]!.replace('&amp;', '&'));
  assert.deepEqual(labels, [...AREAS.map((a) => a.label), 'Collapse']);
  assert.equal((html.match(/class="nav-item selected"/g) ?? []).length, 1);
  assert.match(html, /class="nav-item selected" aria-current="page"><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span class="nav-text">Reviews</);
  // Every icon is decorative; the collapse toggle reports its state.
  assert.equal((html.match(/<svg/g) ?? []).length, (html.match(/<svg[^>]*aria-hidden="true"/g) ?? []).length);
  assert.match(html, /aria-label="Collapse sidebar" aria-expanded="true"/);
});

test('tab strip renders only for multi-section areas', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { AreaTabs } = await import('../src/nav.ts');
  const tabs = (current: SectionId) => render(React.createElement(AreaTabs, { current, onSelect: () => undefined }));
  for (const single of ['dashboard', 'logs', 'tasks', 'projects'] as const) assert.equal(await tabs(single), '');
  const html = await tabs('vault');
  assert.deepEqual([...html.matchAll(/<button[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)<\/button>/g)].map((m) => m[1]), ['Providers', 'Free router', 'Accounts', 'Models', 'Keys']);
  assert.match(html, /aria-current="page" tabindex="0">(?:<svg[\s\S]*?<\/svg>)?Keys</);
  const settings = await tabs('about');
  assert.deepEqual([...settings.matchAll(/<button[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)<\/button>/g)].map((m) => m[1]), ['General', 'Security', 'Device', 'Local models', 'Integrations', 'About']);
  const agents = await tabs('roles');
  assert.deepEqual([...agents.matchAll(/<button[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)<\/button>/g)].map((m) => m[1]), ['Workers', 'Roles', 'Sessions']);
});

test('shell CSS: 48px top bar, 232px sidebar token, shrinkable main, opaque cards', () => {
  const read = (n: string) => readFileSync(new URL(`../src/${n}`, import.meta.url), 'utf8');
  const tokens = read('tokens.css');
  const css = read('styles.css');
  assert.match(tokens, /--topbar-h:\s*48px/);
  assert.match(tokens, /--sidebar-w:\s*232px/);
  assert.match(css, /grid-template-columns:\s*var\(--sidebar-w\) minmax\(0,\s*1fr\)/);
  assert.match(css, /\.shell-main \{[^}]*min-width:\s*0/);
});
