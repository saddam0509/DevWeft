#!/usr/bin/env node
// DevWeft worker-isolation gate (DW-ADR-011, sandbox). Linux: bubblewrap whole-process worker profile,
// sealed profile, cgroup limits via systemd user scopes, git checkout models. No network beyond loopback,
// no installs, no model calls. Usage: node sandbox_gate.mjs   (re-runs itself once per mutant)
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync, realpathSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import net from 'node:net';

const MUT = process.env.MUT ?? '';
const SELF = new URL(import.meta.url).pathname;
const BWRAP = '/usr/bin/bwrap';
const REAL_HOME = homedir();
const ROOT = mkdtempSync(join(process.env.GATE_TMP ?? tmpdir(), 'dw-sbx-'));
const FAKE_HOME = join(ROOT, 'home');
const MAIN = join(FAKE_HOME, 'proj');
const OTHER = join(FAKE_HOME, 'otherproj');
const ACCT = join(FAKE_HOME, '.dw-accounts', 'opencode-work');
const SSH = join(FAKE_HOME, '.ssh');
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'gate', GIT_AUTHOR_EMAIL: 'gate@example.invalid', GIT_COMMITTER_NAME: 'gate', GIT_COMMITTER_EMAIL: 'gate@example.invalid' } }).trim();

// ---------- fixture ----------
for (const d of [MAIN, OTHER, ACCT, SSH]) mkdirSync(d, { recursive: true });
writeFileSync(join(SSH, 'id_fake'), 'FAKE-PRIVATE-KEY');
writeFileSync(join(OTHER, 'secret.txt'), 'other project data');
git(MAIN, 'init', '-q', '-b', 'main');
writeFileSync(join(MAIN, 'README.md'), 'main\n');
git(MAIN, 'add', '.');
git(MAIN, 'commit', '-q', '-m', 'init');
const MAIN_SHA = git(MAIN, 'rev-parse', 'main');
const WT = join(FAKE_HOME, 'proj-wt-task1');
git(MAIN, 'worktree', 'add', '-q', '-b', 'task1', WT);
const CLONE = join(FAKE_HOME, 'tasks', 'task2');
git(FAKE_HOME, 'clone', '-q', '--shared', MAIN, CLONE);
git(CLONE, 'checkout', '-q', '-b', 'task2');

// ---------- profiles ----------
const AGENTS = ['claude', 'codex', 'opencode'].map((n) => {
  try { return { n, bin: realpathSync(execFileSync('sh', ['-c', `command -v ${n}`], { encoding: 'utf8' }).trim()) }; } catch { return { n, bin: null }; }
});
const ENV_ALLOW = { PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'C.UTF-8', DW_ACCOUNT_TOKEN: 'account-scoped-test-value' };

