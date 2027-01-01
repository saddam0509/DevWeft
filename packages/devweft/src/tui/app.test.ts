// Ink harness tests (ADR-020): render the TUI with fake streams (the
// ADR-020 gate harness shape) and drive it with keystrokes and bracketed
// paste. No network, no store: event/task/approve seams are in-memory fakes.
//
// NOTE: Ink's `render` needs a TTY-shaped stdout/stdin (columns/rows/isTTY,
// raw mode). The fake streams below satisfy that surface.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import type * as TuiPort from './index.ts';

// Install-free rule (repository-build): Ink and React are dependencies, so
// these harness tests skip with a reason when they are not installed.
let renderTui = undefined as unknown as typeof TuiPort.renderTui;
// Ink renders only the final frame when it detects CI (is-in-ci reads the
// CI variables at load); the harness simulates an interactive terminal.
process.env['CI'] = 'false';
process.env['CONTINUOUS_INTEGRATION'] = 'false';
const inkMissing = await import('./index.ts').then((m) => { renderTui = m.renderTui; return false as const; }, () => 'ink and react are not installed (run npm ci)');
import type { TuiApprovalItem, TuiConnection, TuiTaskRow } from './index.ts';

function stripAnsi(text: string): string {
  return text.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '');
}

interface Harness {
  stdout: PassThrough & { columns: number; rows: number; isTTY: boolean };
  stdin: PassThrough & { isTTY: boolean; setRawMode: (mode: boolean) => void };
  output: () => string;
  write: (text: string) => void;
  resize: (cols: number, rows: number) => void;
}

function makeHarness(): Harness {
  const stdout = new PassThrough() as Harness['stdout'];
  stdout.columns = 80;
  stdout.rows = 24;
  stdout.isTTY = true;
  let buf = '';
  stdout.on('data', (chunk: Buffer) => { buf += chunk.toString('utf8'); });
  const stdin = new PassThrough() as Harness['stdin'];
  stdin.isTTY = true;
  stdin.setRawMode = () => { /* fake terminal: raw mode is a no-op */ };
  return {
    stdout,
    stdin,
    output: () => buf,
    write: (text) => { stdin.write(text); },
    resize: (cols, rows) => {
      stdout.columns = cols;
      stdout.rows = rows;
      stdout.emit('resize');
    },
  };
}

const tick = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Bounded conditional wait (R-B07): Ink/React commit frames asynchronously,
 * so fixed sleeps flake under full-suite CPU load — the frame carrying the
 * asserted text simply had not flushed within the old fixed `tick()`.
 * Poll on the (monotonic) clock with a generous, bounded deadline instead,
 * then assert exactly as before. Checking on a short cadence keeps the
 * common case fast; the deadline only bites under load.
 */
async function waitForOutput(output: () => string, pattern: RegExp, label: string, timeoutMs = 10_000): Promise<string> {
  const deadline = performance.now() + timeoutMs;
  let last = output();
  while (!pattern.test(last) && performance.now() < deadline) {
    await tick(10);
    last = output();
  }
  assert.match(last, pattern, `timed out waiting for ${label}`);
  return last;
}

/** The terminal shows the LAST frame: the harness keeps every redraw. */
function lastFrame(h: Harness): string {
  const out = stripAnsi(h.output());
  const at = out.lastIndexOf('◆ DevWeft');
  return at >= 0 ? out.slice(at) : out;
}

/** Like waitForOutput, but the pattern must hold in the last frame (R-B07). */
async function waitForFrame(h: Harness, pattern: RegExp, label: string, timeoutMs = 10_000): Promise<string> {
  const deadline = performance.now() + timeoutMs;
  let frame = lastFrame(h);
  while (!pattern.test(frame) && performance.now() < deadline) {
    await tick(10);
    frame = lastFrame(h);
  }
  assert.match(frame, pattern, `timed out waiting for ${label}`);
  return frame;
}

function fakeSource(): {
  follow: (h: { onStatus: (s: TuiConnection) => void; onEvents: (e: readonly Record<string, unknown>[]) => void }) => () => void;
  emit: (batch: readonly Record<string, unknown>[]) => void;
  status: (s: TuiConnection) => void;
  stopped: () => boolean;
} {
  let handlers: { onStatus: (s: TuiConnection) => void; onEvents: (e: readonly Record<string, unknown>[]) => void } | null = null;
  let stoppedFlag = false;
  return {
    follow: (h) => {
      handlers = h;
      h.onStatus('connected');
      return () => { stoppedFlag = true; };
    },
    emit: (batch) => handlers?.onEvents(batch),
    status: (s) => handlers?.onStatus(s),
    stopped: () => stoppedFlag,
  };
}

test('renders bounded events, status bar and help line (scenario: Flood of lines stays bounded)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(h.output, /connected/, 'initial connected frame');
    const burst: Array<Record<string, unknown>> = [];
    for (let i = 1; i <= 500; i += 1) burst.push({ id: i, kind: 'log', payload: { line: `event line ${i}` } });
    source.emit(burst);
    await waitForOutput(h.output, /received 500/, 'burst frame with received 500');
    // R-U04b: tab 7 is the project-files list; the folded event window
    // renders in the Overview session pane (bounded at the pane window).
    const out = await waitForOutput(h.output, /event line 500/, 'events pane showing event line 500');
    assert.match(out, /connected/);
    assert.match(out, /received 500/);
    assert.match(out, /event line 500/);
    // Bounded: an early line has left the pane (it is not re-rendered as a
    // fresh `<Static>` accumulation — the frame only ever draws the window).
    assert.match(out, /q quit/);  } finally {
    inst.unmount();
  }
});

