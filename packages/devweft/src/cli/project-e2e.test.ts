import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../platform/index.ts';

// M8-04 critical E2E (GitHub #76): the REAL `devweft serve` (main.ts →
// runCli with NO injected dispatch) plus the real CLI entry must launch a
// worker end-to-end: `project add` registers a scratch repo, `task plan`
// promotes and leases it through the always-built dispatcher, and the fake
// `opencode` commits on the task branch while the target branch is
// unchanged. Install-free: skipped with a reason when git is missing.
// No network beyond loopback on ephemeral ports.

const REPO_ROOT = resolve(new URL('.', import.meta.url).pathname, '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const gitMissing = spawnSync('git', ['--version'], { encoding: 'utf8' }).error !== undefined;

// A /bin/sh fake: its interpreter is visible inside every sandbox level
// (a node script's shebang target under $HOME is hidden by L1 bubblewrap).
// Identity is set inline: the sandbox clears HOME and ~/.gitconfig is hidden.
const FAKE_OPENCODE = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "fake worker commit"
echo "fake-brief"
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

// M8-05 (item 1c, #79): follow docs/operations/RELEASE-0.1-RUNBOOK.md
// LITERALLY — `config set allowedRunners '["local/fake-runner"]'` through
// the real CLI, the owner-only reviewed-overlay.json, a fake `opencode`
// that answers --version/models and commits — with NO catalogue-snapshot
// file and NO `catalogue refresh`. The reviewed file must be enough: serve
// rebuilds candidates from stored evidence plus the startup-loaded reviewed
// entries, leases the planned task, and the worker commit lands on the task
// branch with main unchanged.
const FAKE_OPENCODE_RUNBOOK = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/fake-runner"; exit 0; fi
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "fake worker commit"
echo "fake-brief"
exit 0
`;

test('runbook owner path (config set JSON spelling + reviewed overlay, no snapshot, no refresh) launches a worker (scenario: Reviewed file evidence makes the documented owner path eligible)', { skip: gitMissing || process.platform !== 'linux', timeout: 120000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-e2e-runbook-'));
  const bin = join(home, 'bin');
  const repo = join(home, 'repo');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  mkdirSync(repo, { recursive: true });

  const git = (args: string[], cwd: string) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git(['init', '-q', '-b', 'main'], repo);
  git(['config', 'user.email', 't@example.invalid'], repo);
  git(['config', 'user.name', 't'], repo);
  writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
  git(['add', 'README.md'], repo);
  git(['commit', '-qm', 'init'], repo);
  const mainBefore = git(['rev-parse', 'main'], repo);

  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, FAKE_OPENCODE_RUNBOOK, 'utf8');
  chmodSync(fakeCli, 0o755);

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DEVWEFT_HOME: home,
    PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}`,
    // M9-07 (#89): simulate a heavily loaded host through the injected
    // probe seam, not the real CPU — load1 64 is ≥ 0.9 per CPU on any
    // plausible host. The worker must still launch (the load cap never
    // starves dispatch) and no flapping `concurrency-changed` pair may
    // appear in the event stream.
    DEVWEFT_LOAD1_OVERRIDE: '64',
  };

  // Runbook step 1, literally: JSON-array spelling through the real CLI.
  const set = run(['config', 'set', 'allowedRunners', '["local/fake-runner"]'], REPO_ROOT, env);
  assert.equal(set.status, 0, `config set failed: ${set.out}`);
  const get = run(['config', 'get', 'allowedRunners'], REPO_ROOT, env);
  assert.equal(get.status, 0, `config get failed: ${get.out}`);
  assert.match(get.out, /local\/fake-runner/, 'config get shows the runner');

  // Runbook step 2, literally: the owner-only reviewed overlay file.
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local',
      model: 'fake-runner',
      access: 'local',
      cost: { input: 0, output: 0 },
      limit: { context: 32000 },
      toolCall: true,
      trainsOnPrompts: false,
      reviewedBy: 'owner',
      reviewedAt: '2026-12-09',
      evidence: 'Local fake CLI used for release scenario 8; no network.',
    }],
  }, null, 2) + '\n', 'utf8');
  chmodSync(overlayPath, 0o600);

  // Runbook step 4: doctor shows ok and NO unmatched line for the runner.
  const doctor = run(['doctor'], REPO_ROOT, env);
  assert.equal(doctor.status, 0, `doctor failed: ${doctor.out}`);
  assert.match(doctor.out, /reviewed-overlay: ok/);
  assert.doesNotMatch(doctor.out, /unmatched: local\/fake-runner/, `doctor must not report the allowed runner unmatched: ${doctor.out}`);

  // No catalogue-snapshot.json is written and NO `catalogue refresh` runs:
  // the reviewed file alone must make the runner eligible at serve startup.
  assert.equal(existsSync(join(roots.config, 'catalogue-snapshot.json')), false);

  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], {
    cwd: REPO_ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });

  try {
    const livePath = join(roots.data, 'livedata.json');
    await waitFor(() => {
      if (!existsSync(livePath)) return false;
      return JSON.parse(readFileSync(livePath, 'utf8')).port > 0;
    }, 20000, 'serve published livedata.json');

    const add = run(['project', 'add', 'alpha', repo], REPO_ROOT, env);
    assert.equal(add.status, 0, `project add failed: ${add.out}`);

    const plan = run(['task', 'plan', '--project', 'alpha', '--id', 't1', '--change', 'openspec-sync', '--objective', 'Do the thing', '--acceptance', 'It works'], REPO_ROOT, env);
    assert.equal(plan.status, 0, `task plan failed: ${plan.out}`);
    const taskBranch = /task\/t1-\S+/.exec(plan.out)?.[0];
    assert.ok(taskBranch, `plan output names the task branch: ${plan.out}`);

    const checkoutPath = join(roots.data, 'checkouts', 'alpha', 't1');
    await waitFor(() => {
      if (!existsSync(join(checkoutPath, '.git'))) return false;
      const head = spawnSync('git', ['-C', checkoutPath, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' });
      if (head.status !== 0 || head.stdout.trim() !== taskBranch) return false;
      const checkout = spawnSync('git', ['-C', checkoutPath, 'log', '--oneline', '-3'], { encoding: 'utf8' });
      return checkout.status === 0 && /fake worker commit/.test(checkout.stdout);
    }, 60000, `fake worker commit on ${taskBranch} in the checkout (serve out so far: ${serveOut.slice(-2000)})`);

    assert.equal(git(['rev-parse', 'main'], repo), mainBefore, 'target branch unchanged until approval');
    const checkoutSha = git(['rev-parse', 'HEAD'], checkoutPath);
    assert.notEqual(checkoutSha, mainBefore, 'worker commit landed on the task branch');

    // Correction 2 (#79): the silent-exit fake must NOT relaunch in a loop.
    // Poll the event stream for a fixed window after the first commit and
    // count `attempt-launched` events: exactly one per attempt (retry
    // budget 3), attempts strictly increasing, then the task fails
    // terminally — never 34 launches a minute under one lease token.
    const launchedAttempts: number[] = [];
    const pollDeadline = Date.now() + 20000;
    let terminal = false;
    while (Date.now() < pollDeadline) {
      const log = run(['logs', '--events', '--json'], REPO_ROOT, env);
      if (log.status === 0) {
        for (const line of log.out.trim().split('\n')) {
          if (!line.trim()) continue;
          try {
            const ev = JSON.parse(line) as { kind?: string; payload?: { attempt?: unknown } };
            if (ev.kind === 'attempt-launched' && typeof ev.payload?.attempt === 'number') {
              const attempt = ev.payload.attempt;
              if (!launchedAttempts.includes(attempt)) launchedAttempts.push(attempt);
            }
          } catch { /* non-event line: skip */ }
        }
        terminal = launchedAttempts.length >= 3;
      }
      if (terminal) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    assert.deepEqual(launchedAttempts, [1, 2, 3], `one launch per attempt within the retry budget, got ${JSON.stringify(launchedAttempts)}`);
    await new Promise((r) => setTimeout(r, 2000));
    const settle = run(['logs', '--events', '--json'], REPO_ROOT, env);
    assert.equal(settle.status, 0, `logs after the window failed: ${settle.out}`);
    const settledAttempts = new Set<number>();
    let sawFailed = false;
    for (const line of settle.out.trim().split('\n')) {
      if (!line.trim()) continue;
      try {
        const ev = JSON.parse(line) as { kind?: string; payload?: { attempt?: unknown; to?: unknown } };
        if (ev.kind === 'attempt-launched' && typeof ev.payload?.attempt === 'number') settledAttempts.add(ev.payload.attempt);
        if (ev.kind === 'transition' && ev.payload?.to === 'failed') sawFailed = true;
      } catch { /* skip */ }
    }
    assert.deepEqual([...settledAttempts].sort((a, b) => a - b), [1, 2, 3], 'launch count stays bounded (no relaunch loop)');
    assert.ok(sawFailed, 'the exhausted task reaches the terminal failed state within the window');

    // M9-07 (#89): under the pinned sustained high load the worker still
    // launched (above) and the event stream shows no 0↔cap flap — at most
    // one `concurrency-changed` per effective-cap change, never a pair
    // toggling to and from 0.
    const capTos: number[] = [];
    for (const line of settle.out.trim().split('\n')) {
      if (!line.trim()) continue;
      try {
        const ev = JSON.parse(line) as { kind?: string; payload?: { to?: unknown } };
        if (ev.kind === 'concurrency-changed' && typeof ev.payload?.to === 'number') capTos.push(ev.payload.to);
      } catch { /* skip */ }
    }
    assert.ok(!capTos.includes(0), `load cap never starves dispatch to 0, got ${JSON.stringify(capTos)}`);
    for (let i = 1; i < capTos.length; i++) {
      assert.notEqual(capTos[i], capTos[i - 1], `no alternating flap in concurrency-changed: ${JSON.stringify(capTos)}`);
    }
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

test('real serve dispatches a planned task to the fake opencode on the task branch (scenario: Real serve launches a worker end-to-end)', { skip: gitMissing || process.platform !== 'linux', timeout: 120000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-e2e-'));
  const bin = join(home, 'bin');
  const repo = join(home, 'repo');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  mkdirSync(repo, { recursive: true });

  const git = (args: string[], cwd: string) => {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout.trim();
  };
  git(['init', '-q', '-b', 'main'], repo);
  git(['config', 'user.email', 't@example.invalid'], repo);
  git(['config', 'user.name', 't'], repo);
  writeFileSync(join(repo, 'README.md'), 'hello\n', 'utf8');
  git(['add', 'README.md'], repo);
  git(['commit', '-qm', 'init'], repo);
  const mainBefore = git(['rev-parse', 'main'], repo);

  // Fake `opencode` FIRST on PATH: answers --version/models and commits+exits 0.
  const fakeCli = join(bin, 'opencode');
  writeFileSync(fakeCli, FAKE_OPENCODE, 'utf8');
  chmodSync(fakeCli, 0o755);

  // Eligible runner (RELEASE-0.1-RUNBOOK recipe): allowedRunners names it,
  // the owner-only reviewed overlay makes it eligible (free, listed,
  // tool-calling, access verified). `--model local/fake-runner` on plan.
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1',
    allowedRunners: ['local/opencode'],
    catalogueRefresh: true,
  }), 'utf8');
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local',
      model: 'opencode',
      access: 'local',
      cost: { input: 0, output: 0 },
      limit: { context: 128000 },
      toolCall: true,
      trainsOnPrompts: false,
      reviewedBy: 'test',
      reviewedAt: '2026-12-10',
      evidence: 'Fake local opencode on PATH for the M8-04 E2E; no network.',
    }],
  }, null, 2) + '\n', 'utf8');
  chmodSync(overlayPath, 0o600);

  // Serve builds candidates from STORED evidence (M2-08a): the snapshot
  // entry carries cost/tool_call/limit, the store overlay row carries
  // access, and the fake `opencode models` listing marks it listed. The
  // overlay FILE alone (M1-14 merge) only wins when the rebuild pipeline
  // yields no candidates at all — with allowedRunners set it always does.
  writeFileSync(join(roots.config, 'catalogue-snapshot.json'), JSON.stringify({
    local: {
      models: {
        opencode: {
          cost: { input: 0, output: 0 },
          limit: { context: 128000 },
          tool_call: true,
        },
      },
    },
  }), 'utf8');

  const env: NodeJS.ProcessEnv = {
    ...process.env,
    DEVWEFT_HOME: home,
    PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}`,
  };

  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve'], {
    cwd: REPO_ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serveOut = '';
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });

  try {
    const livePath = join(roots.data, 'livedata.json');
    await waitFor(() => {
      if (!existsSync(livePath)) return false;
      return JSON.parse(readFileSync(livePath, 'utf8')).port > 0;
    }, 20000, 'serve published livedata.json');

    const add = run(['project', 'add', 'alpha', repo], REPO_ROOT, env);
    assert.equal(add.status, 0, `project add failed: ${add.out}`);
    assert.match(add.out, /skip\|analyse\|import\|manual/, 'onboarding choices printed');

    // `task plan` has no --model option: the scheduler leases to the sole
    // eligible candidate (local/opencode from config + overlay).
    const plan = run(['task', 'plan', '--project', 'alpha', '--id', 't1', '--change', 'openspec-sync', '--objective', 'Do the thing', '--acceptance', 'It works'], REPO_ROOT, env);
    // The plan output names the task branch: task/<id>-<slug>.
    assert.equal(plan.status, 0, `task plan failed: ${plan.out}`);
    const planBranch = /task\/t1-\S+/.exec(plan.out)?.[0];
    assert.ok(planBranch, `plan output names the task branch: ${plan.out}`);

    // Reload the stored evidence pipeline (as `devweft catalogue refresh`
    // would): serve reads overlay rows + the snapshot into the store, then
    // rebuilds candidates. Without this store snapshot/restore, the fake
    // runner stays ineligible and nothing dispatches.
    const refresh = run(['catalogue', 'refresh'], REPO_ROOT, env);
    assert.equal(refresh.status, 0, `catalogue refresh failed: ${refresh.out}`);

    // The always-built real dispatcher must lease + launch the worker.
    // Worker commits land on the task branch in the checkout clone (a
    // --shared clone: the main repo's ref moves only at integration), so
    // assert there — and that the repository's target branch is unchanged.
    const taskBranch = planBranch;
    const checkoutPath = join(roots.data, 'checkouts', 'alpha', 't1');
    await waitFor(() => {
      if (!existsSync(join(checkoutPath, '.git'))) return false;
      const head = spawnSync('git', ['-C', checkoutPath, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' });
      if (head.status !== 0 || head.stdout.trim() !== taskBranch) return false;
      const checkout = spawnSync('git', ['-C', checkoutPath, 'log', '--oneline', '-3'], { encoding: 'utf8' });
      return checkout.status === 0 && /fake worker commit/.test(checkout.stdout);
    }, 60000, `fake worker commit on ${taskBranch} in the checkout (serve out so far: ${serveOut.slice(-2000)})`);

    assert.equal(git(['rev-parse', 'main'], repo), mainBefore, 'target branch unchanged until approval');
    const checkoutSha = git(['rev-parse', 'HEAD'], checkoutPath);
    assert.notEqual(checkoutSha, mainBefore, 'worker commit landed on the task branch');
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
