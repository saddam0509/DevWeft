import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { enqueueInput, keyInput, screenBytes, sortSessions, type InputBody, type SessionRow } from '../src/session-model.ts';
import { NewSessionForm, SessionList } from '../src/session-view.ts';
import { formatRoute, parseRoute } from '../src/router.ts';

const row = (id: string, status: string, createdAt: number, projectId = 'demo'): SessionRow =>
  ({ id, status, createdAt, projectId, agentId: 'shell', model: null });

test('sessions: project filter, waiting first, then running, then ended, newest first', () => {
  const rows = [row('a', 'exited', 5), row('b', 'running', 1), row('c', 'waiting', 1), row('d', 'running', 3), row('e', 'waiting', 9, 'other')];
  assert.deepEqual(sortSessions(rows, 'demo').map((r) => r.id), ['c', 'd', 'b', 'a']);
  assert.equal(sortSessions(rows, '').length, 5);
});

test('session list: waiting mark, Kill for live, Revive for ended, text stays inert', () => {
  const html = renderToStaticMarkup(createElement(SessionList, {
    rows: [{ ...row('dw-1', 'waiting', 0), name: '<img src=x>' }, row('dw-2', 'exited', 0)],
    now: 1000, busy: false, onOpen: () => {}, onKill: () => {}, onRevive: () => {},
  }));
  assert.match(html, /st-row-waiting/);
  assert.match(html, /br-state-waiting/);
  assert.match(html, /Kill session &lt;img src=x&gt; dw-1/);
  assert.match(html, /Revive session shell dw-2/);
  assert.doesNotMatch(html, /<img|Revive session &lt;img/);
});

test('new session form offers shell plus installed CLIs and needs a project', () => {
  const props = { clis: [{ id: 'codex', label: 'Codex', models: ['m1'] }], values: { agentId: 'codex', model: '', prompt: '' }, busy: false, onChange: () => {}, onSubmit: () => {} };
  const html = renderToStaticMarkup(createElement(NewSessionForm, { ...props, projectId: 'demo' }));
  assert.match(html, /value="shell"/);
  assert.match(html, /value="codex"/);
  assert.match(html, /st-prompt/);
  assert.match(renderToStaticMarkup(createElement(NewSessionForm, { ...props, projectId: '' })), /Select a project/);
});

test('xterm data maps to the input body', () => {
  const keys: Array<[string, string]> = [
    ['\r', 'Enter'], ['\x7f', 'BSpace'], ['\t', 'Tab'], ['\x1b', 'Escape'], ['\x1b[Z', 'BTab'], ['\x1b[A', 'Up'], ['\x1bOB', 'Down'],
    ['\x1b[C', 'Right'], ['\x1b[D', 'Left'], ['\x1b[H', 'Home'], ['\x1b[1;5C', 'C-Right'], ['\x1b[3~', 'DC'], ['\x03', 'C-c'], ['\x04', 'C-d'], ['\x1bb', 'M-b'],
  ];
  for (const [data, key] of keys) assert.deepEqual(keyInput(data), { keys: [key] }, JSON.stringify(data));
  assert.deepEqual(keyInput('echo dw-42'), { text: 'echo dw-42' });
  assert.deepEqual(keyInput('a\r\nb\rc'), { text: 'a\nb\nc' });
  assert.equal(keyInput('\x1b[?1;2c'), null);
});

test('queued input merges without reordering (server sends text before keys)', () => {
  const queue: InputBody[] = [];
  for (const d of ['l', 's', '\r', '\t', 'x']) enqueueInput(queue, keyInput(d)!);
  assert.deepEqual(queue, [{ text: 'ls', keys: ['Enter', 'Tab'] }, { text: 'x' }]);
});

test('screen redraw: clear, CRLF, no trailing blank rows', () => {
  assert.equal(screenBytes('$ echo\ndw-42\n\n\n'), '\x1bc$ echo\r\ndw-42');
});

test('session route round-trips', () => {
  const hash = formatRoute({ section: 'sessions', sessionId: 'dw-0123456789' });
  assert.equal(hash, '#/agents/sessions/dw-0123456789');
  assert.equal(parseRoute(hash).sessionId, 'dw-0123456789');
});
