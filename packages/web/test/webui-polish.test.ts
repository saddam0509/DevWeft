// R-H12 web polish from the installed-build acceptance run (F2-F4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import { SECTION_IDS } from '../src/sections.ts';
import { buildPaletteResults, sectionEyebrow } from '../src/palette.ts';
import { taskTimeline } from '../src/tasks-model.ts';

const available = dependencyAvailable('react-dom');
const SKIP = available ? false : 'SKIP: react-dom not installed';
const src = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('F2: every section has an AREA / PAGE eyebrow from its area (R-H16)', () => {
  // web-premium-shell: tabbed areas read Area / Tab, single pages Group / Page.
  assert.equal(sectionEyebrow('tasks'), 'Project / Tasks');
  assert.equal(sectionEyebrow('approvals'), 'Project / Reviews');
  assert.equal(sectionEyebrow('vault'), 'Connections / Keys');
  assert.equal(sectionEyebrow('plugins'), 'Knowledge / Plugins');
  assert.equal(sectionEyebrow('settings'), 'Settings / General');
  assert.equal(sectionEyebrow('security'), 'Settings / Security');
  assert.equal(sectionEyebrow('device'), 'Settings / Device');
  assert.equal(sectionEyebrow('local'), 'Settings / Local models');
  assert.equal(sectionEyebrow('agents'), 'Agents / Workers');
  assert.equal(sectionEyebrow('providers'), 'Connections / Providers');
  assert.equal(sectionEyebrow('projects'), 'Workspace / Projects');
  assert.equal(sectionEyebrow('logs'), 'Project / Activity');
  assert.equal(sectionEyebrow('about'), 'Settings / About');
  assert.equal(sectionEyebrow('dashboard'), 'Project / Overview');
  for (const id of SECTION_IDS) assert.match(sectionEyebrow(id), /^.+ \/ .+$/);
});

test('F2: the eyebrow is rendered once, by the shell, not by pages', () => {
  assert.match(src('shell.tsx'), /sectionEyebrow\(section\)/);
  assert.doesNotMatch(src('agents-view.ts'), /overview-eyebrow/);
  assert.doesNotMatch(src('projects-view.ts'), /overview-eyebrow/);
});

test('F3: all sections stay reachable however many tasks match', () => {
  const tasks = Array.from({ length: 40 }, (_, i) => ({ id: `t${i}`, projectId: 'p', status: 'ready' }));
  const r = buildPaletteResults({ query: '', tasks });
  assert.equal(r.filter((x) => x.kind === 'section').length, SECTION_IDS.length);
  assert.equal(r.filter((x) => x.kind === 'task').length, 8);
  for (const id of ['plugins', 'settings', 'about']) {
    assert.ok(r.some((x) => x.kind === 'section' && x.id === id), id);
  }
});

test('F3: keyboard highlight scrolls the palette list so the last sections are visible', () => {
  assert.match(src('palette-view.tsx'), /scrollIntoView/);
});

test('F4: timeline omits detail that repeats the label or the task id', () => {
  const steps = taskTimeline({ id: 't1', projectId: 'p', status: 'ready' });
  assert.equal(steps[0]!.detail, '');
  assert.equal(steps[1]!.label, 'Ready');
  assert.equal(steps[1]!.detail, '');
  // Hyphenated raw states repeat their label too ("awaiting-review" under "Awaiting review").
  assert.equal(taskTimeline({ id: 't1', projectId: 'p', status: 'awaiting-review' })[1]!.detail, '');
});

test('F4: evidence separates actor and time', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const NOW = Date.parse('2026-12-11T12:00:00Z');
  const html = renderToStaticMarkup(React.createElement(mod.TaskSheet, {
    task: { id: 't1', projectId: 'p', status: 'ready' },
    diff: '',
    events: [{ id: 1, kind: 'task.created', actor: 'scheduler', createdAt: NOW - 60_000 }],
    now: NOW,
    onClose: () => undefined,
  }));
  assert.match(html, /scheduler<\/span><span[^>]*class="event-sep"[^>]*> · <\/span><time/);
  assert.doesNotMatch(html, /timeline-detail[^>]*>ready</);
  assert.doesNotMatch(html, /timeline-detail[^>]*>t1</);
});

test('state column shows Ready with its icon; no separate status guide (R-H18)', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/tasks-view.ts');
  const html = renderToStaticMarkup(React.createElement(mod.TasksView, {
    tasks: [{ id: 't1', projectId: 'p', status: 'ready', title: 'x' }],
    filter: 'all', query: '', now: 0, onOpenTask: () => undefined,
  }));
  assert.doesNotMatch(html, /Status guide/);
  // WUX-07/20: one badge everywhere — decorative tone icon, then the label.
  assert.match(html, /state-chip[^>]*><svg[^>]*aria-hidden="true"[\s\S]*?<\/svg><span>Ready<\/span>/);
});