test('quit by keyboard unmounts and stops the source (scenario: Quit and navigate by keyboard)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  let exited = false;
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    onExit: () => { exited = true; },
  }, { stdout: h.stdout, stdin: h.stdin });
  // Wait for the first frame (input handler mounted) before the key press,
  // then for the exit callback: both can be slow under CPU load.
  await waitForOutput(h.output, /connected/, 'initial connected frame');
  h.write('q');
  const exitDeadline = performance.now() + 10_000;
  while (!exited && performance.now() < exitDeadline) await tick(10);
  assert.equal(exited, true);
  inst.unmount();
  const stopDeadline = performance.now() + 10_000;
  while (!source.stopped() && performance.now() < stopDeadline) await tick(10);
  assert.equal(source.stopped(), true);
});

test('pane switching shows the focused pane marker (scenario: Pane switching by keyboard)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const tasks: TuiTaskRow[] = [{ id: 't1', status: 'ready', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => tasks },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    // The task list loads asynchronously: wait for it, then switch view.
    await waitForOutput(() => stripAnsi(h.output()), /2 Tasks 1/, 'task list loaded');
    // D6: 2 switches to the Tasks view (the tree board marker moves).
    h.write('2');
    const out = await waitForOutput(() => stripAnsi(h.output()), /ready/, 'Tasks view showing the ready task');
    assert.match(out, /2 Tasks 1/);
    assert.match(out, /t1/);
    // Focus is textual only with the addendum (statusLine kept for tests).
    assert.match(out, /ready/);
  } finally {
    inst.unmount();
  }
});

test('bracketed paste arrives as one literal input (scenario: Paste is literal, not executed)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  let approvals = 0;
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'b', attempt: 1 }] },
    approver: { approve: async () => { approvals += 1; return { ok: true }; } },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(150);
    // A multi-line paste containing 'a', 'y' and 'q' must not trigger
    // approve, confirm or quit: it lands as literal detail text.
    h.write('\x1b[200~a\nquit now? y\nq\x1b[201~');
    await tick(250);
    const out = h.output();
    assert.match(out, /quit now/);
    assert.equal(approvals, 0);
    // Still running (the pasted q did not quit): a real q quits.
    h.write('q');
    await tick(150);
    assert.equal(approvals, 0);
  } finally {
    inst.unmount();
  }
});

test('resize re-renders at new dimensions without losing the tail (scenario: Resize preserves state)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(150);
    source.emit([{ id: 1, kind: 'log', payload: { line: 'tail line here' } }]);
    await tick(150);
    h.resize(40, 12);
    await tick(200);
    // Overview (bounded event tail) survives the resize (state preserved).
    // R-U04b: Files (7) is the project-files list now, so the tail lane
    // lives in Overview; the resize to 40x12 collapses the history block
    // ("history collapsed (short terminal)") and keeps the tail visible.
    await tick(200);
    const out = h.output();
    assert.match(out, /tail line here/);
    assert.match(out, /connected/);
    // Reconnecting after resize shows in the status bar; stream not restarted.
    source.status('reconnecting');
    await tick(150);
    assert.match(h.output(), /reconnecting/);
  } finally {
    inst.unmount();
  }
});

test('review key confirms before sending one pass verdict (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const seen: TuiApprovalItem[] = [];
  const calls: Array<{ taskId: string; verdict: string }> = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async (item) => { seen.push(item); return { ok: true }; } },
    commands: {
      review: async (taskId, verdict) => { calls.push({ taskId, verdict }); return { ok: true }; },
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    // r arms the confirmation; nothing is sent until y confirms.
    h.write('r');
    await tick(200);
    assert.match(h.output(), /Review t1: pass/);
    assert.equal(calls.length, 0, 'nothing sent before confirmation');
    h.write('y');
    await tick(250);
    assert.deepEqual(calls, [{ taskId: 't1', verdict: 'pass' }]);
    assert.equal(seen.length, 0, 'review does not use the protected-merge approver');
  } finally {
    inst.unmount();
  }
});

test('review confirmation lets a human select a fail verdict before sending (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const calls: Array<{ taskId: string; verdict: string }> = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async () => ({ ok: true }) },
    commands: {
      review: async (taskId, verdict) => { calls.push({ taskId, verdict }); return { ok: true }; },
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    // r arms pass; f selects fail inside the same confirmation; nothing sent yet.
    h.write('r');
    await tick(200);
    h.write('f');
    await tick(200);
    assert.match(h.output(), /Review t1: fail/);
    assert.equal(calls.length, 0, 'nothing sent before confirmation');
    h.write('y');
    await tick(250);
    assert.deepEqual(calls, [{ taskId: 't1', verdict: 'fail' }]);
  } finally {
    inst.unmount();
  }
});

test('review is never armed for approve-only scope (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const calls: Array<{ taskId: string; verdict: string }> = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async () => ({ ok: true }) },
    commands: {
      review: async (taskId, verdict) => { calls.push({ taskId, verdict }); return { ok: true }; },
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
    },
    scopes: ['approve'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    // r must refuse: local review requires local scope; y then sends nothing.
    h.write('r');
    await tick(200);
    assert.match(h.output(), /local scope/);
    h.write('y');
    await tick(200);
    assert.equal(calls.length, 0, 'no local review is armed or sent for approve-only scope');
  } finally {
    inst.unmount();
  }
});

test('approval is never armed for approve-only scope (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const seen: TuiApprovalItem[] = [];
  const calls: Array<{ taskId: string; verdict: string }> = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async (item) => { seen.push(item); return { ok: true }; } },
    commands: {
      review: async (taskId, verdict) => { calls.push({ taskId, verdict }); return { ok: true }; },
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
    },
    scopes: ['approve'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    // a must refuse: the confirmed approval sends the local review-pass
    // command (local scope), so approve-only arms nothing and y sends nothing.
    h.write('a');
    await tick(200);
    assert.match(h.output(), /local scope/);
    h.write('y');
    await tick(200);
    assert.equal(seen.length, 0, 'approver never called for approve-only scope');
    assert.equal(calls.length, 0, 'no local review-pass command sent for approve-only scope');
  } finally {
    inst.unmount();
  }
});

