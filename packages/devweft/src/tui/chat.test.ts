// Focus Chat Mode pure model helpers (R-I05 chat surface).
// TDD: tests first, no Ink/React, deterministic under node:test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  beginChat, cancelChat, setChatInput, scrollChat, submitChat, chatRowsFor, chatPromptText,
  createTuiModel, setConversation, setTasks, setProject,
} from './model.ts';

const NOW = Date.parse('2026-12-14T10:00:00Z');
const E = (kind: 'note' | 'progress' | 'transition' | 'checkpoint', text: string, delivered?: boolean) => ({ at: NOW, kind, actor: 'x', text, delivered });

function base(status = 'running') {
  let s = createTuiModel();
  s = setProject(s, 'p1', 'demo');
  return setTasks(s, [{ id: 't1', status, projectId: 'p1', branch: 'b', attempt: 1, title: 'Task one' }]);
}

// ---- beginChat / cancelChat -----------------------------------------------

test('beginChat activates chat mode for the task and clears input/scroll', () => {
  const s = base();
  const c = beginChat(s, 't1');
  assert.equal(c.chatMode, true);
  assert.equal(c.chatTaskId, 't1');
  assert.equal(c.chatInput, '');
  assert.equal(c.chatScroll, 0);
  assert.equal(c.approvalMessage, null);
});

test('cancelChat resets chat fields back to normal view', () => {
  let s = beginChat(base(), 't1');
  s = setChatInput(s, 'use sqlite');
  s = scrollChat(s, -1); // scroll up to set non-zero scroll
  const c = cancelChat(s);
  assert.equal(c.chatMode, false);
  assert.equal(c.chatTaskId, null);
  assert.equal(c.chatInput, '');
  assert.equal(c.chatScroll, 0);
});

test('cancelChat on a non-chat state is a no-op (same object)', () => {
  const s = base();
  assert.equal(cancelChat(s), s);
});

// ---- setChatInput ---------------------------------------------------------

test('setChatInput caps at STEER_NOTE_MAX (2000 chars)', () => {
  const long = 'x'.repeat(5000);
  const c = setChatInput(base(), long);
  assert.equal(c.chatInput.length, 2000);
  assert.equal(c.chatInput, 'x'.repeat(2000));
});

test('setChatInput strips control characters', () => {
  const c = setChatInput(base(), 'a\u001b[31mred\u001b[0m\u0007b\nc\u009bd');
  assert.equal(c.chatInput, 'aredb cd');
});

// ---- scrollChat -----------------------------------------------------------

test('scrollChat clamps at 0 (cannot scroll past the tail)', () => {
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', [E('note', 'one'), E('progress', 'two')]);
  // Scroll down (delta > 0) clamps at 0.
  s = scrollChat(s, 100);
  assert.equal(s.chatScroll, 0);
});

test('scrollChat grows toward history and clamps at the last entry', () => {
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', [E('note', 'one'), E('progress', 'two'), E('note', 'three')]);
  // Scroll up = delta is negative, which grows chatScroll toward history
  s = scrollChat(s, -1); // scroll up 1 → offset 1
  assert.equal(s.chatScroll, 1);
  s = scrollChat(s, -100); // scroll up further → clamped at max (entries.length - 1 = 2)
  assert.equal(s.chatScroll, 2);
});

test('scrollChat is a no-op when no conversation is loaded', () => {
  const s = beginChat(base(), 't1');
  assert.equal(scrollChat(s, 1), s);
});

// ---- submitChat -----------------------------------------------------------

test('submitChat returns a send intent for non-empty input and clears it', () => {
  let s = beginChat(base(), 't1');
  s = setChatInput(s, '  use sqlite  ');
  const out = submitChat(s);
  assert.deepEqual(out.send, { taskId: 't1', text: 'use sqlite' });
  assert.equal(out.state.chatInput, '');
  assert.equal(out.state.chatScroll, 0);
  assert.equal(out.state.chatMode, true);
});

test('submitChat returns null for empty input (refusal)', () => {
  const s = beginChat(base(), 't1');
  const out = submitChat(s);
  assert.equal(out.send, null);
  assert.equal(out.state.chatInput, '');
});

test('submitChat returns null when chat mode is not active', () => {
  const out = submitChat(base());
  assert.equal(out.send, null);
});

test('submitChat returns null when chatTaskId is null', () => {
  let s = beginChat(base(), 't1');
  s = cancelChat(s);
  const out = submitChat(s);
  assert.equal(out.send, null);
});

// ---- chatRowsFor ----------------------------------------------------------

test('chatRowsFor with no task selected shows honest empty state', () => {
  const rows = chatRowsFor(base(), 120, 24);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /No task selected/);
  assert.match(text, /Open a task/);
});

test('chatRowsFor shows "No conversation yet" when conversation is empty', () => {
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', []);
  const rows = chatRowsFor(s, 120, 24);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /No conversation yet/);
  assert.match(text, /type below and press Enter/);
});

test('chatRowsFor shows "conversation unavailable" when load failed', () => {
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', null);
  const rows = chatRowsFor(s, 120, 24);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /conversation unavailable/);
});

test('chatRowsFor renders owner/worker conversation entries', () => {
  const entries = [E('note', 'use sqlite'), E('progress', 'step 2'), E('note', 'done', true)];
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', entries);
  const rows = chatRowsFor(s, 140, 30);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /owner  use sqlite/);
  assert.match(text, /worker step 2/);
  assert.match(text, /owner  done/);
});

test('chatRowsFor truncates long lines to width', () => {
  let s = beginChat(base(), 't1');
  s = setConversation(s, 't1', [E('note', 'x'.repeat(500))]);
  const rows = chatRowsFor(s, 60, 30);
  for (const r of rows) {
    const line = r.segs.map((s) => s.text).join('');
    assert.ok([...line].length <= 60, `line too long: ${line}`);
  }
});

test('chatRowsFor includes the bottom input prompt row', () => {
  let s = beginChat(base(), 't1');
  s = setChatInput(s, 'ping');
  const rows = chatRowsFor(s, 120, 24);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /chat t1 › ping▏/);
});

test('chatRowsFor header shows the task status', () => {
  let s = base(); // sets up task t1 with 'running' status
  s = beginChat(s, 't1');
  s = setConversation(s, 't1', []);
  const rows = chatRowsFor(s, 120, 24);
  const text = rows.map((r) => r.segs.map((s) => s.text).join('')).join('\n');
  assert.match(text, /chat t1 · running/);
});

// ---- chatPromptText -------------------------------------------------------

test('chatPromptText formats the input line', () => {
  let s = beginChat(base(), 't1');
  s = setChatInput(s, 'hello');
  assert.equal(chatPromptText(s, 120), 'chat t1 › hello▏');
});

test('chatPromptText is empty when chat mode is off', () => {
  assert.equal(chatPromptText(base(), 120), '');
});