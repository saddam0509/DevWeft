import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';

// Continuous drain E2E (G01-G03) with a STAND-IN agent (not a real agent CLI):
// the REAL `devweft serve` runs on a temp home. The stand-in reports through
// the real MCP server ($DEVWEFT_MCP_SERVER -> per-attempt socket). Dependencies
// are satisfied only by a passed review (the product's review gate), so the
// test acts as reviewer; it never resumes, retries or relaunches a task.
// Ordering and overlap are proven from controller events only.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const skip = process.platform !== 'linux' || spawnSync('git', ['--version']).error !== undefined;

const standIn = (seconds: number, slowFillers = false): string => `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
# G02 keeps its two slot-filler tasks busy long enough to hold a-held while it is ready.
${slowFillers ? 'case "$(basename "$PWD")" in d-free|e-free) sleep 25;; esac' : ''}
sleep ${seconds}
# A pass needs a real diff (WFN-14 refuses empty ones), so the stand-in changes a file.
echo "done $(basename "$PWD")" > stand-in.txt && git add stand-in.txt
git -c user.email=t@example.invalid -c user.name=t commit -qm "stand-in done"
(echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"task_complete","arguments":{}}}'; sleep 2) | $DEVWEFT_MCP_SERVER
exit 0
`;

interface Ev { id: number; taskId: string | null; kind: string; createdAt: number; payload?: { token?: number; to?: string } }
type Deps = Record<string, string[]>;

