// Real-PTY regression test for the TUI Learn overlay (learning-path-catalogue):
// a genuine pseudo-terminal drives `devweft tui` against a live `devweft serve`.
// The model/Ink-harness tests cover the pure state and fake streams; this test
// proves the real terminal path: palette `learn`, Tab into learning paths,
// arrow keys move the highlight, Enter writes the goal-only record, the API
// returns it, and a fresh TUI process shows the saved `*` marker from the
// server. Skipped on Windows or when python3 is not available (the helper
// uses Python's standard `pty` module; no new dependency).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';
import { openStore } from '../store/index.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const PTY_HELPER = join(REPO_ROOT, 'packages/devweft/test/helpers/pty-drive.py');
const pythonMissing = spawnSync('python3', ['--version'], { encoding: 'utf8' }).error !== undefined;
const skip = process.platform === 'win32' ? 'real PTY test runs on POSIX terminals only' : pythonMissing ? 'python3 is not available for the PTY helper' : false;

interface PtyStep {
  name: string;
  send: string;
  wait_for?: string;
  expect_contains?: string[];
  expect_not_contains?: string[];
}

interface PtySummary {
  ok: boolean;
  failure: string | null;
  exit_status: number | null;
  killed: boolean;
  steps: Array<{ name: string; wait_ok: boolean; missing: string[]; unexpectedly_present: string[]; screen: string }>;
}

const ART = '▸';
const DASH = '—';

function firstRunSteps(): PtyStep[] {
  return [
    { name: 'open-palette', send: ':', wait_for: 'palette:', expect_contains: ['Learn missions (learn)'] },
    {
      name: 'filter-learn',
      send: 'learn',
      wait_for: `${ART} Learn missions (learn)`,
      expect_contains: ['palette: learn', `${ART} Learn missions (learn)`],
      expect_not_contains: ['Approve task'],
    },
    {
      name: 'open-learn',
      send: '\r',
      wait_for: 'learning paths (goal only',
      expect_contains: ['learn missions:', 'Web application foundations [bundled, not installed]', 'Tab paths'],
    },
    {
      name: 'tab-to-paths',
      send: '\t',
      wait_for: 'learning-path focus',
      expect_contains: [`${ART} web-foundations ${DASH} Web application foundations [bundled, not installed]`, 'Enter sets the goal'],
    },
    {
      name: 'down-to-data',
      send: '\u001b[B',
      wait_for: `${ART} data-and-sql ${DASH} Data and SQL [bundled, not installed]`,
      expect_contains: ['packs: pack.data-sql@1.0.0 bundled, not installed; pack.local-projects@1.0.0 bundled, not installed'],
    },
    { name: 'down-to-testing', send: '\u001b[B', wait_for: `${ART} testing-and-release ${DASH} Testing and release [bundled, not installed]` },
    { name: 'up-to-data', send: '\u001b[A', wait_for: `${ART} data-and-sql ${DASH} Data and SQL [bundled, not installed]` },
    { name: 'enter-set-goal', send: '\r', wait_for: 'learning-path focus' },
    {
      name: 'tab-back-chapters',
      send: '\t',
      wait_for: `* data-and-sql ${DASH} Data and SQL [bundled, not installed]`,
      expect_contains: [`* data-and-sql ${DASH} Data and SQL [bundled, not installed]`, 'Tab paths'],
    },
    { name: 'escape-close', send: '\u001b', wait_for: 'Enter a command, or focus a session' },
    { name: 'quit', send: 'q' },
  ];
}

function reopenSteps(): PtyStep[] {
  return [
    { name: 'open-palette', send: ':', wait_for: 'palette:', expect_contains: ['Learn missions (learn)'] },
    { name: 'filter-learn', send: 'learn', wait_for: `${ART} Learn missions (learn)` },
    {
      name: 'open-learn',
      send: '\r',
      wait_for: 'learning paths (goal only',
      expect_contains: [`* data-and-sql ${DASH} Data and SQL [bundled, not installed]`, 'Web application foundations [bundled, not installed]'],
    },
    { name: 'tab-to-paths', send: '\t', wait_for: 'learning-path focus' },
    // learning-path-packs: i installs the highlighted path from the bundled folder.
    { name: 'install-path', send: 'i', wait_for: `${ART} data-and-sql ${DASH} Data and SQL [installed]` },
    // learn-mission-picker: g lists every installed mission; the second one opens with its own chapters.
    { name: 'open-picker', send: 'g', wait_for: 'mission picker', expect_contains: ['A Better Place to Live (apartment-maintenance-001) * open', 'Bike Share Records (data-sql-001)', 'Web application foundations — bundled, not installed'] },
    { name: 'to-second-mission', send: '\u001b[B', wait_for: `${ART} Bike Share Records (data-sql-001)` },
    { name: 'choose-mission', send: '\r', wait_for: 'Enter enrols in this mission' },
    { name: 'enrol', send: '\r', wait_for: `Design the tables ${DASH} Not started`, expect_contains: ['mission data-sql-001 v1.0.0'] },
    { name: 'start', send: 's', wait_for: `Design the tables ${DASH} In progress`, expect_contains: ['v verify'] },
    { name: 'read-lesson', send: 'r', wait_for: 'Goal:' },
    { name: 'close-lesson', send: '\u001b', wait_for: 'g missions' },
    { name: 'escape-close', send: '\u001b', wait_for: 'Enter a command, or focus a session' },
    { name: 'quit', send: 'q' },
  ];
}

