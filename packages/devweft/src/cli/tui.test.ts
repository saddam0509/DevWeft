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
import { runTuiCommand } from './tui.ts';
import type { TuiApiClient } from './tui.ts';
import type { CliIo } from './index.ts';
import type { ClientOutcome } from './client.ts';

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
