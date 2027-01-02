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
import { runTuiCommand, listProjectIds, loadAllProjectTasks, loadProjectTasks, runTuiCommandBody, runTaskDiff, runTuiSettings, runTuiCompanions, runLifecycleCommand, lifecycleCommandBody, runTuiMissionProgress, runTuiMissionEnrol, runTuiMissionChapterAction, runTuiLearningPaths, runTuiSetLearningGoal, learnSourceFrom, TUI_MISSION_ID, createRefreshCoalescer } from './tui.ts';
import { buildLearningPathCatalogue } from '../learning/index.ts';
import type { TuiApiClient } from './tui.ts';
import type { CliIo } from './index.ts';
import type { ClientOutcome } from './client.ts';
import { beginLifecycle, createTuiModel, recordLifecycleOutcome, setTasks, viewText } from '../tui/pure.ts';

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
        return { ok: true, value: { rows: [], total: 0 } as unknown as T };
      }
      void method;
      return { ok: false, exitCode: 1, message: 'not found' };
    },
    followEvents: async (opts) => {
      opts.onOpen?.();
      for (const e of events) opts.onEvent(e);
      return { lastId: typeof events[events.length - 1]?.id === 'number' ? (events[events.length - 1]?.id as number) : 0, interrupted: false };
    },
    readEventsOnce: async (opts) => {
      for (const e of events) opts.onEvent(e);
      return { lastId: typeof events[events.length - 1]?.id === 'number' ? (events[events.length - 1]?.id as number) : 0, interrupted: false };
    },
  };
}

// Bounded-replay seam (app-e2e-tui-non-tty-oneshot, D4): records which read
// the non-TTY branch takes. `followEvents` is modelled as a live follow that
// never ends on its own — it only returns once the caller aborts, exactly
// like the real SSE follow on an idle controller — so a regression to the
// follow path hangs instead of silently passing. `readEventsOnce` replays
// the stored events and ends at the server's replay-complete marker.
function replayClient(events: Array<Record<string, unknown>>): TuiApiClient & { calls: { follow: number; once: number } } {
  const calls = { follow: 0, once: 0 };
  const client: TuiApiClient = {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      if (path.startsWith('/v1/tasks')) {
        return { ok: true, value: { rows: [], total: 0 } as unknown as T };
      }
      void method;
      return { ok: false, exitCode: 1, message: 'not found' };
    },
    followEvents: async (opts) => {
      calls.follow += 1;
      opts.onOpen?.();
      for (const e of events) opts.onEvent(e);
      // Live follow: stays open until aborted (the pre-fix hang).
      await new Promise<void>((resolvePromise) => {
        if (opts.signal.aborted) resolvePromise();
        else opts.signal.addEventListener('abort', () => resolvePromise(), { once: true });
      });
      return { lastId: typeof events[events.length - 1]?.id === 'number' ? (events[events.length - 1]?.id as number) : 0, interrupted: false };
    },
    readEventsOnce: async (opts) => {
      calls.once += 1;
      for (const e of events) opts.onEvent(e);
      return { lastId: typeof events[events.length - 1]?.id === 'number' ? (events[events.length - 1]?.id as number) : 0, interrupted: false };
    },
  };
  return Object.assign(client, { calls });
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

