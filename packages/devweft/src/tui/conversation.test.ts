// R-I05: task conversation block and steering note in the TUI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import {
  beginSteer, createTuiModel, frameLines, helpText, setConversation, setProject, setSteerText, setTasks,
  submitSteer, cancelSteer, tuiActionForKey, TUI_HELP_LINE,
} from './model.ts';
import { conversationLine, isTerminalStatus, oneLine, parseConversation, STEER_QUEUED } from './conversation.ts';

const NOW = Date.parse('2026-12-14T10:00:00Z');
const E = (kind: 'note' | 'progress' | 'transition' | 'checkpoint', text: string, delivered?: boolean) => ({ at: NOW, kind, actor: 'x', text, delivered });

function base(status = 'running') {
  let s = createTuiModel();
  s = setProject(s, 'p1', 'demo');
  return setTasks(s, [{ id: 't1', status, projectId: 'p1', branch: 'b', attempt: 1, title: 'Task one' }]);
}

test('conversationLine prefixes actors and marks pending notes only', () => {
  assert.equal(conversationLine(E('note', 'use sqlite', false)), 'owner  use sqlite · pending');
  assert.equal(conversationLine(E('note', 'use sqlite', true)), 'owner  use sqlite');
  assert.equal(conversationLine(E('progress', 'step 2')), 'worker step 2');
  assert.equal(conversationLine(E('checkpoint', 'saved')), 'worker saved');
  assert.equal(conversationLine(E('transition', 'running')), 'ctrl   running');
});

test('control characters are stripped from entry text', () => {
  assert.equal(oneLine('a\u001b[31mred\u001b[0m\u0007b\nc\u009bd'), 'aredb cd');
  const s = setConversation(base(), 't1', [E('note', 'x\u001b]0;pwn\u0007y')]);
  const out = frameLines(s, 140, 40, NOW).join('\n');
  assert.ok(!out.includes('\u001b') && !out.includes('\u0007'));
  assert.match(out, /owner {2}xy/);
});

test('parseConversation drops malformed entries and rejects non-bodies', () => {
  assert.equal(parseConversation({}), null);
  assert.equal(parseConversation(null), null);
  assert.equal(parseConversation({ entries: [{ kind: 'bogus', text: 'x' }, { kind: 'note', text: 'ok', at: 1, actor: 'o', delivered: false }] })?.length, 1);
});

test('detail column shows the conversation block, unavailable and empty states', () => {
  const entries = [E('note', 'first'), E('progress', 'second'), E('transition', 'third'), E('note', 'fourth', false)];
  const shown = frameLines(setConversation(base(), 't1', entries), 140, 40, NOW).join('\n');
  assert.match(shown, /conversation/);
  assert.match(shown, /owner {2}fourth · pending/);
  // Round 2 item 5: the transition entry (`ctrl … third`) is NOT a human
  // conversation line — cards carry owner/worker text only, never raw
  // `ctrl reviewed -> integrated`-style transition bodies.
  assert.doesNotMatch(shown, /ctrl {3}third/);
  assert.doesNotMatch(shown, /ctrl/);
  assert.match(frameLines(setConversation(base(), 't1', null), 140, 40, NOW).join('\n'), /conversation unavailable/);
  assert.match(frameLines(setConversation(base(), 't1', []), 140, 40, NOW).join('\n'), /No conversation yet · Enter to steer/);
  // Not loaded yet (or for another task): round 2 item 5's empty line
  // renders in the centre (no block) — the word "conversation" appears
  // only there, never as a loaded block marker.
  const unloaded = frameLines(base(), 140, 40, NOW).join('\n');
  assert.match(unloaded, /No conversation yet · Enter to steer/);
  assert.doesNotMatch(unloaded, /SESSION t1 · conversation/);
  assert.doesNotMatch(frameLines(setConversation(base(), 'other', entries), 140, 40, NOW).join('\n'), /fourth/);
});

test('rows stay within the width at narrow terminals', () => {
  const s = setConversation(base(), 't1', [E('note', 'x'.repeat(300), false)]);
  for (const w of [60, 100, 140]) for (const l of frameLines(s, w, 30, NOW)) assert.ok([...l].length <= w, `${w}: ${l}`);
});

