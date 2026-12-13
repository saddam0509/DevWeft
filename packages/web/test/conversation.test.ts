// R-H13: task-scoped conversation view + composer rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import { actorLabel, canSend, composedText, isTerminalStatus } from '../src/conversation.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed';
const NOW = Date.parse('2026-12-11T12:00:00Z');

test('composer rules: trims, strips controls, blocks empty/oversized/terminal/in-flight', () => {
  assert.equal(composedText('  hi\u0000 there\n '), 'hi there');
  assert.equal(canSend('  ', 'running', false), false);
  assert.equal(canSend('x'.repeat(2001), 'running', false), false);
  assert.equal(canSend('ok', 'integrated', false), false);
  assert.equal(canSend('ok', 'running', true), false);
  assert.equal(canSend('ok', 'running', false), true);
  assert.equal(isTerminalStatus('rejected'), true);
  assert.equal(isTerminalStatus('running'), false);
  assert.equal(isTerminalStatus('awaiting-review'), true); // no further attempt reads notes
  assert.equal(isTerminalStatus('retryable'), false);
});

test('actor labels', () => {
  assert.equal(actorLabel({ at: 0, kind: 'note', actor: 'ui', text: '' }), 'Owner');
  assert.equal(actorLabel({ at: 0, kind: 'checkpoint', actor: 'w', text: '' }), 'Worker');
  assert.equal(actorLabel({ at: 0, kind: 'transition', actor: 'c', text: '' }), 'Controller');
});

async function render(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/conversation.ts');
  return renderToStaticMarkup(React.createElement(mod.ConversationSection as never, { onDraft: () => undefined, onSend: () => undefined, now: NOW, ...props }));
}

test('renders entries with delivery tags, composer label, placeholder and the pull-delivery helper', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({
    status: 'running', draft: 'hello', sending: false, error: 'The controller said no',
    entries: [
      { at: NOW - 60_000, kind: 'note', actor: 'ui', text: 'use tabs', delivered: false },
      { at: NOW - 30_000, kind: 'note', actor: 'ui', text: 'be brief', delivered: true },
      { at: NOW - 20_000, kind: 'checkpoint', actor: 'worker', text: 'half done' },
      { at: NOW - 10_000, kind: 'transition', actor: 'scheduler', text: 'ready -> leased' },
    ],
  });
  assert.match(html, /<h3[^>]*>Conversation</);
  assert.match(html, /Owner[\s\S]*pending delivery/);
  assert.match(html, />delivered</);
  assert.match(html, />Worker</);
  assert.match(html, />Controller</);
  assert.match(html, /<label[^>]*>Steer this task</);
  assert.match(html, /placeholder="Steer the selected agent…"/);
  assert.match(html, /Delivered when the worker next calls the controller/);
  assert.match(html, /role="alert"[^>]*>The controller said no/);
  assert.match(html, />5\/2000</);
  assert.doesNotMatch(html, /<textarea[^>]*disabled/);
});

test('terminal task: composer disabled with the reason', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render({ status: 'integrated', draft: '', sending: false, error: null, entries: [] });
  assert.match(html, /<textarea[^>]*disabled/);
  assert.match(html, /This task is integrated; no further worker attempt will read a note/);
  assert.match(html, /<button[^>]*disabled/);
});