// app-e2e-tui-non-tty-oneshot (D4, DW-003/DW-024; ADR-020): piped `tui` is a
// one-shot. It prints the bounded stored-event replay as plain lines and
// exits 0 without subscribing to live events — the same degradation
// `status --project` applies to its replay. Pre-fix the non-TTY branch called
// the live follow and hung (evidence REPORT §27: timeout had to kill both
// probes); the live-follow fake above never returns on its own, so this test
// hangs pre-fix instead of passing.
test('non-TTY tui is a one-shot bounded replay with no live follow (scenario: Non-TTY tui is a one-shot)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout, stderr } = captureIo();
    const client = replayClient([
      { id: 1, kind: 'log', payload: { line: 'stored replay' } },
      { id: 2, kind: 'task-ready', payload: { taskId: 't1' } },
    ]);
    const code = await runTuiCommand({
      roots,
      args: ['--project', 'e2eproj'],
      json: false,
      client,
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0, stderr.join(''));
    assert.equal(client.calls.once, 1, 'non-TTY branch reads the bounded stored-event replay');
    assert.equal(client.calls.follow, 0, 'non-TTY branch never subscribes to the live follow');
    const lines = stdout.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 2, 'one plain line per replayed event, nothing more');
    assert.match(stdout.join(''), /log 1/);
    assert.match(stdout.join(''), /task-ready 2/);
    assert.ok(!/\x1b\[/.test(stdout.join('')), 'no ANSI escapes in the one-shot output');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('non-TTY tui --json is a bounded one-shot too (scenario: Non-TTY tui is a one-shot)', async () => {
  const { roots, home } = tempRoots();
  try {
    const { io, stdout, stderr } = captureIo();
    const client = replayClient([{ id: 1, kind: 'log', payload: { line: 'x' } }]);
    const code = await runTuiCommand({
      roots,
      args: ['--project', 'e2eproj', '--json'],
      json: true,
      client,
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0, stderr.join(''));
    assert.equal(client.calls.once, 1);
    assert.equal(client.calls.follow, 0, 'the --json one-shot never follows live events');
    const lines = stdout.join('').trim().split('\n').filter(Boolean);
    assert.equal(lines.length, 1);
    assert.equal((JSON.parse(lines[0] as string) as Record<string, unknown>).kind, 'log');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('non-TTY tui exits non-zero when the bounded replay is interrupted (scenario: Non-TTY tui is a one-shot)', async () => {
  // A stream that drops before its replay-complete marker must not be
  // reported as a successful snapshot (the `logs --events` contract, #79):
  // the partial lines already printed stay, the drop is named on stderr,
  // and the exit is failure — never a silent 0 over a partial replay.
  const { roots, home } = tempRoots();
  try {
    const { io, stdout, stderr } = captureIo();
    const client: TuiApiClient = {
      request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
        void method;
        void path;
        return { ok: false, exitCode: 1, message: 'not found' } as ClientOutcome<T>;
      },
      followEvents: async () => {
        throw new Error('non-TTY tui must not follow live events');
      },
      readEventsOnce: async (opts) => {
        opts.onEvent({ id: 1, kind: 'log', payload: { line: 'partial' } });
        return { lastId: 1, interrupted: true, message: 'event stream interrupted before replay completed: stream ended' };
      },
    };
    const code = await runTuiCommand({
      roots,
      args: ['--project', 'e2eproj'],
      json: false,
      client,
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 1, 'interrupted replay is a failure, not a successful snapshot');
    assert.match(stdout.join(''), /partial/, 'lines replayed before the drop stay printed');
    assert.match(stderr.join(''), /interrupted before replay completed/, stderr.join(''));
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

function pageSlice<T>(rows: T[], path: string): { rows: T[]; total: number } {
  const url = new URL(path, 'http://loopback.invalid');
  const limit = Number(url.searchParams.get('limit') ?? '25');
  const offset = Number(url.searchParams.get('offset') ?? '0');
  return { rows: rows.slice(offset, offset + limit), total: rows.length };
}

function projectClient(data: FakeProjectData, calls: string[]): TuiApiClient {
  return {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      calls.push(`${method} ${path}`);
      if (path.startsWith('/v1/projects?') || path === '/v1/projects') {
        return { ok: true, value: pageSlice(data.projects, path) as unknown as T };
      }
      const match = /^\/v1\/tasks\?project=([^&]+)(?:&.*)?$/.exec(path);
      if (match && path.startsWith('/v1/tasks?')) {
        const pid = decodeURIComponent(match[1] as string);
        return { ok: true, value: pageSlice(data.tasks[pid] ?? [], path) as unknown as T };
      }
      if (/^\/v1\/tasks\/[^/]+\/commands$/.test(path)) {
        return { ok: true, value: { checkoutPath: '/tmp/checkout' } as unknown as T };
      }
      if (path === '/v1/tasks') return { ok: false, exitCode: 400, message: 'project query parameter is required' };
      return { ok: false, exitCode: 404, message: 'not found' };
    },
    followEvents: async () => ({ lastId: 0, interrupted: false }),
    readEventsOnce: async () => ({ lastId: 0, interrupted: false }),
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
  assert.ok(calls.some((c) => c.startsWith('GET /v1/projects?limit=100&offset=0')), calls.join(' | '));
  assert.ok(calls.some((c) => c.includes('/v1/tasks?project=alpha&limit=100&offset=0')), calls.join(' | '));
  assert.ok(calls.some((c) => c.includes('/v1/tasks?project=beta&limit=100&offset=0')), calls.join(' | '));
  assert.ok(!calls.includes('GET /v1/tasks'), 'never the bare endpoint that 400s');
  // The model groups both projects and the lane holds both review tasks.
  let state = createTuiModel();
  state = setTasks(state, rows);
  const text = viewText(state, 160, Date.parse('2026-12-11T10:00:00Z'), 45);
  assert.match(text, /│\s*alpha/, 'framed project header (review B)');
  assert.match(text, /│\s*beta/, 'framed project header (review B)');
  assert.match(text, /◆ needs you \(2\)/);
  assert.match(text, /all projects/);
});

// m12-review-workflow (task 1.1 TUI slice): the supported local commands
// are the `commands` endpoint — review verdict pass and local integrate.
// The protected `approve-merge` route stays fenced (501 server-side) and
// is never called from the TUI approver.
function commandClient(handler: (method: string, path: string, body: unknown) => ClientOutcome<unknown>): TuiApiClient & { calls: Array<{ method: string; path: string; body: unknown }> } {
  const calls: Array<{ method: string; path: string; body: unknown }> = [];
  const client: TuiApiClient = {
    request: async <T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> => {
      calls.push({ method, path, body });
      return handler(method, path, body) as ClientOutcome<T>;
    },
    followEvents: async () => ({ lastId: 0, interrupted: false }),
    readEventsOnce: async () => ({ lastId: 0, interrupted: false }),
  };
  return Object.assign(client, { calls });
}

// R-N11 (D-7/D-8): the Review and Settings seams ride the existing read
// routes — task-diff for the diff, doctor for the real config/data paths.
test('R-N11 D-7: runTaskDiff reads the task-diff route and parses files/hunks', async () => {
  const client = commandClient((method, path) => {
    assert.equal(method, 'GET');
    assert.equal(path, '/v1/tasks/t2/diff');
    return { ok: true, value: { taskId: 't2', source: 'git', diff: 'diff --git a/src/a.ts b/src/a.ts\n@@ -1 +1 @@\n-old\n+new\ndiff --git a/src/b.ts b/src/b.ts\n@@ -2 +2 @@\n-x\n+y' } };
  });
  const result = await runTaskDiff(client, 't2');
  assert.equal(client.calls.length, 1);
  assert.equal(result?.files.length, 2);
  assert.equal(result?.files[0]?.path, 'src/a.ts');
  assert.deepEqual(result?.files[0]?.hunks[0], ['@@ -1 +1 @@', '-old', '+new']);
  assert.equal(result?.files[1]?.path, 'src/b.ts');
});

test('R-N11 D-7: runTaskDiff yields no files for source none / empty diff', async () => {
  const none = commandClient(() => ({ ok: true, value: { taskId: 't9', source: 'none', diff: '' } }));
  assert.deepEqual(await runTaskDiff(none, 't9'), { files: [] });
  const empty = commandClient(() => ({ ok: true, value: { taskId: 't9', source: 'git', diff: '' } }));
  assert.deepEqual(await runTaskDiff(empty, 't9'), { files: [] });
  const refused = commandClient(() => ({ ok: false, exitCode: 1, message: 'boom' }));
  assert.equal(await runTaskDiff(refused, 't9'), null, 'unreachable controller ⇒ seam absent');
});

test('R-N11 D-8: runTuiSettings projects the doctor paths', async () => {
  const client = commandClient((method, path) => {
    assert.equal(method, 'GET');
    assert.equal(path, '/v1/doctor');
    return { ok: true, value: { paths: { config: '/home/x/.config/devweft', data: '/home/x/.local/share/devweft' } } };
  });
  assert.deepEqual(await runTuiSettings(client), { configPath: '/home/x/.config/devweft', dataPath: '/home/x/.local/share/devweft' });
  const refused = commandClient(() => ({ ok: false, exitCode: 1, message: 'boom' }));
  assert.equal(await runTuiSettings(refused), null);
});

test('design-companions 4.2: runTuiCompanions projects catalogue licence + probe status', async () => {
  const views = [
    { id: 'opendesign', name: 'OpenDesign', licence: 'Apache-2.0', costClass: 'free-local', role: 'screens', isDefault: true, mayBePaid: false, label: 'Apache-2.0', builtIn: false },
    { id: 'pencil', name: 'Pencil.dev', licence: 'Proprietary', costClass: 'unknown', role: 'canvas', isDefault: false, mayBePaid: true, label: 'proprietary · may be paid', builtIn: false },
  ];
  const client = commandClient((method, path) => {
    assert.equal(method, 'GET');
    if (path.startsWith('/v1/design-companions?')) return { ok: true, value: views };
    if (path === '/v1/design-companions/opendesign/detect') return { ok: true, value: { companionId: 'opendesign', verdict: 'found', evidence: [] } };
    return { ok: false, exitCode: 1, message: 'boom' };
  });
  const rows = await runTuiCompanions(client);
  assert.equal(rows.length, 3, 'two catalogue rows + built-in Mermaid');
  assert.deepEqual(rows[0], { id: 'opendesign', name: 'OpenDesign', licence: 'Apache-2.0', label: 'Apache-2.0', isDefault: true, builtIn: false, status: 'found' });
  // A refused detect degrades that row to honest unknown — never found.
  assert.equal(rows[1]?.status, 'unknown', 'refused probe reads unknown');
  assert.equal(rows[1]?.label, 'proprietary · may be paid');
  assert.deepEqual(rows[2], { id: 'mermaid', name: 'Mermaid', licence: 'MIT', label: 'MIT', isDefault: false, builtIn: true, status: 'found' });
  assert.ok(!client.calls.some((c) => c.method !== 'GET'), 'detect flows issue GET only — never launch');
  const refused = commandClient(() => ({ ok: false, exitCode: 1, message: 'boom' }));
  assert.deepEqual(await runTuiCompanions(refused), [], 'unwired catalogue route ⇒ no rows (app falls back to bundled rows)');
});

test('learning-paths 5.2: runTuiMissionProgress reads the settled progress route', async () => {
  const snapshot = {
    enrolment: { projectId: 'p1', missionId: 'apartment-maintenance-001', missionVersion: '1.2.0', completionPath: 'local', decisions: {} },
    chapters: [{ chapterId: 'problem-discovery', state: 'completed', evidence: ['ev-1'], detail: null }],
    nextChapterId: null,
  };
  const client = commandClient((method, path) => {
    assert.equal(method, 'GET');
    assert.equal(path, '/v1/learning/projects/p1/missions/apartment-maintenance-001/progress');
    return { ok: true, value: { snapshot } };
  });
  const reading = await runTuiMissionProgress(client, 'p1');
  assert.equal(reading.kind, 'enrolled');
  if (reading.kind === 'enrolled') assert.equal(reading.snapshot.chapters[0]?.state, 'completed');
  // No-enrolment 404 classifies honestly (never fabricated progress).
  const notEnrolled = commandClient(() => ({ ok: false, exitCode: 404, message: 'no enrolment for project "p1" mission "apartment-maintenance-001"' }));
  assert.deepEqual(await runTuiMissionProgress(notEnrolled, 'p1'), { kind: 'not-enrolled' });
  // Unwired 501 surfaces verbatim.
  const unwired = commandClient(() => ({ ok: false, exitCode: 501, message: 'mission seam is not wired' }));
  assert.deepEqual(await runTuiMissionProgress(unwired, 'p1'), { kind: 'unavailable', message: 'mission seam is not wired' });
  // Empty project never sends a request (the web precedent).
  const empty = commandClient(() => ({ ok: true, value: {} }));
  assert.equal((await runTuiMissionProgress(empty, '')).kind, 'unavailable');
  assert.equal(empty.calls.length, 0);
});

test('learning-paths 5.2: runTuiMissionEnrol posts local completion path; malformed 2xx refused', async () => {
  const snapshot = {
    enrolment: { projectId: 'p1', missionId: 'apartment-maintenance-001', missionVersion: '1.2.0', completionPath: 'local', decisions: {} },
    chapters: [],
    nextChapterId: null,
  };
  const client = commandClient((method, path, body) => {
    assert.equal(method, 'POST');
    assert.equal(path, '/v1/learning/projects/p1/missions/apartment-maintenance-001/enrol');
    assert.deepEqual(body, { completionPath: 'local' });
    return { ok: true, value: { snapshot } };
  });
  const result = await runTuiMissionEnrol(client, 'p1');
  assert.equal(result.ok, true);
  assert.equal(result.reading?.kind, 'enrolled');
  const malformed = commandClient(() => ({ ok: true, value: { nope: 1 } }));
  const refused = await runTuiMissionEnrol(malformed, 'p1');
  assert.equal(refused.ok, false, 'a 2xx without a snapshot is never shown as enrolment');
  assert.match(refused.message ?? '', /not confirmed/);
});

test('learning-paths 5.2: chapter verbs post empty bodies; verify shapes its results', async () => {
  const chapter = { chapterId: 'product-planning', state: 'verified', evidence: ['requirements'], detail: null };
  const client = commandClient((method, path, body) => {
    assert.equal(method, 'POST');
    assert.match(path, /^\/v1\/learning\/projects\/p1\/missions\/apartment-maintenance-001\/chapters\/product-planning\/(verify|complete)$/);
    assert.deepEqual(body, {}, 'web precedent: empty body, no check params invented');
    if (path.endsWith('/verify')) {
      return { ok: true, value: { chapter, passed: true, results: [{ check: 'file-exists', passed: true, reason: null, detail: 'plan.md exists' }] } };
    }
    return { ok: true, value: { chapter } };
  });
  const verified = await runTuiMissionChapterAction(client, 'p1', TUI_MISSION_ID, 'product-planning', 'verify');
  assert.equal(verified.ok, true);
  if (verified.ok) {
    assert.equal(verified.verify?.passed, true);
    assert.equal(verified.verify?.results[0]?.check, 'file-exists');
    assert.equal(verified.verify?.chapterId, 'product-planning');
  }
  const completed = await runTuiMissionChapterAction(client, 'p1', TUI_MISSION_ID, 'product-planning', 'complete');
  assert.equal(completed.ok, true);
  if (completed.ok) assert.equal(completed.chapterId, 'product-planning');
  // A refusal rides along verbatim (invalid transition).
  const refused = commandClient(() => ({ ok: false, exitCode: 409, message: 'invalid-transition: chapter is not verified' }));
  const denied = await runTuiMissionChapterAction(refused, 'p1', TUI_MISSION_ID, 'product-planning', 'complete');
  assert.deepEqual(denied, { ok: false, message: 'invalid-transition: chapter is not verified' });
});

test('learning-paths 5.2: learnSourceFrom binds the three reads to the loopback seam', async () => {
  const snapshot = {
    enrolment: { projectId: 'p1', missionId: 'apartment-maintenance-001', missionVersion: '1.2.0', completionPath: 'local', decisions: {} },
    chapters: [],
    nextChapterId: null,
  };
  const client = commandClient((method, path) => {
    if (method === 'GET') return { ok: true, value: { snapshot } };
    if (path.endsWith('/enrol')) return { ok: true, value: { snapshot } };
    return { ok: true, value: { chapter: { chapterId: 'research', state: 'in-progress', evidence: [], detail: null } } };
  });
  const source = learnSourceFrom(client);
  assert.equal((await source.getProgress('p1', TUI_MISSION_ID)).kind, 'enrolled');
  assert.equal((await source.enrol('p1', TUI_MISSION_ID)).ok, true);
  const acted = await source.chapterAction('p1', TUI_MISSION_ID, 'research', 'start');
  assert.equal(acted.ok, true);
  if (acted.ok) assert.equal(acted.chapterId, 'research');
  assert.deepEqual(client.calls.at(-1)?.body, {});
  await source.chapterAction('p1', TUI_MISSION_ID, 'product-planning', 'verify', { path: 'docs/plan.md' });
  assert.deepEqual(client.calls.at(-1)?.body, { path: 'docs/plan.md' });
});

test('learning-paths 5.2: --mission one-shot prints plain lines (non-TTY) and exits 0', async () => {
  const { roots, home } = tempRoots();
  try {
    const snapshot = {
      enrolment: { projectId: 'p1', missionId: 'apartment-maintenance-001', missionVersion: '1.2.0', completionPath: 'local', decisions: {} },
      chapters: [
        { chapterId: 'problem-discovery', state: 'completed', evidence: ['ev-1'], detail: null },
        { chapterId: 'product-planning', state: 'in-progress', evidence: [], detail: 'file-exists: plan.md missing' },
      ],
      nextChapterId: 'product-planning',
    };
    const client = commandClient((_method, path) => {
      if (path === '/v1/learning/paths') return { ok: true, value: buildLearningPathCatalogue() };
      if (path === '/v1/learning/goal') return { ok: true, value: { goal: { pathId: 'data-and-sql' } } };
      return { ok: true, value: { snapshot } };
    });
    const { io, stdout, stderr } = captureIo();
    const code = await runTuiCommand({
      roots,
      args: ['--mission', '--project', 'p1'],
      json: false,
      client,
      stdinIsTTY: false,
      stdoutIsTTY: false,
    }, io);
    assert.equal(code, 0, stderr.join(''));
    const text = stdout.join('');
    assert.match(text, /learn missions:/);
    assert.match(text, /A Better Place to Live/);
    assert.match(text, /Problem discovery — Completed/);
    assert.match(text, /Product planning — In progress/);
    assert.match(text, /stakeholder interviews and mentor hints: open Learn/);
    assert.match(text, /Learning paths \(goal only; progress is never changed\):/);
    assert.match(text, /\* data-and-sql — Data and SQL \[bundled, not installed\]/);
    assert.match(text, /No pack is downloaded/);
    assert.doesNotMatch(text, /\x1b\[/, 'non-TTY output carries no ANSI');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('learning-path-catalogue: TUI reads catalogue + goal and sets the goal only', async () => {
  const cat = buildLearningPathCatalogue();
  let goal: { pathId: string } | null = { pathId: 'web-foundations' };
  const client = commandClient((method, path, body) => {
    if (method === 'GET' && path === '/v1/learning/paths') return { ok: true, value: cat };
    if (method === 'GET' && path === '/v1/learning/goal') return { ok: true, value: { goal } };
    if (method === 'POST' && path === '/v1/learning/goal') {
      const pathId = (body as { pathId?: string } | null)?.pathId ?? '';
      if (!cat.paths.some((p) => p.pathId === pathId)) return { ok: false, exitCode: 404, message: 'no-path: refused' };
      goal = { pathId };
      return { ok: true, value: { goal } };
    }
    return { ok: false, exitCode: 404, message: 'not found' };
  });
  const read = await runTuiLearningPaths(client);
  assert.equal(read.catalogue?.paths.length, 5);
  assert.equal(read.goal, 'web-foundations');
  const source = learnSourceFrom(client);
  assert.equal((await source.getPaths?.())?.goal, 'web-foundations');
  assert.deepEqual(await runTuiSetLearningGoal(client, 'data-and-sql'), { ok: true, goal: 'data-and-sql' });
  assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/learning/goal', body: { pathId: 'data-and-sql' } });
  assert.deepEqual(await source.setGoal?.('nope'), { ok: false, message: 'no-path: refused' });
  // Malformed catalogue answers stay honest.
  const malformed = await runTuiLearningPaths(commandClient(() => ({ ok: true, value: { snapshot: {} } })));
  assert.equal(malformed.catalogue, null);
  assert.match(malformed.message ?? '', /without a learning-path catalogue/);
});

test('approver sends one local review-pass command, never approve-merge (m12-review-workflow)', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'reviewed' } } }));
  const result = await runTuiCommandBody(client, {
    taskId: 't1', status: 'awaiting-review', branch: 'task/t1-x', actor: 'cli',
    command: 'pass', verdict: undefined,
  });
  assert.deepEqual(result, { ok: true });
  assert.equal(client.calls.length, 1);
  assert.deepEqual(client.calls[0], {
    method: 'POST',
    path: '/v1/tasks/t1/commands',
    body: { command: 'review', verdict: 'pass', skipAutoIntegrate: true },
  });
  assert.ok(!client.calls.some((c) => c.path.includes('approve-merge')), 'protected merge route is never called');
});

test('approver sends one local integrate command for a reviewed task (m12-review-workflow)', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't2', status: 'integrated' } } }));
  const result = await runTuiCommandBody(client, {
    taskId: 't2', status: 'reviewed', branch: 'task/t2-y', actor: 'cli',
    command: 'integrate', verdict: undefined,
  });
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls[0], {
    method: 'POST',
    path: '/v1/tasks/t2/commands',
    body: { command: 'integrate' },
  });
});

