import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';
import { LoopbackClient } from '../client.ts';

// Leadership handback E2E (acceptance F02 rest, F05, M03) with a STAND-IN
// agent: the REAL `devweft serve` runs on a temp home; the stand-in
// `opencode` on a private PATH prints a provider-limit line only when it runs
// as the primary's model. Two architect candidates (primary = anthropic
// account, deputy = openai account) are configured per project with a short
// anti-flap hold. Evidence comes only from `logs --events --json`,
// `leader show --json` and `account status --json` (workers run sandboxed
// with a private /tmp and home, so stand-ins share no files with the test).
// Linux only; skipped when git is missing. Loopback only; no credentials;
// no real provider calls.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;
const linuxOnly = process.platform === 'linux' && !gitMissing;

const PRIMARY_KEY = 'anthropic/claude-haiku-4-5';
const DEPUTY_KEY = 'openai/gpt-5-mini';
const PRIMARY = `${PRIMARY_KEY}/claude-main`;
const DEPUTY = `${DEPUTY_KEY}/codex-main`;
const PROJECT = 'alpha';
const TASK = 't1';
/** Reset named by the limit line (parser countdown form `Resets in 0h0m<N>s`). */
const RESET_S = 15;
/** Anti-flap hold: longer than the reset so "recovered but held" is observable. */
const HOLD_MS = 35_000;

type Env = NodeJS.ProcessEnv;
type Roots = ReturnType<typeof Platform.paths>;
interface Home { home: string; bin: string; env: Env; roots: Roots; livePath: string }
interface Ev { kind?: string; taskId?: string | null; payload?: Record<string, unknown>; at?: number; ts?: number; createdAt?: number }
interface View { holder: string | null; token: number | null; candidateIds: string[] | null; minHoldMs: number }

