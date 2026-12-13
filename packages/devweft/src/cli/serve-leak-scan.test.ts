// R-M04 (#115) correction: a task created through the serve/API path
// without an explicit baseRef must still pass the completion leak scan
// when its diff is clean — and be refused when the diff carries a fake
// secret. The resolved base commit is recorded at checkout creation
// (existing `base_ref` column), so ordinary completion never blocks on a
// null base ref. Tests use fake keys only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import type { Config } from '../config/index.ts';
import { createCheckoutProvider } from '../checkout/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import { createLogger } from '../log/index.ts';
import { createServeDispatcher, ServeHandler } from './serve.ts';
import type { ExecutionBackend, ExecutionHandle, StartInput } from '../execution/index.ts';
import type { Candidate } from '../models/index.ts';
import type { Principal } from '../api/index.ts';
import { createVaultService } from '../vault/index.ts';
import type { SecretStore } from '../vault/index.ts';

const linuxOnly = process.platform !== 'linux';
const FAKE_SECRET = 'sk-fakeServeLeakSecret...a9F2';

const gitEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: 'serve-leak-test',
  GIT_AUTHOR_EMAIL: 'serve-leak-test@example.invalid',
  GIT_COMMITTER_NAME: 'serve-leak-test',
  GIT_COMMITTER_EMAIL: 'serve-leak-test@example.invalid',
};