test('approver sends one review command carrying the confirmed verdict (m12-review-workflow)', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'reviewed' } } }));
  const result = await runTuiCommandBody(client, {
    taskId: 't1', status: 'awaiting-review', branch: 'task/t1-x', actor: 'cli',
    command: 'review', verdict: 'pass',
  });
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(client.calls[0]?.body, { command: 'review', verdict: 'pass', skipAutoIntegrate: true });
});

test('approver refuses unsupported statuses without sending any command (m12-review-workflow)', async () => {
  const client = commandClient(() => ({ ok: true, value: {} }));
  for (const [command, status] of [
    ['pass', 'integrated'],
    ['pass', 'running'],
    ['integrate', 'awaiting-review'],
    ['review', 'reviewed'],
  ] as const) {
    const result = await runTuiCommandBody(client, {
      taskId: 't1', status, branch: null, actor: 'cli', command, verdict: undefined,
    });
    assert.equal(result.ok, false, `${command} from ${status}`);
    assert.match(result.message ?? '', /not supported/);
  }
  assert.equal(client.calls.length, 0, 'no invalid command was sent');
});

test('approver surfaces the server refusal instead of claiming success (m12-review-workflow)', async () => {
  // A locally supported edge (reviewed) whose server-side check refuses:
  // the envelope message is shown, never claimed as success.
  const client = commandClient(() => ({ ok: false, exitCode: 409, message: 'illegal-transition: transition reviewed -> integrated is not declared for task t2' }));
  const result = await runTuiCommandBody(client, {
    taskId: 't2', status: 'reviewed', branch: null, actor: 'cli',
    command: 'integrate', verdict: undefined,
  });
  assert.equal(result.ok, false);
  assert.match(result.message ?? '', /illegal-transition/);
  assert.equal(client.calls.length, 1, 'one supported command attempted; the server refusal is shown');
});

