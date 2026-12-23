// web-visual-polish: activity families, payload rows, status banner,
// timeline render, CodeBlock, Setup inside the shell.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';
import { eventFamily, payloadRows } from '../src/activity-timeline.ts';
import { statusBanner } from '../src/task-page-model.ts';

const available = dependencyAvailable('react-dom');
const SKIP = available ? false : 'SKIP: react-dom not installed';
const src = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-23T12:00:00Z');

test('eventFamily classifies kinds into lifecycle, agent, review, integration, spec, error', () => {
  assert.equal(eventFamily({ kind: 'transition', payload: { from: 'ready', to: 'running' } }), 'lifecycle');
  assert.equal(eventFamily({ kind: 'transition', payload: { from: 'running', to: 'failed' } }), 'error');
  assert.equal(eventFamily({ kind: 'transition-refused' }), 'error');
  assert.equal(eventFamily({ kind: 'quota-limit' }), 'error');
  assert.equal(eventFamily({ kind: 'attempt-launched' }), 'agent');
  assert.equal(eventFamily({ kind: 'attempt-exited' }), 'agent');
  assert.equal(eventFamily({ kind: 'review-recorded' }), 'review');
  assert.equal(eventFamily({ kind: 'integration-recorded' }), 'integration');
  assert.equal(eventFamily({ kind: 'spec-linked' }), 'spec');
  assert.equal(eventFamily({ kind: 'task.created' }), 'lifecycle');
  assert.equal(eventFamily({ kind: 'operator-note' }), 'lifecycle');
});

test('payloadRows: short scalars inline, nested or long values as code, empties dropped', () => {
  assert.deepEqual(payloadRows(null), []);
  assert.deepEqual(payloadRows('hello'), [{ key: 'value', text: 'hello', code: null }]);
  const rows = payloadRows({ owner: 'opencode', attempt: 2, empty: '', nested: { a: 1 }, long: 'x'.repeat(200), multi: 'a\nb' });
  assert.deepEqual(rows.map((r) => r.key), ['owner', 'attempt', 'nested', 'long', 'multi']);
  assert.deepEqual(rows[0], { key: 'owner', text: 'opencode', code: null });
  assert.deepEqual(rows[1], { key: 'attempt', text: '2', code: null });
  assert.equal(rows[2]!.code, '{\n  "a": 1\n}');
  assert.equal(rows[3]!.text, null);
  assert.equal(rows[4]!.code, 'a\nb');
});

test('statusBanner gives a tone and next step for every lifecycle state', () => {
  assert.equal(statusBanner('running').tone, 'running');
  assert.equal(statusBanner('awaiting-review').tone, 'review');
  assert.equal(statusBanner('failed').tone, 'failed');
  assert.equal(statusBanner('integrated').tone, 'done');
  assert.equal(statusBanner('blocked', 'waiting on t-2').body, 'waiting on t-2');
  assert.match(statusBanner('blocked').body, /dependency/);
  assert.equal(statusBanner('mystery').title, 'mystery');
});

test('timeline renders family icons, actor chips, filters and collapsible payload details', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { ActivityTimeline } = await import('../src/activity-timeline.ts');
  const html = renderToStaticMarkup(React.createElement(ActivityTimeline, {
    now: NOW,
    events: [
      { id: 1, projectId: 'p', taskId: 't', kind: 'attempt-launched', actor: 'scheduler', payload: { owner: 'opencode', env: { a: 1 } }, createdAt: NOW - 120_000 },
      { id: 2, projectId: 'p', taskId: 't', kind: 'transition', actor: 'agent', payload: { from: 'running', to: 'failed' }, createdAt: NOW - 60_000 },
    ],
  }));
  assert.match(html, />Events</);
  assert.match(html, /class="tl-item tl-agent"/);
  assert.match(html, /class="tl-item tl-error"/);
  assert.match(html, /class="tl-actor"[^>]*>scheduler</);
  assert.match(html, /aria-label="Filter events by kind"/);
  assert.match(html, /aria-pressed="true"[^>]*>All<span class="tab-count">2</);
  assert.match(html, /<details class="tl-payload"><summary>Details \(2\)<\/summary>/);
  assert.match(html, /class="code-block-lang">json</);
  // Newest first.
  assert.ok(html.indexOf('tl-error') < html.indexOf('tl-agent'));
  // Inert text.
  const evil = renderToStaticMarkup(React.createElement(ActivityTimeline, {
    now: NOW, events: [{ id: 3, projectId: 'p', taskId: 't', kind: '<img src=x>', actor: '<b>x</b>', payload: { note: '<script>' }, createdAt: NOW }],
  }));
  assert.doesNotMatch(evil, /<img src=x>|<script>|<b>x<\/b>/);
});

test('CodeBlock shows a language label, a copy button and its own scroll body', { skip: SKIP }, async () => {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { CodeBlock } = await import('../src/primitives-view.ts');
  const html = renderToStaticMarkup(React.createElement(CodeBlock, { code: 'npm test', language: 'bash' }));
  assert.match(html, /class="code-block-lang">bash</);
  assert.match(html, /aria-label="Copy code"/);
  assert.match(html, /<pre class="code-block-body" tabindex="0"><code>npm test<\/code><\/pre>/);
});

test('Setup renders inside the app shell (sidebar + top bar), not full screen', () => {
  const main = src('main.tsx');
  assert.doesNotMatch(main, /fullscreen=\{section === 'setup'\}/);
  assert.match(main, /if \(section === 'setup'\) \{\s*return \(\s*<SetupRoute/);
});

test('styles: themed thin scrollbars, table scroll wrapper, no page-wide x-scroll', () => {
  const css = src('styles.css');
  assert.match(css, /scrollbar-width: thin/);
  assert.match(css, /\.table-scroll \{[^}]*overflow-x: auto/);
  assert.match(css, /\.page \{ min-width: 0; overflow-x: clip; \}/);
});

test('every Settings tab and Setup round-trips through the hash router', async () => {
  const { formatRoute, parseRoute } = await import('../src/router.ts');
  const { areaOf } = await import('../src/sections.ts');
  for (const section of [...areaOf('settings').sections, 'setup'] as const) {
    const hash = formatRoute({ section, projectId: 'demo' });
    assert.equal(parseRoute(hash, 'demo').section, section, hash);
  }
});