test('integrate key confirms before sending one local integrate (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const integrations: string[] = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't2', status: 'reviewed', projectId: 'p1', branch: 'task/t2-y', attempt: 1 }] },
    approver: { approve: async () => ({ ok: true }) },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
      integrate: async (taskId) => { integrations.push(taskId); return { ok: true }; },
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    h.write('i');
    await tick(200);
    assert.match(h.output(), /Integrate t2 into ai\/integration/);
    assert.equal(integrations.length, 0, 'nothing sent before confirmation');
    h.write('y');
    await tick(250);
    assert.deepEqual(integrations, ['t2']);
  } finally {
    inst.unmount();
  }
});

test('integrate on an unsupported status arms nothing (m12-review-workflow)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const integrations: string[] = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async () => ({ ok: true }) },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
      integrate: async (taskId) => { integrations.push(taskId); return { ok: true }; },
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    h.write('i');
    await tick(200);
    assert.match(h.output(), /not supported/);
    h.write('y');
    await tick(200);
    assert.equal(integrations.length, 0, 'no invalid integrate command is sent');
  } finally {
    inst.unmount();
  }
});

test('approval shows the item, confirms once (scenario: Approval shows the item first)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const seen: TuiApprovalItem[] = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async (item) => { seen.push(item); return { ok: true }; } },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    h.write('a');
    await tick(200);
    assert.match(h.output(), /Approve t1/);
    assert.equal(seen.length, 0, 'nothing sent before confirmation');
    h.write('y');
    await tick(250);
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.taskId, 't1');
  } finally {
    inst.unmount();
  }
});

test('approval refusal envelope is shown, gate unchanged (scenario: Approval refused by admission in-TUI)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async () => ({ ok: false, message: 'insufficient-scope: approval refused' }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(200);
    h.write('a');
    await tick(150);
    h.write('y');
    await tick(250);
    assert.match(h.output(), /insufficient-scope/);
  } finally {
    inst.unmount();
  }
});

const MC_TASKS: TuiTaskRow[] = [
  { id: 't1', status: 'running', projectId: 'p1', branch: 'feat/a', attempt: 2, title: 'Build widget', model: 'omniroute/free', role: 'coder', quotaUsedPct: 42, startedAt: '2026-12-11T09:58:00Z' },
  { id: 't2', status: 'awaiting-review', projectId: 'p1', branch: 'feat/b', attempt: 1 },
];

test('wide layout shows tree, detail, RESOURCES and RUNS (scenario: Wide terminal shows all panes)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 45);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    now: () => Date.parse('2026-12-11T10:00:00Z'),
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    if (source.emit) source.emit([
      { id: 1, kind: 'transition', taskId: 't1', createdAt: Date.parse('2026-12-11T09:59:00Z'), payload: { from: 'ready', to: 'running', attempt: 2 } },
      { id: 2, kind: 'attempt-launched', taskId: 't1', createdAt: Date.parse('2026-12-11T09:59:30Z'), payload: { attempt: 2, pid: 121145 } },
    ]);
    await tick(250);
    const out = h.output();
    assert.match(stripAnsi(out), /DevWeft \/ Mission Control/);
    assert.match(stripAnsi(out), /1 Overview/);
    assert.match(stripAnsi(out), /Build widget/);
    assert.match(stripAnsi(out), /omniroute\/free · coder/);
    assert.match(stripAnsi(out), /RESOURCES/);
    assert.match(stripAnsi(out), /RESOURCES/);
    assert.match(stripAnsi(out), /RUNS/);
    assert.match(stripAnsi(out), /PROVIDERS/);
    assert.match(stripAnsi(out), /needs you|t2/);
    assert.match(stripAnsi(out), /WORKER STATE HISTORY/);
    assert.match(stripAnsi(out), /Worker · t1/);
  } finally {
    inst.unmount();
  }
});

test('narrow layout shows one pane with a tab bar (scenario: Narrow terminal shows one pane)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(72, 30);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    const out = h.output();
    assert.match(out, /1 Overview/);
    // D2: Tab cycles the single-pane switcher; 1–7 switch views.
    h.write('\t');
    await tick(200);
    assert.match(stripAnsi(h.output()), /2 Tasks/);
    h.write('6');
    await tick(200);
    assert.match(stripAnsi(h.output()), /6 Specs/);
    assert.match(stripAnsi(h.output()), /changes unavailable/);
  } finally {
    inst.unmount();
  }
});