test('lifecycle commands send the exact R-N01 bodies (R-N08 c/h/p/r/x)', async () => {
  const client = commandClient(() => ({ ok: true, value: { task: { id: 't1', status: 'cancelled' } } }));
  for (const [action, body] of [
    ['cancel', { command: 'cancel' }],
    ['hold', { command: 'hold' }],
    ['release-hold', { command: 'release-hold' }],
    ['pause', { command: 'pause' }],
    ['resume', { command: 'resume' }],
    ['retry', { command: 'retry' }],
  ] as const) {
    const result = await runLifecycleCommand(client, 't1', action);
    assert.deepEqual(result, { ok: true }, action);
    assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/tasks/t1/commands', body }, action);
  }
  const noted = await runLifecycleCommand(client, 't1', 'request-changes', '  please fix the tests  ');
  assert.deepEqual(noted, { ok: true });
  assert.deepEqual(client.calls.at(-1)?.body, { command: 'request-changes', note: 'please fix the tests' });
  assert.deepEqual(lifecycleCommandBody('request-changes', ' x '), { command: 'request-changes', note: 'x' });
});

test('lifecycle refusals ride verbatim (R-N08 409/403)', async () => {
  const msg = 'illegal-transition: transition running -> cancelled is not declared for task t1';
  const client = commandClient(() => ({ ok: false, exitCode: 409, message: msg }));
  const result = await runLifecycleCommand(client, 't1', 'cancel');
  assert.deepEqual(result, { ok: false, message: msg });
  const forbidden = commandClient(() => ({ ok: false, exitCode: 403, message: 'insufficient-scope: local access required' }));
  assert.deepEqual(await runLifecycleCommand(forbidden, 't1', 'hold'), { ok: false, message: 'insufficient-scope: local access required' });
});

