// IMPL-GIT-REMOTE-PUSH live evidence (2026-12-13).
//
// Proves a REAL checkPush -> push through DevWeft against a disposable
// local bare remote and a disposable DEVWEFT_HOME under
// /tmp/opencode/git-remote-push-<pid>/ only. No GitHub credentials, no
// owner remotes, no commit/push of this repository.
//
// Product path (real installed binary preferred):
//   /tmp/devweft-sea-reinstall-sadi/bin/devweft --home <throwaway> serve
//   /tmp/devweft-sea-reinstall-sadi/bin/devweft --home <throwaway> remote connect ...
//   /tmp/devweft-sea-reinstall-sadi/bin/devweft --home <throwaway> remote push ...
//   /tmp/devweft-sea-reinstall-sadi/bin/devweft --home <throwaway> logs --events ...
// Fallback (binary absent): node packages/devweft/src/main.ts with the
// same argv. `serve` binds an ephemeral loopback port (never :4173/:44851).
//
// Cases:
//   S0  setup: bare init, work repo, main + task/t1-work commits, bare has
//       main only; record local task SHA.
//   S1  SUCCESS: connect project p1 -> bare URL, scopes push-task, auth gh;
//       push task/t1-work via the real CLI; bare ref == local SHA; stdout
//       "pushed: ..."; logs --events shows remote.connected + remote.push.
//   F1  DELIBERATE FAILURE (gate refusal): push `main` for p1 -> refused
//       protected-branch, attempts 0; bare main unchanged; remote.push-
//       refused event reason=protected-branch.
//   F2  DELIBERATE FAILURE (network): connect project p2 -> missing bare
//       path; push task/t1-work -> ok:false kind=network attempts=1; local
//       commit intact; remote.push-failed event kind=network.
//   F3  DELIBERATE FAILURE (no remote): push for never-connected project
//       p3 -> reason no-remote attempts 0; remote.push-refused event.
//
// Usage: node docs/research/evidence/git-remote-push-2026-12-13/run-remote-push.mjs
// Exit 0 = all checks pass (throwaways removed); 1 = a check deviated
// (throwaways kept for inspection and printed in the transcript).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(here, '..', '..', '..', '..');
const SEA = '/tmp/devweft-sea-reinstall-sadi/bin/devweft';
const mainTs = join(repoRoot, 'packages', 'devweft', 'src', 'main.ts');
const useSea = existsSync(SEA);
const ROOT = join('/tmp/opencode', `git-remote-push-${process.pid}`);
const HOME = join(ROOT, 'home');
const WORK = join(ROOT, 'work');
const BARE = join(ROOT, 'remote.git');
const MISSING = join(ROOT, 'does-not-exist.git');
const PROJECT_OK = 'p1';
const PROJECT_NET = 'p2';
const PROJECT_NONE = 'p3';
const TASK_BRANCH = 'task/t1-work';

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${name}] ${detail}`);
  return ok;
}

/** Ambient DEVWEFT_HOME/XDG roots must never leak into a throwaway home. */
function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key === 'DEVWEFT_HOME' || key.startsWith('XDG_')) delete env[key];
  }
  // Disposable git identity: never read or write the owner ~/.gitconfig.
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_AUTHOR_NAME = 'devweft-evidence';
  env.GIT_AUTHOR_EMAIL = 'evidence@example.invalid';
  env.GIT_COMMITTER_NAME = 'devweft-evidence';
  env.GIT_COMMITTER_EMAIL = 'evidence@example.invalid';
  return { ...env, ...extra };
}

/** Spawn the installed SEA binary when present, else `node main.ts`. */
function productArgv(args) {
  return useSea ? [SEA, ...args] : [process.execPath, mainTs, ...args];
}

function runProduct(args, opts = {}) {
  const [cmd, ...rest] = productArgv(args);
  const res = spawnSync(cmd, rest, {
    cwd: opts.cwd ?? ROOT,
    env: cleanEnv({ DEVWEFT_HOME: HOME }),
    encoding: 'utf8',
    timeout: 60_000,
  });
  return { status: res.status ?? 1, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
}

function git(cwd, args) {
  const res = spawnSync('git', args, { cwd, env: cleanEnv(), encoding: 'utf8', timeout: 30_000 });
  const out = (res.stdout ?? '').trim();
  const err = (res.stderr ?? '').trim();
  console.log(`$ git ${args.join(' ')}  (cwd=${cwd})${res.status === 0 ? '' : `\n  exit=${res.status} stderr=${err}`}`);
  if (out) console.log(`  ${out}`);
  return { status: res.status ?? 1, stdout: out, stderr: err };
}

function assertGit(cwd, args) {
  const r = git(cwd, args);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

function readJsonFile(file) {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return null; }
}

/** Start `serve` in the throwaway home; resolves once livedata.json exists. */
function startServe() {
  return new Promise((resolve, reject) => {
    const [cmd, ...rest] = productArgv(['serve']);
    console.log(`$ ${useSea ? SEA : `${process.execPath} ${mainTs}`} serve (DEVWEFT_HOME=${HOME})`);
    const child = spawn(cmd, rest, {
      cwd: ROOT,
      env: cleanEnv({ DEVWEFT_HOME: HOME }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    child.stdout.on('data', (c) => { out += c.toString(); });
    child.stderr.on('data', (c) => { out += c.toString(); });
    const liveFile = join(HOME, 'data', 'livedata.json');
    const deadline = Date.now() + 60_000;
    const timer = setInterval(() => {
      const live = readJsonFile(liveFile);
      if (live && typeof live.port === 'number') {
        clearInterval(timer);
        console.log(`serve listening on http://127.0.0.1:${live.port} (pid=${live.pid})`);
        resolve({ child, port: live.port, pid: live.pid });
        return;
      }
      if (Date.now() > deadline || child.exitCode !== null) {
        clearInterval(timer);
        reject(new Error(
          `serve did not come up: livedata=${liveFile} exists=${existsSync(liveFile)}\n${out.slice(-3000)}`,
        ));
      }
    }, 100);
  });
}

