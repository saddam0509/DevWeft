import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import type { CliIo } from './index.ts';
import { runCli as runCliInProcess } from './index.ts';

// CLI tests run the real entry as a child process against a real `serve`
// (also a child process) on an ephemeral loopback port, with DEVWEFT_HOME in
// a temp folder — never the real data root.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');

interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

function runCli(args: string[], options: { env?: Record<string, string>; cwd?: string; input?: string; timeoutMs?: number } = {}): Promise<RunResult> {
  return new Promise((resolvePromise) => {
    const child: ChildProcess = spawn(process.execPath, [MAIN, ...args], {
      cwd: options.cwd ?? REPO_ROOT,
      // Host-independent Git identity: these tests run real git commits and
      // must not depend on the developer's global git config.
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'DevWeft Test',
        GIT_AUTHOR_EMAIL: 'test@devweft.local',
        GIT_COMMITTER_NAME: 'DevWeft Test',
        GIT_COMMITTER_EMAIL: 'test@devweft.local',
        ...options.env,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (c: Buffer) => { stdout += c.toString('utf8'); });
    child.stderr?.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    const timer = setTimeout(() => { child.kill('SIGKILL'); }, options.timeoutMs ?? 15000);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolvePromise({ code: code ?? -1, stdout, stderr });
    });
    if (options.input !== undefined) child.stdin?.end(options.input);
    else child.stdin?.end();
  });
}

interface ServeFixture {
  home: string;
  port: number;
  child: ChildProcess;
  stdout: () => string;
  stderr: () => string;
  stop: () => Promise<void>;
}

/**
 * Register project `p1` against a scratch git repo inside the test home
 * BEFORE serve starts (R-U03b review #4): a linked `--change` create now
 * refuses when no repository path is registered, so these live-serve
 * tests seed the store row serve reads at startup. The repo lives inside
 * `home` so the existing `rmSync(home, …)` cleanup removes it; serve's
 * only filesystem writes there are specsync's `ai/integration` commits.
 */
async function seedTestProject(home: string): Promise<void> {
  const repo = join(home, 'p1-repo');
  if (!existsSync(join(repo, '.git'))) {
    mkdirSync(repo, { recursive: true });
    const git = (...args: string[]) =>
      spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    assert.equal(git('init', '-q', '-b', 'main').status, 0);
    // Repo-local identity: never depend on the host's global git config.
    assert.equal(git('config', 'user.name', 'DevWeft Test').status, 0);
    assert.equal(git('config', 'user.email', 'test@devweft.local').status, 0);
    writeFileSync(join(repo, 'README.md'), 'test project\n');
    assert.equal(git('add', '.').status, 0);
    const commit = spawnSync('git', ['-C', repo, 'commit', '-q', '-m', 'init', '--author=Test <test@localhost>'], { encoding: 'utf8' });
    assert.equal(commit.status, 0, commit.stderr);
  }
  const { openStore } = await import('../store/index.ts');
  const store = openStore(join(home, 'data', 'devweft.db'));
  try {
    if (!store.getProject('p1')) {
      store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });
    }
  } finally {
    store.close();
  }
}