test('single-project load keeps the --project behaviour (CORRECTION 2 item 1)', async () => {
  const calls: string[] = [];
  const client = projectClient(TWO_PROJECTS, calls);
  const rows = await loadProjectTasks(client, 'alpha');
  assert.deepEqual(rows.map((r) => r.id), ['a1', 'a2']);
  assert.ok(calls.some((c) => c.includes('/v1/tasks?project=alpha&limit=100&offset=0')));
  assert.ok(!calls.some((c) => c.includes('project=beta')));
});

// --- m12-tui-setup-web-settings-doctor (DW-001/DW-003/DW-024;
// ADR-020, ADR-041 decision 7): `--setup` walks the four routes once,
// 404 → "available after update", secrets never printed.

interface SetupFixture {
  responses: Record<string, ClientOutcome<unknown>>;
  paths: string[];
}

function setupClient(responses: Record<string, ClientOutcome<unknown>>): { client: TuiApiClient; fixture: SetupFixture } {
  const fixture: SetupFixture = { responses, paths: [] };
  const client: TuiApiClient = {
    request: async <T>(method: string, path: string): Promise<ClientOutcome<T>> => {
      void method;
      fixture.paths.push(path);
      const hit = responses[path];
      if (hit) return hit as ClientOutcome<T>;
      return { ok: false, exitCode: 404, message: 'not found' } as ClientOutcome<T>;
    },
    followEvents: async () => ({ lastId: 0, interrupted: false }),
    readEventsOnce: async () => ({ lastId: 0, interrupted: false }),
  };
  return { client, fixture };
}