function run(args: string[], env: Env): { status: number; out: string } {
  const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
  return { status: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}

async function waitFor(check: () => boolean | null, timeoutMs: number, label: () => string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let last: unknown = null;
  while (Date.now() < deadline) {
    try {
      const value = check();
      if (value) return;
      last = value;
    } catch (err) {
      last = err;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.fail(`${label()} not satisfied within ${timeoutMs}ms (last: ${String(last)})`);
}

function parseJsonLines(out: string): unknown[] {
  const rows: unknown[] = [];
  for (const line of out.trim().split('\n')) {
    const t = line.trim();
    if (!t) continue;
    try { rows.push(JSON.parse(t)); } catch { /* non-event line: skip */ }
  }
  return rows;
}

function readEvents(env: Env): Ev[] {
  const log = run(['logs', '--events', '--json'], env);
  assert.equal(log.status, 0, `logs --events --json failed: ${log.out}`);
  return parseJsonLines(log.out) as Ev[];
}

function leaderShow(env: Env): View {
  const r = run(['leader', 'show', '--project', PROJECT, '--json'], env);
  assert.equal(r.status, 0, `leader show --json failed: ${r.out}`);
  return JSON.parse(r.out.trim()) as View;
}

function accountStatus(env: Env, id: string): { pausedUntil: number | null; resetSource: string | null } {
  const res = run(['account', 'status', '--id', id, '--json'], env);
  assert.equal(res.status, 0, `account status --json failed: ${res.out}`);
  const s = JSON.parse(res.out.trim()) as { pausedUntil?: number | null; resetSource?: string | null };
  return { pausedUntil: s.pausedUntil ?? null, resetSource: s.resetSource ?? null };
}

/**
 * Stand-in agent. Prints the provider-limit line and exits without work
 * (`once`: on the task's first launch only, marked in the persistent task
 * checkout; `model`: whenever launched with the primary's model); otherwise
 * it commits and reports `task_complete` like a finished worker.
 */
function standIn(limitLine: string, mode: 'once' | 'model'): string {
  return `#!/bin/sh
mode="${mode}"
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
model=""
prev=""
for a in "$@"; do
  if [ "$prev" = "--model" ]; then model="$a"; fi
  prev="$a"
done
if [ "$mode" = "once" ]; then
  # first launch of the task only: a marker in the (persistent) task checkout
  if [ ! -e .standin-stopped ]; then : > .standin-stopped; echo "${limitLine}"; exit 1; fi
else
  case "$model" in
    *claude*) echo "${limitLine}"; exit 1 ;;
  esac
fi
echo "$model" > "worked-by.txt"
git add worked-by.txt
git -c user.email=t@example.invalid -c user.name=t commit -qm "stand-in done ($model)"
# Report through the REAL MCP task_complete tool (exit alone is "exited-without-report").
{ printf '%s\\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"task_complete","arguments":{}}}'; sleep 2; } | $DEVWEFT_MCP_SERVER
exit 0
`;
}

function setupHome(label: string): Home {
  const home = mkdtempSync(join(tmpdir(), `devweft-handback-${label}-`));
  const bin = join(home, 'bin');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(roots.data, { recursive: true });
  mkdirSync(bin, { recursive: true });
  const env: Env = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };
  return { home, bin, env, roots, livePath: join(roots.data, 'livedata.json') };
}

function writeConfig(h: Home, runners: string[]): void {
  writeFileSync(join(h.roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: runners, catalogueRefresh: true, maxWorkers: 1,
  }), 'utf8');
  const overlayPath = join(h.roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: runners.map((key) => {
      const slash = key.indexOf('/');
      return {
        provider: key.slice(0, slash), model: key.slice(slash + 1), access: 'local', cost: { input: 0, output: 0 },
        limit: { context: 128000 }, toolCall: true, trainsOnPrompts: false, reviewedBy: 'test', reviewedAt: '2026-12-10',
        evidence: `Stand-in local ${key.slice(slash + 1)} on PATH; no network.`,
      };
    }),
  }, null, 2) + '\n', 'utf8');
  chmodSync(overlayPath, 0o600); // a group/world-readable overlay is refused
  writeFileSync(join(h.roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: Object.fromEntries(runners.map((key) => {
      const slash = key.indexOf('/');
      return [key.slice(slash + 1), { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true }];
    })) },
  }), 'utf8');
}

function startServe(env: Env): ChildProcess & { serveOut: string } {
  const child = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] }) as ChildProcess & { serveOut: string };
  child.serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { child.serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { child.serveOut += c.toString('utf8'); });
  return child;
}

/** `leader set` sends candidates only; the hold rides on the same human-gated POST route. */
async function configureLeadership(h: Home, candidateIds: string[], minHoldMs: number): Promise<void> {
  const connected = await LoopbackClient.connect({ roots: h.roots });
  assert.ok(connected.ok, `loopback connect failed: ${connected.ok ? '' : connected.message}`);
  const res = await connected.value.request('POST', `/v1/projects/${PROJECT}/leadership`, { candidateIds, minHoldMs });
  assert.ok(res.ok, `POST leadership failed: ${res.ok ? '' : res.message}`);
}

interface JourneyOptions {
  /** Configure the deputy runner + candidate (break: false ⇒ no transfer possible). */
  deputy?: boolean;
  /** Limit line names a reset (break: false ⇒ nothing to clear). */
  withReset?: boolean;
  /** Stand-in: `once` = limit line on the task's first launch only; `model` = on every launch of the primary's model. */
  mode?: 'once' | 'model';
}

interface Journey {
  h: Home;
  child: ChildProcess & { serveOut: string };
  stopAt: number;
}