async function startServe(home: string, extraArgs: string[] = []): Promise<ServeFixture> {
  await seedTestProject(home);
  const child: ChildProcess = spawn(process.execPath, [MAIN, 'serve', ...extraArgs], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      DEVWEFT_HOME: home,
      GIT_AUTHOR_NAME: 'DevWeft Test',
      GIT_AUTHOR_EMAIL: 'test@devweft.local',
      GIT_COMMITTER_NAME: 'DevWeft Test',
      GIT_COMMITTER_EMAIL: 'test@devweft.local',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  let err = '';
  child.stdout?.on('data', (c: Buffer) => { out += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { err += c.toString('utf8'); });
  const livePath = join(home, 'data', 'livedata.json');
  // Booting a fresh TypeScript source tree is slow on Windows under load;
  // 45 s avoids a spurious "serve did not start" while still bounding a hang.
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (existsSync(livePath)) {
      try {
        const live = JSON.parse(readFileSync(livePath, 'utf8')) as { port: number; pid?: number };
        // Readiness means THIS child has written the file (pid match): on a
        // restart in the same home, the previous instance's livedata.json
        // still names a now-dead port, and returning it early would make the
        // next client hit ECONNREFUSED. `pid` is written by serve at listen
        // time, so this is the harness's own readiness signal, not a wait.
        if (live.port > 0 && live.pid === child.pid) {
          return {
            home,
            port: live.port,
            child,
            stdout: () => out,
            stderr: () => err,
            stop: async () => {
              child.kill('SIGTERM');
              await new Promise<void>((r) => {
                const t = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5000);
                child.once('close', () => { clearTimeout(t); r(); });
              });
            },
          };
        }
      } catch { /* not written yet */ }
    }
    if (child.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error(`serve did not start. stdout=${out} stderr=${err}`);
}

function tempHome(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-cli-'));
}

function envFor(home: string): Record<string, string> {
  return { DEVWEFT_HOME: home };
}

test('usage error exits 2 with usage on stderr; --help documents exit codes', async () => {
  const home = tempHome();
  try {
    const bad = await runCli(['status', '--nope'], { env: envFor(home) });
    assert.equal(bad.code, 2, bad.stderr);
    assert.match(bad.stderr, /Usage/i);
    assert.equal(bad.stdout, '');

    const missing = await runCli(['task', 'status'], { env: envFor(home) });
    assert.equal(missing.code, 2, missing.stderr);

    const help = await runCli(['--help'], { env: envFor(home) });
    assert.equal(help.code, 0, help.stderr);
    for (const token of ['0 ok', '1 failure', '2 usage', '3 not admitted', '4 controller unreachable']) {
      assert.ok(help.stdout.includes(token), `help missing "${token}"`);
    }
    for (const cmd of ['serve', 'status', 'tasks', 'task', 'logs', 'doctor', 'config', 'approve', 'ui']) {
      assert.ok(help.stdout.includes(cmd), `help missing subcommand ${cmd}`);
    }

    const subHelp = await runCli(['doctor', '--help'], { env: envFor(home) });
    assert.equal(subHelp.code, 0);
    assert.ok(subHelp.stdout.includes('4 controller unreachable'), subHelp.stdout);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// M9-03: per-command help — `devweft <command> --help`, `-h`, and
// `devweft help <command>` print only that command's usage (plus the
// exit-code table), never the global help listing, for every command.
test('per-command help prints only that command usage for every command (table-driven)', async () => {
  const home = tempHome();
  try {
    const commands: Array<[string, string]> = [
      ['serve', 'Usage: devweft serve'],
      ['status', 'devweft status'],
      ['tasks', 'devweft tasks'],
      ['task', 'devweft task'],
      ['project', 'devweft project'],
      ['logs', 'devweft logs'],
      ['doctor', 'devweft doctor'],
      ['config', 'devweft config'],
      ['account', 'devweft account'],
      ['quota', 'devweft quota'],
      ['leader', 'devweft leader'],
      ['roles', 'devweft roles'],
      ['recipe', 'devweft recipe'],
      ['overlay', 'devweft overlay'],
      ['key', 'devweft key'],
      ['knowledge', 'devweft knowledge'],
      ['supervise', 'devweft supervise'],
      ['device', 'devweft device'],
      ['learn', 'devweft learn'],
      ['remote', 'devweft remote'],
      ['remote-access', 'devweft remote-access'],
      ['skill', 'devweft skill'],
      ['plugin', 'devweft plugin'],
      ['onboard', 'devweft onboard'],
      ['provider', 'devweft provider'],
      ['model', 'devweft model'],
      ['catalogue', 'devweft catalogue'],
      ['approve', 'devweft approve'],
      ['about', 'devweft about'],
      ['ui', 'devweft ui'],
      ['version', 'devweft version'],
      ['tui', 'devweft tui'],
      ['setup', 'devweft setup'],
      ['providers', 'devweft providers'],
    ];
    for (const [command, needle] of commands) {
      for (const form of [[command, '--help'], [command, '-h'], ['help', command]]) {
        const res = await runCli(form, { env: envFor(home) });
        assert.equal(res.code, 0, `devweft ${form.join(' ')}: ${res.stderr}`);
        assert.ok(res.stdout.includes(needle), `devweft ${form.join(' ')} missing "${needle}":\n${res.stdout}`);
        assert.ok(!res.stdout.includes('Commands:'), `devweft ${form.join(' ')} leaked global help:\n${res.stdout}`);
        assert.ok(res.stdout.includes('4 controller unreachable'), `devweft ${form.join(' ')} missing exit table:\n${res.stdout}`);
      }
    }
    // M10-01: the setup help carries both plugin subcommands.
    const setupHelp = await runCli(['setup', '--help'], { env: envFor(home) });
    assert.equal(setupHelp.code, 0, setupHelp.stderr);
    assert.ok(setupHelp.stdout.includes('plugins install'), `setup help missing plugins install:\n${setupHelp.stdout}`);
    const globalHelp = await runCli(['--help'], { env: envFor(home) });
    assert.ok(globalHelp.stdout.includes('plugins install'), `global help missing plugins install:\n${globalHelp.stdout}`);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// ubuntu-packaged-install-cli-version-help: bare `help` prints the
// global listing (exit 0); bare `devweft` with no arguments stays a
// usage error (exit 2, usage on stderr, nothing on stdout).
test('bare help prints global listing exit 0; no arguments is a usage error exit 2', async () => {
  const home = tempHome();
  try {
    const env = envFor(home);

    const bareHelp = await runCli(['help'], { env });
    assert.equal(bareHelp.code, 0, bareHelp.stderr);
    assert.ok(bareHelp.stdout.includes('Commands:'), `bare help must list commands:\n${bareHelp.stdout}`);
    for (const token of ['0 ok', '1 failure', '2 usage', '3 not admitted', '4 controller unreachable']) {
      assert.ok(bareHelp.stdout.includes(token), `bare help missing "${token}"`);
    }
    assert.equal(bareHelp.stderr, '');

    const noArgs = await runCli([], { env });
    assert.equal(noArgs.code, 2, `${noArgs.stdout} ${noArgs.stderr}`);
    assert.equal(noArgs.stdout, '');
    assert.match(noArgs.stderr, /Usage/i);
    assert.match(noArgs.stderr, /missing command/i);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('unreachable controller exits 4 naming the expected endpoint', async () => {
  const home = tempHome();
  try {
    const res = await runCli(['status'], { env: envFor(home) });
    assert.equal(res.code, 4, `${res.stdout} ${res.stderr}`);
    assert.match(res.stderr, /controller unreachable/i);
    assert.match(res.stderr, /devweft serve|livedata\.json/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('happy paths against a live serve: status, tasks, task plan/status/review/resume/checkout, ui', async (t) => {
  const home = tempHome();
  const serve = await startServe(home);
  const env = envFor(home);
  try {
    // status human + --json single object, no prose
    const statusJson = await runCli(['status', '--json'], { env });
    assert.equal(statusJson.code, 0, statusJson.stderr);
    const statusBody = JSON.parse(statusJson.stdout.trim()) as { api?: string; devweft?: string };
    assert.match(statusBody.api ?? '', /^1\./);
    assert.ok(typeof statusBody.devweft === 'string');
    assert.ok(!statusJson.stdout.includes('controller version'), 'no human prose in --json');

    const statusHuman = await runCli(['status'], { env });
    assert.equal(statusHuman.code, 0, statusHuman.stderr);
    assert.match(statusHuman.stdout, /api/);
    assert.ok(!/\x1b\[/.test(statusHuman.stdout), 'no ANSI in human output');
    // M10-01: no TokenEconomizer rows on a fresh serve — status is
    // unchanged (no tokeneconomizer lines, no tokenEconomizer in --json).
    assert.ok(!statusHuman.stdout.includes('tokeneconomizer'), `status must be unchanged without rows:\n${statusHuman.stdout}`);
    assert.ok(!statusJson.stdout.includes('tokenEconomizer'), 'no tokenEconomizer key without rows');

    // task plan -> list -> status
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync', '--title', 'Fix login',
      '--objective', 'Users can log in', '--acceptance', 'Login tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);
    assert.match(plan.stdout, /t1/);
    assert.match(plan.stdout, /draft/);

    const list = await runCli(['task', 'list', '--project', 'p1'], { env });
    assert.equal(list.code, 0, list.stderr);
    assert.match(list.stdout, /t1/);
    assert.match(list.stdout, /\b(draft|ready)\b/);
    assert.match(list.stdout, /task\/t1-/);

    const listJson = await runCli(['tasks', '--project', 'p1', '--json'], { env });
    assert.equal(listJson.code, 0, listJson.stderr);
    const lines = listJson.stdout.trim().split('\n').filter(Boolean);
    assert.ok(lines.length >= 1);
    for (const line of lines) {
      const obj = JSON.parse(line) as Record<string, unknown>;
      assert.ok('id' in obj && 'status' in obj && 'projectId' in obj, line);
    }

    const status = await runCli(['task', 'status', 't1'], { env });
    assert.equal(status.code, 0, status.stderr);
    assert.match(status.stdout, /t1/);
    // The scheduler tick may already have promoted the dependency-free task.
    assert.match(status.stdout, /\b(draft|ready)\b/);

    // checkout renders branch + deterministic path as data
    const checkout = await runCli(['task', 'checkout', 't1'], { env });
    assert.equal(checkout.code, 0, checkout.stderr);
    assert.match(checkout.stdout, /task\/t1-/);
    assert.ok(checkout.stdout.includes(join(home, 'data', 'checkouts', 'p1', 't1')), checkout.stdout);

    // ui prints the one-time handoff URL and exits 0
    const ui = await runCli(['ui'], { env });
    assert.equal(ui.code, 0, ui.stderr);
    assert.match(ui.stdout, /\/ui\?t=/);

    // M11-04: `--template feature` pre-fills scaffold fields, and an
    // explicit `--objective` overrides the scaffold (scenario: CLI
    // override wins over scaffold). Verify against the store row.
    const templated = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't2', '--change', 'openspec-sync', '--template', 'feature',
      '--objective', 'Explicit objective wins',
    ], { env });
    assert.equal(templated.code, 0, templated.stderr);
    assert.match(templated.stdout, /t2/);

    const dbPath = join(home, 'data', 'devweft.db');
    assert.ok(existsSync(dbPath), dbPath);
    const { openStore } = await import('../store/index.ts');
    const store = openStore(dbPath);
    try {
      const row = store.getTask('t2');
      assert.ok(row, 't2 row exists');
      assert.equal(row.objective, 'Explicit objective wins');
      // Acceptance came from the bundled `feature` scaffold.
      assert.ok((row.acceptanceCriteria ?? '').length > 0, row.acceptanceCriteria ?? '');
      assert.match(row.acceptanceCriteria ?? '', /capability/);
    } finally {
      store.close();
    }

    // Unknown template id: usage error, and no task row is written
    // (scenario: Unknown template id is refused).
    const unknownTemplate = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't3', '--change', 'openspec-sync', '--template', 'nope',
    ], { env });
    assert.equal(unknownTemplate.code, 2, `${unknownTemplate.stdout} ${unknownTemplate.stderr}`);
    assert.match(unknownTemplate.stderr, /unknown task template "nope"/);

    const store2 = openStore(dbPath);
    try {
      assert.equal(store2.getTask('t3'), null);
    } finally {
      store2.close();
    }

    void t;
  } finally {
    await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

test('bad token exits 3 and performs no mutation; review/resume go through the controller', async () => {
  const home = tempHome();
  const serve = await startServe(home);
  const env = envFor(home);
  try {
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync',
      '--objective', 'Users can log in', '--acceptance', 'Login tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);

    // Corrupt the token file the serve reads? The server holds its token in
    // memory; corrupting the client-visible file makes the client present a
    // wrong token -> server refuses 401 -> CLI exit 3.
    const tokenFile = join(home, 'config', 'api-token');
    const original = readFileSync(tokenFile, 'utf8');
    writeFileSync(tokenFile, 'wrong-token-value\n');
    const refused = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't2', '--change', 'openspec-sync',
      '--objective', 'x', '--acceptance', 'y',
    ], { env });
    assert.equal(refused.code, 3, `${refused.stdout} ${refused.stderr}`);
    writeFileSync(tokenFile, original);

    // t2 must not exist (no mutation happened)
    const list = await runCli(['task', 'list', '--project', 'p1'], { env });
    assert.equal(list.code, 0, list.stderr);
    assert.ok(!/\bt2\b/.test(list.stdout), list.stdout);

    // live M01: a bare `task review` silently recorded a pass. The verdict is
    // an explicit decision: missing or unknown -> usage error, nothing posted.
    for (const args of [['task', 'review', 't1'], ['task', 'review', 't1', '--verdict', 'yes']]) {
      const bare = await runCli(args, { env });
      assert.equal(bare.code, 2, `${args.join(' ')}: ${bare.stdout} ${bare.stderr}`);
      assert.match(bare.stderr, /--verdict pass\|fail/);
    }

    // review on a draft is an illegal transition -> generic failure exit 1
    const review = await runCli(['task', 'review', 't1', '--verdict', 'pass'], { env });
    assert.equal(review.code, 1, review.stderr);
    assert.match(review.stderr, /not declared|transition/i);

    void serve.stderr();
  } finally {
    await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

test('version mismatch exits 1, reports both versions, sends no further request', async () => {
  const home = tempHome();
  try {
    // Stub server: records every request, reports a mismatched contract major.
    const seen: string[] = [];
    const stub = http.createServer((req, res) => {
      seen.push(`${req.method} ${req.url}`);
      const host = req.headers.host ?? '';
      if (req.url === '/v1/version') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ api: '2.0.0', devweft: '9.9.9' }));
        void host;
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
    });
    await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
    const addr = stub.address();
    assert.ok(addr && typeof addr === 'object');
    const port = addr.port;
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'stub-token\n');
    mkdirSync(join(home, 'data'), { recursive: true });
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port, pid: 0 }));

    const res = await runCli(['status'], { env: envFor(home) });
    assert.equal(res.code, 1, `${res.stdout} ${res.stderr}`);
    assert.match(res.stderr, /2\.0\.0/);
    assert.match(res.stderr, /1\./);
    assert.deepEqual(seen, ['GET /v1/version']);
    await new Promise<void>((r) => stub.close(() => r()));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('status prints TokenEconomizer lines when the dashboard carries rows (stub server)', async () => {
  // M10-01 (ADR-042): `devweft status` reads the dashboard and prints
  // one line per tokenEconomizer row (human) / carries the rows (--json);
  // a dashboard without rows leaves status unchanged.
  const home = tempHome();
  try {
    const teRows = [
      {
        projectId: 'devweft',
        host: 'claude',
        sessions: 3,
        effectiveTokens: 223003.25,
        overheadTokens: 10034.9,
        factsInjected: 7,
        nudges: 1,
        toolpruneProposal: ['Bash', 'Grep'],
      },
    ];
    const stub = http.createServer((req, res) => {
      if (req.url === '/v1/version') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
        return;
      }
      if (req.url === '/v1/dashboard') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ tokenEconomizer: teRows }));
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
    });
    await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
    const addr = stub.address();
    assert.ok(addr && typeof addr === 'object');
    const port = addr.port;
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'stub-token\n');
    mkdirSync(join(home, 'data'), { recursive: true });
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port, pid: 0 }));
    try {
      const human = await runCli(['status'], { env: envFor(home) });
      assert.equal(human.code, 0, `${human.stdout} ${human.stderr}`);
      assert.match(human.stdout, /tokeneconomizer devweft claude: 3 sessions · 223,003 effective tokens · 10,035 overhead tokens · 7 facts injected · 1 nudges · toolprune proposals: 2/);
      const jsonRes = await runCli(['status', '--json'], { env: envFor(home) });
      assert.equal(jsonRes.code, 0, `${jsonRes.stdout} ${jsonRes.stderr}`);
      const body = JSON.parse(jsonRes.stdout.trim()) as { tokenEconomizer?: typeof teRows };
      assert.deepEqual(body.tokenEconomizer, teRows);
    } finally {
      await new Promise<void>((r) => stub.close(() => r()));
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('protected merge approval is unavailable in M1: CLI shows the item, exits 3, task unchanged', async () => {
  const home = tempHome();
  const serve = await startServe(home);
  const env = envFor(home);
  try {
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync',
      '--objective', 'Users can log in', '--acceptance', 'Login tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);

    // ORC-16 (ADR-028): approve-merge records only an owner git merge of an
    // integrated task. Both CLI paths show the item, print the envelope
    // message to stderr and exit 3, with or without --yes, and the task is
    // unchanged.
    for (const argv of [['approve', 't1'], ['approve', 't1', '--yes'], ['task', 'approve-merge', 't1'], ['task', 'approve-merge', 't1', '--yes']]) {
      const res = await runCli(argv, { env });
      assert.equal(res.code, 3, `${argv.join(' ')}: ${res.stdout} ${res.stderr}`);
      assert.match(res.stderr, /integrate it into ai\/integration first/);
      const after = await runCli(['task', 'status', 't1'], { env });
      // The --yes/default candidate set is empty, so the tick promotes the
      // complete task draft -> ready but never leases it; the refusal itself
      // changes no status (the assertion is on unchanged-ness, not on the
      // scheduler's promotion).
      assert.match(after.stdout, /draft|ready/, after.stdout);
      assert.doesNotMatch(after.stdout, /approved-merge/, after.stdout);
    }
  } finally {
    await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

test('doctor runs without a server, prints resolved paths, mutates nothing; --home is one invocation only', async () => {
  const home = tempHome();
  const otherHome = tempHome();
  try {
    const env = envFor(home);
    // Snapshot the tree before/after: doctor must not modify settings.
    const res = await runCli(['doctor'], { env });
    assert.equal(res.code, 0, res.stderr);
    // Resolved paths exactly as Platform.paths() resolves under DEVWEFT_HOME.
    for (const sub of ['config', 'data', 'logs', 'cache']) {
      assert.ok(res.stdout.includes(join(home, sub)), `doctor missing ${sub}: ${res.stdout}`);
    }
    assert.match(res.stdout, /L0/);
    assert.match(res.stdout, /L1/);
    // M10-01: the TokenEconomizer bind line is always present (human
    // output), honest about absence.
    assert.match(res.stdout, /tokeneconomizer:/);
    assert.ok(!existsSync(join(home, 'config', 'config.json')), 'doctor wrote a config file');

    const withHome = await runCli(['doctor', '--home', otherHome], { env });
    assert.equal(withHome.code, 0, withHome.stderr);
    assert.ok(withHome.stdout.includes(join(otherHome, 'config')), withHome.stdout);

    // Next invocation without --home resolves DEVWEFT_HOME again.
    const again = await runCli(['doctor'], { env });
    assert.equal(again.code, 0, again.stderr);
    assert.ok(again.stdout.includes(join(home, 'config')), again.stdout);
    assert.ok(!again.stdout.includes(join(otherHome, 'config')), again.stdout);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(otherHome, { recursive: true, force: true });
  }
});

test('doctor --bundle lists contents first and writes redacted copies only on request', async () => {
  const home = tempHome();
  try {
    const logsDir = join(home, 'logs');
    mkdirSync(logsDir, { recursive: true });
    writeFileSync(join(logsDir, 'controller.jsonl'), JSON.stringify({ ts: '2026-01-01T00:00:00Z', level: 'info', module: 'test', msg: 'token sk-abcdefghijklmnop leaked' }) + '\n');

    const noFlag = await runCli(['doctor'], { env: envFor(home) });
    assert.equal(noFlag.code, 0, noFlag.stderr);
    assert.ok(!existsSync(join(home, 'data', 'support-bundle')), 'no bundle without the flag');

    const res = await runCli(['doctor', '--bundle'], { env: envFor(home) });
    assert.equal(res.code, 0, res.stderr);
    // Listing comes before the write line.
    const listIdx = res.stdout.indexOf('controller.jsonl');
    const writeIdx = res.stdout.indexOf('wrote');
    assert.ok(listIdx >= 0 && writeIdx > listIdx, res.stdout);
    const bundleLog = join(home, 'data', 'support-bundle', 'logs', 'controller.jsonl');
    assert.ok(existsSync(bundleLog), 'bundle log copy missing');
    const content = readFileSync(bundleLog, 'utf8');
    assert.ok(!content.includes('sk-abcdefghijklmnop'), 'secret leaked into bundle');
    assert.ok(content.includes('[REDACTED'), content);
    // The token file is never bundled.
    assert.ok(!existsSync(join(home, 'data', 'support-bundle', 'config', 'api-token')));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// M1-14 (#31, tasks 1.4): doctor lists loaded reviewed overlay entries and
// unmatched ones; a refused overlay file is a doctor failure (exit 1).
test('M1-14: doctor lists overlay entries/unmatched and fails on a refused file', async () => {
  const home = tempHome();
  try {
    const configDir = join(home, 'config');
    mkdirSync(configDir, { recursive: true });
    writeFileSync(
      join(configDir, 'config.json'),
      JSON.stringify({ $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['local/fake-runner'] }) + '\n',
    );
    const entry = {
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
    };
    const overlayPath = join(configDir, 'reviewed-overlay.json');
    writeFileSync(
      overlayPath,
      JSON.stringify({ schema: 'urn:devweft:schema:reviewed-overlay:v1', entries: [entry, { ...entry, provider: 'acme', model: 'other' }] }),
      { mode: 0o600 },
    );

    const ok = await runCli(['doctor'], { env: envFor(home) });
    assert.equal(ok.code, 0, ok.stdout);
    assert.match(ok.stdout, /Reviewed overlay/);
    assert.match(ok.stdout, /local\/fake-runner \(owner, 2026-12-09\)/);
    assert.match(ok.stdout, /unmatched: acme\/other/);

    writeFileSync(
      overlayPath,
      JSON.stringify({ schema: 'urn:devweft:schema:reviewed-overlay:v1', entries: [{ ...entry, gateway: true }] }),
      { mode: 0o600 },
    );
    const refused = await runCli(['doctor'], { env: envFor(home) });
    assert.equal(refused.code, 1, refused.stdout);
    assert.match(refused.stdout, /gateway-route-evidence-required/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('loopback boundary: non-loopback --host refuses before token read or dial (normal and SSE entries)', async () => {
  const home = tempHome();
  const port = 9; // discard port: nothing must ever be dialled there
  const seen: string[] = [];
  // Recording server on a real loopback port proves the refused client never
  // connects: any dial would be recorded and fail the test.
  const recorder = http.createServer((req) => { seen.push(`${req.method} ${req.url}`); });
  try {
    await new Promise<void>((r) => recorder.listen(0, '127.0.0.1', () => r()));
    const addr = recorder.address();
    assert.ok(addr && typeof addr === 'object');
    const recPort = addr.port;
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'synthetic-token-for-loopback-test\n');
    mkdirSync(join(home, 'data'), { recursive: true });
    // livedata points at the recorder: even discovery must not be dialled
    // when --host is non-loopback (the refusal precedes discovery too).
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port: recPort, pid: 0 }));

    // Normal client entry (status): refused exit 3, no dial, no token use.
    const status = await runCli(['status', '--host', '192.0.2.1', '--port', String(port)], { env: envFor(home) });
    assert.equal(status.code, 3, `${status.stdout} ${status.stderr}`);
    assert.match(status.stderr, /not admitted/i);
    assert.match(status.stderr, /127\.0\.0\.1/);
    assert.equal(status.stdout, '', status.stdout);

    // SSE entry (logs --events): same refusal through connect().
    const events = await runCli(['logs', '--events', '--host', '192.0.2.1', '--port', String(port)], { env: envFor(home) });
    assert.equal(events.code, 3, `${events.stdout} ${events.stderr}`);
    assert.match(events.stderr, /not admitted/i);
    assert.equal(events.stdout, '', events.stdout);

    // Host that resolves to loopback by name is still refused: only the
    // literal 127.0.0.1 is the boundary (ADR-018).
    const byName = await runCli(['status', '--host', 'localhost', '--port', String(recPort)], { env: envFor(home) });
    assert.equal(byName.code, 3, `${byName.stdout} ${byName.stderr}`);

    // Zero dials: the recorder saw nothing, in any round.
    assert.deepEqual(seen, [], `client dialled a refused endpoint: ${seen.join(', ')}`);
  } finally {
    await new Promise<void>((r) => recorder.close(() => r()));
    rmSync(home, { recursive: true, force: true });
  }
});

test('logs: controller history, task filter, missing-task error, follow, control-sequence inertness', async () => {
  const home = tempHome();
  try {
    const logsDir = join(home, 'logs');
    const taskDir = join(logsDir, 'tasks', 't1');
    mkdirSync(taskDir, { recursive: true });
    const ctrlLine = JSON.stringify({ ts: '2026-01-01T00:00:00Z', level: 'info', module: 'controller', msg: 'hello controller' });
    writeFileSync(join(logsDir, 'controller.jsonl'), ctrlLine + '\n');
    const evil = 'evil \u001b[31mRED\u001b[0m text\u0007bell';
    const workerLine = JSON.stringify({ ts: '2026-01-01T00:00:01Z', stream: 'stdout', text: evil });
    writeFileSync(join(taskDir, '1.log'), workerLine + '\n');

    const ctrl = await runCli(['logs'], { env: envFor(home) });
    assert.equal(ctrl.code, 0, ctrl.stderr);
    assert.match(ctrl.stdout, /hello controller/);

    const task = await runCli(['logs', '--task', 't1'], { env: envFor(home) });
    assert.equal(task.code, 0, task.stderr);
    assert.match(task.stdout, /evil/);
    assert.match(task.stdout, /RED/);
    assert.ok(!task.stdout.includes('\u001b['), 'ANSI escape leaked to terminal');
    assert.ok(!task.stdout.includes('\u0007'), 'BEL leaked to terminal');
    assert.ok(!task.stdout.includes('hello controller'), 'task filter leaked controller lines');

    const missing = await runCli(['logs', '--task', 'nope'], { env: envFor(home) });
    assert.equal(missing.code, 1, missing.stderr);
    assert.match(missing.stderr, /no logs/i);
    assert.match(missing.stderr, /nope/);

    // File follow stays on the --task surface: history prints, then a newly
    // appended worker line arrives without restarting the command. (Plain
    // `logs -f` is the SSE events follow — covered by the restart test
    // below; the one-shot controller file read above is unchanged.)
    const follow = spawn(process.execPath, [MAIN, 'logs', '--task', 't1', '-f'], {
      cwd: REPO_ROOT,
      env: { ...process.env, ...envFor(home) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let followOut = '';
    follow.stdout?.on('data', (c: Buffer) => { followOut += c.toString('utf8'); });
    // Wait until the follower printed the history, so the appended line is
    // really a live append (not just part of the first read).
    const historyDeadline = Date.now() + 15000;
    while (!followOut.includes('evil') && Date.now() < historyDeadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    writeFileSync(join(taskDir, '1.log'), workerLine + '\n' + JSON.stringify({ ts: '2026-01-01T00:00:02Z', stream: 'stdout', text: 'followed-line' }) + '\n');
    const deadline = Date.now() + 15000;
    while (!followOut.includes('followed-line') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    follow.kill('SIGINT');
    const followCode = await new Promise<number | null>((r) => follow.once('close', (c) => r(c)));
    assert.match(followOut, /evil/);
    assert.match(followOut, /followed-line/);
    assert.equal(followCode, 0, 'SIGINT during follow exits 0');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('logs -f resumes after controller restart with no gap or duplicate (--events alias)', async () => {
  const home = tempHome();
  let serve: ServeFixture | null = null;
  try {
    serve = await startServe(home);
    const env = envFor(home);
    // Seed events through a task plan (controller writes transition events).
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync',
      '--objective', 'Users can log in', '--acceptance', 'Login tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);

    // Follow via the documented plain entry point `logs -f` (the living cli
    // scenario); `--events` is asserted as the retained alias at the end.
    // Capture ids, restart the server, append another event.
    const follower = spawn(process.execPath, [MAIN, 'logs', '-f', '--json'], {
      cwd: REPO_ROOT,
      env: { ...process.env, ...envFor(home) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    follower.stdout?.on('data', (c: Buffer) => { out += c.toString('utf8'); });
    // Wait for the first event with a deadline, not a fixed sleep: on a
    // loaded machine the child needs longer than 1.2 s to start and connect.
    const firstDeadline = Date.now() + 15000;
    while (out.trim() === '' && Date.now() < firstDeadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    const idsBefore = out.trim().split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { id: number }).id);
    assert.ok(idsBefore.length >= 1, `no events received: ${out}`);

    await serve.stop();
    serve = await startServe(home);
    const plan2 = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't2', '--change', 'openspec-sync',
      '--objective', 'Second task', '--acceptance', 'Second acceptance',
    ], { env });
    assert.equal(plan2.code, 0, plan2.stderr);

    const deadline = Date.now() + 8000;
    let idsAfter: number[] = [];
    while (Date.now() < deadline) {
      idsAfter = out.trim().split('\n').filter(Boolean).map((l) => (JSON.parse(l) as { id: number }).id);
      // The follower should have reconnected and seen the new task's events.
      const max = Math.max(...idsAfter);
      if (idsAfter.length > idsBefore.length && max > Math.max(...idsBefore)) break;
      await new Promise((r) => setTimeout(r, 150));
    }
    follower.kill('SIGINT');
    await new Promise((r) => follower.once('close', () => r(undefined)));
    // No duplicates, strictly increasing.
    for (let i = 1; i < idsAfter.length; i++) {
      assert.ok((idsAfter[i] as number) > (idsAfter[i - 1] as number), `ids not increasing: ${idsAfter.join(',')}`);
    }
    assert.ok(idsAfter.length > idsBefore.length, 'resume delivered new events after restart');

    // Retained alias: `logs --events -f` reaches the same SSE follow path.
    // With the server stopped it reports the interruption (the retry
    // window) instead of exiting silently — asserted on the alias
    // invocation in follow mode. (Without `-f`, `--events` is one-shot and
    // exits 0; covered by the dedicated one-shot test below.)
    await serve.stop();
    serve = null;
    const alias = await runCli(['logs', '--events', '-f', '--json'], { env, timeoutMs: 20000 });
    assert.notEqual(alias.code, 0, `alias should report an unresumable stream: ${alias.stdout} ${alias.stderr}`);
    assert.match(alias.stderr, /interrupted|could not resume|unreachable/i, alias.stderr);
  } finally {
    if (serve) await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

// M8-05 (item 3, #79): without `-f`/`--follow`, `logs --events` (and
// `logs --task <id>`, with or without `--events`) print what exists and
// exit 0; only `-f` follows. Before the fix `logs --events` streamed
// forever (timed out after 20 s holding 170 lines).
test('logs --events without -f prints stored events and exits 0 (scenario: logs --events without -f prints stored events and exits)', async () => {
  const home = tempHome();
  let serve: ServeFixture | null = null;
  try {
    serve = await startServe(home);
    const env = envFor(home);
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync',
      '--objective', 'Users can log in', '--acceptance', 'Login tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);

    // The plan creates a draft; the scheduler tick (draft→ready transition
    // event) lands within a second. Poll the one-shot until it prints
    // something — each poll is itself a one-shot that must exit 0.
    let oneShot = await runCli(['logs', '--events', '--json'], { env, timeoutMs: 10000 });
    // Poll for the transition itself: on a loaded host a scheduler
    // `concurrency-changed` event can be the first (and only) stored event.
    for (let i = 0; i < 40 && !/transition/.test(oneShot.stdout); i++) {
      await new Promise((r) => setTimeout(r, 250));
      oneShot = await runCli(['logs', '--events', '--json'], { env, timeoutMs: 10000 });
    }
    assert.equal(oneShot.code, 0, `one-shot logs --events must exit 0: ${oneShot.stdout} ${oneShot.stderr}`);
    const lines = oneShot.stdout.trim().split('\n').filter(Boolean);
    assert.ok(lines.length >= 1, 'stored events printed');
    const ids = lines.map((l) => (JSON.parse(l) as { id: number }).id);
    for (let i = 1; i < ids.length; i++) assert.ok((ids[i] as number) > (ids[i - 1] as number), `ids not increasing: ${ids.join(',')}`);
    assert.match(oneShot.stdout, /transition/, 'stored transition events printed');

    // Human (non-JSON) one-shot also exits 0.
    const human = await runCli(['logs', '--events'], { env, timeoutMs: 10000 });
    assert.equal(human.code, 0, human.stderr);
    assert.match(human.stdout, /transition/);

    // The task file surface without -f already exits; with --events it must
    // behave the same (file read, one-shot).
    const taskLogs = await runCli(['logs', '--task', 't1', '--events'], { env, timeoutMs: 10000 });
    assert.equal(taskLogs.code === 0 || taskLogs.code === 1, true, `task logs one-shot exits promptly: ${taskLogs.stdout} ${taskLogs.stderr}`);

    // Follow mode still streams: `logs --events -f` stays alive until SIGINT.
    const follower = spawn(process.execPath, [MAIN, 'logs', '--events', '-f', '--json'], {
      cwd: REPO_ROOT,
      env: { ...process.env, ...envFor(home) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let followed = '';
    follower.stdout?.on('data', (c: Buffer) => { followed += c.toString('utf8'); });
    // Wait for the first stored event with a deadline, not a fixed sleep:
    // a slow node start under load must not fail this test.
    const followDeadline = Date.now() + 15000;
    while (followed.length === 0 && Date.now() < followDeadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    await new Promise((r) => setTimeout(r, 300)); // a one-shot would have exited by now
    assert.equal(follower.exitCode, null, 'follow mode must still be running (not one-shot)');
    assert.ok(followed.length > 0, 'follow mode delivered stored events');
    follower.kill('SIGINT');
    const followCode = await new Promise<number | null>((r) => follower.once('close', (c) => r(c)));
    assert.equal(followCode, 0, 'SIGINT during follow exits 0');
  } finally {
    if (serve) await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

// M8-05 correction (#79): a one-shot `logs --events` whose connection
// drops before the server's replay-complete marker must exit non-zero
// with a clear message — never a partial snapshot reported as success.
test('logs --events without -f exits non-zero when the stream drops before replay completes', async () => {
  const home = tempHome();
  try {
    const fake = http.createServer((req, res) => {
      if (req.url === '/v1/version') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
        return;
      }
      if (req.url === '/v1/events') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
        res.write(`id: 1\ndata: ${JSON.stringify({ id: 1, kind: 'transition', actor: 'tester', payload: {} })}\n\n`);
        res.end(); // drop mid-replay: marker never arrives
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
    });
    await new Promise<void>((r) => fake.listen(0, '127.0.0.1', () => r()));
    const addr = fake.address();
    assert.ok(addr && typeof addr === 'object');
    mkdirSync(join(home, 'data'), { recursive: true });
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'synthetic-token-for-replay-drop-test\n');
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port: addr.port, pid: 0 }));
    try {
      const res = await runCli(['logs', '--events', '--json'], { env: envFor(home), timeoutMs: 10000 });
      assert.notEqual(res.code, 0, `must not exit 0 on a truncated replay: ${res.stdout} ${res.stderr}`);
      assert.match(res.stderr, /interrupted before replay completed/i, res.stderr);
    } finally {
      await new Promise<void>((r) => fake.close(() => r()));
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('logs -f reports stream interruption on stderr with non-zero exit when it cannot resume', async () => {
  const home = tempHome();
  try {
    // Stub: answers the version check, then drops every event stream
    // immediately, so `logs -f` can never resume within its retry window.
    const stub = http.createServer((req, res) => {
      if (req.url === '/v1/version') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
        return;
      }
      if (req.url === '/v1/events') {
        req.socket.destroy();
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
    });
    await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
    const addr = stub.address();
    assert.ok(addr && typeof addr === 'object');
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'synthetic-token-for-interruption-test\n');
    mkdirSync(join(home, 'data'), { recursive: true });
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port: addr.port, pid: 0 }));
    try {
      const res = await runCli(['logs', '-f', '--json'], { env: envFor(home), timeoutMs: 30000 });
      assert.notEqual(res.code, 0, `expected non-zero on unresumable stream: ${res.stdout} ${res.stderr}`);
      assert.match(res.stderr, /stream interrupted|could not resume/i, res.stderr);
    } finally {
      await new Promise<void>((r) => stub.close(() => r()));
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('config get/set/unset/explain through validate-before-write', async () => {
  const home = tempHome();
  const repo = tempHome();
  try {
    const env = envFor(home);
    const userFile = join(home, 'config', 'config.json');

    const getDefault = await runCli(['config', 'get', 'spendPolicy'], { env });
    assert.equal(getDefault.code, 0, getDefault.stderr);
    assert.match(getDefault.stdout, /free-only/);

    const set = await runCli(['config', 'set', 'spendPolicy', 'budget'], { env });
    assert.equal(set.code, 0, set.stderr);
    assert.ok(existsSync(userFile));
    const afterSet = await runCli(['config', 'get', 'spendPolicy'], { env });
    assert.match(afterSet.stdout, /budget/);

    // Invalid value: refused, file byte-identical.
    const before = readFileSync(userFile, 'utf8');
    const bad = await runCli(['config', 'set', 'spendPolicy', 'nonsense'], { env });
    assert.equal(bad.code, 1, bad.stderr);
    assert.match(bad.stderr, /spendPolicy/);
    assert.match(bad.stderr, /config\.json/);
    assert.equal(readFileSync(userFile, 'utf8'), before);

    // Secret key: refused.
    const secret = await runCli(['config', 'set', 'apiToken', 'x'], { env });
    assert.equal(secret.code, 1, secret.stderr);
    assert.match(secret.stderr, /apiToken/);
    assert.equal(readFileSync(userFile, 'utf8'), before);

    // --json get
    const getJson = await runCli(['config', 'get', 'spendPolicy', '--json'], { env });
    assert.equal(getJson.code, 0, getJson.stderr);
    const parsed = JSON.parse(getJson.stdout.trim()) as { key: string; value: unknown };
    assert.equal(parsed.key, 'spendPolicy');
    assert.equal(parsed.value, 'budget');

    // explain reports source
    const explain = await runCli(['config', 'explain', 'spendPolicy'], { env });
    assert.equal(explain.code, 0, explain.stderr);
    assert.match(explain.stdout, /budget/);
    assert.match(explain.stdout, /user/);

    // --project targets .devweft/config.json and leaves the user file unchanged
    mkdirSync(join(repo, '.devweft'), { recursive: true });
    const setProject = await runCli(['config', 'set', 'learning', 'true', '--project'], { env, cwd: repo });
    assert.equal(setProject.code, 0, setProject.stderr);
    assert.ok(existsSync(join(repo, '.devweft', 'config.json')));
    assert.equal(readFileSync(userFile, 'utf8'), before);

    // unset falls back to the default
    const unset = await runCli(['config', 'unset', 'spendPolicy'], { env });
    assert.equal(unset.code, 0, unset.stderr);
    const afterUnset = await runCli(['config', 'get', 'spendPolicy'], { env });
    assert.match(afterUnset.stdout, /free-only/);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(repo, { recursive: true, force: true });
  }
});

test('logs --task -f flood of 10,000 lines is consumed in order without stalling', async () => {
  const home = tempHome();
  try {
    const taskDir = join(home, 'logs', 'tasks', 'flood');
    mkdirSync(taskDir, { recursive: true });
    const lines: string[] = [];
    for (let i = 0; i < 10000; i++) {
      lines.push(JSON.stringify({ ts: '2026-01-01T00:00:00Z', level: 'info', module: 'flood', msg: `line-${i}` }));
    }
    writeFileSync(join(taskDir, '1.log'), lines.join('\n') + '\n');

    const res = await runCli(['logs', '--task', 'flood', '-f'], { env: envFor(home), timeoutMs: 20000 });
    // Note: plain `logs -f` is the SSE events follow (restart test above);
    // the flood scenario exercises the local file follow (--task -f).
    // -f on a static file: history prints then follows; the harness kills it
    // after timeout or it exits when stdin closes. Accept either clean exit
    // after EOF TTY-less, or the full history present in output.
    assert.ok(res.stdout.includes('line-0'), 'first flood line missing');
    assert.ok(res.stdout.includes('line-9999'), 'last flood line missing');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

// M10-02 (ADR-042; DW-005/DW-011): `task egm-review` posts the command
// through the loopback client only. Against a fresh serve (no
// candidates at all) the reviewer is unavailable and the CLI prints
// the reason — no agent and no paid model is ever substituted. The
// completed-path rendering (counts/review folder) is covered by the
// in-process serve tests and the fake-claude machine check (9.2).
test('task egm-review prints unavailable with reason, and --json carries it (scenario: EGM review prints the outcome)', async () => {
  const home = tempHome();
  const serve = await startServe(home);
  const env = envFor(home);
  try {
    const plan = await runCli([
      'task', 'plan', '--project', 'p1', '--id', 't1', '--change', 'openspec-sync',
      '--objective', 'Ship the thing', '--acceptance', 'Tests pass',
    ], { env });
    assert.equal(plan.code, 0, plan.stderr);

    const res = await runCli(['task', 'egm-review', 't1'], { env });
    assert.equal(res.code, 0, `${res.stdout} ${res.stderr}`);
    assert.match(res.stdout, /egm-review t1: unavailable/);
    assert.match(res.stdout, /Claude Code|reviewer/);

    const json = await runCli(['task', 'egm-review', 't1', '--json'], { env });
    assert.equal(json.code, 0, json.stderr);
    const outcome = JSON.parse(json.stdout.trim()) as Record<string, unknown>;
    assert.equal(outcome.outcome, 'unavailable');
    assert.equal(outcome.blockers, null);

    // Task detail carries the finished summary; status line renders it.
    const detail = await runCli(['task', 'status', 't1'], { env });
    assert.equal(detail.code, 0, detail.stderr);
    assert.match(detail.stdout, /egm-review: unavailable/);

    const status = await runCli(['status'], { env });
    assert.equal(status.code, 0, status.stderr);
    assert.match(status.stdout, /egm-review t1: unavailable/);

    // Command help mentions egm-review.
    const help = await runCli(['task', '--help'], { env });
    assert.equal(help.code, 0, help.stderr);
    assert.ok(help.stdout.includes('egm-review'), help.stdout);
  } finally {
    await serve.stop();
    rmSync(home, { recursive: true, force: true });
  }
});

// cli-status-project-oneshot (release #29, #79; ADR-018/020): `status
// --project` is one-shot even while the controller SSE stream stays open.
// The annotation pass replays stored events via readEventsOnce (ends on
// the server's `replay-complete` marker); a stream that ends before the
// marker, or a caller abort with no marker (production bound: 10 s),
// degrades to counts without fabricated annotations.
//
// These tests run the normal entry (runCli, same-process so the caller's
// AbortSignal can be fired immediately — no long wall-clock sleep) against
// a stub server; the held-open cases are also exercised through the real
// process entry in the marker-present test (child killed if it hangs).

interface StatusStubMime {
  home: string;
  port: number;
  seen: string[];
  close: () => Promise<void>;
}

function ambiguousFrame(id: number, taskId: string, token: number, kind = 'attempt-ambiguous'): string {
  return `id: ${id}\ndata: ${JSON.stringify({ id, kind, taskId, payload: { token } })}\n\n`;
}

async function statusStubServer(eventsHandler: (req: http.IncomingMessage, res: http.ServerResponse) => void): Promise<StatusStubMime> {
  const home = tempHome();
  const seen: string[] = [];
  const stub = http.createServer((req, res) => {
    seen.push(`${req.method} ${req.url}`);
    if (req.url === '/v1/version') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
      return;
    }
    if ((req.url ?? '').startsWith('/v1/tasks?project=demo')) {
      const url = new URL(req.url ?? '', 'http://loopback.invalid');
      const all = [
        { id: 't-amb', status: 'leased' },
        { id: 't-ok', status: 'running' },
        { id: 't-done', status: 'done' },
      ];
      const limit = Number(url.searchParams.get('limit') ?? '25');
      const offset = Number(url.searchParams.get('offset') ?? '0');
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ rows: all.slice(offset, offset + limit), total: all.length }));
      return;
    }
    if (req.url === '/v1/dashboard') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({}));
      return;
    }
    if (req.url === '/v1/events') {
      eventsHandler(req, res);
      return;
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
  });
  await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
  const addr = stub.address();
  assert.ok(addr && typeof addr === 'object');
  const port = addr.port;
  mkdirSync(join(home, 'config'), { recursive: true });
  writeFileSync(join(home, 'config', 'api-token'), 'stub-token\n');
  mkdirSync(join(home, 'data'), { recursive: true });
  writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port, pid: 0 }));
  return {
    home,
    port,
    seen,
    close: async () => {
      await new Promise<void>((r) => stub.close(() => r()));
    },
  };
}

function statusIo(env: Record<string, string>, signal?: AbortSignal): { io: CliIo; out: () => string; err: () => string } {
  let out = '';
  let err = '';
  const io: CliIo = {
    stdout: (t) => { out += t; },
    stderr: (t) => { err += t; },
    cwd: REPO_ROOT,
    env,
    prompt: async () => '',
    ...(signal !== undefined ? { signal } : {}),
  };
  return { io, out: () => out, err: () => err };
}

test('status --project exits at replay-complete with the stream held open: annotations preserved (text + --json, normal entry)', async () => {
  // t-amb: ambiguous, unresolved → annotated. t-ok: ambiguous then a later
  // attempt-interrupted → not annotated. t-done: ambiguous but not
  // leased/running → not annotated. The stream then holds open idle; the
  // old followEvents annotation pass hung here forever (exit 124 in the
  // d240be1c replay).
  const stub = await statusStubServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(ambiguousFrame(1, 't-amb', 7));
    res.write(ambiguousFrame(2, 't-ok', 3));
    res.write(ambiguousFrame(3, 't-ok', 3, 'attempt-interrupted'));
    res.write(ambiguousFrame(4, 't-done', 9));
    res.write(`event: replay-complete\ndata: ${JSON.stringify({ lastId: 4 })}\n\n`);
    // held open idle (live controller): never end the response
  });
  try {
    const human = await runCli(['status', '--project', 'demo'], { env: envFor(stub.home), timeoutMs: 10000 });
    assert.equal(human.code, 0, `${human.stdout} ${human.stderr}`);
    assert.match(human.stdout, /project demo: 3 task\(s\)/);
    assert.match(human.stdout, /blocked \(ambiguous attempt identity\): t-amb token 7/);
    assert.ok(!human.stdout.includes('t-ok'), `resolved task must not be annotated:\n${human.stdout}`);
    assert.ok(!human.stdout.includes('t-done'), `non-leased task must not be annotated:\n${human.stdout}`);

    const jsonRes = await runCli(['status', '--project', 'demo', '--json'], { env: envFor(stub.home), timeoutMs: 10000 });
    assert.equal(jsonRes.code, 0, `${jsonRes.stdout} ${jsonRes.stderr}`);
    const body = JSON.parse(jsonRes.stdout.trim()) as {
      project?: string;
      tasks?: { total: number; byStatus: Record<string, number> };
      blockedAmbiguous?: Array<{ taskId: string; token: number | null }>;
    };
    assert.equal(body.project, 'demo');
    assert.deepEqual(body.tasks, { total: 3, byStatus: { leased: 1, running: 1, done: 1 } });
    assert.deepEqual(body.blockedAmbiguous, [{ taskId: 't-amb', token: 7 }]);
    // Exactly one bounded replay: version + tasks + events + dashboard,
    // with no follow reconnect loop.
    assert.equal(stub.seen.filter((s) => s === 'GET /v1/events').length, 2, `expected one events read per invocation: ${stub.seen.join(', ')}`);
  } finally {
    await stub.close();
    rmSync(stub.home, { recursive: true, force: true });
  }
});

test('status --project degrades to counts when the replay ends before replay-complete (no fabricated annotations)', async () => {
  const stub = await statusStubServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(ambiguousFrame(1, 't-amb', 7));
    res.end(); // drops mid-replay: no marker ever arrives
  });
  try {
    const { io, out } = statusIo(envFor(stub.home));
    const res = await runCliInProcess(['status', '--project', 'demo', '--json'], io);
    assert.equal(res.code, 0, `${out()} `);
    const body = JSON.parse(out().trim()) as {
      tasks?: { total: number; byStatus: Record<string, number> };
      blockedAmbiguous?: Array<{ taskId: string; token: number | null }>;
    };
    assert.deepEqual(body.tasks, { total: 3, byStatus: { leased: 1, running: 1, done: 1 } });
    assert.deepEqual(body.blockedAmbiguous, [], 'partial replay must not fabricate annotations');
  } finally {
    await stub.close();
    rmSync(stub.home, { recursive: true, force: true });
  }
});

test('status --project degrades to counts on caller abort with no marker, without waiting out the bound (no-marker peer)', async () => {
  // The peer holds the stream open but never sends replay-complete. In
  // production the caller's own 10 s bound aborts the read; here the
  // in-process caller's AbortSignal is fired immediately on the first
  // replayed frame, proving the same abort path (readEventsOnce abort ⇒
  // non-completed ⇒ counts only) without a long wall-clock sleep.
  const stub = await statusStubServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    res.write(ambiguousFrame(1, 't-amb', 7));
    // held open, marker never sent
  });
  try {
    const caller = new AbortController();
    const { io, out } = statusIo(envFor(stub.home), caller.signal);
    const done = runCliInProcess(['status', '--project', 'demo', '--json'], io);
    // Fire abort as soon as the replay has begun (the stub has served the
    // events request) — deterministic, no sleep.
    const deadline = Date.now() + 5000;
    while (!stub.seen.includes('GET /v1/events') && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 10));
    }
    assert.ok(stub.seen.includes('GET /v1/events'), `stub never saw the events read: ${stub.seen.join(', ')}`);
    caller.abort();
    const res = await done;
    assert.equal(res.code, 0, out());
    const body = JSON.parse(out().trim()) as {
      tasks?: { total: number; byStatus: Record<string, number> };
      blockedAmbiguous?: Array<{ taskId: string; token: number | null }>;
    };
    assert.deepEqual(body.tasks, { total: 3, byStatus: { leased: 1, running: 1, done: 1 } });
    assert.deepEqual(body.blockedAmbiguous, [], 'aborted replay must not fabricate annotations');
  } finally {
    await stub.close();
    rmSync(stub.home, { recursive: true, force: true });
  }
});

test('task egm-review with no controller exits 4 and opens no store (scenario: EGM review subcommand with no controller is unreachable)', async () => {
  const home = tempHome();
  try {
    const res = await runCli(['task', 'egm-review', 't1'], { env: envFor(home) });
    assert.equal(res.code, 4, `${res.stdout} ${res.stderr}`);
    assert.match(res.stderr, /controller unreachable/);
    // No store was opened by the CLI: no data/db artifacts beyond config.
    assert.ok(!existsSync(join(home, 'data', 'devweft.db')), 'CLI must never open the store');
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('ORC-11: status names the no-runner blocker and its one fix (stub server)', async () => {
  const home = tempHome();
  try {
    const stub = http.createServer((req, res) => {
      res.writeHead(req.url === '/v1/version' || req.url?.startsWith('/v1/model-verdicts') ? 200 : 404, { 'content-type': 'application/json' });
      if (req.url === '/v1/version') res.end(JSON.stringify({ api: '1.0.0', devweft: '0.1.0' }));
      else if (req.url?.startsWith('/v1/model-verdicts')) res.end(JSON.stringify({ rows: [], total: 0 }));
      else res.end(JSON.stringify({ error: { code: 'not-found', message: 'not found' } }));
    });
    await new Promise<void>((r) => stub.listen(0, '127.0.0.1', () => r()));
    const addr = stub.address();
    assert.ok(addr && typeof addr === 'object');
    mkdirSync(join(home, 'config'), { recursive: true });
    writeFileSync(join(home, 'config', 'api-token'), 'stub-token\n');
    mkdirSync(join(home, 'data'), { recursive: true });
    writeFileSync(join(home, 'data', 'livedata.json'), JSON.stringify({ port: addr.port, pid: 0 }));
    try {
      const human = await runCli(['status'], { env: envFor(home) });
      assert.equal(human.code, 0, human.stderr);
      assert.match(human.stdout, /blocker: no runner configured .*devweft recipe apply omniroute-gateway --confirm-overlay/);
      const j = JSON.parse((await runCli(['status', '--json'], { env: envFor(home) })).stdout.trim()) as { runnerBlocker?: string };
      assert.match(j.runnerBlocker ?? '', /no runner configured/);
    } finally {
      await new Promise<void>((r) => stub.close(() => r()));
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