const SETUP_RESPONSES: Record<string, ClientOutcome<unknown>> = {
  '/v1/setup/discovery': {
    ok: true,
    value: {
      agents: [{ id: 'opencode', installed: true }],
      gateways: [{ id: 'omniroute' }],
      localServers: [],
    },
  },
  '/v1/vault/status': { ok: true, value: { backend: 'secret-service', locked: false } },
  '/v1/recipes': { ok: true, value: { rows: [{ id: 'free-student' }], total: 1 } },
  '/v1/roles': { ok: true, value: { assignments: [{ role: 'coder', enabled: true }] } },
};

test('tui --setup walks present routes and exits 0 (m12 scenario: CLI --setup walks present routes)', async () => {
  const { roots } = tempRoots();
  const { client, fixture } = setupClient({ ...SETUP_RESPONSES });
  const { io, stdout, stderr } = captureIo();
  const code = await runTuiCommand({ roots, args: ['--setup'], json: false, client }, io);
  assert.equal(code, 0);
  assert.deepEqual(fixture.paths, [
    '/v1/setup/discovery',
    '/v1/vault/status',
    '/v1/recipes',
    '/v1/roles',
  ]);
  const text = stdout.join('');
  assert.match(text, /Discovery: 1 agent\(s\) installed/);
  assert.match(text, /Key vault: secret-service/);
  assert.match(text, /Recipes: 1 recipe\(s\) available/);
  assert.match(text, /Roles: 1 role\(s\) enabled/);
  assert.equal(stderr.join(''), '');
});