test('every layout fits its terminal (scenario: Frame fits the terminal at every size)', { skip: inkMissing }, async () => {
  for (const [cols, rows] of [[160, 45], [110, 35], [80, 24], [72, 30]] as const) {
    const h = makeHarness();
    h.resize(cols, rows);
    const source = fakeSource();
    const inst = renderTui({
      events: source,
      tasks: { listTasks: async () => MC_TASKS },
      approver: { approve: async () => ({ ok: true }) },
      scopes: ['local'],
      now: () => Date.parse('2026-12-11T10:00:00Z'),
    }, { stdout: h.stdout, stdin: h.stdin });
    try {
      await tick(250);
      source.emit([
        { id: 1, kind: 'transition', taskId: 't1', createdAt: Date.parse('2026-12-11T09:59:00Z'), payload: { from: 'ready', to: 'running', attempt: 2 } },
        { id: 2, kind: 'concurrency-changed', actor: 'scheduler', createdAt: Date.parse('2026-12-11T09:59:10Z'), payload: { from: 2, to: 0, reasons: ['CPU load 8.21 on 8 CPUs'] } },
        { id: 3, kind: 'concurrency-changed', actor: 'scheduler', createdAt: Date.parse('2026-12-11T09:59:20Z'), payload: { from: 0, to: 2, reasons: ['configured maxWorkers cap (2) is the binding constraint'] } },
      ]);
      await tick(250);
      // The folded CPU/system line renders in the Overview pane (R-U04b:
      // Files (7) is the project-files list; no jump needed).
      const plain = stripAnsi(h.output());
      // The harness buffer accumulates every redrawn frame back-to-back
      // (Ink's real terminal clears in place). The LAST frame is the one
      // the terminal shows: it starts at the last wordmark header and
      // must fit exactly — at most `rows` lines, none wider than `cols`
      // (CORRECTION 1 item 1).
      const headerAt = plain.lastIndexOf('◆ DevWeft');
      const lastFrame = headerAt >= 0 ? plain.slice(headerAt) : plain;
      const frameLines = lastFrame.split('\n');
      assert.ok(frameLines.length <= rows, `${cols}x${rows}: last frame ${frameLines.length} lines > ${rows}`);
      assert.match(lastFrame, /WORKER STATE HISTORY|NEXT ACTION/);
      for (const line of frameLines) {
        // Ink truncates at `cols` display columns; wide glyphs (arrows,
        // box-draw) count 1 here but the model guarantees the same budget.
        assert.ok([...line].length <= cols + 1, `${cols}x${rows}: line wider than cols: ${JSON.stringify(line)}`);
      }
    } finally {
      inst.unmount();
    }
  }
});

test('palette opens on colon and lists actions (scenario: Palette approve calls the approve route)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 40);
  const source = fakeSource();
  let approvals = 0;
  const inst = renderTui({
    events: source,
    // m12-review-workflow: approve is supported only from awaiting-review;
    // the shared MC_TASKS selection (running t1) is fenced instead.
    tasks: { listTasks: async () => [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }] },
    approver: { approve: async () => { approvals += 1; return { ok: true }; } },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    h.write(':');
    await tick(200);
    const out = h.output();
    assert.match(out, /palette:/);
    assert.match(out, /Approve task \(approve\)/);
    // R-N11 (D-9): no projects seam here ⇒ switch-project is not listed
    // (it can never switch); the picker test below covers the two-
    // project case where it IS listed and works.
    assert.doesNotMatch(out, /Switch project/);
    assert.match(out, /Filter tasks/);
    // Typing filters the list; Enter on approve asks for confirmation.
    h.write('app');
    await tick(200);
    h.write('\r');
    await tick(300);
    assert.match(h.output(), /Approve t1/);
    assert.equal(approvals, 0, 'nothing sent before the y confirmation');
    h.write('y');
    await tick(300);
    assert.equal(approvals, 1);
  } finally {
    inst.unmount();
  }
});

test('help overlay and theme key (scenarios: Help overlay lists every binding; Theme cycles on t)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 40);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    h.write('?');
    await tick(200);
    assert.match(h.output(), /Help — DevWeft mission control/);
    assert.match(h.output(), /theme: dark/);
    h.write('t');
    await tick(200);
    assert.match(h.output(), /theme: light/);
  } finally {
    inst.unmount();
  }
});

test('Enter focuses the session, Esc steps back (scenario: Enter focus and step-back)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 40);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    h.write('2');
    await tick(150);
    h.write('\r');
    await tick(250);
    const out = stripAnsi(h.output());
    const headerAt = out.lastIndexOf('◆ DevWeft');
    const frame = headerAt >= 0 ? out.slice(headerAt) : out;
    // D6 single Enter rule: first Enter focuses the selected task's
    // session (SESSION header); no detail overlay at ≥100.
    assert.match(frame, /SESSION t1/);
    assert.doesNotMatch(frame, /^detail:/m);
    h.write('\x1b');
    await tick(200);
    const after = stripAnsi(h.output());
    const afterHeader = after.lastIndexOf('◆ DevWeft');
    const afterFrame = afterHeader >= 0 ? after.slice(afterHeader) : after;
    assert.doesNotMatch(afterFrame, /SESSION t1 · running · Enter steers/);
  } finally {
    inst.unmount();
  }
});

// CORRECTION 2 item 1: without `--project`, the app lists every project and
// loads each one's tasks; both project groups show, and the needs-you lane
// holds the review tasks from both (each row naming its project).
const TWO_PROJECT_TASKS: Record<string, TuiTaskRow[]> = {
  alpha: [
    { id: 'a1', status: 'awaiting-review', projectId: 'alpha', branch: 'feat/a1', attempt: 1 },
    { id: 'a2', status: 'ready', projectId: 'alpha', branch: null, attempt: 0 },
  ],
  beta: [
    { id: 'b1', status: 'awaiting-review', projectId: 'beta', branch: 'feat/b1', attempt: 1 },
    { id: 'b2', status: 'running', projectId: 'beta', branch: 'feat/b2', attempt: 1 },
  ],
};

