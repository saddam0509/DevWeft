// `devweft tui` wiring tests (M5-03; ADR-020/ADR-018/ADR-017): loopback
// client only, non-TTY degradation to plain lines, unreachable exits 4,
// usage exits 2. The full-screen Ink path is covered by the harness in
// `src/tui/app.test.ts`; here the seams are injected fakes (no network,
// no store).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { runTuiCommand, listProjectIds, loadAllProjectTasks, loadProjectTasks } from './tui.ts';
import type { TuiApiClient } from './tui.ts';
import type { CliIo } from './index.ts';
import type { ClientOutcome } from './client.ts';
import { createTuiModel, setTasks, viewText } from '../tui/index.ts';

function tempRoots(): { roots: DataRoots; home: string } {
  const home = mkdtempSync(join(tmpdir(), 'devweft-tui-'));
  const roots: DataRoots = {
    config: join(home, 'config'),
    data: join(home, 'data'),
    logs: join(home, 'logs'),
    cache: join(home, 'cache'),
  };
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(roots.data, { recursive: true });
  return { roots, home };
}

function captureIo(): { io: CliIo; stdout: string[]; stderr: string[] } {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const io: CliIo = {
    stdout: (t) => { stdout.push(t); },
    stderr: (t) => { stderr.push(t); },
    isTTY: false,
    prompt: async () => '',
    cwd: process.cwd(),
    env: {},
  };
  return { io, stdout, stderr };
}

function fakeClient(events: Array<Record<string, unknown>>): TuiApiClient {
  return {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      if (path.startsWith('/v1/tasks')) {
        return { ok: true, value: { tasks: [] } as unknown as T };
      }
      void method;
      return { ok: false, exitCode: 1, message: 'not found' };
    },
    followEvents: async (opts) => {
      opts.onOpen?.();
      for (const e of events) opts.onEvent(e);
      return { lastId: typeof events[events.length - 1]?.id === 'number' ? (events[events.length - 1]?.id as number) : 0, interrupted: false };
    },
  };
}