test('tui --setup degrades a 404 step to available after update and still exits 0 (m12 scenario: CLI --setup degrades missing routes)', async () => {
  const { roots } = tempRoots();
  const { client } = setupClient({
    ...SETUP_RESPONSES,
    '/v1/recipes': { ok: false, exitCode: 404, message: 'not found' },
    '/v1/roles': { ok: false, exitCode: 404, message: 'not found' },
  });
  const { io, stdout } = captureIo();
  const code = await runTuiCommand({ roots, args: ['--setup'], json: false, client }, io);
  assert.equal(code, 0);
  const text = stdout.join('');
  assert.match(text, /Discovery: 1 agent\(s\) installed/);
  assert.match(text, /Recipes: available after update/);
  assert.match(text, /Roles: available after update/);
});

test('tui --setup never prints secret values (m12 scenario: Setup walk never shows secrets)', async () => {
  const { roots } = tempRoots();
  const { client } = setupClient({
    ...SETUP_RESPONSES,
    '/v1/vault/status': {
      ok: true,
      value: { backend: 'secret-service', locked: true, secret: 'sk-LEAK-MUST-NOT-PRINT', keys: [{ fingerprint: '…a9F2' }] },
    },
  });
  const { io, stdout } = captureIo();
  const code = await runTuiCommand({ roots, args: ['--setup'], json: false, client }, io);
  assert.equal(code, 0);
  const text = stdout.join('');
  assert.ok(!text.includes('sk-LEAK-MUST-NOT-PRINT'), 'secret value never printed');
  assert.match(text, /Key vault: secret-service · locked/);
});

