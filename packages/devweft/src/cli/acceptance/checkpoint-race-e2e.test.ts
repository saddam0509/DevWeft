import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';

// R-V10b E2E: F07 (checkpoint + provider stop) and F08 (leader set racing a
// provider-stop failover). Real `devweft serve`, stand-in agent on a private
// PATH; everything is proven from events, CLI --json and git. Linux only.
const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;
const linuxOnly = process.platform === 'linux' && !gitMissing;

function run(args: string[], env: NodeJS.ProcessEnv): { status: number; out: string } {
  const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
  return { status: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}

async function waitFor(check: () => boolean | null | Promise<boolean>, timeoutMs: number, label: string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let last: unknown = null;
  while (Date.now() < deadline) {
    try {
      const value = await check();
      if (value) return;
      last = value;
    } catch (err) {
      last = err;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`${label} not satisfied within ${timeoutMs}ms (last: ${String(last)})`);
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

function setupHome(label: string): { home: string; bin: string; env: NodeJS.ProcessEnv; roots: ReturnType<typeof Platform.paths>; livePath: string } {
  const home = mkdtempSync(join(tmpdir(), `devweft-race-${label}-`));
  const bin = join(home, 'bin');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  mkdirSync(join(roots.data), { recursive: true });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DEVWEFT_HOME: home,
    PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}`,
  };
  return { home, bin, env, roots, livePath: join(roots.data, 'livedata.json') };
}

function writeConfig(h: { roots: ReturnType<typeof Platform.paths>; env: NodeJS.ProcessEnv }, runners: string[]): void {
  writeFileSync(join(h.roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: runners, catalogueRefresh: true, maxWorkers: 2,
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
  chmodSync(overlayPath, 0o600);
  writeFileSync(join(h.roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: Object.fromEntries(runners.map((key) => {
      const slash = key.indexOf('/');
      return [key.slice(slash + 1), { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true }];
    })) },
  }, null, 2) + '\n', 'utf8');
}

function startServe(env: NodeJS.ProcessEnv): ChildProcess {
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const box = child as { serveOut?: string };
  box.serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { box.serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { box.serveOut += c.toString('utf8'); });
  return child;
}

function stopServe(child: ChildProcess): void { child.kill('SIGTERM'); }

/** Stand-in agent: `script` is the shell run for a real launch. */
function writeStandIn(bin: string, script: string): void {
  const path = join(bin, 'opencode');
  writeFileSync(path, `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
commit() { git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "$1"; }
${script}
echo "stand-in-brief"
exit 0
`, 'utf8');
  chmodSync(path, 0o755);
}

/** The next whole local minute at least 60s ahead, as a limit line names it. */
function nextReset(): { at: number; text: string } {
  const d = new Date(Date.now() + 120_000);
  d.setSeconds(0, 0);
  const h = d.getHours();
  return { at: d.getTime(), text: `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h >= 12 ? 'pm' : 'am'}` };
}

type Ev = { id: number; kind: string; payload: Record<string, unknown> };

function events(env: NodeJS.ProcessEnv): Ev[] {
  const res = run(['logs', '--events', '--json'], env);
  assert.equal(res.status, 0, `logs --events --json failed: ${res.out}`);
  return (parseJsonLines(res.out) as Ev[]).sort((a, b) => a.id - b.id);
}

function cli(env: NodeJS.ProcessEnv, ...args: string[]): string {
  const res = run(args, env);
  assert.equal(res.status, 0, `${args.join(' ')} failed: ${res.out}`);
  return res.out;
}

function git(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout.trim();
}

/** Spawn serve and create the project and one signed-in account per provider. */
async function bootstrap(h: ReturnType<typeof setupHome>, accounts: Record<string, string>, runners: string[]): Promise<ChildProcess> {
  writeConfig(h, runners);
  const child = startServe(h.env);
  try {
    await waitFor(() => existsSync(h.livePath) && JSON.parse(readFileSync(h.livePath, 'utf8')).port > 0, 60000, 'serve published livedata.json');
    cli(h.env, 'project', 'add', 'test-project', join(h.home, 'test-project-repo'), '--create');
    for (const [id, provider] of Object.entries(accounts)) {
      cli(h.env, 'account', 'add', '--id', id, '--provider', provider);
      cli(h.env, 'account', 'sign-in', '--id', id);
    }
    cli(h.env, 'catalogue', 'refresh');
    return child;
  } catch (err) {
    stopServe(child);
    throw err;
  }
}

function planTask(env: NodeJS.ProcessEnv): string {
  const out = cli(env, 'task', 'plan', '--project', 'test-project', '--id', 't1', '--objective', 'Do the thing', '--acceptance', 'It works', '--change', 'r-v10b-checkpoint-race-e2e');
  const branch = /task\/t1-[\w./-]+/.exec(out)?.[0];
  assert.ok(branch, `plan output names the task branch: ${out}`);
  return branch;
}

// ---- F07: a provider stop mid-task keeps the committed work, exactly once ----
const F07_MSG = 'STAND-IN-COMMIT-F07';

/** Stand-in commits, hits the limit, and on any later launch builds on the work. */
async function stopMidTask(label: string) {
  const h = setupHome(label);
  const reset = nextReset();
  // A relaunch that lost the work would commit (and stop) a second time.
  writeStandIn(h.bin, `if git log --format=%s | grep -qx "${F07_MSG}"; then
  git log --format=%s | grep -qx RESUMED || commit RESUMED
else
  commit "${F07_MSG}"
  echo "You've hit your session limit · resets ${reset.text}"
fi`);
  const child = await bootstrap(h, { 'claude-main': 'anthropic' }, ['anthropic/claude-opus-4-1']);
  const stop = (): void => {
    stopServe(child);
    rmSync(h.home, { recursive: true, force: true });
  };
  try {
    const branch = planTask(h.env);
    await waitFor(() => events(h.env).some((e) => e.kind === 'attempt-exited'), 90000, 'stopped attempt exited');
    return { h, reset, branch, stop };
  } catch (err) {
    stop();
    throw err;
  }
}

test('F07: provider stop keeps the commit exactly once on the task branch, before and after retry', { skip: !linuxOnly, timeout: 300000 }, async () => {
  const { h, reset, branch, stop } = await stopMidTask('f07');
  try {
    const checkout = join(h.roots.data, 'checkouts', 'test-project', 't1');
    const shas = (ref: string, subject: string): string[] =>
      git(checkout, 'log', '--format=%H %s', ref).split('\n').filter((l) => l.slice(41) === subject).map((l) => l.slice(0, 40));
    const subjects = (cwd: string, ...refs: string[]): string[] => git(cwd, 'log', '--format=%s', ...refs).split('\n');

    const stops = events(h.env).filter((e) => e.kind === 'provider-stop-detected');
    assert.equal(stops.length, 1, 'exactly one provider-stop-detected');
    assert.equal(stops[0]?.payload.resetsAt, reset.at, `stop names the reset ${reset.text}`);
    const acct = JSON.parse(cli(h.env, 'account', 'status', '--id', 'claude-main', '--json').trim()) as { pausedUntil: number; resetSource: string };
    assert.equal(acct.pausedUntil, reset.at, 'account paused until exactly the named reset');
    assert.equal(acct.resetSource, 'runner-output:quota-limit');

    const [sha, ...extra] = shas(branch, F07_MSG);
    assert.ok(sha && extra.length === 0, `exactly one stand-in commit on ${branch}`);
    const source = join(h.home, 'test-project-repo');
    const defaultBranch = git(source, 'symbolic-ref', '--short', 'HEAD');
    assert.notEqual(defaultBranch, branch);
    assert.equal(subjects(source, '--all').includes(F07_MSG), false, 'work has not leaked into the source repository');
    assert.equal(subjects(checkout, `origin/${defaultBranch}`).includes(F07_MSG), false, 'commit is not on the default branch');

    await waitFor(() => shas(branch, 'RESUMED').length === 1, reset.at - Date.now() + 60000, 'task retried on the kept work');

    assert.deepEqual(shas(branch, F07_MSG), [sha], 'same single commit after retry: no duplicate, no loss');
    assert.equal(subjects(checkout, '--all').filter((s) => s === F07_MSG).length, 1, 'one copy across all refs');
    git(checkout, 'merge-base', '--is-ancestor', sha, shas(branch, 'RESUMED')[0] as string);
    assert.equal(events(h.env).filter((e) => e.kind === 'provider-stop-detected').length, 1, 'still exactly one stop');
  } finally {
    stop();
  }
});

test('F07: no relaunch on the paused account before the reset', { skip: !linuxOnly, timeout: 180000 }, async () => {
  const { h, reset, stop } = await stopMidTask('f07-waits');
  try {
    await new Promise((r) => setTimeout(r, 5000)); // several scheduler ticks
    assert.ok(Date.now() < reset.at, 'still inside the pause');
    assert.equal(events(h.env).filter((e) => e.kind === 'attempt-launched').length, 1, 'no launch on a paused account');
  } finally {
    stop();
  }
});

function runAsync(args: string[], env: NodeJS.ProcessEnv): Promise<{ status: number | null; out: string }> {
  return new Promise((done) => {
    const c = spawn(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 30000 });
    let out = '';
    c.stdout.on('data', (d: Buffer) => { out += d.toString('utf8'); });
    c.stderr.on('data', (d: Buffer) => { out += d.toString('utf8'); });
    c.on('close', (status) => done({ status, out }));
  });
}

// ---- F08: concurrent `leader set` during a provider-stop failover ----
test('F08: concurrent leader set during a provider-stop failover leaves exactly one holder', { skip: !linuxOnly, timeout: 240000 }, async () => {
  const h = setupHome('f08');
  const reset = nextReset();
  // The limit line is held until the test drops `go` into the checkout, so
  // writes are guaranteed on both sides of the failover.
  writeStandIn(h.bin, `n=0
while [ ! -f go ] && [ $n -lt 600 ]; do sleep 0.1; n=$((n+1)); done
# Only the first attempt is limited: the stop belongs to whichever route ran it (ORC-04),
# so a repeat from the failover route would pause the backup architect too.
[ -f stopped ] && exit 0
: > stopped
echo "You've hit your session limit · resets ${reset.text}"`);
  const claude = 'anthropic/claude-opus-4-1/claude-main';
  const codex = 'openai/gpt-5-codex/codex-backup';
  const child = await bootstrap(h, { 'claude-main': 'anthropic', 'codex-backup': 'openai' }, ['anthropic/claude-opus-4-1', 'openai/gpt-5-codex']);
  try {
    const set = (...ids: string[]) => ['leader', 'set', '--project', 'test-project', '--json', ...ids];
    const show = () => JSON.parse(cli(h.env, 'leader', 'show', '--project', 'test-project', '--json').trim()) as { holder: string | null; token: number | null };
    cli(h.env, ...set(claude, codex));
    await waitFor(() => show().holder === claude, 30000, 'claude leads before the failover');
    planTask(h.env);
    await waitFor(() => events(h.env).some((e) => e.kind === 'attempt-launched'), 60000, 'stand-in launched');

    // Waves of simultaneous writers until the failover lands, then one more.
    const results: { status: number | null; out: string }[] = [];
    const wave = async (): Promise<void> => {
      results.push(...await Promise.all(Array.from({ length: 6 }, (_, i) =>
        runAsync(i % 2 === 0 ? set(claude, codex) : set(codex, claude), h.env))));
    };
    await wave();
    writeFileSync(join(h.roots.data, 'checkouts', 'test-project', 't1', 'go'), '');
    await waitFor(async () => {
      await wave();
      return events(h.env).some((e) => e.kind === 'leadership.transferred' && e.payload.toHolder === codex);
    }, 90000, 'leadership failed over');
    await wave();

    for (const r of results) assert.ok(r.status === 0 || r.status === 3, `leader set exit ${r.status}: ${r.out}`);

    const log = events(h.env);
    const transfers = log.filter((e) => e.kind === 'leadership.transferred');
    assert.ok(transfers.length >= 1, 'at least one leadership.transferred');
    const first = transfers[0] as Ev;
    assert.deepEqual(first.payload.reason, ['limit-paused'], 'the transfer is the provider-stop failover');
    const writes = log.filter((e) => e.kind === 'leadership.configured').slice(1);
    assert.ok(writes.some((e) => e.id < first.id) && writes.some((e) => e.id > first.id), 'writes landed on both sides of the failover');

    // Fencing chain, in event order: each transfer starts from the previous
    // holder/token and issues a strictly higher token (so no duplicates).
    const acquired = log.filter((e) => e.kind === 'leadership.acquired');
    assert.equal(acquired.length, 1, 'one acquisition');
    let holder = acquired[0]?.payload.holder;
    let token = acquired[0]?.payload.token as number;
    for (const t of transfers) {
      assert.equal(t.payload.fromHolder, holder, 'transfer leaves the current holder');
      assert.equal(t.payload.fromToken, token, 'transfer leaves the current token');
      assert.ok((t.payload.toToken as number) > token, `token must increase: ${token} -> ${String(t.payload.toToken)}`);
      holder = t.payload.toHolder;
      token = t.payload.toToken as number;
    }

    const view = show();
    assert.equal(view.holder, codex, 'the eligible candidate is the one holder');
    assert.equal(view.holder, holder, 'holder matches the last transfer');
    assert.equal(view.token, Math.max(...transfers.map((t) => t.payload.toToken as number)), 'token is the highest issued');
  } catch (err) {
    console.error(events(h.env).map((e) => `${e.id} ${e.kind} ${JSON.stringify(e.payload)}`).join('\n'));
    throw err;
  } finally {
    stopServe(child);
    rmSync(h.home, { recursive: true, force: true });
  }
});
