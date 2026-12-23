// Command-palette result building (M9-01, DW-003/DW-021; ADR-041):
// pure — section navigation, task search over already-loaded
// summaries, and actions. No DOM, no fetch, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaletteResults,
  filterPaletteItems,
  searchPaletteItems,
  type PaletteItem,
} from '../src/palette.ts';
import type { GlobalSearchResult, TaskSummary } from '../src/api.ts';

const task = (id: string, title?: string | null): TaskSummary => ({
  id,
  projectId: 'default',
  status: 'running',
  title: title ?? null,
  objective: null,
});

test('empty query lists sections and actions (scenario: Palette opens on shortcut and navigates)', () => {
  const results = buildPaletteResults({ tasks: [] });
  assert.ok(results.some((r) => r.kind === 'section' && r.id === 'dashboard'));
  assert.ok(results.some((r) => r.kind === 'section' && r.id === 'tasks'));
  assert.ok(results.some((r) => r.kind === 'action' && r.id === 'toggle-theme'));
  assert.ok(results.some((r) => r.kind === 'action' && r.id === 'retry-view'));
});

test('query filters sections by label (scenario: Palette opens on shortcut and navigates)', () => {
  const results = buildPaletteResults({ query: 'rev', tasks: [] }); // Approvals is labelled Reviews (web-premium-shell)
  assert.deepEqual(results.filter((r) => r.kind === 'section').map((r) => r.id), ['approvals']);
});

test('query searches loaded tasks by id and title (scenario: Palette searches tasks client-side)', () => {
  const tasks = [task('t-101', 'Build the login page'), task('t-202', 'Fix flaky test')];
  const results = buildPaletteResults({ query: 'login', tasks });
  const found = results.filter((r) => r.kind === 'task');
  assert.equal(found.length, 1);
  assert.equal(found[0]?.id, 't-101');
  const byId = buildPaletteResults({ query: 't-20', tasks });
  assert.deepEqual(byId.filter((r) => r.kind === 'task').map((r) => r.id), ['t-202']);
});

test('no task results before tasks load, with a hint item instead of silence', () => {
  const results = buildPaletteResults({ query: 'zzz', tasks: null });
  assert.ok(results.length >= 1);
  // The only "task" item is the not-loaded hint, never a real task id.
  assert.ok(results.filter((r) => r.kind === 'task').every((r) => r.id === '__tasks-not-loaded__'));
});

test('task results are capped so the list stays usable', () => {
  const tasks = Array.from({ length: 30 }, (_, i) => task(`t-${i}`));
  const results = buildPaletteResults({ query: 't-', tasks });
  assert.ok(results.filter((r) => r.kind === 'task').length <= 8);
});

test('server groups merge after sections/tasks/actions; 501 and empty groups stay inert detail rows', () => {
  const search: GlobalSearchResult = {
    counts: { tasks: 1, specs: 0, files: 1, agents: 0, providers: 1 },
    groups: [
      { kind: 'tasks', rows: [{ id: 'alpha-1', kind: 'tasks', label: 'Alpha task', detail: 'draft' }], total: 1, status: 200 },
      { kind: 'specs', rows: [], total: 0, status: 200 },
      { kind: 'files', rows: [{ id: 'docs/alpha.md', kind: 'files', label: 'docs/alpha.md', detail: '<b>Alpha</b> snippet', path: 'docs/alpha.md' }], total: 1, status: 200 },
      { kind: 'agents', rows: [], total: 0, status: 501, detail: 'agent search is unavailable' },
      { kind: 'providers', rows: [{ id: 'acme', kind: 'providers', label: 'acme', detail: '' }], total: 1, status: 200 },
    ],
  };
  const results = buildPaletteResults({ query: 'alpha', tasks: [], search, searchMode: true });
  const server = results.filter((r) => r.kind === 'search');
  assert.deepEqual(server.map((r) => r.searchKind), ['tasks', 'specs', 'files', 'agents', 'providers']);
  assert.equal(server[0]?.id, 'alpha-1');
  assert.equal(server[2]?.path, 'docs/alpha.md');
  assert.equal(server[3]?.label, 'agent search is unavailable');
  assert.ok(server[3]?.id.startsWith('__search-501-'));
  // Server rows come after every section/task/action row.
  const firstServer = results.indexOf(server[0]!);
  assert.ok(results.slice(0, firstServer).every((r) => r.kind !== 'search'));
  const flat = searchPaletteItems(search);
  assert.equal(flat.find((r) => r.searchKind === 'specs')?.label, 'No specs & changes results');
});

test('a truncated group adds one honest more-matches note (opus fix 5)', () => {
  const search: GlobalSearchResult = {
    counts: { tasks: 0, specs: 5, files: 3, agents: 0, providers: 0 },
    groups: [
      { kind: 'tasks', rows: [], total: 0, status: 200 },
      {
        kind: 'specs',
        rows: [
          { id: 's1', kind: 'specs', label: 's1', detail: '' },
          { id: 's2', kind: 'specs', label: 's2', detail: '' },
        ],
        total: 5,
        status: 200,
        truncated: true,
      },
      {
        kind: 'files',
        rows: [{ id: 'f1', kind: 'files', label: 'f1', detail: '', path: 'f1' }],
        total: 3,
        status: 200,
        truncated: true,
      },
      { kind: 'agents', rows: [], total: 0, status: 200 },
      { kind: 'providers', rows: [], total: 0, status: 200 },
    ],
  };
  const flat = searchPaletteItems(search);
  const notes = flat.filter((r) => r.id.startsWith('__search-truncated-'));
  assert.deepEqual(notes.map((n) => n.label), [
    '3 more specs & changes matches not shown',
    '2 more files matches not shown',
  ]);
  assert.ok(notes.every((n) => n.detail === 'truncated'));
  // Real rows still come first, note last within its group.
  const specs = flat.filter((r) => r.searchKind === 'specs');
  assert.deepEqual(specs.map((r) => r.id), ['s1', 's2', '__search-truncated-specs__']);
});

test('filter is case-insensitive and matches substrings', () => {
  const items: PaletteItem[] = [
    { id: 'a', kind: 'section', label: 'Tasks', detail: '' },
    { id: 'b', kind: 'action', label: 'Toggle theme', detail: '' },
  ];
  assert.deepEqual(filterPaletteItems(items, 'TASK').map((i) => i.id), ['a']);
  assert.deepEqual(filterPaletteItems(items, '').map((i) => i.id), ['a', 'b']);
  assert.deepEqual(filterPaletteItems(items, 'nomatch'), []);
});

test('palette groups sections under Project, Workspace, System headings in sidebar order', () => {
  const all = buildPaletteResults({ query: '', tasks: [] });
  assert.ok(all.every((i) => ['section', 'task', 'action', 'search'].includes(i.kind)), 'headings are labels, never selectable results');
  const order = all.filter((i) => i.kind === 'section').map((i) => i.group).filter((g, k, a) => g !== a[k - 1]);
  assert.deepEqual(order, ['project', 'workspace', 'system']);
});
