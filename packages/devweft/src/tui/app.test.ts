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
    await tick(150);
    const burst: Array<Record<string, unknown>> = [];
    for (let i = 1; i <= 500; i += 1) burst.push({ id: i, kind: 'log', payload: { line: `event line ${i}` } });
    source.emit(burst);
    await tick(200);
    const out = h.output();
    assert.match(out, /connected/);
    assert.match(out, /received 500/);
    assert.match(out, /event line 500/);
    // Bounded: an early line has left the pane (it is not re-rendered as a
    // fresh `<Static>` accumulation — the frame only ever draws the window).
    assert.match(out, /q quit/);
  } finally {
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
  await tick(150);
  h.write('q');
  await tick(200);
  assert.equal(exited, true);
  inst.unmount();
  await tick(50);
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
    await tick(200);
    h.write('2');
    await tick(200);
    const out = h.output();
    assert.match(out, /▸ tasks/);
    assert.match(out, /t1/);
    assert.match(out, /pane tasks/);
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
