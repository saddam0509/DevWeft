import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatAgentLogLine } from './agent-log.ts';

const j = (o: unknown): string => JSON.stringify({ timestamp: 1797175806633, sessionID: 'ses_abc', ...(o as object) });

test('text event becomes one short agent line', () => {
  const r = formatAgentLogLine(j({ type: 'text', part: { type: 'text', text: 'Reading\nthe  spec now' } }));
  assert.deepEqual(r, { tag: 'agent', text: 'Reading the spec now', tone: 'info' });
});

test('tool_use shows tool name and short target', () => {
  assert.deepEqual(formatAgentLogLine(j({ type: 'tool_use', part: { type: 'tool', tool: 'read', state: { status: 'completed', input: { filePath: 'src/a.ts' }, output: 'x'.repeat(5000) } } })), { tag: 'tool', text: 'read src/a.ts', tone: 'info' });
  assert.equal(formatAgentLogLine(j({ type: 'tool_use', part: { tool: 'bash', state: { input: { command: 'npm test' } } } }))?.text, 'bash npm test');
  assert.equal(formatAgentLogLine(j({ type: 'tool_use', part: { tool: 'bash', state: { status: 'error', input: { command: 'x' } } } }))?.tone, 'error');
});

test('tool_use with unknown shape falls back to the tool word', () => {
  assert.equal(formatAgentLogLine(j({ type: 'tool_use' }))?.text, 'tool');
});

test('step_start dropped, step_finish ok, errors error-toned', () => {
  assert.equal(formatAgentLogLine(j({ type: 'step_start', part: {} })), null);
  assert.deepEqual(formatAgentLogLine(j({ type: 'step_finish', part: { reason: 'stop' } })), { tag: 'step', text: 'done', tone: 'ok' });
  assert.deepEqual(formatAgentLogLine(j({ type: 'error', error: { name: 'APIError', data: { message: 'quota exceeded' } } })), { tag: 'error', text: 'quota exceeded', tone: 'error' });
});

test('unknown event type shows its type; non-JSON passes through sanitised; blank dropped', () => {
  assert.equal(formatAgentLogLine(j({ type: 'weird' }))?.text, 'weird');
  assert.deepEqual(formatAgentLogLine('hello \u001b[31mred\u001b[0m'), { tag: 'log', text: 'hello [31mred [0m', tone: 'info' });
  assert.equal(formatAgentLogLine('   '), null);
  assert.equal(formatAgentLogLine('{not json')?.tag, 'log');
});

// Shapes copied from a real OpenCode 2.4.4 `run --format json` task log
// (2026-12-13 concurrent run); values are synthetic.
test('real OpenCode event shapes: read, write, shell, execute, text, step_finish', () => {
  const ev = (o: unknown) => JSON.stringify(o);
  const tool = (name: string, input: Record<string, string>) => ev({ type: 'tool_use', timestamp: 1, part: { partID: 'p', type: 'tool', tool: name, state: { status: 'completed', input, output: 'x', title: 't', metadata: {}, time: { start: 1, end: 2 } } } });
  assert.deepEqual(formatAgentLogLine(tool('read', { path: 'math.js' })), { tag: 'tool', text: 'read math.js', tone: 'info' });
  assert.deepEqual(formatAgentLogLine(tool('write', { path: 'reverse.js', content: 'SECRET-BODY' })), { tag: 'tool', text: 'write reverse.js', tone: 'info' });
  assert.deepEqual(formatAgentLogLine(tool('shell', { command: 'npm test' })), { tag: 'tool', text: 'shell npm test', tone: 'info' });
  assert.deepEqual(formatAgentLogLine(tool('execute', { code: 'x' })), { tag: 'tool', text: 'execute', tone: 'info' });
  assert.deepEqual(formatAgentLogLine(ev({ type: 'text', timestamp: 1, part: { type: 'text', text: 'All tests pass.\n', time: { start: 1, end: 2 } } })), { tag: 'agent', text: 'All tests pass.', tone: 'info' });
  assert.deepEqual(formatAgentLogLine(ev({ type: 'step_finish', timestamp: 1, part: { type: 'step-finish', reason: 'stop', cost: 0, tokens: { input: 1, output: 1 } } })), { tag: 'step', text: 'done', tone: 'ok' });
  assert.equal(formatAgentLogLine(ev({ type: 'step_start', timestamp: 1, part: { type: 'step-start' } })), null);
});