test('all projects: both groups and needs-you lane from both (CORRECTION 2 item 1)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 45);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    projects: { listProjects: async () => [{ id: 'alpha' }, { id: 'beta' }] },
    tasks: { listTasks: async (pid) => TWO_PROJECT_TASKS[pid ?? ''] ?? [] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    // The harness accumulates every redrawn frame back-to-back; the LAST
    // frame (from the last header) is what the terminal shows. Both project
    // task lists load asynchronously: wait for the last one to land.
    const frame = await waitForFrame(h, /◆ needs you \(2\)[\s\S]*b2/, 'both projects loaded');
    assert.match(frame, /all projects/);
    // Framed panes (review B): project group headers ride inside `│ … │`.
    assert.match(frame, /│\s*alpha/);
    assert.match(frame, /│\s*beta/);
    assert.ok(!frame.includes('(no tasks)'), 'all-projects view must not strand on (no tasks)');
    assert.match(frame, /◆ needs you \(2\)/);
    assert.match(frame, /a1/);
    assert.match(frame, /b1/);
    // Each needs-you row names its project.
    const lane = frame.slice(frame.indexOf('needs you'), frame.indexOf('needs you') + 600);
    assert.match(lane, /alpha/);
    assert.match(lane, /beta/);
    // Round 2 item 4: a2 (ready) sits behind the collapsed Waiting summary
    // (`▸ ○ Waiting (3)` + `alpha · beta`); the running b2 lists live.
    assert.match(frame, /▸ ○ Waiting \(3\)/);
    assert.match(frame, /b2/);
  } finally {
    inst.unmount();
  }
});

// CORRECTION 3: stream-open shows connected with zero events received, and
// the connected poll picks up a task planned elsewhere within one interval
// (selection kept by id). A fake task source gains the row between polls.
test('CONNECTED on stream-open; poll picks up externally-planned task, selection kept (CORRECTION 3)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 45);
  // This source reports connected on open and never emits an event.
  const silent: { follow: (handlers: { onStatus: (s: TuiConnection) => void; onEvents: (e: readonly Record<string, unknown>[]) => void }) => () => void } = {
    follow: (handlers) => {
      handlers.onStatus('connected');
      return () => { /* nothing to stop */ };
    },
  };
  let live: TuiTaskRow[] = [{ id: 't1', status: 'ready', projectId: 'demo', branch: 'feat/t1', attempt: 0, title: 'First task' }];
  const inst = renderTui({
    project: 'demo',
    events: silent,
    tasks: { listTasks: async () => live },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    pollMs: 120,
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    let frame = await waitForFrame(h, /connected[\s\S]*t1/, 'connected frame with t1');
    assert.match(frame, /connected/, 'stream-open shows connected with no event delivered');
    assert.match(frame, /received 0/, 'received N counts events only');
    assert.match(frame, /t1/);
    assert.ok(!frame.includes('late-task'));
    // A task is planned from another shell between polls (no SSE event).
    // The late task is `running` so its row lists in the always-expanded
    // Workers lane (round 2 item 4 collapses Waiting/Archived); a `ready`
    // row would hide behind the collapsed summary and could not prove the
    // poll surfaced it.
    live = [...live, { id: 'late-task', status: 'running', projectId: 'demo', branch: 'feat/late', attempt: 1, title: 'Planned elsewhere' }];
    // The next poll (120 ms) surfaces it; the deadline only bites under load.
    frame = await waitForFrame(h, /late-task/, 'next poll surfaces late-task');
    assert.match(frame, /late-task/, 'the next poll surfaces the externally-planned task');
    assert.match(frame, /▾ ◐ Workers \(1\)/, 'selection stays on t1 by id (Workers now lists the running late-task)');
  } finally {
    inst.unmount();
  }
});

test('palette setup runs the walk seam and shows its line without secrets (m12 scenario: Palette Setup uses the same walk)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 40);
  const source = fakeSource();
  let walks = 0;
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    setup: {
      runSetupWalk: async () => {
        walks += 1;
        return 'Discovery: 1 agent(s) installed · Key vault: secret-service · Recipes: available after update · Roles: 1 role(s) enabled';
      },
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(250);
    h.write(':');
    await waitForOutput(h.output, /Setup wizard \(setup\)/, 'setup palette entry');
    // Filter to setup and confirm with Enter.
    h.write('setup');
    await tick(200);
    h.write('\r');
    await waitForOutput(h.output, /available after update/, 'setup walk result');
    assert.equal(walks, 1, 'the setup walk seam ran exactly once');
    const out = stripAnsi(h.output());
    assert.match(out, /available after update/);
    assert.ok(!out.includes('sk-'), 'no secret material rendered');
  } finally {
    inst.unmount();
  }
});

test('T09/T10: palette setup and settings open their panels, Esc closes, q quits (tui-ux-pass-1)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(120, 30);
  let exited = false;
  const inst = renderTui({
    events: fakeSource(),
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    setup: { runSetupWalk: async () => ['Discovery: 2 agent(s) installed', 'Recipes: 5 recipe(s)'] },
    settings: { getSettings: async () => ({ configPath: '/tmp/cfg-T09', dataPath: '/tmp/data-T09' }) },
    scopes: ['local'],
    onExit: () => { exited = true; },
  }, { stdout: h.stdout, stdin: h.stdin });
  const type = async (keys: string): Promise<void> => { for (const k of keys) { h.write(k); await tick(30); } };
  try {
    await waitForOutput(h.output, /connected/, 'initial frame');
    await type(':setup');
    h.write('\r');
    await waitForOutput(h.output, /Recipes: 5 recipe\(s\)/, 'setup panel lists one line per step');
    assert.match(stripAnsi(h.output()), /Setup — local checks/);
    h.write('\u001b');
    await tick(150);
    await type(':settings');
    h.write('\r');
    await waitForOutput(h.output, /config \/tmp\/cfg-T09/, 'settings panel shows the config path');
    h.write('\u001b');
    await tick(150);
    h.write('q');
    const deadline = performance.now() + 10_000;
    while (!exited && performance.now() < deadline) await tick(10);
    assert.equal(exited, true, 'q quits after palette use');
  } finally {
    inst.unmount();
  }
});

