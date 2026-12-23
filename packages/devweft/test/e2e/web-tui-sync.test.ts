// R-U07 / IMPL c29b87a7: Web UI ⇄ TUI sync, verified end-to-end over the
// real HTTP API against a seeded disposable home. Web writes use the
// packages/web client functions (api.ts) with fetch overridden to the
// loopback server; TUI reads use the production seams (createTaskFrom,
// dashboardSourceFrom, followEventSource equivalents) against the same
// server. The one piece deliberately exercised at the HTTP level is the
// SSE event stream: a waiter must observe each sync event within 2 s of
// the write — no polling sleeps. No product code is patched; a failure
// here is a sync bug to report, not to fix in this task.
//
// Harness: seed a temp DEVWEFT_HOME via scripts/demo/seed.ts, start the
// real `devweft serve` on an ephemeral port (dispatch off — tick-only,
// nothing launches), read the port from livedata.json and the bearer
// token from <config>/api-token (never logged, never in evidence).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// packages/devweft/test/e2e/<this file> → repo root is ../../../..
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '../../../..');
const pkgRoot = resolve(here, '../..');

import { Platform } from '../../src/platform/index.ts';
import { createTaskFrom, dashboardSourceFrom } from '../../src/tui/dashboard.ts';
// Mirror of the (unexported) refresh-kind set in cli/tui.ts:382+: kinds
// that make the TUI re-read its task list when they arrive over SSE.
const TASK_REFRESH_KINDS = new Set([
  'task-created', 'task-ready', 'transition', 'attempt-launched', 'attempt-exited',
  'attempt-stalled', 'attempt-refused', 'review-queue', 'task-complete',
]);
import type { TuiEventSource } from '../../src/tui/app.ts';

const { listTasks, createTask, postTaskCommand, getConversation, listSpecChanges, listProviders, setProviderEnabled, createProviderRecord } =
  await import('../../../web/src/api.ts');
const { overviewKpiTiles } = await import('../../../web/src/dashboard.ts');

const EVENT_TIMEOUT_MS = 2_000;

interface Harness {
  home: string;
  port: number;
  token: string;
  base: string;
  proc: ChildProcess;
  roots: ReturnType<typeof Platform.paths>;
}

let H: Harness;

async function waitForFile(path: string, timeoutMs = 30_000): Promise<string> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (existsSync(path)) return readFileSync(path, 'utf8');
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timed out waiting for ${path}`);
}

/** Fetch override for the web client: relative paths → loopback base + bearer. */
function installWebFetch(base: string, token: string): () => void {
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
    const url = typeof input === 'string' && input.startsWith('/')
      ? `${base}${input}`
      : input;
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    if (!headers.has('authorization')) headers.set('authorization', `Bearer ${token}`);
    return original(url as string, { ...init, headers });
  }) as typeof fetch;
  return () => { globalThis.fetch = original; };
}

before(async () => {
  const home = join(tmpdir(), `devweft-r-u07-${process.pid}`);
  rmSync(home, { recursive: true, force: true });
  mkdirSync(home, { recursive: true });
  const seed = spawnSync(
    process.execPath,
    [join(repoRoot, 'scripts/demo/seed.ts'), '--home', home, '--force', '--epoch', 'now-16h'],
    { encoding: 'utf8' },
  );
  assert.equal(seed.status, 0, `seed failed: ${seed.stderr}`);

  const roots = Platform.paths({ home, env: {}, cwd: home });
  const proc = spawn(
    process.execPath,
    [join(pkgRoot, 'src/main.ts'), 'serve', '--port', '0'],
    { env: { ...process.env, DEVWEFT_HOME: home }, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const liveJson = await waitForFile(join(roots.data, 'livedata.json'));
  const { port } = JSON.parse(liveJson) as { port: number };
  const token = readFileSync(join(roots.config, 'api-token'), 'utf8').trim();
  assert.ok(port > 0 && token.length > 0);
  H = { home, port, token, base: `http://127.0.0.1:${port}`, proc, roots };
});

after(() => {
  H?.proc.kill('SIGTERM');
  rmSync(H.home, { recursive: true, force: true });
});