function runPty(home: string, steps: PtyStep[], label: string, extra: string[] = []): PtySummary {
  const stepsPath = join(home, `${label}-steps.json`);
  const outPath = join(home, `${label}-summary.json`);
  writeFileSync(stepsPath, JSON.stringify(steps));
  const run = spawnSync(
    'python3',
    [PTY_HELPER, '--rows', '70', '--cols', '160', '--steps', stepsPath, '--out', outPath, '--', process.execPath, MAIN, 'tui', '--classic', ...extra],
    {
      cwd: REPO_ROOT,
      timeout: 60_000,
      encoding: 'utf8',
      env: {
        ...process.env,
        DEVWEFT_HOME: home,
        TERM: 'xterm-256color',
        NO_COLOR: '1',
        DEVWEFT_TUI_REDUCED_MOTION: '1',
        CI: 'false',
        CONTINUOUS_INTEGRATION: 'false',
      },
    },
  );
  assert.equal(existsSync(outPath), true, `${label}: PTY helper wrote no summary (status=${run.status}, signal=${run.signal}, stderr=${run.stderr.slice(-1500)})`);
  const summary = JSON.parse(readFileSync(outPath, 'utf8')) as PtySummary;
  const last = summary.steps.at(-1);
  assert.equal(
    run.status,
    0,
    `${label}: ${summary.failure ?? 'PTY helper failed'}; stdout=${run.stdout.slice(-1000)}; stderr=${run.stderr.slice(-1000)}; last-step=${last ? `${last.name} missing=${JSON.stringify(last.missing)} unexpected=${JSON.stringify(last.unexpectedly_present)}\n${last.screen.slice(-2500)}` : 'none'}`,
  );
  assert.equal(summary.ok, true, `${label}: summary not ok`);
  assert.equal(summary.exit_status, 0, `${label}: TUI did not exit 0`);
  assert.equal(summary.killed, false, `${label}: TUI had to be killed`);
  return summary;
}

async function waitForPort(livePath: string, child: ChildProcess, getOut: () => string): Promise<number> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (existsSync(livePath)) {
      try {
        const port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port?: unknown }).port;
        if (typeof port === 'number' && port > 0) return port;
      } catch { /* serve is still writing livedata.json */ }
    }
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`serve did not publish livedata.json: ${getOut().slice(-2000)}`);
}

test('real PTY: TUI Learn overlay sets a goal with Tab/arrows/Enter and the goal persists', { skip, timeout: 120_000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-tui-learn-pty-'));
  const roots = Platform.paths({ home });
  Platform.ensureRoots(roots);
  mkdirSync(join(home, 'repo'), { recursive: true });
  const store = openStore(join(roots.data, 'devweft.db'));
  try {
    store.addProject({ id: 'proj-1', repositoryPath: join(home, 'repo'), targetBranch: 'main' });
  } finally {
    store.close();
  }
  const child = spawn(process.execPath, [MAIN, 'serve'], {
    cwd: REPO_ROOT,
    env: { ...process.env, DEVWEFT_HOME: home },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  try {
    const livePath = join(home, 'data', 'livedata.json');
    const port = await waitForPort(livePath, child, () => serveOut);

    // First TUI: palette -> learn -> Tab -> arrows -> Enter -> the * marker.
    runPty(home, firstRunSteps(), 'first');

    // The goal-only career-paths record holds the selection (no progress or packs involved).
    const token = readFileSync(join(home, 'config', 'api-token'), 'utf8').trim();
    const goalRes = await fetch(`http://127.0.0.1:${port}/v1/learning/goal`, {
      headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${port}` },
    });
    assert.equal(goalRes.status, 200);
    assert.deepEqual(await goalRes.json(), { goal: { pathId: 'data-and-sql' } });

    // A fresh TUI process opens Learn and shows the server-persisted `*` marker.
    runPty(home, reopenSteps(), 'reopen', ['--project', 'proj-1']);
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((resolvePromise) => {
      const timer = setTimeout(() => { child.kill('SIGKILL'); resolvePromise(); }, 5000);
      child.once('close', () => { clearTimeout(timer); resolvePromise(); });
    });
    rmSync(home, { recursive: true, force: true });
  }
});