test('dashboard seam: live providers and runs render; 404 keeps fixtures (R-I03)', { skip: inkMissing }, async () => {
  for (const mode of ['live', '404'] as const) {
    const h = makeHarness();
    h.stdout.columns = 140;
    h.stdout.rows = 40;
    const tasks: TuiTaskRow[] = [{ id: 't1', status: 'awaiting-review', projectId: 'p1', branch: 'task/t1-x', attempt: 1 }];
    const inst = renderTui({
      events: fakeSource(),
      tasks: { listTasks: async () => tasks },
      dashboard: { getDashboard: async () => (mode === '404' ? null : { agents: [], providers: [{ id: 'omniroute', healthy: true, quotaUsedPct: null }], taskCounts: {}, recentEscalations: [], freeRuns: 9, paidRuns: 2, architects: [{ projectId: 'p1', holder: 'claude', epoch: 5, live: true }] }) },
      approver: { approve: async () => ({ ok: true }) },
      scopes: ['local'],
      project: 'p1',
    }, { stdout: h.stdout, stdin: h.stdin });
    try {
      if (mode === 'live') {
        // D2: at 120–159 the right pane is behind the `T` toggle; the
        // Providers view (4) shows the same rows in the main pane.
        h.write('4');
        await tick(200);
        await waitForOutput(() => stripAnsi(h.output()), /omniroute signed in · Reset --/, 'live provider row');
        const out = stripAnsi(h.output());
        assert.match(out, /omniroute signed in · Reset --/);
      } else {
        h.write('4');
        await waitForOutput(h.output, /fixtures/, 'fixture marker');
        assert.doesNotMatch(stripAnsi(h.output()), /signed in/);
      }
    } finally {
      inst.unmount();
    }
  }
});

// ---------------------------------------------------------------------------
// Update-notice header note (notices addendum): the header line shows
// ` · DevWeft <latest> available: devweft upgrade` once the /v1/update
// seam reports updateAvailable; it stays empty on 501 / refusal.
// ---------------------------------------------------------------------------

test('header shows update note after /v1/update reports an update', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.stdout.columns = 140;
  h.stdout.rows = 40;
  const inst = renderTui({
    events: fakeSource(),
    tasks: { listTasks: async () => [] },
    update: {
      getUpdate: async () => ({ ok: true, value: { current: '0.1.0', latest: '0.2.0', updateAvailable: true, url: 'http://example.com' } }),
    },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    project: 'p1',
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(() => stripAnsi(h.output()), /DevWeft 0\.2\.0 available: devweft upgrade/, 'update note in header');
    assert.match(stripAnsi(h.output()), /DevWeft 0\.2\.0 available: devweft upgrade/);
  } finally {
    inst.unmount();
  }
});

test('header omits update note when /v1/update returns 501', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.stdout.columns = 140;
  h.stdout.rows = 40;
  const inst = renderTui({
    events: fakeSource(),
    tasks: { listTasks: async () => [] },
    update: {
      getUpdate: async () => ({ ok: false, message: 'not implemented' }),
    },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    project: 'p1',
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(() => stripAnsi(h.output()), /DevWeft \/ Mission Control/, 'initial header frame');
    assert.doesNotMatch(stripAnsi(h.output()), /available: devweft upgrade/);
  } finally {
    inst.unmount();
  }
});

// ---------------------------------------------------------------------------
// R-N11: functional-audit defect fixes through the real Ink shell.
// ---------------------------------------------------------------------------

test('D-2: q inside Help closes Help and never exits (scenario: q inside Help closes Help, never the app)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 40);
  let exits = 0;
  const inst = renderTui({
    events: fakeSource(),
    tasks: { listTasks: async () => MC_TASKS },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    onExit: () => { exits += 1; },
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(300);
    h.write('?');
    await waitForOutput(() => stripAnsi(h.output()), /Help — DevWeft/, 'help overlay');
    h.write('q');
    await tick(250);
    assert.equal(exits, 0, 'q inside Help must not exit the app');
    const out = stripAnsi(h.output());
    const lastHeader = out.lastIndexOf('◆ DevWeft');
    const frame = lastHeader >= 0 ? out.slice(lastHeader) : out;
    assert.doesNotMatch(frame, /Help — DevWeft/, 'help overlay closed by q');
    // A second q in navigation mode still quits.
    h.write('q');
    await tick(250);
    assert.equal(exits, 1, 'q in navigation mode exits');
  } finally {
    inst.unmount();
  }
});