function profile({ checkout, extraRw = [], extraRo = [], sealed = false, chdir = checkout }) {
  const hide = MUT !== 'home' && MUT !== 'rootrw';
  const a = [MUT === 'rootrw' ? '--bind' : '--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];
  // The user's real home and the temp tree (which holds the fake home and other projects) are hidden.
  if (hide) a.push('--tmpfs', REAL_HOME, '--tmpfs', '/tmp');
  for (const ag of AGENTS) if (ag.bin) a.push('--ro-bind', dirname(ag.bin), dirname(ag.bin));
  a.push(sealed ? '--ro-bind' : '--bind', checkout, checkout);
  for (const p of extraRw) a.push('--bind', p, p);
  // A --shared clone borrows the main object store through objects/info/alternates: read-only, never writable.
  for (const p of extraRo) a.push('--ro-bind', p, p);
  if (!sealed) a.push('--bind', ACCT, ACCT);
  if (MUT !== 'env') {
    a.push('--clearenv');
    for (const [k, v] of Object.entries(ENV_ALLOW)) a.push('--setenv', k, v);
  }
  a.push('--setenv', 'HOME', sealed ? '/tmp' : ACCT, '--setenv', 'GIT_AUTHOR_NAME', 'w', '--setenv', 'GIT_AUTHOR_EMAIL', 'w@example.invalid', '--setenv', 'GIT_COMMITTER_NAME', 'w', '--setenv', 'GIT_COMMITTER_EMAIL', 'w@example.invalid');
  a.push('--unshare-pid', '--unshare-ipc', '--unshare-uts', '--unshare-cgroup-try', '--new-session');
  if (MUT !== 'dieparent') a.push('--die-with-parent');
  if (sealed && MUT !== 'sealednet') a.push('--unshare-net');
  a.push('--chdir', chdir);
  return a;
}
const run = (prof, script, opts = {}) => spawnSync(BWRAP, [...prof, 'sh', '-c', script], { encoding: 'utf8', timeout: 30000, env: { ...process.env, OPENAI_API_KEY: 'sk-foreign-test', FOREIGN_TOKEN: 'foreign' }, ...opts });
const limited = (prof, script, limits) => spawnSync('systemd-run', ['--user', '--scope', '--quiet', ...(MUT === 'limits' ? [] : limits.flatMap((l) => ['-p', l])), BWRAP, ...prof, 'sh', '-c', script], { encoding: 'utf8', timeout: 60000 });

const results = [];
const check = (name, pass, note = '') => results.push([name, !!pass, note]);
const MAIN_OBJECTS = join(MAIN, '.git', 'objects');
const worker = profile({ checkout: CLONE, extraRo: [MAIN_OBJECTS] });

try {
  // 1. Files
  check('write-inside-checkout', run(worker, 'echo ok > f.txt && cat f.txt').stdout.trim() === 'ok');
  run(worker, `touch ${MAIN}/escape.txt; touch ${OTHER}/escape.txt; echo x >> ${OTHER}/secret.txt; touch ${SSH}/escape; touch /usr/escape-dw 2>/dev/null; true`);
  check('write-outside-checkout-refused', !existsSync(join(MAIN, 'escape.txt')) && !existsSync(join(OTHER, 'escape.txt')) && !existsSync(join(SSH, 'escape')) && execFileSync('cat', [join(OTHER, 'secret.txt')], { encoding: 'utf8' }) === 'other project data');
  check('ssh-and-real-home-hidden', run(worker, `cat ${SSH}/id_fake 2>/dev/null; test -e ${REAL_HOME}/.ssh && echo REAL-SSH-VISIBLE; true`).stdout.trim() === '');
  run(worker, `sh -c 'sh -c "echo x > ${MAIN}/inherit.txt"'; true`);
  check('child-processes-inherit-confinement', !existsSync(join(MAIN, 'inherit.txt')));
  const envOut = run(worker, 'env').stdout;
  check('foreign-credentials-absent', !envOut.includes('sk-foreign-test') && !envOut.includes('FOREIGN_TOKEN') && envOut.includes('DW_ACCOUNT_TOKEN='));
  check('account-folder-writable', run(worker, `echo s > ${ACCT}/session && cat ${ACCT}/session`).stdout.trim() === 's');

  // 2. Dies with parent: a launcher process starts the sandbox, then is SIGKILLed.
  const marker = `300.${process.pid}`;
  const launcher = spawn(process.execPath, ['-e', `require('child_process').spawn(${JSON.stringify(BWRAP)}, ${JSON.stringify([...worker, 'sleep', marker])}, {stdio:'ignore'}); setInterval(()=>{}, 1000)`], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const before = spawnSync('pgrep', ['-f', `sleep ${marker}`]).status === 0;
  launcher.kill('SIGKILL');
  await new Promise((r) => setTimeout(r, 800));
  const after = spawnSync('pgrep', ['-f', `sleep ${marker}`]).status === 0;
  spawnSync('pkill', ['-f', `sleep ${marker}`]);
  check('sandbox-dies-with-parent', before && !after);

  // 3. Resource limits (cgroup v2 via systemd user scope)
  // Counts successful forks itself; a shell that fails to fork exits before it can report.
  const fork = limited(worker, `python3 -c "import os,time\nn=0\nfor i in range(300):\n  try: pid=os.fork()\n  except OSError: break\n  if pid==0: time.sleep(3); os._exit(0)\n  n+=1\nprint('started=%d' % n)"`, ['TasksMax=64']);
  const started = Number(/started=(\d+)/.exec(fork.stdout ?? '')?.[1] ?? -1);
  check('fork-bomb-bounded', started >= 0 && started < 100, `started=${started}`);
  const mem = limited(worker, 'python3 -c "b = b\'x\' * (1024**3); print(len(b))"', ['MemoryMax=256M', 'MemorySwapMax=0']);
  check('memory-hog-killed', mem.status !== 0 && !String(mem.stdout).includes('1073741824'), `status=${mem.status} signal=${mem.signal}`); // OOM kill, then systemd stops the scope

  // 4. Network: worker reaches loopback service; sealed run does not and cannot write the workspace.
  const srv = net.createServer((s) => s.end('pong')).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const port = srv.address().port;
  const probe = `python3 -c "import socket; s=socket.create_connection(('127.0.0.1', ${port}), 2); print(s.recv(4).decode())" 2>/dev/null || echo blocked`;
  const runAsync = (prof, script) => new Promise((resolve) => { const c = spawn(BWRAP, [...prof, 'sh', '-c', script]); let o = ''; c.stdout.on('data', (d) => (o += d)); c.on('close', () => resolve(o.trim())); });
  check('worker-network-allowed', (await runAsync(worker, probe)) === 'pong');
  const sealed = profile({ checkout: CLONE, extraRo: [MAIN_OBJECTS], sealed: true });
  check('sealed-network-blocked', (await runAsync(sealed, probe)) === 'blocked');
  srv.close();
  run(sealed, 'touch sealed-write.txt; true');
  check('sealed-workspace-read-only', !existsSync(join(CLONE, 'sealed-write.txt')));

  // 5. Git checkout models
  const wtOnly = run(profile({ checkout: WT }), 'echo a > a.txt && git add a.txt && git commit -q -m wt && echo committed');
  check('finding-worktree-commit-needs-main-git-write', !wtOnly.stdout.includes('committed'), (wtOnly.stderr || '').split('\n')[0]);
  const wtRw = run(profile({ checkout: WT, extraRw: [join(MAIN, '.git')] }), 'echo a > a.txt && git add a.txt && git commit -q -m wt && git update-ref refs/heads/main HEAD && echo moved');
  check('finding-worktree-with-git-write-can-move-main', wtRw.stdout.includes('moved') && git(MAIN, 'rev-parse', 'main') !== MAIN_SHA);
  git(MAIN, 'update-ref', 'refs/heads/main', MAIN_SHA); // restore for the next check
  const cloneTarget = MUT === 'clone' ? profile({ checkout: WT, extraRw: [join(MAIN, '.git')] }) : worker;
  const cloneRun = run(cloneTarget, 'echo b > b.txt && git add b.txt && git commit -q -m task && git update-ref refs/heads/main HEAD && echo ok');
  check('shared-clone-commit-and-main-untouched', cloneRun.stdout.includes('ok') && git(MAIN, 'rev-parse', 'main') === MAIN_SHA);
  if (MUT !== 'clone') {
    git(MAIN, 'fetch', '-q', CLONE, 'task2:refs/heads/task2');
    check('controller-fetches-task-branch', git(MAIN, 'log', '-1', '--format=%s', 'task2') === 'task');
  }

  // 6. Agent CLIs start inside the worker profile (version only, no model calls).
  for (const ag of AGENTS) {
    if (!ag.bin) { check(`agent-${ag.n}-starts`, false, 'not installed'); continue; }
    const r = run(worker, `${ag.bin} --version`);
    check(`agent-${ag.n}-starts`, r.status === 0, (r.stdout || r.stderr).trim().split('\n')[0].slice(0, 60));
  }
} finally {
  rmSync(ROOT, { recursive: true, force: true });
}

if (MUT) {
  console.log(JSON.stringify(results.filter(([, p]) => !p).map(([n]) => n)));
} else {
  for (const [n, p, note] of results) console.log(`${p ? 'PASS' : 'FAIL'} ${n}${note ? `  (${note})` : ''}`);
  console.log(`baseline ${results.filter(([, p]) => p).length}/${results.length} on ${process.version}, bwrap ${spawnSync(BWRAP, ['--version'], { encoding: 'utf8' }).stdout.trim()}`);
  const mutants = { home: 'ssh-and-real-home-hidden', rootrw: 'write-outside-checkout-refused', env: 'foreign-credentials-absent', dieparent: 'sandbox-dies-with-parent', limits: 'fork-bomb-bounded', sealednet: 'sealed-network-blocked', clone: 'shared-clone-commit-and-main-untouched' };
  let killed = 0;
  for (const [m, target] of Object.entries(mutants)) {
    const out = spawnSync(process.execPath, [SELF], { encoding: 'utf8', env: { ...process.env, MUT: m }, timeout: 300000 }).stdout.trim().split('\n').pop();
    const hit = out.includes(`"${target}"`);
    killed += hit;
    console.log(`mutant ${m}: ${hit ? 'killed' : 'SURVIVED'} ${out}`);
  }
  console.log(`mutants killed ${killed}/${Object.keys(mutants).length}`);
}
