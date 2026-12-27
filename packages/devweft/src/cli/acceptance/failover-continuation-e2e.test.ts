import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';

// failover-continuation E2E with a STAND-IN agent (not a real agent CLI):
// the REAL `devweft serve` runs on a temp `--home`; a stand-in agent script
// on a private PATH answers --version/models and prints injected output.
// Assertions run against the event log (`logs --events --json`) and CLI `--json`.
// Linux only; skipped when git is missing. Node built-ins only; loopback only;
// no credentials; no real provider calls; no wall-clock sleeps over 5s.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;
const linuxOnly = process.platform === 'linux' && !gitMissing;

function run(args: string[], env: NodeJS.ProcessEnv): { status: number; out: string } {
  const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
  return { status: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}

async function waitFor(check: () => boolean | null, timeoutMs: number, label: string): Promise<void> {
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

/** Stand-in agent script. `lines` are printed to stdout in order. */
function standIn(lines: string[], marks: string): string {
  return `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
me=$(basename "$PWD")
mkdir -p "${marks}"
: > "${marks}/$me"
${lines.map((l) => `echo "${l}"`).join('\n')}
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "stand-in $me"
echo "stand-in-brief"
exit 0
`;
}

function setupHome(label: string): { home: string; bin: string; env: NodeJS.ProcessEnv; roots: ReturnType<typeof Platform.paths>; livePath: string } {
  const home = mkdtempSync(join(tmpdir(), `devweft-failover-${label}-`));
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
  }), 'utf8');
}

function startServe(env: NodeJS.ProcessEnv): ChildProcess {
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const box = child as { serveOut?: string };
  box.serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { box.serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { box.serveOut += c.toString('utf8'); });
  return child;
}

function stopServe(child: ChildProcess): void {
  child.kill('SIGTERM');
}

function readEvents(env: NodeJS.ProcessEnv): unknown[] {
  const log = run(['logs', '--events', '--json'], env);
  assert.equal(log.status, 0, `logs --events --json failed: ${log.out}`);
  return parseJsonLines(log.out);
}

function accountStatus(env: NodeJS.ProcessEnv, id: string): { pausedUntil: number | null; resetSource: string | null } {
  const res = run(['account', 'status', '--id', id, '--json'], env);
  assert.equal(res.status, 0, `account status --json failed: ${res.out}`);
  const s = JSON.parse(res.out.trim()) as { pausedUntil?: number | null; resetSource?: string | null };
  return { pausedUntil: s.pausedUntil ?? null, resetSource: s.resetSource ?? null };
}

/** Bootstrap: spawn serve, wait for livedata, create project + account + task. Serve keeps running. */
async function bootstrap(h: { home: string; bin: string; env: NodeJS.ProcessEnv; roots: ReturnType<typeof Platform.paths>; livePath: string }, accountId: string, accountProvider: string, project: string, taskId: string, runners: string[]): Promise<ChildProcess> {
  writeConfig(h, runners);
  const child = startServe(h.env);
  try {
    await waitFor(() => existsSync(h.livePath) && JSON.parse(readFileSync(h.livePath, 'utf8')).port > 0, 60000, `serve published livedata.json`);
    assert.equal(run(['project', 'add', project, join(h.home, `${project}-repo`), '--create'], h.env).status, 0, `project add --create failed`);
    assert.equal(run(['account', 'add', '--id', accountId, '--provider', accountProvider], h.env).status, 0, `account add failed`);
    assert.equal(run(['account', 'sign-in', '--id', accountId], h.env).status, 0, `account sign-in failed`);
    assert.equal(run(['task', 'plan', '--project', project, '--id', taskId, '--objective', 'Do the thing', '--acceptance', 'It works', '--change', 'r-v04-failover-continuation-e2e'], h.env).status, 0, `task plan ${taskId} failed`);
    assert.equal(run(['catalogue', 'refresh'], h.env).status, 0, 'catalogue refresh failed');
  } catch (err) {
    stopServe(child);
    throw err;
  }
  return child;
}