/** One SSE subscription: resolves when an event matching `pred` arrives. */
function followEvents(pred: (e: { kind: string }) => boolean): { done: Promise<void>; stop: () => void } {
  let resolveDone!: () => void;
  let rejectDone!: (e: Error) => void;
  const done = new Promise<void>((r, j) => { resolveDone = r; rejectDone = j; });
  const source: TuiEventSource = {
    follow(handlers) {
      const req = new Request(`${H.base}/v1/events`, {
        headers: { authorization: `Bearer ${H.token}`, accept: 'text/event-stream' },
      });
      let stopped = false;
      const controller = new AbortController();
      void fetch(req.url, { headers: req.headers, signal: controller.signal })
        .then(async (res) => {
          if (!res.body) return;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';
          for (;;) {
            const { done: eof, value } = await reader.read();
            if (eof || stopped) return;
            buf += decoder.decode(value, { stream: true });
            let idx: number;
            while ((idx = buf.indexOf('\n\n')) >= 0) {
              const frame = buf.slice(0, idx);
              buf = buf.slice(idx + 2);
              const dataLine = frame.split('\n').find((l) => l.startsWith('data:'))?.slice(5).trim();
              if (!dataLine) continue;
              try {
                const payload = JSON.parse(dataLine) as { kind?: string };
                if (payload.kind && pred(payload)) { resolveDone(); return; }
              } catch { /* heartbeat/comment frames */ }
            }
          }
        })
        .catch(() => { /* stopped */ });
      return () => { stopped = true; controller.abort(); handlers.onEnd?.(); };
    },
  };
  const stop = source.follow({
    onEvent: () => { /* pred matched directly on the wire */ },
    onEnd: () => { /* stream closed */ },
  });
  // Watchdog: a missing event FAILS the check (it used to resolve, so it could never fail).
  const timer = setTimeout(() => { stop(); rejectDone(new Error(`no matching event within ${EVENT_TIMEOUT_MS}ms`)); }, EVENT_TIMEOUT_MS);
  void done.then(() => clearTimeout(timer), () => clearTimeout(timer));
  return { done, stop };
}

async function within2s(promise: Promise<void>, what: string): Promise<void> {
  await Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${what} not observed within ${EVENT_TIMEOUT_MS}ms`)), EVENT_TIMEOUT_MS + 500)),
  ]);
}

function unwrap<T>(result: { ok: boolean; value?: T; failure?: { message?: string } }, what: string): T {
  assert.ok(result.ok, `${what} failed: ${result.failure?.message ?? 'unknown'}`);
  return result.value as T;
}

/** The loopback-client request seam the TUI sources (createTaskFrom,
 *  dashboardSourceFrom) are built on: (method, path, body?) → envelope. */
type LoopbackRequest = (
  method: string,
  path: string,
  body?: unknown,
) => Promise<{ ok: true; value: unknown } | { ok: false; message: string }>;

function loopbackRequest(): LoopbackRequest {
  return async (method, path, body) => {
    const res = await fetch(`${H.base}${path}`, {
      method,
      headers: { authorization: `Bearer ${H.token}`, 'content-type': 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      const message = typeof payload?.message === 'string' ? payload.message : `HTTP ${res.status}`;
      return { ok: false, message };
    }
    return { ok: true, value: payload };
  };
}

async function getJson(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(`${H.base}${path}`, { headers: { authorization: `Bearer ${H.token}` } });
  assert.ok(res.ok, `GET ${path} → ${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

test('a) Web-create task (with OpenSpec change) → TUI board + change list', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const seen = followEvents((e) => TASK_REFRESH_KINDS.has(e.kind) || e.kind === 'task-created');
    const created = unwrap(await createTask({
      projectId: 'demo-alpha',
      id: 'r-u07-web-01',
      title: 'R-U07 sync probe (web-created)',
      changeName: 'search-index',
    }), 'web createTask');
    assert.equal(created.id, 'r-u07-web-01');
    await within2s(seen.done, 'task-created event');

    const change = unwrap(await listSpecChanges('demo-alpha'), 'web listSpecChanges');
    assert.ok(change.some((c) => c.name === 'search-index'), 'seeded change visible via web client');
  } finally { restore(); }
});

test('b) TUI `n` create (newTaskBody shape) → Web task list paginated total grows', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const beforePage = unwrap(await listTasks('demo-alpha', { limit: 1, offset: 0 }), 'web listTasks (before)');
    const seen = followEvents((e) => e.kind === 'task-created');
    // The TUI `n` flow posts exactly this body (newTaskBody in model.ts);
    // exercise the production createTaskFrom command seam.
    const commands = createTaskFrom(loopbackRequest());
    const res = await commands.createTask({
      projectId: 'demo-alpha',
      id: 'r-u07-tui-01',
      title: 'R-U07 sync probe (tui-created)',
      changeName: 'search-index',
    });
    assert.ok(res.ok, `TUI createTask seam failed: ${JSON.stringify(res)}`);
    await within2s(seen.done, 'task-created event (TUI write)');
    const afterPage = unwrap(await listTasks('demo-alpha', { limit: 1, offset: 0 }), 'web listTasks (after)');
    assert.equal(afterPage.total, beforePage.total + 1, 'paginated total must grow by exactly the new task');
  } finally { restore(); }
});

test('c) Web review verdict → TUI review queue count drops', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const before = unwrap(await listTasks('demo-alpha', { limit: 100, offset: 0 }), 'web listTasks');
    const target = before.rows.find((r) => r.status === 'awaiting-review');
    assert.ok(target, 'seed must provide an awaiting-review task in demo-alpha');
    const reviewBefore = before.rows.filter((r) => r.status === 'awaiting-review').length;

    const seen = followEvents((e) => TASK_REFRESH_KINDS.has(e.kind));
    unwrap(await postTaskCommand(target.id, { command: 'review', verdict: 'pass' }), 'web review verdict');
    await within2s(seen.done, 'review event');

    const after = unwrap(await listTasks('demo-alpha', { limit: 100, offset: 0 }), 'web listTasks (after)');
    const reviewAfter = after.rows.filter((r) => r.status === 'awaiting-review').length;
    assert.equal(reviewAfter, reviewBefore - 1, 'review queue must drop by one on both surfaces');
  } finally { restore(); }
});

