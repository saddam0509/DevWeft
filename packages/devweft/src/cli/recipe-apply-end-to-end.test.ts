// Recipe-runnable first-task E2E:
//   recipe apply omniroute-gateway --confirm-overlay
//   → project add --create
//   → task plan
//   → task reaches running and the stand-in commits
//
// Uses a STAND-IN agent on PATH (not a real agent CLI). No hand-written
// catalogue-snapshot.json. No hand-set allowedRunners — recipe apply
// populates it. Each run creates its own temp --home, so runs are isolated.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../platform/index.ts';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;

// Stand-in opencode: answers --version / models, then commits in the checkout dir.
// No waiting for other marks — this test exercises a single task.
const FAKE = (marks: string) => `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "omniroute/coding-free-fallback"; exit 0; fi
me=$(basename "$PWD")
mkdir -p "${marks}"
: > "${marks}/$me"
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "stand-in $me"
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

test('recipe apply → project add --create → task plan → running → commit (stand-in opencode)', { skip: gitMissing || process.platform !== 'linux', timeout: 240000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-recipe-runnable-'));
  const bin = join(home, 'bin');
  const marks = join(home, 'marks');
  const repo = join(home, 'brand-new-project');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  Platform.ensureRoots(roots);
  mkdirSync(bin, { recursive: true });

  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, FAKE(marks), 'utf8');
  chmodSync(fakeCli, 0o755);

  // Config with NO allowedRunners (defect 1: recipe apply populates it).
  // NO catalogue-snapshot.json (defect 3: overlay joins candidates without it).
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', spendPolicy: 'free-only', maxWorkers: 2,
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

    // 1. Recipe apply populates allowedRunners (defect 1) and reloads serve (defect 2).
    const apply = run(['recipe', 'apply', 'omniroute-gateway', '--confirm-overlay'], REPO_ROOT, env);
    assert.equal(apply.status, 0, `recipe apply failed: ${apply.out}`);
    const config = JSON.parse(readFileSync(join(roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.ok(Array.isArray(config.allowedRunners) && config.allowedRunners.includes('omniroute/coding-free-fallback'), 'allowedRunners contains omniroute/coding-free-fallback after recipe apply');

    // 2. Project add from scratch.
    assert.equal(existsSync(repo), false, 'repo should not exist yet');
    const add = run(['project', 'add', 'alpha', repo, '--create'], REPO_ROOT, env);
    assert.equal(add.status, 0, `project add --create failed: ${add.out}`);
    assert.equal(existsSync(join(repo, '.git')), true, 'git repository created');

    // 3. Template for the task.
    const tpl = run(['templates', 'add', 'my-job', '--title', 'My job', '--description', 'Mine', '--objective', 'Do the job', '--acceptance', 'The job is done'], REPO_ROOT, env);
    assert.equal(tpl.status, 0, `templates add failed: ${tpl.out}`);

    // 4. Task plan.
    const plan = run(['task', 'plan', '--project', 'alpha', '--id', 't1', '--template', 'my-job', '--change', 'recipe-runnable'], REPO_ROOT, env);
    assert.equal(plan.status, 0, `task plan failed: ${plan.out}`);

    // 5. Stand-in commits (task reaches running).
    await waitFor(() => /stand-in t1/.test(checkoutLog('t1')), 90000, `stand-in committed t1 (serve out: ${serveOut.slice(-1500)})`);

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

// R-V11 Item 3b: recipe-apply with gatewayBaseUrl 401 stub → task launches
test('recipe apply → project add --create → task plan → running → commit with gatewayBaseUrl 401 stub (R-V11)', { skip: gitMissing || process.platform !== 'linux', timeout: 240000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-recipe-gateway-401-'));
  const bin = join(home, 'bin');
  const marks = join(home, 'marks');
  const repo = join(home, 'brand-new-project');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  Platform.ensureRoots(roots);
  mkdirSync(bin, { recursive: true });

  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, FAKE(marks), 'utf8');
  chmodSync(fakeCli, 0o755);

  // Config with gatewayBaseUrl pointing to a loopback server returning 401
  // No allowedRunners (recipe apply populates it)
  // No catalogue-snapshot.json (overlay joins candidates without it)
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1',
    spendPolicy: 'free-only',
    maxWorkers: 2,
    gatewayBaseUrl: 'http://127.0.0.1:9999', // Will return 401
  }), 'utf8');

  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };

  // Start a simple HTTP server that returns 401 for /v1/routes using node http
  const server = http.createServer((req, res) => {
    const url = req.url ?? '';
    if (url.endsWith('/v1/routes') || url.includes('/v1/routes')) {
      res.writeHead(401, { 'WWW-Authenticate': 'Bearer' });
      res.end();
    } else {
      res.writeHead(404);
      res.end('Not Found');
    }
  });
  server.listen(9999, '127.0.0.1');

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

    // 1. Recipe apply populates allowedRunners and reloads serve.
    const apply = run(['recipe', 'apply', 'omniroute-gateway', '--confirm-overlay'], REPO_ROOT, env);
    assert.equal(apply.status, 0, `recipe apply failed: ${apply.out}`);
    const config = JSON.parse(readFileSync(join(roots.config, 'config.json'), 'utf8')) as Record<string, unknown>;
    assert.ok(Array.isArray(config.allowedRunners) && config.allowedRunners.includes('omniroute/coding-free-fallback'), 'allowedRunners contains omniroute/coding-free-fallback after recipe apply');

    // 2. Project add from scratch.
    assert.equal(existsSync(repo), false, 'repo should not exist yet');
    const add = run(['project', 'add', 'alpha', repo, '--create'], REPO_ROOT, env);
    assert.equal(add.status, 0, `project add --create failed: ${add.out}`);
    assert.equal(existsSync(join(repo, '.git')), true, 'git repository created');

    // 3. Template for the task.
    const tpl = run(['templates', 'add', 'my-job', '--title', 'My job', '--description', 'Mine', '--objective', 'Do the job', '--acceptance', 'The job is done'], REPO_ROOT, env);
    assert.equal(tpl.status, 0, `templates add failed: ${tpl.out}`);

    // 4. Task plan.
    const plan = run(['task', 'plan', '--project', 'alpha', '--id', 't1', '--template', 'my-job', '--change', 'recipe-runnable-401'], REPO_ROOT, env);
    assert.equal(plan.status, 0, `task plan failed: ${plan.out}`);

    // 5. Stand-in commits (task reaches running) - this verifies the overlay rescue works
    await waitFor(() => /stand-in t1/.test(checkoutLog('t1')), 90000, `stand-in committed t1 (serve out: ${serveOut.slice(-1500)})`);

  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => {
      const t = setTimeout(r, 3000);
      child.once('exit', () => { clearTimeout(t); r(undefined); });
    });
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    server.close();
    rmSync(home, { recursive: true, force: true });
  }
});
