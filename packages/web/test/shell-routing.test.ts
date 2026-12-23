// web-premium-shell pure models: hash router, connection reducer, diff split
// (tasks 2.1, 2.2, 3.1; DW-003/DW-021/DW-024; ADR-018/019).
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { formatRoute, parseRoute } from '../src/router.ts';
import { nextConnection, type ConnectionEvent, type ConnectionState } from '../src/connection.ts';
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