function realGit(cwd: string, ...args: string[]): string {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: gitEnv });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr ?? ''}`);
  return (r.stdout ?? '').trim();
}

function freeCandidate(): Candidate {
  return {
    provider: 'acme',
    model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

function memoryBacking(): SecretStore {
  const data = new Map<string, string>();
  return {
    kind: 'encrypted-file',
    detail: () => 'test memory backing',
    locked: () => false,
    put: (id, secret) => { data.set(id, secret); },
    get: (id) => data.get(id) ?? null,
    remove: (id) => { data.delete(id); },
  };
}

const HUMAN: Principal = { kind: 'cli', id: 'operator', scopes: ['read', 'approve', 'local'] };

interface FakeWorkHandle extends ExecutionHandle {
  /** Resolve once the test has driven completion and the worker exits. */
  finish(): void;
}

interface Fixture {
  dir: string;
  dataRoot: string;
  store: Store;
  handler: ServeHandler;
  dispatcher: ReturnType<typeof createServeDispatcher>;
  repo: string;
  baseSha: string;
  handles: FakeWorkHandle[];
}

function setup(): Fixture {
  const dir = mkdtempSync(join(tmpdir(), 'dw-serve-leak-'));
  const dataRoot = join(dir, 'data');
  mkdirSync(dataRoot, { recursive: true });
  const store = openStore(join(dir, 'store.db'));

  // Real repository with one commit on main.
  const repo = join(dir, 'repo');
  mkdirSync(repo, { recursive: true });
  realGit(repo, 'init', '-q', '-b', 'main');
  writeFileSync(join(repo, 'f.txt'), 'one\n');
  realGit(repo, 'add', '.');
  realGit(repo, 'commit', '-q', '-m', 'init');
  const baseSha = realGit(repo, 'rev-parse', 'HEAD');

  // The project is registered so the leak guard can resolve its repository.
  store.addProject({ id: 'p1', repositoryPath: repo, targetBranch: 'main' });

  const config: Config = loadConfig({ userFile: join(dir, 'config.json') });
  const vaultService = createVaultService({ store, secrets: memoryBacking() });
  vaultService.addKey({ provider: 'acme', label: 'test-key', secret: FAKE_SECRET });

  const handler = new ServeHandler(store, config, 'cli', dataRoot, join(dir, 'configroot'), {
    vaultService,
    deviceProbe: () => ({
      platform: 'linux', arch: 'x64', load1: 0, cpus: 4,
      freeRamMb: 1_000_000, totalRamMb: 1_000_000, freeDiskBytes: null,
      gpus: [], tools: [],
    }),
  }).withCandidates([freeCandidate()]);

  // Fake backend: the "worker" commits the prepared change into the
  // checkout and mirrors the real adapter's fenced markRunning. Its exit
  // and MCP completion report stay pending until the test drives them, so
  // the dispatcher's exit handler cannot move the task first — the test
  // calls completeTask itself (the scan under test) and then finishes.
  const handles: FakeWorkHandle[] = [];
  const backend: ExecutionBackend = {
    start(input: StartInput) {
      handler.controllerForDispatch().markRunning(input.taskId, input.lease.owner, input.lease.token);
      let resolveExit: ((v: { code: number | null; signal: string | null; reason: 'completed'; level: 'L0' }) => void) | undefined;
      const exit = new Promise<{ code: number | null; signal: string | null; reason: 'completed'; level: 'L0' }>((r) => { resolveExit = r; });
      let resolveReported: ((v: boolean) => void) | undefined;
      const taskComplete = new Promise<boolean>((r) => { resolveReported = r; });
      const handle: FakeWorkHandle = {
        pid: 4242,
        level: 'L0',
        label: `fake/${input.taskId}`,
        taskId: input.taskId,
        attempt: handler.controllerForDispatch().getTask(input.taskId)?.attempt ?? 1,
        exit,
        onOutput() { /* drained */ },
        taskComplete,
        checkpoints: Promise.resolve(0),
        finish() {
          resolveReported?.(true);
          resolveExit?.({ code: 0, signal: null, reason: 'completed', level: 'L0' });
        },
      };
      handles.push(handle);
      // Commit the worker change the test prepared, if any. The test
      // writes `commit-<taskId>.txt` before dispatch; the fake worker
      // stages it so the branch diff carries the change.
      try {
        const markerPath = join(dir, `commit-${input.taskId}.txt`);
        const content = readFileSync(markerPath, 'utf8');
        writeFileSync(join(input.checkout.path, 'work.txt'), content);
        realGit(input.checkout.path, 'add', '.');
        realGit(input.checkout.path, 'commit', '-q', '-m', 'worker change');
      } catch {
        // No prepared change: the branch is clean as-is.
      }
      return Promise.resolve(handle);
    },
    stop(handle) {
      const h = handles.find((x) => x === handle);
      void h;
      return Promise.resolve();
    },
    versionCheck() {
      return Promise.resolve({ definitionId: 'opencode', foundVersion: '2.4.4', inRange: true, available: true, detail: '' });
    },
    definitions() {
      return [{
        id: 'opencode', command: 'opencode',
        buildArgs: ({ model, title, prompt }) => ['run', '--model', model, '--title', title, prompt],
        versionArgs: ['--version'], versionOutput: (o) => (/(\d+\.\d+\.\d+)/.exec(o)?.[1] ?? null),
        testedRange: '>=2.4.0 <2.5.0',
      }];
    },
  };

  const logger = createLogger({
    filePath: join(dir, 'logs', 'controller.jsonl'),
    tasksRoot: join(dir, 'logs', 'tasks'),
  });
  const dispatcher = createServeDispatcher({
    store,
    controller: handler.controllerForDispatch(),
    logger,
    checkoutsRoot: join(dataRoot, 'checkouts'),
    runtimeRoot: join(dataRoot, 'runtime'),
    candidates: [freeCandidate()],
    repositories: { p1: repo },
    checkoutProvider: createCheckoutProvider(),
    backend,
    sandbox: createSandboxBackend(),
    parentEnv: {},
  });
  return { dir, dataRoot, store, handler, dispatcher, repo, baseSha, handles };
}

async function teardown(f: Fixture): Promise<void> {
  await f.dispatcher.shutdown().catch(() => {});
  f.store.close();
  rmSync(f.dir, { recursive: true, force: true });
}

test('task created without an explicit base ref completes when the diff is clean (scenario: Task created without an explicit base ref completes when the diff is clean)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const f = setup();
  try {
    // Real creation path: POST /v1/tasks with no baseRef field.
    const created = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/tasks',
      principal: HUMAN,
      scopes: HUMAN.scopes,
      body: { id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    assert.equal(f.store.getTask('t1')?.baseRef ?? null, null, 'creation leaves baseRef null');

    f.handler.controllerForDispatch().tick();
    const lease = f.store.currentLease('t1');
    assert.ok(lease, 'task leased');

    // Prepare a clean worker change, then dispatch (checkout creation
    // records the resolved base SHA on the task row). dispatchLeased
    // awaits the worker exit, so drive it in the background and finish
    // the fake worker after completion.
    writeFileSync(join(f.dir, 'commit-t1.txt'), 'clean worker work\n');
    const pending = f.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    // The resolved base was recorded at checkout creation.
    assert.equal(f.store.getTask('t1')?.baseRef, f.baseSha, 'resolved base SHA recorded at checkout creation');

    // Completion through the handler's controller runs the leak guard:
    // recorded base SHA diff is clean, so completion proceeds.
    const row = f.handler.controllerForDispatch().completeTask('t1', lease.owner, lease.token);
    assert.equal(row.status, 'awaiting-review');
    assert.ok(f.store.latestReviewForTask('t1'), 'review queued');
    assert.equal(
      f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused').length,
      0,
      'no refusal on a clean diff',
    );
    f.handles.find((h) => h.taskId === 't1')?.finish();
    await pending.catch(() => {});
  } finally {
    await teardown(f);
  }
});

test('task created without an explicit base ref with a fake secret in the diff is refused (scenario: Fake secret in the diff refuses completion)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const f = setup();
  try {
    const created = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/tasks',
      principal: HUMAN,
      scopes: HUMAN.scopes,
      body: { id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));

    f.handler.controllerForDispatch().tick();
    const lease = f.store.currentLease('t1');
    assert.ok(lease, 'task leased');

    writeFileSync(join(f.dir, 'commit-t1.txt'), `const key = "${FAKE_SECRET}";\n`);
    const pending = f.dispatcher.dispatchLeased();
    pending.catch(() => {});
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    assert.equal(f.store.getTask('t1')?.baseRef, f.baseSha, 'resolved base SHA recorded');

    assert.throws(
      () => f.handler.controllerForDispatch().completeTask('t1', lease.owner, lease.token),
      (err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        assert.match(message, /secret-detected/);
        assert.ok(!message.includes(FAKE_SECRET), 'refusal must never contain the secret');
        return true;
      },
    );
    assert.equal(f.store.getTask('t1')?.status, 'running');
    assert.equal(f.store.latestReviewForTask('t1'), null);
    const refused = f.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.equal(refused.length, 1);
    const payload = refused[0]?.payload as Record<string, unknown>;
    assert.equal(payload.reason, 'secret-detected');
    assert.ok(!JSON.stringify(payload).includes(FAKE_SECRET), 'event payload must never contain the secret');
    f.handles.find((h) => h.taskId === 't1')?.finish();
    await pending.catch(() => {});
  } finally {
    await teardown(f);
  }
});

test('legacy task with no recorded base SHA completes via the merge-base fallback (scenario: Legacy task uses the merge-base fallback)', { skip: linuxOnly, timeout: 60000 }, async () => {
  const f = setup();
  try {
    const created = await f.handler.handleCommand({
      method: 'POST',
      path: '/v1/tasks',
      principal: HUMAN,
      scopes: HUMAN.scopes,
      body: { id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));

    f.handler.controllerForDispatch().tick();
    const lease = f.store.currentLease('t1');
    assert.ok(lease, 'task leased');

    // Create the checkout directly with the real provider — bypassing the
    // dispatcher's recording — so the task row keeps baseRef null, exactly
    // like a row created before recording existed. The handler's checkout
    // root is <dataRoot>/checkouts, which the provider writes to.
    const provider = createCheckoutProvider();
    const slug = 't1';
    const checkout = await provider.create({
      repositoryPath: f.repo,
      checkoutsRoot: join(f.dataRoot, 'checkouts'),
      projectId: 'p1',
      taskId: 't1',
      slug,
    });
    assert.equal(checkout.baseSha, f.baseSha, 'provider resolved the base');
    assert.equal(f.store.getTask('t1')?.baseRef ?? null, null, 'legacy row: nothing recorded');

    // Clean worker work on the task branch.
    writeFileSync(join(checkout.path, 'work.txt'), 'legacy clean work\n');
    realGit(checkout.path, 'add', '.');
    realGit(checkout.path, 'commit', '-q', '-m', 'worker change');

    const controller = f.handler.controllerForDispatch();
    controller.markRunning('t1', lease.owner, lease.token);
    const row = controller.completeTask('t1', lease.owner, lease.token);
    assert.equal(row.status, 'awaiting-review', 'merge-base fallback scans the real range and passes clean');
    assert.ok(f.store.latestReviewForTask('t1'), 'review queued');
  } finally {
    await teardown(f);
  }
});