/** Serve + accounts + leadership + one task; returns once the stop is recorded. */
async function startJourney(label: string, opts: JourneyOptions = {}): Promise<Journey> {
  const deputy = opts.deputy ?? true;
  const withReset = opts.withReset ?? true;
  const h = setupHome(label);
  const limit = withReset
    ? `You've hit your session limit · Resets in 0h0m${RESET_S}s`
    : `You've hit your session limit`;
  writeFileSync(join(h.bin, 'opencode'), standIn(limit, opts.mode ?? 'once'), 'utf8');
  chmodSync(join(h.bin, 'opencode'), 0o755);
  // Unlisted eligible runners still succeed named ones, so "no deputy" means no deputy runner at all.
  writeConfig(h, deputy ? [PRIMARY_KEY, DEPUTY_KEY] : [PRIMARY_KEY]);
  const child = startServe(h.env);
  try {
    await waitFor(() => existsSync(h.livePath) && JSON.parse(readFileSync(h.livePath, 'utf8')).port > 0, 60000, () => 'serve published livedata.json');
    assert.equal(run(['project', 'add', PROJECT, join(h.home, `${PROJECT}-repo`), '--create'], h.env).status, 0, 'project add --create failed');
    for (const [id, provider] of [['claude-main', 'anthropic'], ['codex-main', 'openai']] as const) {
      assert.equal(run(['account', 'add', '--id', id, '--provider', provider], h.env).status, 0, `account add ${id} failed`);
      assert.equal(run(['account', 'sign-in', '--id', id], h.env).status, 0, `account sign-in ${id} failed`);
    }
    assert.equal(run(['catalogue', 'refresh'], h.env).status, 0, 'catalogue refresh failed');
    await configureLeadership(h, deputy ? [PRIMARY, DEPUTY] : [PRIMARY], HOLD_MS);
    await waitFor(() => leaderShow(h.env).holder === PRIMARY, 30000, () => `primary acquires leadership (view: ${JSON.stringify(leaderShow(h.env))})`);
    assert.equal(run(['task', 'plan', '--project', PROJECT, '--id', TASK, '--objective', 'Do the thing', '--acceptance', 'It works', '--change', 'r-v08b-leadership-handback-e2e'], h.env).status, 0, 'task plan failed');
    await waitFor(() => readEvents(h.env).some((e) => e.kind === 'provider-stop-detected'), 90000,
      () => `provider-stop-detected recorded (serve out: ${child.serveOut.slice(-1500)})`);
    return { h, child, stopAt: Date.now() };
  } catch (err) {
    child.kill('SIGTERM');
    rmSync(h.home, { recursive: true, force: true });
    throw err;
  }
}

function endJourney(j: Journey): void {
  j.child.kill('SIGTERM');
  rmSync(j.h.home, { recursive: true, force: true });
}

function taskStatus(env: Env): string {
  const r = run(['task', 'status', TASK, '--json'], env);
  assert.equal(r.status, 0, `task status --json failed: ${r.out}`);
  return (JSON.parse(r.out.trim()) as { status: string }).status;
}

const transfers = (events: Ev[]): Ev[] => events.filter((e) => e.kind === 'leadership.transferred');
const tsOf = (e: Ev): number => Number(e.at ?? e.ts ?? e.createdAt ?? Number.NaN);

/** Launches of the primary's model, read from attempt events. */
function primaryLaunches(events: Ev[]): Ev[] {
  return events.filter((e) => e.kind === 'attempt-started' && JSON.stringify(e.payload ?? {}).includes('claude'));
}