async function setup(t: TestContext, seconds: number, slowFillers = false) {
  const home = mkdtempSync(join(tmpdir(), 'devweft-drain-'));
  const bin = join(home, 'bin');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'opencode'), standIn(seconds, slowFillers), 'utf8');
  chmodSync(join(bin, 'opencode'), 0o755);
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['local/opencode'], catalogueRefresh: true, maxWorkers: 2,
  }), 'utf8');
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local', model: 'opencode', access: 'local', cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false, reviewedBy: 'test', reviewedAt: '2026-12-10', evidence: 'Stand-in local opencode on PATH; no network.',
    }],
  }), 'utf8');
  chmodSync(overlayPath, 0o600);
  writeFileSync(join(roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: { opencode: { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true } } },
  }), 'utf8');
  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };

  let child: ChildProcess | undefined;
  let serveOut = '';

  const cli = (...args: string[]): string => {
    const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
    assert.equal(r.status, 0, `devweft ${args.join(' ')} failed: ${r.stdout}\n${r.stderr}`);
    return r.stdout;
  };
  const jsonLines = <T>(out: string): T[] => out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as T);
  const events = (): Ev[] => jsonLines<Ev>(cli('logs', '--events', '--json'));
  const statuses = (): Record<string, string> => Object.fromEntries(
    jsonLines<{ id: string; status: string }>(cli('task', 'list', '--project', 'alpha', '--json')).map((x) => [x.id, x.status]));

  const waitFor = async (check: () => boolean, label: string, timeoutMs = 90000): Promise<void> => {
    const deadline = Date.now() + timeoutMs;
    while (!check()) {
      if (Date.now() > deadline) {
        assert.fail(`${label} not satisfied within ${timeoutMs}ms; statuses ${JSON.stringify(statuses())}; events ${JSON.stringify(events().slice(-15))}; serve ${serveOut.slice(-1500)}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  };
  /** Act as reviewer until every named task is reviewed; a task is reviewed only after its worker exited. */
  const reviewUntilDone = (ids: string[]): Promise<void> => waitFor(() => {
    const s = statuses();
    const seen = events();
    for (const id of ids) {
      if (s[id] === 'awaiting-review' && attempts(seen, id).at(-1)?.end) cli('task', 'review', id, '--verdict', 'pass');
    }
    return ids.every((id) => s[id] === 'reviewed');
  }, `tasks ${ids.join(',')} reviewed`, 150000);

  const start = async (): Promise<void> => {
    const live = join(roots.data, 'livedata.json');
    rmSync(live, { force: true });
    child = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
    child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
    await waitFor(() => existsSync(live) && JSON.parse(readFileSync(live, 'utf8')).port > 0, 'serve published livedata.json', 60000);
  };
  const stop = async (): Promise<void> => {
    const c = child;
    child = undefined;
    if (!c || c.exitCode !== null || c.signalCode !== null) return;
    await new Promise<void>((done) => {
      const timer = setTimeout(() => c.kill('SIGKILL'), 15000);
      c.once('exit', () => { clearTimeout(timer); done(); });
      c.kill('SIGTERM');
    });
  };
  t.after(async () => {
    await stop();
    rmSync(home, { recursive: true, force: true });
  });

  await start();
  cli('project', 'add', 'alpha', join(home, 'repo'), '--create');
  const plan = (deps: Deps): void => {
    for (const [id, on] of Object.entries(deps)) {
      cli('task', 'plan', '--project', 'alpha', '--id', id, '--objective', 'Do the thing', '--acceptance', 'It works',
        '--change', 'wave6-continuous-drain-e2e', ...(on.length ? ['--depends-on', on.join(',')] : []));
    }
  };
  return { cli, plan, events, statuses, waitFor, reviewUntilDone, start, stop };
}

/** Attempt intervals per task: launch to the exit or restart interruption with the same token. */
function attempts(events: Ev[], task: string): Array<{ start: Ev; end: Ev | undefined }> {
  return events.filter((e) => e.taskId === task && e.kind === 'attempt-launched').map((start) => ({
    start,
    end: events.find((e) => e.taskId === task && (e.kind === 'attempt-exited' || e.kind === 'attempt-interrupted')
      && e.payload?.token === start.payload?.token),
  }));
}

/** Each dependant launched only after every dependency's attempt exited and its review passed. */
function assertDependencyOrder(events: Ev[], deps: Deps): void {
  for (const [id, on] of Object.entries(deps)) {
    const launch = attempts(events, id)[0]?.start;
    assert.ok(launch, `${id} launched`);
    for (const dep of on) {
      const exit = attempts(events, dep).at(-1)?.end;
      const reviewed = events.find((e) => e.taskId === dep && e.kind === 'transition' && e.payload?.to === 'reviewed');
      assert.ok(exit && reviewed, `${dep} exited and was reviewed`);
      assert.ok(launch.id > exit.id && launch.createdAt >= exit.createdAt, `${id} launched after ${dep} exited`);
      assert.ok(launch.id > reviewed.id, `${id} launched after ${dep} was reviewed`);
    }
  }
}

test('G01: six dependent tasks drain without nudges, in dependency order', { skip, timeout: 240000 }, async (t) => {
  const h = await setup(t, 2);
  const deps: Deps = { a: [], b: [], c: ['a'], d: ['b'], e: ['c', 'd'], f: ['e'] };
  h.plan(deps);
  h.cli('catalogue', 'refresh');
  await h.reviewUntilDone(Object.keys(deps));

  const events = h.events();
  for (const id of Object.keys(deps)) assert.equal(attempts(events, id).length, 1, `${id} launched exactly once`);
  assertDependencyOrder(events, deps);
  // Independent roots work at the same time: each launched before the other reported completion.
  // (Process exit is not used: a worker process can outlive its task_complete, and the slot is already free then.)
  const done = (id: string): number => events.find((e) => e.taskId === id && e.kind === 'transition' && e.payload?.to === 'awaiting-review')!.id;
  assert.ok(attempts(events, 'a')[0]!.start.id < done('b') && attempts(events, 'b')[0]!.start.id < done('a'), 'a and b worked at the same time');
  // No idle gap: a dependant launches promptly once its last dependency is reviewed.
  for (const [id, on] of Object.entries(deps).filter(([, on]) => on.length)) {
    const readyAt = Math.max(...on.map((dep) =>
      events.find((e) => e.taskId === dep && e.kind === 'transition' && e.payload?.to === 'reviewed')!.createdAt));
    const gap = attempts(events, id)[0]!.start.createdAt - readyAt;
    assert.ok(gap < 20000, `${id} sat ready for ${gap}ms`);
  }
});

test('G02: a held task blocks only its dependants', { skip, timeout: 240000 }, async (t) => {
  const h = await setup(t, 8, true);
  // 'a-held' sorts first, so the scheduler would pick it first if the hold did not apply.
  const deps: Deps = { 'a-held': [], 'b-child': ['a-held'], 'c-grandchild': ['b-child'], 'd-free': [], 'e-free': [], 'f-free': ['d-free'] };
  // Fill both worker slots first, so a-held stays ready long enough to be held without a race.
  h.plan({ 'd-free': [], 'e-free': [] });
  h.cli('catalogue', 'refresh');
  await h.waitFor(() => h.events().filter((e) => e.kind === 'attempt-launched').length === 2, 'both slots busy');
  h.plan({ 'a-held': [], 'b-child': ['a-held'], 'c-grandchild': ['b-child'], 'f-free': ['d-free'] });
  await h.waitFor(() => h.statuses()['a-held'] === 'ready', 'a-held ready');
  h.cli('task', 'hold', 'a-held', '--reason', 'owner wait');
  await h.reviewUntilDone(['d-free', 'e-free', 'f-free']);

  let events = h.events();
  for (const id of ['a-held', 'b-child', 'c-grandchild']) {
    assert.equal(attempts(events, id).length, 0, `${id} must not launch while a-held is held`);
  }
  assert.equal(h.statuses()['a-held'], 'blocked');

  // Releasing the hold drains the rest, so the hold was the only thing they waited for.
  h.cli('task', 'release-hold', 'a-held');
  await h.reviewUntilDone(Object.keys(deps));
  events = h.events();
  for (const id of Object.keys(deps)) assert.equal(attempts(events, id).length, 1, `${id} launched exactly once`);
  assertDependencyOrder(events, deps);
});

test('G03: controller restart mid-run reconciles without double dispatch', { skip, timeout: 300000 }, async (t) => {
  const h = await setup(t, 8);
  const deps: Deps = { r1: [], r2: [], r3: ['r1'], r4: [] };
  h.plan(deps);
  h.cli('catalogue', 'refresh');
  await h.waitFor(() => h.events().filter((e) => e.kind === 'attempt-launched').length >= 2, 'two attempts launched');
  const before = h.events();
  const running = ['r1', 'r2'].filter((id) => attempts(before, id).some((x) => !x.end));
  assert.deepEqual(running, ['r1', 'r2'], 'both attempts are still running at the stop');
  await h.stop();
  await h.start();
  const lastBeforeRestart = before.at(-1)!.id;
  await h.reviewUntilDone(Object.keys(deps));

  const events = h.events();
  for (const id of Object.keys(deps)) {
    const list = attempts(events, id);
    assert.equal(list.length, running.includes(id) ? 2 : 1, `${id} attempt count`);
    list.forEach((x, i) => {
      assert.ok(x.end, `${id} attempt ${i + 1} has an exit or interruption`);
      const next = list[i + 1];
      if (next) assert.ok(x.end.id < next.start.id, `${id} attempts ${i + 1} and ${i + 2} overlap`);
    });
  }
  for (const id of running) assert.ok(attempts(events, id)[1]!.start.id > lastBeforeRestart, `${id} redispatched after restart`);
  assertDependencyOrder(events, deps);
});