test('tui --setup --json prints one line per step (m12 scenario: CLI --setup walks present routes)', async () => {
  const { roots } = tempRoots();
  const { client } = setupClient({ ...SETUP_RESPONSES });
  const { io, stdout } = captureIo();
  const code = await runTuiCommand({ roots, args: ['--setup', '--json'], json: true, client }, io);
  assert.equal(code, 0);
  const lines = stdout.filter((l) => l.trim() !== '');
  assert.equal(lines.length, 4);
  for (const line of lines) {
    const parsed = JSON.parse(line) as { id: string; status: string; detail: string };
    assert.equal(typeof parsed.id, 'string');
    assert.equal(typeof parsed.detail, 'string');
  }
});

test('refresh coalescer: a replay burst runs one refresh per project, and cancel drops it', async () => {
  const runs: Array<string | null> = [];
  const run = (id: string | null): void => { runs.push(id); };
  const c = createRefreshCoalescer(20);
  for (let i = 0; i < 3000; i += 1) c.schedule(i % 2 === 0 ? 'a' : 'b', run);
  c.schedule(null, run);
  const deadline = Date.now() + 5000;
  while (runs.length < 3 && Date.now() < deadline) await new Promise((r) => setTimeout(r, 10));
  await new Promise((r) => setTimeout(r, 60));
  assert.deepEqual(runs.map(String).sort(), ['a', 'b', 'null']);
  // After the window a new event schedules a new run.
  c.schedule('a', run);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(runs.length, 4);
  // cancel() and a stopped flag both drop pending runs.
  const c2 = createRefreshCoalescer(20);
  c2.schedule('x', run);
  c2.cancel();
  let stopped = false;
  const c3 = createRefreshCoalescer(20, () => stopped);
  c3.schedule('y', run);
  stopped = true;
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(runs.length, 4);
});

test('task rows carry a string blockedReason only (resume-after-checks-failed)', async () => {
  const base = { status: 'blocked', projectId: 'p1', branch: null, attempt: 1 };
  const rows = [{ ...base, id: 'a', blockedReason: 'checks-failed' }, { ...base, id: 'b', blockedReason: null }, { ...base, id: 'c' }];
  const loaded = await loadProjectTasks(commandClient(() => ({ ok: true, value: { rows, total: 3 } })), 'p1');
  assert.equal(loaded[0]?.blockedReason, 'checks-failed');
  assert.ok(loaded[1] && !('blockedReason' in loaded[1]));
  assert.ok(loaded[2] && !('blockedReason' in loaded[2]));
});

test('resuming a task blocked by failed checks sends resume and shows ready or the refusal (resume-after-checks-failed)', async () => {
  let row: Record<string, unknown> = { id: 't1', status: 'blocked', projectId: 'p1', branch: 'task/t1', attempt: 1, blockedReason: 'checks-failed' };
  let refuse = true;
  const client = commandClient((method, _path, body) => {
    if (method === 'GET') return { ok: true, value: { rows: [row], total: 1 } };
    if ((body as { command: string }).command !== 'resume') return { ok: true, value: {} };
    if (refuse) return { ok: false, exitCode: 409, message: 'resume refused by server' };
    row = { ...row, status: 'ready', blockedReason: null };
    return { ok: true, value: { task: row } };
  });
  let state = setTasks(createTuiModel(), await loadProjectTasks(client, 'p1'));
  const confirmResume = async (): Promise<void> => {
    const armed = beginLifecycle(state, 't1', 'resume', ['local']);
    assert.equal(armed.lifecycleConfirm?.action, 'resume');
    const result = await runLifecycleCommand(client, 't1', 'resume');
    assert.deepEqual(client.calls.at(-1), { method: 'POST', path: '/v1/tasks/t1/commands', body: { command: 'resume' } });
    state = setTasks(recordLifecycleOutcome(armed, result.ok ? null : (result.message ?? '')), await loadProjectTasks(client, 'p1'));
  };
  await confirmResume();
  assert.match(viewText(state, 160, Date.now(), 45), /resume refused by server/);
  refuse = false;
  await confirmResume();
  assert.equal(state.tasks[0]?.status, 'ready');
  assert.equal(state.tasks[0]?.blockedReason, undefined);
  assert.match(viewText(state, 160, Date.now(), 45), /1 task ready to start/);
});