test('non-TTY stdout degrades to plain lines with no ANSI (scenario: Non-TTY stdout degrades to plain lines)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout, stderr } = captureIo();
    const code = await runTuiCommand({
      roots,
      args: [],
      json: false,
      client: fakeClient([
        { id: 1, kind: 'log', payload: { line: 'hello' } },
        { id: 2, kind: 'task-ready', payload: { taskId: 't1' } },
      ]),
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0, stderr.join(''));
    const text = stdout.join('');
    assert.match(text, /log 1/);
    assert.match(text, /task-ready 2/);
    assert.ok(!/\x1b\[/.test(text), 'no ANSI escapes in degraded output');
    assert.ok(!/[┌┐└┘│─]/.test(text), 'no box-drawing in degraded output');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('non-interactive stdin degrades without blocking (scenario: Non-interactive stdin degrades)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout } = captureIo();
    const code = await runTuiCommand({
      roots,
      args: [],
      json: false,
      client: fakeClient([{ id: 1, kind: 'log', payload: { line: 'scripted' } }]),
      stdinIsTTY: false,
      stdoutIsTTY: true,
    }, io);
    assert.equal(code, 0);
    assert.match(stdout.join(''), /scripted/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('degraded --json emits one object per line (scenario: --json errors stay on stderr)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout } = captureIo();
    const code = await runTuiCommand({
      roots,
      args: ['--json'],
      json: true,
      client: fakeClient([{ id: 1, kind: 'log', payload: { line: 'x' } }]),
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0);
    const lines = stdout.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    const obj = JSON.parse(lines[0] as string) as Record<string, unknown>;
    assert.equal(obj.kind, 'log');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('unreachable controller exits 4 naming the endpoint (scenario: Unreachable controller is visible)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stderr } = captureIo();
    const code = await runTuiCommand({ roots, args: [], json: false }, io);
    assert.equal(code, 4);
    assert.match(stderr.join(''), /controller unreachable/i);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('usage errors exit 2; --help documents the command', async () => {
  const { roots, home } = tempRoots();
  try {
    const bad = captureIo();
    const code = await runTuiCommand({ roots, args: ['--nope'], json: false }, bad.io);
    assert.equal(code, 2);
    assert.match(bad.stderr.join(''), /Usage/i);

    const help = captureIo();
    const helpCode = await runTuiCommand({ roots, args: ['--help'], json: false }, help.io);
    assert.equal(helpCode, 0);
    assert.match(help.stdout.join(''), /devweft tui/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('malicious lines stay inert in degraded output (scenario: Malicious line content stays inert)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout } = captureIo();
    const evil = '\u001b[2J\u001b]0;pwned\u0007hello';
    const code = await runTuiCommand({
      roots,
      args: [],
      json: false,
      client: fakeClient([{ id: 9, kind: 'log', payload: { line: evil } }]),
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0);
    const text = stdout.join('');
    assert.ok(!text.includes('\u001b'), text);
    assert.ok(!text.includes('pwned'), text);
    assert.match(text, /hello/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// CORRECTION 2 item 1: without `--project`, the wiring lists
// `GET /v1/projects` and loads each project's tasks (the same
// `GET /v1/tasks?project=…` calls the `--project` path uses). The tasks
// endpoint requires `?project=`, so a bare `/v1/tasks` 400s — the old code
// stranded the board on "(no tasks)" under "all projects".
interface FakeProjectData {
  projects: Array<{ id: string }>;
  tasks: Record<string, Array<Record<string, unknown>>>;
}

function projectClient(data: FakeProjectData, calls: string[]): TuiApiClient {
  return {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      calls.push(`${method} ${path}`);
      if (path === '/v1/projects') return { ok: true, value: { projects: data.projects } as unknown as T };
      const match = /^\/v1\/tasks\?project=([^&]+)$/.exec(path);
      if (match) {
        const pid = decodeURIComponent(match[1] as string);
        return { ok: true, value: { tasks: data.tasks[pid] ?? [] } as unknown as T };
      }
      if (/^\/v1\/tasks\/[^/]+\/commands$/.test(path)) {
        return { ok: true, value: { checkoutPath: '/tmp/checkout' } as unknown as T };
      }
      if (path === '/v1/tasks') return { ok: false, exitCode: 400, message: 'project query parameter is required' };
      return { ok: false, exitCode: 404, message: 'not found' };
    },
    followEvents: async () => ({ lastId: 0, interrupted: false }),
  };
}

const TWO_PROJECTS: FakeProjectData = {
  projects: [{ id: 'alpha' }, { id: 'beta' }],
  tasks: {
    alpha: [
      { id: 'a1', status: 'awaiting-review', projectId: 'alpha', branch: 'feat/a1', attempt: 1, title: 'Alpha review' },
      { id: 'a2', status: 'ready', projectId: 'alpha', branch: null, attempt: 0, title: 'Alpha queued' },
    ],
    beta: [
      { id: 'b1', status: 'awaiting-review', projectId: 'beta', branch: 'feat/b1', attempt: 1, title: 'Beta review' },
      { id: 'b2', status: 'running', projectId: 'beta', branch: 'feat/b2', attempt: 1, title: 'Beta running' },
    ],
  },
};

test('without --project every project loads and groups (CORRECTION 2 item 1)', async () => {
  const calls: string[] = [];
  const client = projectClient(TWO_PROJECTS, calls);
  assert.deepEqual(await listProjectIds(client), ['alpha', 'beta']);
  const rows = await loadAllProjectTasks(client);
  assert.deepEqual(rows.map((r) => r.id).sort(), ['a1', 'a2', 'b1', 'b2']);
  assert.ok(calls.includes('GET /v1/projects'), calls.join(' | '));
  assert.ok(calls.includes('GET /v1/tasks?project=alpha'), calls.join(' | '));
  assert.ok(calls.includes('GET /v1/tasks?project=beta'), calls.join(' | '));
  assert.ok(!calls.includes('GET /v1/tasks'), 'never the bare endpoint that 400s');
  // The model groups both projects and the lane holds both review tasks.
  let state = createTuiModel();
  state = setTasks(state, rows);
  const text = viewText(state, 160, Date.parse('2026-12-11T10:00:00Z'), 45);
  assert.match(text, /^alpha/m);
  assert.match(text, /^beta/m);
  assert.match(text, /◆ needs you \(2\)/);
  assert.match(text, /all projects/);
});

test('single-project load keeps the --project behaviour (CORRECTION 2 item 1)', async () => {
  const calls: string[] = [];
  const client = projectClient(TWO_PROJECTS, calls);
  const rows = await loadProjectTasks(client, 'alpha');
  assert.deepEqual(rows.map((r) => r.id), ['a1', 'a2']);
  assert.ok(calls.includes('GET /v1/tasks?project=alpha'));
  assert.ok(!calls.some((c) => c.includes('project=beta')));
});