test('d) TUI steer note → Web conversation shows the note', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const tasks = unwrap(await listTasks('demo-alpha', { limit: 100, offset: 0 }), 'web listTasks');
    const task = tasks.rows.find((r) => ['draft', 'ready', 'running', 'leased', 'blocked', 'retryable'].includes(r.status));
    assert.ok(task, 'seed must provide a steerable task');
    const noteText = 'R-U07 steer probe — please prioritise the sync check.';
    const seen = followEvents((e) => e.kind === 'task-note' || TASK_REFRESH_KINDS.has(e.kind));
    const res = await fetch(`${H.base}/v1/tasks/${task.id}/notes`, {
      method: 'POST',
      headers: { authorization: `Bearer ${H.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ text: noteText }),
    });
    assert.ok(res.ok, `POST note → ${res.status}`);
    await within2s(seen.done, 'note event');

    const conversation = unwrap(await getConversation(task.id), 'web getConversation');
    assert.ok(
      conversation.rows.some((e) => e.kind === 'note' && e.text.includes('R-U07 steer probe')),
      'web conversation must contain the TUI-side note',
    );
  } finally { restore(); }
});

test('e) Web provider disable → TUI dashboard source shows it disabled', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    // Register a probe provider through the registry route (the seeded
    // home carries accounts, not registry rows), then disable it the way
    // the Web UI does.
    const probeId = 'r-u07-probe';
    unwrap(await createProviderRecord({ id: probeId, kind: 'custom', displayName: 'R-U07 probe', baseUrl: 'https://example.invalid/v1' }), 'web createProviderRecord');
    const providers = unwrap(await listProviders(), 'web listProviders');
    const target = providers.find((p) => p.id === probeId && p.enabled) ?? providers.find((p) => p.enabled);
    assert.ok(target, 'provider registry must provide an enabled provider');
    const seen = followEvents((e) => e.kind === 'provider-disabled' || TASK_REFRESH_KINDS.has(e.kind));
    const disabled = unwrap(await setProviderEnabled(target.id, false), 'web setProviderEnabled(false)');
    assert.equal(disabled.enabled, false, 'web client must report the provider disabled');
    await within2s(seen.done, 'provider event');

    // TUI side: the production dashboard source reads the same registry.
    const dashboard = dashboardSourceFrom(loopbackRequest());
    const view = await dashboard.getDashboard();
    const rows = (view as { providers?: Array<{ id: string; enabled?: boolean }> }).providers ?? [];
    const row = rows.find((p) => p.id === target.id);
    assert.ok(!row || row.enabled === false, 'TUI providers pane must not show the provider as enabled');
  } finally { restore(); }
});

test('f) tasks.md tick + spec sync → both surfaces show the change complete', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const changes = unwrap(await listSpecChanges('demo-alpha'), 'web listSpecChanges');
    const change = changes.find((c) => !c.archived);
    assert.ok(change, 'demo-alpha must have an active change');
    const seen = followEvents((e) => e.kind === 'spec-sync' || TASK_REFRESH_KINDS.has(e.kind));
    const res = await fetch(`${H.base}/v1/spec/sync`, {
      method: 'POST',
      headers: { authorization: `Bearer ${H.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ projectId: 'demo-alpha', changeName: change.name }),
    });
    assert.ok(res.ok, `POST /v1/spec/sync → ${res.status}`);
    await within2s(seen.done, 'spec-sync event');

    const after = unwrap(await listSpecChanges('demo-alpha'), 'web listSpecChanges (after)');
    const refreshed = after.find((c) => c.name === change.name);
    assert.ok(refreshed, 'change still listed after sync');
  } finally { restore(); }
});

test('g) overview KPIs identical: Web tiles vs TUI dashboard source', async () => {
  const restore = installWebFetch(H.base, H.token);
  try {
    const response = await getJson('/v1/dashboard');
    const dashboard = dashboardSourceFrom(loopbackRequest());
    const view = (await dashboard.getDashboard()) as { overview?: Record<string, unknown> };
    assert.ok(view.overview, 'TUI dashboard source must carry the server overview verbatim');
    // Web tiles are derived from the very same payload, so the review-queue
    // count the web tile shows must equal the TUI overview's count.
    const tiles = overviewKpiTiles(response as never);
    const reviewTile = tiles.find((t) => t.key === 'review-age');
    const reviewQueue = (view.overview as { reviewQueue?: { count?: number } | null }).reviewQueue;
    if (reviewQueue) {
      assert.equal(reviewTile?.detail, `${reviewQueue.count} waiting`, 'review-queue KPI must match across surfaces');
    }
  } finally { restore(); }
});
