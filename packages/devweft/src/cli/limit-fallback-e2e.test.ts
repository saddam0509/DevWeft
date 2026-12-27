import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';

// Provider-limit E2E with a STAND-IN agent (not a real agent CLI): the REAL
// `devweft serve` runs a worker whose output carries a Claude plan-limit line
// with a reset time. The controller must record `provider-stop-detected` and
// pause the matching account until that reset, so the scheduler stops using
// it. Which backup architect then takes over is covered by
// architect/architect.test.ts and serve-leadership.test.ts. Linux only;
// skipped when git is missing.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;

const standIn = (resets: string): string => `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
echo "You've hit your session limit · resets ${resets}"
sleep 2
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "stand-in limit"
exit 0
`;

function run(args: string[], env: NodeJS.ProcessEnv): { status: number; out: string } {
  const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
  return { status: r.status ?? 1, out: `${r.stdout}\n${r.stderr}` };
}

async function waitFor(check: () => boolean, timeoutMs: number, label: string): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if (check()) return;
    } catch { /* not ready yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(`${label} not satisfied within ${timeoutMs}ms`);
}

test('a provider limit line in worker output pauses that provider account until the reset (stand-in agent)', { skip: gitMissing || process.platform !== 'linux', timeout: 120000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-limit-'));
  const bin = join(home, 'bin');
  const repo = join(home, 'new-project');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });

  // The reset time is two hours ahead, in the 12-hour form the Claude line uses.
  const reset = new Date(Date.now() + 2 * 3600 * 1000);
  const h = reset.getHours();
  const resets = `${h % 12 === 0 ? 12 : h % 12}:${String(reset.getMinutes()).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, standIn(resets), 'utf8');
  chmodSync(fakeCli, 0o755);

  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['local/opencode'], catalogueRefresh: true,
  }), 'utf8');
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local', model: 'opencode', access: 'local', cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false, reviewedBy: 'test', reviewedAt: '2026-12-10', evidence: 'Stand-in local opencode on PATH; no network.',
    }],
  }, null, 2) + '\n', 'utf8');
  chmodSync(overlayPath, 0o600);
  writeFileSync(join(roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: { opencode: { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true } } },
  }), 'utf8');

  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });

  try {
    const livePath = join(roots.data, 'livedata.json');
    await waitFor(() => existsSync(livePath) && JSON.parse(readFileSync(livePath, 'utf8')).port > 0, 20000, 'serve published livedata.json');
    assert.equal(run(['project', 'add', 'alpha', repo, '--create'], env).status, 0);
    const acct = run(['account', 'add', '--id', 'claude-main', '--provider', 'claude'], env);
    assert.equal(acct.status, 0, `account add failed: ${acct.out}`);
    const signIn = run(['account', 'sign-in', '--id', 'claude-main'], env);
    assert.equal(signIn.status, 0, `account sign-in failed: ${signIn.out}`);
    const plan = run(['task', 'plan', '--project', 'alpha', '--id', 't1', '--objective', 'Do it', '--acceptance', 'Done', '--change', 'limit'], env);
    assert.equal(plan.status, 0, `task plan failed: ${plan.out}`);
    assert.equal(run(['catalogue', 'refresh'], env).status, 0);

    let status = '';
    await waitFor(() => {
      status = run(['account', 'status', '--id', 'claude-main'], env).out;
      return /pausedUntil: \d+/.test(status);
    }, 90000, `account pause after the limit line (serve out: ${serveOut.slice(-1500)})`);
    assert.match(status, /resetSource: runner-output:quota-limit/);
    const pausedUntil = Number(/pausedUntil: (\d+)/.exec(status)?.[1]);
    assert.ok(pausedUntil > Date.now() + 3600 * 1000, 'paused until the reset time the line named');

    // The same fact is visible in the architect view: the primary is limit-paused.
    const architect = run(['architect', 'status'], env).out;
    assert.match(architect, /architect-primary: claude-code .*limit-paused until/);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => {
      const t = setTimeout(r, 3000);
      child.once('exit', () => { clearTimeout(t); r(undefined); });
    });
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    rmSync(home, { recursive: true, force: true });
  }
});
