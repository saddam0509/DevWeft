import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';

// Whole-journey E2E with a STAND-IN agent (not a real agent CLI): the REAL
// `devweft serve` and CLI start a project from scratch (`--create`), save an
// owner template, plan two tasks from it, and run both workers AT THE SAME
// TIME. Each stand-in worker writes a marker and waits for the other's, so
// the test fails if the workers run one after the other. A third task planned
// after they finish is still dispatched (continuous work). The web API
// (`GET /v1/tasks`, the same route the web UI reads) is compared with the CLI
// list (web/terminal parity). Linux only; skipped when git is missing.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;

const FAKE = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
me=$(basename "$PWD")
# Workers run sandboxed (L1: private /tmp and home), so they cannot see each
# other's files; parallelism is proven from the controller's events instead.
# 6s leaves room for the second clone and launch on a slow CI runner.
sleep 6
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "stand-in done $me"
echo "stand-in-brief"
exit 0
`;

function run(args: string[], cwd: string, env: NodeJS.ProcessEnv): { status: number; out: string } {
  const r = spawnSync(process.execPath, [MAIN, ...args], { cwd, env, encoding: 'utf8', timeout: 30000 });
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

test('journey with a stand-in agent: scratch project, owner template, two parallel workers, a later task, web/CLI parity', { skip: gitMissing || process.platform !== 'linux', timeout: 240000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-journey-'));
  const bin = join(home, 'bin');
  const repo = join(home, 'brand-new-project'); // does not exist yet
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });

  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, FAKE, 'utf8');
  chmodSync(fakeCli, 0o755);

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

  const checkoutLog = (task: string): string => {
    const r = spawnSync('git', ['-C', join(roots.data, 'checkouts', 'alpha', task), 'log', '--oneline', '-3'], { encoding: 'utf8' });
    return r.status === 0 ? r.stdout : '';
  };

  try {
    const livePath = join(roots.data, 'livedata.json');
    await waitFor(() => existsSync(livePath) && JSON.parse(readFileSync(livePath, 'utf8')).port > 0, 20000, 'serve published livedata.json');

    // 1. Start from scratch: the folder does not exist yet.
    assert.equal(existsSync(repo), false);
    const add = run(['project', 'add', 'alpha', repo, '--create'], REPO_ROOT, env);
    assert.equal(add.status, 0, `project add --create failed: ${add.out}`);
    assert.equal(existsSync(join(repo, '.git')), true, 'git repository created');

    // 2. An owner template, used for the tasks.
    const tpl = run(['templates', 'add', 'my-job', '--title', 'My job', '--description', 'Mine', '--objective', 'Do the job', '--acceptance', 'The job is done'], REPO_ROOT, env);
    assert.equal(tpl.status, 0, `templates add failed: ${tpl.out}`);
    for (const id of ['t1', 't2']) {
      const plan = run(['task', 'plan', '--project', 'alpha', '--id', id, '--template', 'my-job', '--change', 'journey'], REPO_ROOT, env);
      assert.equal(plan.status, 0, `task plan ${id} failed: ${plan.out}`);
    }
    const refresh = run(['catalogue', 'refresh'], REPO_ROOT, env);
    assert.equal(refresh.status, 0, `catalogue refresh failed: ${refresh.out}`);

    // 3. Two workers ran at the same time: both committed, and each one's
    // first attempt launched before either first attempt exited.
    await waitFor(() => /stand-in done t1/.test(checkoutLog('t1')) && /stand-in done t2/.test(checkoutLog('t2')), 90000,
      `both stand-in workers committed (serve out: ${serveOut.slice(-1500)})`);
    const events = run(['logs', '--events', '--json'], REPO_ROOT, env).out.split('\n').filter((l) => l.trim().startsWith('{'))
      .map((l) => JSON.parse(l) as { taskId: string | null; kind: string; createdAt: number; payload?: { attempt?: number } });
    const at = (task: string, kind: string): number => {
      const e = events.find((x) => x.taskId === task && x.kind === kind && x.payload?.attempt === 1);
      assert.ok(e, `no first-attempt ${kind} event for ${task}`);
      return e.createdAt;
    };
    const lastLaunch = Math.max(at('t1', 'attempt-launched'), at('t2', 'attempt-launched'));
    const firstExit = Math.min(at('t1', 'attempt-exited'), at('t2', 'attempt-exited'));
    assert.ok(lastLaunch < firstExit, `t1 and t2 ran in parallel (last launch ${lastLaunch} < first exit ${firstExit})`);

    // 4. Continuous work: a task planned afterwards is still dispatched.
    const plan3 = run(['task', 'plan', '--project', 'alpha', '--id', 't3', '--template', 'my-job', '--change', 'journey'], REPO_ROOT, env);
    assert.equal(plan3.status, 0, `task plan t3 failed: ${plan3.out}`);
    await waitFor(() => /stand-in done t3/.test(checkoutLog('t3')), 90000, `t3 dispatched (serve out: ${serveOut.slice(-1500)})`);

    // 5. Web and terminal agree: the same route the web UI reads vs the CLI list.
    const live = JSON.parse(readFileSync(livePath, 'utf8')) as { port: number };
    const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
    const res = await fetch(`http://127.0.0.1:${live.port}/v1/tasks?project=alpha&limit=100`, {
      headers: { authorization: `Bearer ${token}`, host: `127.0.0.1:${live.port}` },
    });
    assert.equal(res.status, 200);
    const web = ((await res.json()) as { rows: Array<{ id: string; status: string }> }).rows
      .map((t) => `${t.id}:${t.status}`).sort();
    const cli = run(['task', 'list', '--project', 'alpha', '--json'], REPO_ROOT, env);
    assert.equal(cli.status, 0, cli.out);
    const terminal = cli.out.split('\n').filter((l) => l.startsWith('{'))
      .map((l) => JSON.parse(l) as { id: string; status: string }).map((t) => `${t.id}:${t.status}`).sort();
    assert.deepEqual(terminal, web);
    assert.equal(web.length, 3);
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
