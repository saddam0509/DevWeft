// Command-palette result building (M9-01, DW-003/DW-021; ADR-041):
// pure — section navigation, task search over already-loaded
// summaries, and actions. No DOM, no fetch, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaletteResults,
  filterPaletteItems,
  type PaletteItem,
} from '../src/palette.ts';
import type { TaskSummary } from '../src/api.ts';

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
  const results = buildPaletteResults({ query: 'app', tasks: [] });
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

test('filter is case-insensitive and matches substrings', () => {
  const items: PaletteItem[] = [
    { id: 'a', kind: 'section', label: 'Tasks', detail: '' },
    { id: 'b', kind: 'action', label: 'Toggle theme', detail: '' },
  ];
  assert.deepEqual(filterPaletteItems(items, 'TASK').map((i) => i.id), ['a']);
  assert.deepEqual(filterPaletteItems(items, '').map((i) => i.id), ['a', 'b']);
  assert.deepEqual(filterPaletteItems(items, 'nomatch'), []);
});
