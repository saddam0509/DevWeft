// web-ui-consistency: one page-title style on every page, buttons on the btn family,
// the task conversation has room to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const src = (f: string): string => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

// Every top-level page heading (by id) and the file that renders it.
const PAGE_HEADINGS: Array<[file: string, id: string]> = [
  ['dashboard-view.tsx', 'dashboard-heading'],
  ['tasks-view.ts', 'tasks-heading'],
  ['main.tsx', 'tasks-heading'],
  ['approvals-view.ts', 'approvals-heading'],
  ['main.tsx', 'approvals-heading'],
  ['main.tsx', 'logs-heading'],
  ['learn-view.ts', 'learn-heading'],
  ['learn-view.ts', 'mission-heading'],
  ['projects-view.ts', 'projects-heading'],
  ['project-detail-view.ts', 'project-detail-heading'],
  ['task-page.tsx', 'task-page-heading'],
  ['settings-view.tsx', 'settings-heading'],
  ['agents-view.ts', 'agents-heading'],
  ['providers-view.ts', 'providers-heading'],
];

test('every page header uses the shared page-title class', () => {
  for (const [file, id] of PAGE_HEADINGS) {
    const text = src(file);
    if (file === 'projects-view.ts') {
      // PageHeader renders .page-title for the id it is given; Projects is a standalone page (h1).
      assert.match(text, /PageHeader, \{[^}]*id: 'projects-heading',\s*level: 1/);
      assert.match(src('primitives-view.ts'), /h\(level === 1 \? 'h1' : 'h2', \{ key: 'title', id, className: 'page-title' \}/);
      continue;
    }
    const tags = [...text.matchAll(new RegExp(`<h[12][^>]*id="${id}"[^>]*>|h\\('h[12]', \\{[^}]*id: '${id}'[^}]*\\}`, 'g'))];
    assert.ok(tags.length > 0, `${file}: heading #${id} not found`);
    for (const t of tags) assert.match(t[0], /page-title/, `${file}: #${id} must use .page-title`);
  }
  // The shell's area title for tabbed areas.
  assert.match(src('shell.tsx'), /<h1 className="page-title area-title">/);
  // No page heading keeps the old Overview-only title class.
  assert.doesNotMatch(src('dashboard-view.tsx'), /className="ov-title"/);
});

test('page-title is one rule: same size and the brand gradient, with a forced-colours fallback', () => {
  const css = src('styles.css');
  const rule = css.match(/\n\.page-title, \.area-title \{([^}]*)\}/);
  assert.ok(rule, 'shared .page-title rule');
  assert.match(rule![1]!, /font-size: var\(--text-2xl\)/);
  assert.match(rule![1]!, /background: var\(--thread-gradient\)/);
  assert.match(rule![1]!, /background-clip: text/);
  assert.match(css, /@media \(forced-colors: active\) \{ \.page-title, \.area-title \{ color: CanvasText; background: none; \} \}/);
  // Only the tab-page subtitle and the phone query may resize a page title.
  const resizers = [...css.matchAll(/([^{}\n]*\.page-title[^{}\n]*)\{[^}]*font-size/g)].map((m) => m[1]!.trim());
  for (const sel of resizers) {
    assert.ok(
      sel === '.page-title, .area-title' || sel.startsWith('.page-head ~'),
      `unexpected .page-title size override: ${sel}`,
    );
  }
});

test('setup primaries are real btn buttons; no stray unstyled action classes', () => {
  const setup = src('setup-view.ts');
  assert.doesNotMatch(setup, /className: 'btn-primary'/);
  assert.match(setup, /`Save key for \$\{selected\.name\}`/);
  assert.match(src('styles.css'), /\.setup-key-form > \.btn \{ align-self: flex-start;/);
  assert.doesNotMatch(src('project-detail-view.ts'), /'prj-file-open btn-primary'/);
  assert.doesNotMatch(src('device-view.tsx'), /className="sec-refresh"/);
  assert.doesNotMatch(src('provider-agent-registry-view.ts'), /'gp-action'/);
});

test('task conversation log gets a readable max-height', () => {
  assert.match(src('styles.css'), /\.conversation-log \{ max-height: min\(60vh, 560px\);/);
});

test('standalone pages title with h1; tab pages keep h2 under their area h1', () => {
  for (const [file, id] of [['tasks-view.ts', 'tasks-heading'], ['learn-view.ts', 'learn-heading'], ['learn-view.ts', 'mission-heading'], ['project-detail-view.ts', 'project-detail-heading'], ['dashboard-view.tsx', 'dashboard-heading'], ['approvals-view.ts', 'approvals-heading']] as const) {
    assert.match(src(file), new RegExp(`<h1[^>]*id="${id}"|h\\('h1', \\{[^}]*id: '${id}'`), `${file}: #${id} must be an h1`);
  }
  for (const [file, id] of [['settings-view.tsx', 'settings-heading'], ['agents-view.ts', 'agents-heading'], ['providers-view.ts', 'providers-heading']] as const) {
    assert.match(src(file), new RegExp(`<h2[^>]*id="${id}"|h\\('h2', \\{[^}]*id: '${id}'`), `${file}: #${id} stays an h2 under the area title`);
  }
});

test('every button carries a class (no reliance on the bare-button fallback style)', () => {
  const dir = new URL('../src/', import.meta.url);
  const bare: string[] = [];
  for (const file of readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && f !== 'shell.tsx')) {
    const s = readFileSync(new URL(file, dir), 'utf8');
    const scan = (re: RegExp, open: string, close: string, startDepth: number, endsAtDepth0: (c: string) => boolean): void => {
      for (const m of s.matchAll(re)) {
        let i = (m.index ?? 0) + m[0].length;
        let d = startDepth;
        const from = i;
        while (i < s.length && !(d === 0 && endsAtDepth0(s[i] as string))) { if (s[i] === open) d++; else if (s[i] === close) d--; i++; }
        if (!s.slice(from, i).includes('className')) bare.push(`${file}:${s.slice(0, m.index).split('\n').length}`);
      }
    };
    scan(/h\(\s*'button',\s*\{/g, '{', '}', 1, () => true);
    scan(/<button\b/g, '{', '}', 0, (c) => c === '>');
  }
  assert.deepEqual(bare, []);
});