// ---- F02: stop → one provider-stop-detected → leadership primary → deputy, token up ----
test('F02: architect provider stop moves leadership to the deputy with a higher fencing token', { skip: !linuxOnly, timeout: 240000 }, async () => {
  const j = await startJourney('f02');
  try {
    const { env } = j.h;
    const before = readEvents(env).find((e) => e.kind === 'leadership.acquired');
    assert.equal(before?.payload?.holder, PRIMARY, 'primary acquired leadership first');
    const firstToken = Number(before?.payload?.token);

    await waitFor(() => leaderShow(env).holder === DEPUTY, 30000, () => `deputy holds leadership (view: ${JSON.stringify(leaderShow(env))})`);
    const view = leaderShow(env);
    assert.ok(view.token !== null && view.token > firstToken, `fencing token increased (${firstToken} → ${view.token})`);

    const events = readEvents(env);
    const stops = events.filter((e) => e.kind === 'provider-stop-detected');
    assert.equal(stops.length, 1, `exactly one provider-stop-detected, got ${stops.length}`);
    assert.deepEqual(stops[0]?.payload?.pausedAccounts, ['claude-main'], 'the stop paused only the primary account');

    const t = transfers(events);
    assert.equal(t.length, 1, `exactly one leadership.transferred so far, got ${t.length}`);
    const p = t[0]?.payload ?? {};
    assert.equal(p.fromHolder, PRIMARY);
    assert.equal(p.toHolder, DEPUTY);
    assert.equal(p.fromToken, firstToken);
    assert.equal(p.toToken, view.token, 'event token matches leader show');
    assert.ok(JSON.stringify(p.reason).includes('limit-paused'), `transfer reason names the limit pause (${JSON.stringify(p.reason)})`);
  } finally {
    endJourney(j);
  }
});

// ---- F05: reset passes → pause clears → primary regains leadership after the hold ----
test('F05: after the reset the pause clears and the primary regains leadership only after the anti-flap hold', { skip: !linuxOnly, timeout: 240000 }, async () => {
  const j = await startJourney('f05');
  try {
    const { env } = j.h;
    await waitFor(() => leaderShow(env).holder === DEPUTY, 30000, () => `deputy holds leadership (view: ${JSON.stringify(leaderShow(env))}; events: ${JSON.stringify(readEvents(env).filter((e) => /leadership|stop|attempt/.test(String(e.kind))).map((e) => [e.kind, e.payload]))})`);
    const handover = transfers(readEvents(env))[0] as Ev;
    const deputyToken = Number(handover.payload?.toToken);
    const pausedUntil = accountStatus(env, 'claude-main').pausedUntil;
    assert.ok(pausedUntil !== null && pausedUntil > Date.now(), 'primary account is paused until a future reset');

    // Reset passed, hold not yet expired: the recovered primary does not reclaim.
    await waitFor(() => Date.now() > pausedUntil + 2000, RESET_S * 1000 + 10000, () => 'reset time passed');
    const holdEnd = (Number.isFinite(tsOf(handover)) ? tsOf(handover) : j.stopAt) + HOLD_MS;
    assert.ok(Date.now() < holdEnd - 3000, 'test timing: still inside the hold after the reset');
    assert.equal(leaderShow(env).holder, DEPUTY, 'recovered primary does not reclaim before the minimum hold');
    assert.equal(transfers(readEvents(env)).length, 1, 'no transfer between reset and hold expiry');
    // Pause auto-cleared: the stored reset is in the past (no operator clear-pause was issued).
    const after = accountStatus(env, 'claude-main');
    assert.ok(after.pausedUntil === null || after.pausedUntil <= Date.now(), 'pause no longer in force after the reset');
    // No probe before reset: the primary's model was not launched between stop and reset.
    const early = primaryLaunches(readEvents(env)).filter((e) => tsOf(e) > tsOf(handover) && tsOf(e) < pausedUntil);
    assert.equal(early.length, 0, `no launch of the primary model before its reset (${JSON.stringify(early)})`);

    // Hold expired: the primary leads again at the next handover point.
    await waitFor(() => leaderShow(env).holder === PRIMARY, HOLD_MS + 20000, () => `primary regains leadership (view: ${JSON.stringify(leaderShow(env))})`);
    const back = transfers(readEvents(env));
    assert.equal(back.length, 2, `two transfers (away and back), got ${back.length}`);
    const bp = back[1]?.payload ?? {};
    assert.equal(bp.fromHolder, DEPUTY);
    assert.equal(bp.toHolder, PRIMARY);
    assert.equal(bp.reason, 'succession', 'handback happens at a succession handover point');
    assert.ok(Number(bp.toToken) > deputyToken, 'handback issues a higher fencing token');
    assert.ok(tsOf(back[1] as Ev) - tsOf(handover) >= HOLD_MS, 'handback not before the hold');
    assert.equal(leaderShow(env).token, Number(bp.toToken), 'leader show reports the handback token');
  } finally {
    endJourney(j);
  }
});