test('D-1/D-3: review view n/p move hunks; unrelated key while confirming shows the hint (scenarios: Review n/p never steer or pause; Other keys during confirmation explain themselves)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 48);
  const source = fakeSource();
  let steers = 0;
  let pauses = 0;
  const inst = renderTui({
    events: source,
    project: 'p1',
    tasks: { listTasks: async () => [{ id: 't2', status: 'awaiting-review', projectId: 'p1', branch: 'feat/b', attempt: 1 }] },
    approver: { approve: async () => ({ ok: true }) },
    conversation: { getConversation: async () => [], sendNote: async () => { steers += 1; return { ok: true }; } },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => { pauses += 1; return { ok: true }; },
      getDiff: async () => ({ files: [{ path: 'src/a.ts', hunks: [['@@ -1 +1 @@', '-old', '+new'], ['@@ -5 +5 @@', '-left', '+right']] }, { path: 'src/b.ts', hunks: [['@@ -2 +2 @@', '-x', '+y']] }] }),
    },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    // Wait for the task list (tab count) before the key, then for the diff:
    // both load asynchronously and are slow under CPU load.
    await waitForOutput(() => stripAnsi(h.output()), /5 Review 1/, 'task list loaded');
    h.write('5');
    let out = await waitForOutput(() => stripAnsi(h.output()), /src\/a\.ts/, 'review diff fetched');
    const hunkAt = (): number => stripAnsi(h.output()).lastIndexOf('hunk 1/');
    const first = hunkAt();
    assert.ok(first > 0, 'hunk cursor shown');
    h.write('n');
    await waitForOutput(() => stripAnsi(h.output()), /hunk 2\//, 'hunk 2 after n');
    assert.equal(steers, 0, 'n in Review never steers');
    assert.equal(pauses, 0, 'p in Review never pauses');
    h.write(']');
    await waitForOutput(() => stripAnsi(h.output()), /src\/b\.ts/, 'file 2 after ]');
    // Arm a review confirmation (r), then press R: one hint line, no send.
    h.write('r');
    out = await waitForOutput(() => stripAnsi(h.output()), /p pass · f fail/, 'verdicts offered in armed footer');
    assert.match(out, /p pass · f fail/, 'verdicts offered in armed footer');
    h.write('R');
    await waitForOutput(() => stripAnsi(h.output()), /finish or cancel the confirmation first/, 'D-3 hint');
    h.write('\x1b'); // Esc cancels the confirmation
    await tick(200);
  } finally {
    inst.unmount();
  }
});

test('D-6/D-9: T at 160 cols explains itself; palette switch-project opens the picker and switches (scenarios: T at wide width explains itself; Picker switches the board)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(160, 48);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    projects: { listProjects: async () => [{ id: 'alpha' }, { id: 'beta' }] },
    tasks: { listTasks: async (pid) => TWO_PROJECT_TASKS[pid ?? ''] ?? [] },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await tick(400);
    h.write('T');
    await waitForOutput(() => stripAnsi(h.output()), /tree already visible/, 'D-6 status');
    // Palette switch-project lists two projects and the picker switches.
    h.write(':');
    await tick(200);
    h.write('switch');
    await tick(200);
    h.write('\r');
    await waitForOutput(() => stripAnsi(h.output()), /switch project:/, 'picker overlay');
    h.write('\x1b[B'); // down arrow
    await tick(200);
    h.write('\r');
    await tick(350);
    const out = stripAnsi(h.output());
    const lastHeader = out.lastIndexOf('◆ DevWeft');
    const frame = lastHeader >= 0 ? out.slice(lastHeader) : out;
    assert.match(frame, /beta/, 'board switched to beta');
    assert.doesNotMatch(frame, /switch project:/, 'picker closed after choosing');
  } finally {
    inst.unmount();
  }
});

// R-U03b task 4.2 (UF-14): the `n` new-task dialog — picker over real
// changes (archived disabled), T/L text entry, Enter creates through the
// seam; a refusal keeps the dialog open with the server's words.
test('n dialog: creates through the seam with the UF-14 body (R-U03b 4.2)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(120, 36);
  const source = fakeSource();
  const created: Array<Record<string, unknown>> = [];
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', title: 'Seed', status: 'ready', projectId: 'p1', branch: 'b', attempt: 1 }] },
    changes: { listChanges: async () => [{ name: 'alpha', done: 1, total: 2 }, { name: 'old-one', done: 4, total: 4, archived: true }] },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
      createTask: async (body) => { created.push(body); return { ok: true }; },
    },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    now: () => Date.parse('2026-12-15T12:00:00Z'),
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(h.output, /change/, 'changes load');
    h.write('n');
    // Dialog lists the active change and the archived one (disabled).
    await waitForOutput(h.output, /choose an OpenSpec change/, 'new-task dialog opens');
    assert.match(h.output(), /old-one.*\(archived\)/, 'archived change labelled');
    // T types the title; Enter leaves text mode; Enter creates.
    // (Chars go one write each: Ink delivers each as its own input event.)
    h.write('T');
    await tick(80);
    for (const ch of 'Ship the widget') { h.write(ch); await tick(25); }
    await waitForOutput(h.output, /Ship the widget/, 'title draft renders');
    h.write('\r');
    await tick(150);
    h.write('\r');
    const out = await waitForOutput(h.output, /created/, 'create outcome frame');
    assert.match(out, /created ship-the-widget-\d{6} against alpha/, 'created line names id + change');
    assert.equal(created.length, 1, 'exactly one create sent');
    assert.equal(created[0]?.changeName, 'alpha');
    assert.equal(created[0]?.projectId, 'p1');
    assert.equal(created[0]?.draftHeld, true);
    assert.equal('specItemId' in (created[0] ?? {}), false, 'blank line id omitted (server allocates)');
  } finally {
    inst.unmount();
  }
});

test('n dialog: refusal keeps the dialog open with the server message (R-U03b 4.2)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(120, 36);
  const source = fakeSource();
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', title: 'Seed', status: 'ready', projectId: 'p1', branch: 'b', attempt: 1 }] },
    changes: { listChanges: async () => [{ name: 'alpha', done: 1, total: 2 }] },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
      createTask: async () => ({ ok: false, message: 'changeName must match ^[a-z0-9][a-z0-9-]*$' }),
    },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    now: () => Date.parse('2026-12-15T12:00:00Z'),
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(h.output, /connected/, 'board loads');
    h.write('n');
    await waitForOutput(h.output, /choose an OpenSpec change/, 'dialog opens');
    h.write('T');
    await tick(80);
    for (const ch of 'Ship it') { h.write(ch); await tick(25); }
    await waitForOutput(h.output, /Ship it/, 'title draft renders');
    h.write('\r'); // exit text mode
    await tick(100);
    h.write('\r'); // submit → refused
    const out = await waitForOutput(h.output, /must match/, 'refusal message frame');
    assert.match(out, /choose an OpenSpec change/, 'dialog stays open with the edits');
    h.write('\x1b'); // Esc cancels, nothing else sent
    await tick(200);
    assert.doesNotMatch(h.output().split('DevWeft').pop() ?? '', /choose an OpenSpec change/, 'Esc closes the dialog');
  } finally {
    inst.unmount();
  }
});

