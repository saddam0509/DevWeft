// R-N03 project-detail render tests (server-rendered, JSX-free view;
// DESIGN §06, DW-004/DW-014/DW-015): tabs, scope checkboxes, token-free
// GitHub copy, push preview, onboarding cards, typed danger zone and
// scope-disabled states render honestly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP = { skip: available ? false : 'SKIP: react-dom not installed' };
const NOW = Date.parse('2026-12-13T10:00:00Z');

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = (await import('../src/project-detail-view.ts')) as Record<string, never>;
  return renderToStaticMarkup(React.createElement(mod.ProjectDetailView as never, props));
}

const project = { id: 'alpha', repositoryPath: '/home/u/src/alpha', targetBranch: 'main', createdAt: '2026-12-13T09:00:00Z' };
const remote = { projectId: 'alpha', url: 'https://example.test/alpha.git', scopes: ['push-task'], auth: 'ssh-agent', keychainRef: null, createdAt: 1, updatedAt: 2 };

function base(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    project,
    active: true,
    branch: 'main',
    taskSummary: { total: 5, summary: '3 running · 2 awaiting review' },
    remote: null,
    remoteLoading: false,
    activity: [],
    scopes: ['local'],
    tab: 'overview',
    busy: null,
    error: null,
    notice: null,
    ...overrides,
  };
}

test('overview shows path, target branch, status and task summary', SKIP, async () => {
  const html = await render(base());
  assert.match(html, /prj-tab/);
  // Tabs reuse the area-tab strip (underline tabs, not filled pills).
  assert.match(html, /area-tabs/);
  assert.match(html, /area-tab br-tab prj-tab/);
  assert.doesNotMatch(html, /prj-tab-active/);
  assert.match(html, /role="tablist"/);
  assert.match(html, /Last task branch/);
  assert.doesNotMatch(html, /Current branch/);
  assert.match(html, /Overview/);
  assert.match(html, /Git &amp; GitHub|Git & GitHub/);
  assert.match(html, /Onboarding/);
  assert.match(html, /Danger zone/);
  assert.match(html, /~\/src\/alpha/);
  assert.match(html, />main</);
  assert.match(html, /3 running · 2 awaiting review/);
  assert.match(html, /No recent activity/);
  assert.match(html, /prj-/);
});

test('git tab: connect form renders every scope as a checkbox, no token input', SKIP, async () => {
  const html = await render(base({ tab: 'git' }));
  for (const scope of ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues']) {
    assert.match(html, new RegExp(`value="${scope}"`), scope);
  }
  assert.match(html, /Remote URL/);
  assert.match(html, /type="checkbox"/);
  assert.doesNotMatch(html, /type="password"/);
  assert.doesNotMatch(html, /ghp_[A-Za-z0-9]{10,}|type="password"/);
});

test('git tab with a remote: scopes shown, protected-merge statement, disconnect confirm copy', SKIP, async () => {
  const html = await render(base({ tab: 'git', remote }));
  assert.match(html, /example\.test\/alpha\.git/);
  assert.match(html, /ssh-agent/);
  assert.match(html, /human-approved/);
  assert.doesNotMatch(html, /PRJ-SECRET|ghp_[A-Za-z0-9]/);
  assert.match(html, /Push task branches|push preview|Preview push/i);
});

test('push preview rows render with refusal reasons when scope is missing', SKIP, async () => {
  const html = await render(base({
    tab: 'git',
    remote: { ...remote, scopes: [] },
    pushPreview: [{ branch: 'task/t1-x', target: remote.url, requiredScope: 'push-task', refused: 'Needs the push-task scope (Push task branches).' }],
  }));
  assert.match(html, /task\/t1-x/);
  assert.match(html, /push-task scope/);
  assert.match(html, /disabled/);
});

test('onboarding tab offers scan, import and skip with the manual note', SKIP, async () => {
  const html = await render(base({ tab: 'onboarding' }));
  assert.match(html, /Scan repository/);
  assert.match(html, /Import existing/);
  assert.match(html, /Skip for now/);
  assert.match(html, /manual/i);
});

test('danger zone requires the typed project name and keeps disk files', SKIP, async () => {
  const html = await render(base({ tab: 'danger', confirmText: 'alph' }));
  assert.match(html, /not deleted/);
  assert.match(html, /Checkouts and branches on disk are not deleted/);
  assert.match(html, /disabled/);
  const ready = await render(base({ tab: 'danger', confirmText: 'alpha' }));
  assert.doesNotMatch(ready, /id="prj-remove"[^>]*disabled/);
});

