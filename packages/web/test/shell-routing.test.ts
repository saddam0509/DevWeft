// web-premium-shell pure models: hash router, connection reducer, diff split
// (tasks 2.1, 2.2, 3.1; DW-003/DW-021/DW-024; ADR-018/019).
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { formatRoute, parseRoute, samePage } from '../src/router.ts';
import { parseInstalledMissions } from '../src/learning-paths-view.ts';
import { nextConnection, pageLevelFailure, type ConnectionEvent, type ConnectionState } from '../src/connection.ts';
import { highlightLine, parseDiffFiles } from '../src/diff-files.ts';
import { SECTION_IDS } from '../src/sections.ts';

test('every section round-trips through the hash', () => {
  for (const section of SECTION_IDS) assert.equal(parseRoute(formatRoute({ section, projectId: 'demo' }), 'demo').section, section, section);
});

test('task page, filters and unknown routes', () => {
  const task = parseRoute('#/p/demo-alpha/tasks/alpha-05/changes');
  assert.deepEqual([task.section, task.projectId, task.taskId, task.taskTab], ['tasks', 'demo-alpha', 'alpha-05', 'changes']);
  assert.deepEqual(parseRoute('#/p/demo/tasks?state=ready&q=a%20b').query, { state: 'ready', q: 'a b' });
  const unknown = parseRoute('#/does/not/exist', 'demo');
  assert.deepEqual([unknown.section, unknown.projectId], ['dashboard', 'demo']);
});

test('a stopped controller never stays Connected', () => {
  const run = (...types: ConnectionEvent['type'][]): ConnectionState =>
    types.reduce<ConnectionState>((s, type) => nextConnection(s, { type }), 'checking');
  assert.equal(run('open', 'error'), 'reconnecting');
  assert.equal(run('open', 'error', 'timeout'), 'unreachable');
  assert.equal(run('open', 'probe-fail'), 'unreachable');
  assert.equal(run('open', 'error', 'open'), 'online');
});

test('diff splits per file, and `-- ` / `++ ` content inside a hunk is not a header', () => {
  const diff = [
    'diff --git a/q.sql b/q.sql', '--- a/q.sql', '+++ b/q.sql', '@@ -1,2 +1,2 @@', '--- old comment', '+++ new', ' select 1;',
    'diff --git a/n.txt b/n.txt', 'new file mode 100644', '--- /dev/null', '+++ b/n.txt', '@@ -0,0 +1 @@', '+hi', '',
  ].join('\n');
  const files = parseDiffFiles(diff);
  assert.deepEqual(files.map((f) => [f.path, f.status, f.added, f.removed]), [['q.sql', 'modified', 1, 1], ['n.txt', 'added', 1, 0]]);
  assert.equal(files[0]!.rows[1]!.text, '-- old comment');
  assert.equal(highlightLine('const x = "<b>"').map((t) => t.text).join(''), 'const x = "<b>"');
});

test('tokens.css is imported at the top level: an @import after any block is silently dropped', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(css.trimStart(), /^@import "\.\/tokens\.css";/);
});

test('stylesheet declares no more than ten font sizes (spec: font sizes stay within the scale)', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const sizes = new Set([...css.matchAll(/font-size:\s*([^;}]+)/g)].map((m) => m[1]!.trim()));
  assert.ok(sizes.size <= 10, [...sizes].join(', '));
});

test('padding/margin/gap use only the 4/8 grid scale (tokens.css: space-0..space-16)', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const SPACING_SCALE = [0, 2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64];
  // Off-scale raw px values in padding/margin/gap must not appear; every
  // value is either 0, a var(--space-*) token, or a value on the 4/8 grid.
  const violations: string[] = [];
  const lines = css.split('\n');
  for (const [index, line] of lines.entries()) {
    const lineNo = index + 1;
    for (const prop of ['padding', 'margin', 'gap']) {
      const match = new RegExp(`${prop}:\\s*([^;}]+)`).exec(line);
      if (!match) continue;
      const value = match[1]!;
      if (value.includes('var(--space')) continue; // token, on scale by definition
      for (const pxMatch of value.matchAll(/(-?\d+)px/g)) {
        const px = parseInt(pxMatch[1]!, 10);
        // ±1px are hairline offsets (sr-only clip, tab underline overlap), not spacing.
        if (Math.abs(px) !== 1 && !SPACING_SCALE.includes(Math.abs(px))) {
          violations.push(`line ${lineNo}: ${prop}: ${value.trim()} (raw ${px}px off-scale)`);
        }
      }
    }
  }
  assert.deepEqual(violations, [], 'off-scale padding/margin/gap values');
});

test('highlightLine: # is a comment in shell/Python/YAML files only', () => {
  const comment = (line: string, path: string): boolean => highlightLine(line, path).some((t) => t.kind === 'com');
  for (const path of ['index.html', 'src/styles.css', 'README.md']) assert.equal(comment('#search, #list li { margin: 0 }', path), false, path);
  for (const path of ['run.sh', 'a/b.py', 'ci.yml', 'Dockerfile', '.gitignore']) assert.equal(comment('# note', path), true, path);
  assert.equal(comment('// note', 'a.ts'), true);
});

test('the open Learn mission lives in the URL, so reload and back keep it', () => {
  const hash = formatRoute({ section: 'learn', projectId: 'demo', missionId: 'data-sql-001' });
  assert.equal(hash, '#/learn/data-sql-001');
  assert.deepEqual(parseRoute(hash, 'demo'), { section: 'learn', projectId: 'demo', missionId: 'data-sql-001', query: {} });
  assert.equal(parseRoute('#/learn', 'demo').missionId, undefined);
  assert.equal(samePage(parseRoute(hash), parseRoute('#/learn')), false);
});

test('the installed-mission list narrows to catalogue entries', () => {
  assert.deepEqual(parseInstalledMissions({ missions: [{ id: 'm', title: 'M', chapters: [{ id: 'c', title: 'C', checks: ['file-exists'] }] }, { id: 1 }] }).map((m) => [m.id, m.chapters]), [['m', [{ id: 'c', title: 'C', checks: ['file-exists'] }]]]);
  assert.deepEqual(parseInstalledMissions(null), []);
});

// WUX-14: one page-level failure (one Retry) only while the controller is unreachable.
test('pageLevelFailure: only the unreachable state replaces the page', () => {
  assert.equal(pageLevelFailure('unreachable')?.kind, 'unreachable');
  assert.equal(pageLevelFailure('unreachable')?.retryable, true);
  for (const s of ['online', 'checking', 'reconnecting'] as const) assert.equal(pageLevelFailure(s), null);
});