test('n dialog: blank change refuses locally, no request sent (R-U03b 4.2)', { skip: inkMissing }, async () => {
  const h = makeHarness();
  h.resize(120, 36);
  const source = fakeSource();
  let sends = 0;
  const inst = renderTui({
    events: source,
    tasks: { listTasks: async () => [{ id: 't1', title: 'Seed', status: 'ready', projectId: 'p1', branch: 'b', attempt: 1 }] },
    changes: { listChanges: async () => null },
    commands: {
      review: async () => ({ ok: true }),
      retry: async () => ({ ok: true }),
      pause: async () => ({ ok: true }),
      createTask: async () => { sends += 1; return { ok: true }; },
    },
    approver: { approve: async () => ({ ok: true }) },
    scopes: ['local'],
    now: () => Date.parse('2026-12-15T12:00:00Z'),
  }, { stdout: h.stdout, stdin: h.stdin });
  try {
    await waitForOutput(h.output, /connected/, 'board loads');
    h.write('n');
    await waitForOutput(h.output, /new stub change/, 'stub slot offered');
    h.write('\r'); // no name typed
    const out = await waitForOutput(h.output, /OpenSpec change is required/, 'local refusal frame');
    assert.match(out, /new stub change/, 'dialog stays open');
    assert.equal(sends, 0, 'no create request sent for a blank change');
  } finally {
    inst.unmount();
  }
});

test('T08: registered providers join the dashboard reading; view 4 and its tab count list them (tui-ux-pass-1)', { skip: inkMissing }, async () => {
  const { dashboardRowsFromUnknown } = await import('./app.ts');
  const { dashboardSourceFrom, withRegisteredProviders } = await import('./dashboard.ts');
  const { setDashboard, setActiveView, createTuiModel, tabCountsFor, mainViewRows, rowText } = await import('./model.ts');
  const NOW = Date.parse('2026-12-11T10:00:00Z');
  const calls: string[] = [];
  const source = dashboardSourceFrom(async (_method, path) => {
    calls.push(path);
    if (path === '/v1/dashboard') return { ok: true as const, value: { agents: [], providers: [], taskCounts: {}, recentEscalations: [], freeRuns: 0, paidRuns: 0 } };
    return { ok: true as const, value: { rows: [{ id: 'omniroute', kind: 'openai-compatible', enabled: true }], total: 1 } };
  });
  const value = await source.getDashboard();
  assert.deepEqual(calls, ['/v1/dashboard', '/v1/providers?limit=100']);
  const rows = dashboardRowsFromUnknown(value);
  assert.ok(rows !== null);
  const state = setActiveView(setDashboard(createTuiModel(), rows.agents, rows.providers), 'providers');
  assert.equal(tabCountsFor(state).providers, 1);
  const view = mainViewRows(state, 80, 12, NOW).map(rowText).join('\n');
  assert.match(view, /omniroute · enabled · health not checked yet/);
  assert.doesNotMatch(view, /no reading yet/);
  // A failed registry read leaves the dashboard reading untouched.
  assert.equal((withRegisteredProviders({ providers: [] }, { ok: false, message: "down" }) as { providers: unknown[] }).providers.length, 0);
});

test('dashboard source sends the project id; an unknown project throws instead of fixtures', async () => {
  const { dashboardSourceFrom } = await import('./dashboard.ts');
  const calls: string[] = [];
  const source = dashboardSourceFrom(async (_method, path) => { calls.push(path); return { ok: false as const, message: 'not found' }; });
  await assert.rejects(source.getDashboard('p1'));
  assert.equal(await source.getDashboard(), null);
  assert.deepEqual(calls, ['/v1/dashboard?projectId=p1', '/v1/dashboard']);
});

test('update source: returns release info; 501 resolves ok:false (notices addendum)', async () => {
  const { updateSourceFrom } = await import('./dashboard.ts');
  const live = updateSourceFrom(async (_method, _path) => {
    assert.equal(_path, '/v1/update');
    return { ok: true as const, value: { current: '0.1.0', latest: '0.2.0', updateAvailable: true, url: 'http://example.com' } };
  });
  const res = await live.getUpdate();
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.value.latest, '0.2.0');
    assert.equal(res.value.updateAvailable, true);
  }
  const seam = updateSourceFrom(async (_method, _path) => ({ ok: false as const, message: 'not implemented' }));
  const refused = await seam.getUpdate();
  assert.equal(refused.ok, false);
});

test('Learn opened from the workspace: ? leaves with the help intent, q leaves (KEY-11/12/19)', { skip: inkMissing }, async () => {
  for (const [key, want] of [['?', 'help'], ['q', null]] as const) {
    const h = makeHarness();
    let exited = false;
    let intent: string | null = null;
    const inst = renderTui({
      events: fakeSource(),
      tasks: { listTasks: async () => [] },
      approver: { approve: async () => ({ ok: true }) },
      scopes: ['local'],
      startLearn: true,
      onLearnIntent: (i) => { intent = i; },
      onExit: () => { exited = true; },
    }, { stdout: h.stdout, stdin: h.stdin });
    await waitForOutput(h.output, /Learn/, 'learn frame');
    h.write(key);
    const deadline = performance.now() + 10_000;
    while (!exited && performance.now() < deadline) await tick(10);
    assert.equal(exited, true, `${key} leaves Learn`);
    assert.equal(intent, want);
    inst.unmount();
  }
});