// ---- F02: provider stop → exactly one provider-stop-detected, account paused (real) ----
test('F02: provider stop → exactly one provider-stop-detected, account paused until reset', { skip: !linuxOnly, timeout: 180000 }, async () => {
  const h = setupHome('f02');
  const fakeCli = join(h.bin, 'opencode');
  writeFileSync(fakeCli, standIn([`You've hit your session limit · resets 3:45pm`], h.home), 'utf8');
  chmodSync(fakeCli, 0o755);

  const child = await bootstrap(h, 'claude-main', 'anthropic', 'alpha', 't1', ['anthropic/claude-haiku-4-5']);
  try {
    let status = '';
    await waitFor(() => {
      status = run(['account', 'status', '--id', 'claude-main'], h.env).out;
      return /pausedUntil: \d+/.test(status);
    }, 90000, `account paused after the limit line (serve out: ${(child as { serveOut?: string }).serveOut?.slice(-1500)})`);

    // Exactly one provider-stop-detected event for the attempt.
    const events = readEvents(h.env);
    const stopEvents = (events as { kind?: string }[]).filter((e) => e.kind === 'provider-stop-detected');
    assert.equal(stopEvents.length, 1, `expected exactly one provider-stop-detected, got ${stopEvents.length}`);
    const stop = stopEvents[0] as { payload?: { provider?: string; kind?: string; disguised?: boolean; resetsAt?: number | null } };
    assert.ok(stop.payload?.provider, 'stop event names a provider');
    assert.equal(stop.payload.disguised, false, 'plain limit line is not disguised');

    // Account is paused until the named reset.
    const acct = accountStatus(h.env, 'claude-main');
    assert.ok(acct.pausedUntil !== null && acct.pausedUntil > Date.now(), 'account paused until a future reset');
    assert.equal(acct.resetSource, 'runner-output:quota-limit', 'resetSource names the runner output');

    // Leadership transfer and epoch increment (rest of F02), F04-F09 and M03: follow-up IMPL tasks.
  } catch (err) {
    stopServe(child);
    throw err;
  } finally {
    stopServe(child);
    rmSync(h.home, { recursive: true, force: true });
  }
});

// ---- F03: disguised limit line = provider-stop, never a question (real) ----
test('F03: disguised limit line (purchase offer) → provider-stop-detected disguised=true, no worker-needs-input', { skip: !linuxOnly, timeout: 180000 }, async () => {
  const h = setupHome('f03');
  const fakeCli = join(h.bin, 'opencode');
  // Must match both a claide-family STOP_RULE and a PURCHASE pattern to be a
  // disguised stop.
  writeFileSync(fakeCli, standIn([`You've hit your session limit · resets 3:45pm. Purchase more credits.`], h.home), 'utf8');
  chmodSync(fakeCli, 0o755);

  const child = await bootstrap(h, 'claude-main', 'anthropic', 'alpha', 't1', ['anthropic/claude-haiku-4-5']);
  try {
    await waitFor(() => {
      const s = run(['account', 'status', '--id', 'claude-main'], h.env).out;
      return /pausedUntil: \d+/.test(s);
    }, 90000, `account paused after the disguised limit line`);

    const events = readEvents(h.env);
    const stopEvents = (events as { kind?: string; payload?: { disguised?: boolean } }[]).filter((e) => e.kind === 'provider-stop-detected');
    assert.equal(stopEvents.length, 1, `expected exactly one provider-stop-detected, got ${stopEvents.length}`);
    assert.equal(stopEvents[0]?.payload?.disguised, true, 'disguised limit line is flagged disguised=true');

    const questions = (events as { kind?: string }[]).filter((e) => e.kind === 'worker-needs-input');
    assert.equal(questions.length, 0, 'disguised limit line is never recorded as worker-needs-input');
  } finally {
    stopServe(child);
    rmSync(h.home, { recursive: true, force: true });
  }
});