test('insufficient session scope disables actions with the reason', SKIP, async () => {
  const html = await render(base({ tab: 'git', scopes: [] }));
  assert.match(html, /local scope/);
  assert.match(html, /disabled/);
});

test('busy state disables the running action and announces progress', SKIP, async () => {
  const html = await render(base({ tab: 'onboarding', busy: 'onboarding' }));
  assert.match(html, /aria-busy="true"|role="status"/);
  assert.match(html, /disabled/);
});

test('styles.css carries one trailing .prj- block and redefines nothing else', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const marker = '/* 3afd77be web-project-git-onboarding */';
  const at = css.indexOf(marker);
  assert.ok(at > 0, 'prj block marker missing');
  // Up to the next appended feature block (`/* <8-hex task id> ...`), or the end of the file.
  const rest = css.slice(at + marker.length);
  const next = rest.search(/\/\* [0-9a-f]{8} /);
  const block = next < 0 ? css.slice(at) : css.slice(at, at + marker.length + next);
  assert.match(block, /\.prj-tab/);
  assert.match(block, /\.prj-danger/);
  assert.doesNotMatch(block, /\.(gb-|ov-|task-|page-title)\b/);
  assert.equal(css.slice(0, at).includes('.prj-tab'), false, 'prj classes must live only in the trailing block');
  // Architect review (R-N03): no italic body copy in .prj-; the tab
  // selection is the area-tab underline, never a filled pill.
  assert.doesNotMatch(block, /font-style:\s*italic/);
  assert.match(block, /\.prj-note\s*\{[^}]*font-style:\s*normal/);
  assert.match(block, /\.prj-tab\[aria-selected="true"\]/);
  assert.doesNotMatch(block, /\.prj-tab-active/);
  // No filled-pill tab: the .prj-tab rules must not paint a background.
  assert.doesNotMatch(block, /\.prj-tab[^{]*\{[^}]*background/);
});

test('recent activity renders human labels; push preview collapses past five', SKIP, async () => {
  const html = await render(base({
    activity: [
      { kind: 'remote.connected', label: 'Remote connected', detail: '/b.git', mono: false, createdAt: NOW - 1000 },
      { kind: 'mystery.kind', label: 'mystery.kind', detail: '', mono: true, createdAt: NOW },
    ],
  }));
  assert.match(html, /Remote connected/);
  assert.match(html, /prj-activity-label/);
  assert.match(html, /prj-activity-kind/);
  assert.match(html, /prj-activity-time/);
  assert.doesNotMatch(html, />remote\.connected</);

  const branches = Array.from({ length: 7 }, (_, i) => ({
    branch: `task/t${i}-x`, target: 'https://example.test/alpha.git', requiredScope: 'push-task', refused: null,
  }));
  const collapsed = await render(base({ tab: 'git', remote, pushPreview: branches }));
  assert.match(collapsed, /Show all 7/);
  assert.equal((collapsed.match(/task\/t\d-x/g) ?? []).length, 5);
  // Visible URL text nodes only (the string also sits in `title=`
  // attributes): once in the connected-status block, once in the push
  // header line — never on every row.
  assert.equal((collapsed.match(/example\.test\/alpha\.git</g) ?? []).length, 2);
  const expanded = await render(base({ tab: 'git', remote, pushPreview: branches, pushShowAll: true }));
  assert.equal((expanded.match(/task\/t\d-x/g) ?? []).length, 7);
  assert.match(expanded, /Show fewer/);
});

test('wiring: detail container, register reuse and toasts are connected', () => {
  const pages = readFileSync(new URL('../src/projects-agents-pages.tsx', import.meta.url), 'utf8');
  assert.match(pages, /ProjectDetailPage/);
  assert.match(pages, /onOpenRegistration/);
  assert.match(pages, /onToast/);
  const view = readFileSync(new URL('../src/projects-view.ts', import.meta.url), 'utf8');
  assert.match(view, /Open \/ register project/);
  assert.match(view, /onOpen/);
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.match(main, /onOpenRegistration/);
  const shell = readFileSync(new URL('../src/shell.tsx', import.meta.url), 'utf8');
  assert.match(shell, /registrationRequest/);
});