test('Enter twice on a focused task opens the steer prompt; Enter sends trimmed text, empty sends nothing, Esc cancels (D6)', () => {
  // D6 single Enter rule: `n` is the new-task picker now; steering is
  // Enter on the focused task (second press, renderer composer).
  assert.equal(tuiActionForKey('n', {}, 'tasks', false).type, 'new-task-open');
  assert.deepEqual(tuiActionForKey('', { return: true }, 'tasks', false, { mcFocus: 'tasks', mcCols: 160 }), { type: 'enter-focus' });
  let s = beginSteer(base());
  assert.deepEqual(s.steering, { taskId: 't1', text: '' });
  assert.match(frameLines(s, 100, 24, NOW).join('\n'), /steer t1 › ▏/);
  s = setSteerText(s, '  use sqlite\u001b[0m  ');
  assert.match(frameLines(s, 100, 24, NOW).join('\n'), /steer t1 › {3}use sqlite {2}▏/);
  const sent = submitSteer(s);
  assert.deepEqual(sent.send, { taskId: 't1', text: 'use sqlite' });
  assert.equal(sent.state.steering, null);
  assert.equal(submitSteer(setSteerText(beginSteer(base()), '   ')).send, null);
  assert.equal(cancelSteer(beginSteer(base())).steering, null);
});

test('terminal states cannot be steered', () => {
  for (const st of ['done', 'integrated', 'approved-merge', 'rejected', 'failed']) {
    const s = beginSteer(base(st));
    assert.equal(s.steering, null);
    assert.equal(s.approvalMessage, `task is ${st}; no further worker attempt will read a note`);
  }
});

test('help documents the new-task and filter keys (D6)', () => {
  assert.match(TUI_HELP_LINE, /n new task/);
  assert.match(TUI_HELP_LINE, /f filter/);
  assert.match(helpText(createTuiModel()), /n {2}new task/);
});

test('NO_COLOR frames carry no colour codes with a conversation shown', () => {
  const s = { ...setConversation(base(), 't1', [E('note', 'hi', false)]), noColor: true };
  assert.doesNotMatch(frameLines(s, 120, 30, NOW).join('\n'), /\u001b\[/);
});

// ---- Ink harness: key flow against fake seams ----
process.env['CI'] = 'false';
process.env['CONTINUOUS_INTEGRATION'] = 'false';
type Port = typeof import('./index.ts');
let port: Port | null = null;
const inkMissing = await import('./index.ts').then((m) => { port = m; return false as const; }, () => 'ink and react are not installed (run npm ci)');
const tick = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const strip = (t: string): string => t.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '');

test('n then Enter posts the note and shows the queued line; 4xx message shows inline', { skip: inkMissing }, async () => {
  const stdout = new PassThrough() as PassThrough & { columns: number; rows: number; isTTY: boolean };
  stdout.columns = 120; stdout.rows = 30; stdout.isTTY = true;
  let buf = '';
  stdout.on('data', (c: Buffer) => { buf += c.toString('utf8'); });
  const stdin = new PassThrough() as PassThrough & { isTTY: boolean; setRawMode: (m: boolean) => void };
  stdin.isTTY = true; stdin.setRawMode = () => {};
  const posted: Array<[string, string]> = [];
  let refuse = false;
  const wait = async (re: RegExp): Promise<void> => {
    const end = performance.now() + 10_000;
    while (!re.test(strip(buf)) && performance.now() < end) await tick(10);
    assert.match(strip(buf), re);
  };
  const inst = (port as Port).renderTui({
    events: { follow: (h) => { h.onStatus('connected'); return () => {}; } },
    tasks: { listTasks: async () => [{ id: 't1', status: 'running', projectId: 'p1', branch: 'b', attempt: 1, title: 'T' }] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    conversation: {
      getConversation: async () => [E('note', 'earlier', true)],
      sendNote: async (id, text) => { posted.push([id, text]); return refuse ? { ok: false, message: 'note too long' } : { ok: true }; },
    },
  }, { stdout, stdin });
  try {
    await wait(/owner {2}earlier/);
    // D6 single Enter rule: first Enter focuses t1's session, second Enter
    // opens the steer composer (`n` is the new-task picker now).
    // The session pane already shows `SESSION t1`, so this Enter changes no
    // visible cell and an idle TUI no longer resends an unchanged frame
    // (tui-idle-no-repaint): keep the buffer and let the focus commit.
    stdin.write('\r');
    await wait(/SESSION t1/);
    await tick(250);
    buf = ''; stdin.write('\r');
    await wait(/steer t1 › /);
    buf = ''; stdin.write('go left');
    await wait(/steer t1 › go left/);
    buf = ''; stdin.write('\r');
    await wait(/note queued — delivered when the worker next calls the controller/);
    assert.deepEqual(posted, [['t1', 'go left']]);
    refuse = true;
    buf = ''; stdin.write('\r'); await wait(/steer t1 › ▏/);
    buf = ''; stdin.write('again'); await wait(/steer t1 › again/);
    buf = ''; stdin.write('\r');
    await wait(/note too long/);
  } finally { inst.unmount(); }
  assert.ok(STEER_QUEUED.length > 0);
});

test('awaiting-review cannot be steered: no further attempt reads notes (R-K16 F4)', () => {
  assert.equal(isTerminalStatus('awaiting-review'), true);
  assert.equal(isTerminalStatus('checkpointed'), false);
});
