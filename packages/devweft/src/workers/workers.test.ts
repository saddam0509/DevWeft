import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  classifyWorkerOutput,
  findScopeConflicts,
  normaliseScopePath,
  parseFileScope,
  scopePathsOverlap,
} from './index.ts';

test('file scope is read from paths and globs, never from prose', () => {
  assert.deepEqual(parseFileScope('Files: src/store/portable.ts, packages/web/main.tsx'), [
    'src/store/portable.ts',
    'packages/web/main.tsx',
  ]);
  assert.deepEqual(parseFileScope('- `src/store/*.ts`\n- docs/README.md'), [
    'src/store/*.ts',
    'docs/README.md',
  ]);
  // Backslashes, a leading ./ and a trailing / are normalised.
  assert.deepEqual(parseFileScope('Files: .\\packages\\devweft\\src\\cli\\'), ['packages/devweft/src/cli']);
  assert.deepEqual(parseFileScope('.\\packages\\devweft\\src\\cli\\store.ts'), ['packages/devweft/src/cli/store.ts']);
  // Ordinary scope prose has no path signal.
  assert.deepEqual(parseFileScope('Only the store import path, no UI work'), []);
  assert.equal(normaliseScopePath('hello'), null);
  assert.equal(normaliseScopePath('src/'), 'src');
});

test('two claims overlap on the same file, a directory or a glob', () => {
  assert.equal(scopePathsOverlap('src/a.ts', 'src/a.ts'), true);
  assert.equal(scopePathsOverlap('src/store', 'src/store/portable.ts'), true);
  assert.equal(scopePathsOverlap('src/store/*.ts', 'src/store/portable.ts'), true);
  assert.equal(scopePathsOverlap('src/**', 'src/deep/file.ts'), true);
  assert.equal(scopePathsOverlap('portable.ts', 'src/store/portable.ts'), true);
  assert.equal(scopePathsOverlap('src/a.ts', 'src/b.ts'), false);
  assert.equal(scopePathsOverlap('docs/*.md', 'src/store/portable.ts'), false);
});

test('a running claim blocks a newcomer; a task with no scope is never blocked', () => {
  const active = [{ taskId: 't1', paths: ['src/store/portable.ts'] }];
  assert.equal(findScopeConflicts({ taskId: 't2', paths: [] }, active).length, 0);
  const blocked = findScopeConflicts({ taskId: 't2', paths: ['src/store/portable.ts'] }, active);
  assert.equal(blocked.length, 1);
  assert.equal(blocked[0]?.holderTaskId, 't1');
  assert.equal(findScopeConflicts({ taskId: 't2', paths: ['src/cli/store.ts'] }, active).length, 0);
});

test('a worker line is working, a real question, or a provider stop', () => {
  const now = new Date(2026, 11, 19, 9, 0, 0).getTime();
  assert.equal(classifyWorkerOutput('Edited 3 files; tests pass', { now }).state, 'working');
  assert.equal(classifyWorkerOutput('Which branch should I use?', { now }).state, 'needs-input');
  assert.equal(classifyWorkerOutput('Continue? (y/n)', { now }).state, 'needs-input');
  const stop = classifyWorkerOutput("You've hit your usage limit. Upgrade for more usage.", { now });
  assert.equal(stop.state, 'provider-stop');
  assert.equal(stop.question, false, 'a disguised prompt is never a question');
  assert.equal(classifyWorkerOutput('', { now }).state, 'unknown');
});

test('JSON event lines: only the agent text part can be a question; tool calls and output never are', () => {
  const now = Date.parse('2026-12-24T00:00:00Z');
  const tool = JSON.stringify({ type: 'tool_use', part: { type: 'tool', tool: 'bash', state: { input: { command: 'grep "should I keep this?" README.md' }, output: 'Do you want to continue? (y/n)' } } });
  assert.equal(classifyWorkerOutput(tool, { now }).state, 'working', 'a "?" inside a tool call is not a question to the user');
  const step = JSON.stringify({ type: 'step_finish', part: { type: 'step-finish', reason: 'stop' } });
  assert.equal(classifyWorkerOutput(step, { now }).state, 'working');
  const ask = JSON.stringify({ type: 'text', part: { type: 'text', text: 'Which branch should I use for this change?' } });
  assert.equal(classifyWorkerOutput(ask, { now }).state, 'needs-input', 'the agent asking in its own words is still a question');
  assert.equal(classifyWorkerOutput('{not json? Do you want to continue?', { now }).state, 'needs-input', 'unparseable text is judged as plain text');
});