async function stopServe(child) {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([
    new Promise((r) => child.once('exit', r)),
    new Promise((r) => setTimeout(r, 8000)),
  ]);
  if (child.exitCode === null) child.kill('SIGKILL');
}

function eventsText() {
  const res = runProduct(['logs', '--events']);
  console.log(`$ devweft logs --events (exit=${res.status})`);
  if (res.stdout) console.log(res.stdout);
  if (res.stderr) console.log(`stderr: ${res.stderr}`);
  return res.stdout;
}

function parsePushJson(stdout) {
  for (const line of stdout.split('\n').map((s) => s.trim()).filter(Boolean)) {
    try { return JSON.parse(line); } catch { /* keep scanning */ }
  }
  return null;
}

async function main() {
  console.log(`IMPL-GIT-REMOTE-PUSH live evidence`);
  console.log(`binary: ${useSea ? SEA : `${process.execPath} ${mainTs} (SEA fallback)`}`);
  console.log(`throwaway root: ${ROOT}`);
  console.log(`baseline HEAD: ${assertGit(repoRoot, ['rev-parse', '--short', 'HEAD'])}`);
  mkdirSync(HOME, { recursive: true });
  mkdirSync(WORK, { recursive: true });

  // ---- S0: disposable bare + work repo ------------------------------------
  assertGit(ROOT, ['init', '-q', '--bare', '-b', 'main', BARE]);
  assertGit(WORK, ['init', '-q', '-b', 'main']);
  writeFileSync(join(WORK, 'README.md'), 'main\n', 'utf8');
  assertGit(WORK, ['add', '.']);
  assertGit(WORK, ['commit', '-q', '-m', 'init main']);
  assertGit(WORK, ['checkout', '-q', '-b', TASK_BRANCH]);
  writeFileSync(join(WORK, 'work.txt'), 'task work\n', 'utf8');
  assertGit(WORK, ['add', '.']);
  assertGit(WORK, ['commit', '-q', '-m', 'task work']);
  const localTaskSha = assertGit(WORK, ['rev-parse', TASK_BRANCH]);
  const localMainSha = assertGit(WORK, ['rev-parse', 'main']);
  assertGit(WORK, ['push', '-q', BARE, 'main']);
  const bareTaskBefore = git(BARE, ['rev-parse', '--verify', '--quiet', `refs/heads/${TASK_BRANCH}`]);
  check('S0', localTaskSha.length === 40 && bareTaskBefore.status !== 0,
    `local task=${localTaskSha} main=${localMainSha}; bare task ref absent before push (expected)`);

  // ---- serve (ephemeral loopback port; :4173/:44851 untouched) ------------
  const { child, port, pid } = await startServe();
  console.log(`serve pid=${pid} port=${port}`);
  try {
    check('SERVE', port !== 4173 && port !== 44851, `serve port ${port} differs from preserved :4173/:44851`);
    const ver = runProduct(['--json', 'version']);
    console.log(`$ devweft --json version -> ${ver.stdout.trim() || ver.stderr.trim()}`);
    check('VERSION', ver.status === 0, `exit=${ver.status}`);

    // ---- S1: SUCCESS — connect + real push of a task branch ---------------
    const connect = runProduct(['remote', 'connect', '--project', PROJECT_OK, '--url', BARE, '--auth', 'gh', '--scopes', 'push-task']);
    console.log(`$ devweft remote connect --project ${PROJECT_OK} --url ${BARE} --auth gh --scopes push-task (exit=${connect.status})`);
    console.log(connect.stdout || connect.stderr);
    check('S1-connect', connect.status === 0 && connect.stdout.includes(BARE),
      `connect exit=${connect.status}`);

    const push = runProduct(['--json', 'remote', 'push', '--project', PROJECT_OK, '--ref', TASK_BRANCH, '--repo', WORK]);
    console.log(`$ devweft --json remote push --project ${PROJECT_OK} --ref ${TASK_BRANCH} --repo ${WORK} (exit=${push.status})`);
    console.log(push.stdout || push.stderr);
    const pushJson = parsePushJson(push.stdout);
    check('S1-push', push.status === 0 && pushJson?.ok === true && pushJson?.ref === TASK_BRANCH && pushJson?.commit === localTaskSha && pushJson?.attempts === 1,
      `push json=${JSON.stringify(pushJson)}`);
    const bareTask = assertGit(BARE, ['rev-parse', `refs/heads/${TASK_BRANCH}`]);
    check('S1-bare', bareTask === localTaskSha, `bare task ref=${bareTask} == local ${localTaskSha}`);

    // Human-readable re-push (idempotent fast-path: already up to date).
    const push2 = runProduct(['remote', 'push', '--project', PROJECT_OK, '--ref', TASK_BRANCH, '--repo', WORK]);
    console.log(`$ devweft remote push (human, second) exit=${push2.status}: ${push2.stdout.trim() || push2.stderr.trim()}`);
    check('S1-push2', push2.status === 0 && push2.stdout.includes(`pushed: ${TASK_BRANCH}`),
      `second push exit=${push2.status}`);

    // ---- F1: DELIBERATE FAILURE — protected-branch gate refusal -----------
    const bareMainBefore = assertGit(BARE, ['rev-parse', 'refs/heads/main']);
    const failMain = runProduct(['--json', 'remote', 'push', '--project', PROJECT_OK, '--ref', 'main', '--repo', WORK]);
    console.log(`$ devweft --json remote push --project ${PROJECT_OK} --ref main --repo ${WORK} (exit=${failMain.status})`);
    console.log(failMain.stdout || failMain.stderr);
    const failMainJson = parsePushJson(failMain.stdout);
    const bareMainAfter = assertGit(BARE, ['rev-parse', 'refs/heads/main']);
    check('F1-protected', failMainJson?.ok === false && failMainJson?.reason === 'protected-branch' && failMainJson?.attempts === 0 && bareMainAfter === bareMainBefore && bareMainBefore === localMainSha,
      `json=${JSON.stringify(failMainJson)}; bare main unchanged=${bareMainAfter === bareMainBefore}`);

    // ---- F2: DELIBERATE FAILURE — network (missing bare path) -------------
    const netConnect = runProduct(['remote', 'connect', '--project', PROJECT_NET, '--url', MISSING, '--auth', 'gh', '--scopes', 'push-task']);
    console.log(`$ devweft remote connect --project ${PROJECT_NET} --url ${MISSING} (missing) exit=${netConnect.status}`);
    console.log(netConnect.stdout || netConnect.stderr);
    const localBeforeNet = assertGit(WORK, ['rev-parse', TASK_BRANCH]);
    const failNet = runProduct(['--json', 'remote', 'push', '--project', PROJECT_NET, '--ref', TASK_BRANCH, '--repo', WORK]);
    console.log(`$ devweft --json remote push --project ${PROJECT_NET} --ref ${TASK_BRANCH} --repo ${WORK} (exit=${failNet.status})`);
    console.log(failNet.stdout || failNet.stderr);
    const failNetJson = parsePushJson(failNet.stdout);
    const localAfterNet = assertGit(WORK, ['rev-parse', TASK_BRANCH]);
    check('F2-network', netConnect.status === 0 && failNetJson?.ok === false && failNetJson?.kind === 'network' && failNetJson?.attempts === 1 && localAfterNet === localBeforeNet,
      `json=${JSON.stringify(failNetJson)}; local intact=${localAfterNet === localBeforeNet}`);

    // ---- F3: DELIBERATE FAILURE — no remote connected ---------------------
    const failNone = runProduct(['--json', 'remote', 'push', '--project', PROJECT_NONE, '--ref', TASK_BRANCH, '--repo', WORK]);
    console.log(`$ devweft --json remote push --project ${PROJECT_NONE} --ref ${TASK_BRANCH} --repo ${WORK} (exit=${failNone.status})`);
    console.log(failNone.stdout || failNone.stderr);
    const failNoneJson = parsePushJson(failNone.stdout);
    check('F3-no-remote', failNoneJson?.ok === false && failNoneJson?.reason === 'no-remote' && failNoneJson?.attempts === 0,
      `json=${JSON.stringify(failNoneJson)}`);

    // ---- Stored-event proof (the gate's auditable trail) ------------------
    const events = eventsText();
    const has = (needle) => events.includes(needle);
    check('EV-connected', has('remote.connected'),
      'logs --events records remote.connected');
    check('EV-push', has('remote.push') && has(localTaskSha),
      `logs --events records remote.push @ ${localTaskSha}`);
    check('EV-protected', has('remote.push-refused') && has('protected-branch'),
      'logs --events records remote.push-refused reason=protected-branch');
    check('EV-network', has('remote.push-failed') && has('network'),
      'logs --events records remote.push-failed kind=network');
    check('EV-no-remote', has('no-remote'),
      'logs --events records no-remote refusal');

    // ---- Remote status view ----------------------------------------------
    const status = runProduct(['--json', 'remote', 'status', '--project', PROJECT_OK]);
    console.log(`$ devweft --json remote status --project ${PROJECT_OK} (exit=${status.status}): ${status.stdout.trim() || status.stderr.trim()}`);
    check('STATUS', status.status === 0 && status.stdout.includes(BARE) && status.stdout.includes('push-task'),
      `status exit=${status.status}`);
  } finally {
    await stopServe(child);
  }

  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks PASS`);
  if (failed.length > 0) {
    console.log(`FAILURES kept for inspection under ${ROOT}`);
    process.exitCode = 1;
    return;
  }
  rmSync(ROOT, { recursive: true, force: true });
  console.log(`throwaways removed: ${ROOT}`);
}

main().catch((err) => {
  console.error(`FATAL: ${err?.stack ?? err}`);
  console.error(`throwaways kept for inspection under ${ROOT}`);
  process.exitCode = 1;
});