// ---- M03: one run; event trail stop → transfer → reset → handback; no task lost ----
test('M03: event trail shows stop, transfer, reset and handback, and the task is not lost', { skip: !linuxOnly, timeout: 240000 }, async () => {
  const j = await startJourney('m03');
  try {
    const { env } = j.h;
    await waitFor(() => leaderShow(env).holder === PRIMARY && transfers(readEvents(env)).length === 2, RESET_S * 1000 + HOLD_MS + 30000, () => 'leadership handed back to the primary');
    // The task survives the stop: it reaches the review queue (or beyond) on the deputy's runner.
    await waitFor(() => taskStatus(env) === 'awaiting-review', 60000, () => `task ${TASK} reaches the review queue (status ${taskStatus(env)})`);

    const events = readEvents(env);
    const order = (pred: (e: Ev) => boolean, label: string): number => {
      const i = events.findIndex(pred);
      assert.ok(i >= 0, `${label} present in the event trail`);
      return i;
    };
    const iStop = order((e) => e.kind === 'provider-stop-detected', 'provider-stop-detected');
    const iAway = order((e) => e.kind === 'leadership.transferred' && e.payload?.toHolder === DEPUTY, 'transfer to deputy');
    const iBack = order((e) => e.kind === 'leadership.transferred' && e.payload?.toHolder === PRIMARY, 'handback to primary');
    assert.ok(iStop < iAway && iAway < iBack, `trail order stop(${iStop}) < transfer(${iAway}) < handback(${iBack})`);
    const resetsAt = Number(events[iStop]?.payload?.resetsAt);
    assert.ok(Number.isFinite(resetsAt), 'stop event names the reset');
    assert.ok(tsOf(events[iBack] as Ev) >= resetsAt, 'handback after the reset');
    assert.equal(events.filter((e) => e.kind === 'provider-stop-detected').length, 1, 'exactly one stop for the run');
    assert.equal(events.filter((e) => e.kind === 'leadership.vacant').length, 0, 'leadership was never vacant');
    // No task lost: the stopped attempt's task was re-leased to the deputy and finished there.
    const launches = events.filter((e) => e.taskId === TASK && e.kind === 'attempt-launched');
    assert.equal(launches.length, 2, `two launches (stopped, then resumed), got ${launches.length}`);
    assert.equal(launches[1]?.payload?.owner, DEPUTY, 'the resumed attempt runs on the deputy');
    const exits = events.filter((e) => e.taskId === TASK && e.kind === 'attempt-exited');
    assert.equal(exits.at(-1)?.payload?.code, 0, 'the resumed attempt exits cleanly');
  } finally {
    endJourney(j);
  }
});

// ---- Retry after the stop must run on the deputy, not the paused primary ----
// With `mode: 'model'` the stand-in prints the limit line whenever it is
// launched with the primary's model, so a correct dispatch records exactly one
// stop (attempt 1) and the retry finishes on the deputy (F02 "one
// provider-stop-detected", M03 "nothing lost").
test('F02/M03: the retry after a provider stop launches the deputy model, not the paused primary', { skip: !linuxOnly, timeout: 240000 }, async () => {
  const j = await startJourney('bug', { mode: 'model' });
  try {
    const { env } = j.h;
    await waitFor(() => taskStatus(env) === 'awaiting-review', 60000, () => `task ${TASK} reaches the review queue (status ${taskStatus(env)})`);
    const events = readEvents(env);
    const stops = events.filter((e) => e.kind === 'provider-stop-detected');
    assert.equal(stops.length, 1, `exactly one provider-stop-detected, got ${stops.length}`);
  } finally {
    endJourney(j);
  }
});
