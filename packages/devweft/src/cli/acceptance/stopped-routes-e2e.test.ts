import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../platform/index.ts';

// Stopped routes E2E (F04, F09) with a STAND-IN agent (not a real agent CLI):
// the REAL `devweft serve` runs on a temp home. Limit pauses are recorded with
// `account pause`; everything is proven from controller events and CLI --json.
// Linux only; skipped when git is missing. Loopback only; no provider calls.

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');
const skip = process.platform !== 'linux' || spawnSync('git', ['--version']).error !== undefined;

const PRIMARY = 'anthropic/claude-sonnet-4-5';
const BACKUP = 'openai/gpt-5.5';
const FREE = 'omniroute/coding-free-fallback';
const PAID = 'paid/model';

const standIn = (models: string[]): string => `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then
${models.map((m) => `  echo "${m}"`).join('\n')}
  exit 0
fi
git -c user.email=t@example.invalid -c user.name=t commit --allow-empty -qm "stand-in done"
(echo '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"task_complete","arguments":{}}}'; sleep 2) | $DEVWEFT_MCP_SERVER
exit 0
`;

interface Ev { id: number; taskId: string | null; kind: string; payload?: { owner?: string; reasons?: string[]; candidateCount?: number; classification?: string } }

/** A running serve with one project; `runners` are all listed, `accounts` are signed in. */
async function setup(t: TestContext, runners: string[], accounts: Record<string, string>) {
  const home = mkdtempSync(join(tmpdir(), 'devweft-stopped-routes-'));
  const bin = join(home, 'bin');
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'opencode'), standIn(runners), 'utf8');
  chmodSync(join(bin, 'opencode'), 0o755);
  writeFileSync(join(roots.config, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: runners, catalogueRefresh: true, maxWorkers: 2,
  }), 'utf8');
  // PAID is a reachable api-key route with a stated price; the others are free local stand-ins.
  const models = runners.map((key) => ({
    provider: key.split('/')[0]!, model: key.split('/')[1]!,
    access: key === PAID ? 'api-key' : 'local',
    cost: key === PAID ? { input: 3, output: 15 } : { input: 0, output: 0 },
  }));
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  writeFileSync(overlayPath, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: models.map((m) => ({
      ...m, limit: { context: 128000 }, toolCall: true, trainsOnPrompts: false,
      reviewedBy: 'test', reviewedAt: '2026-12-10', evidence: 'Stand-in on PATH; no network.',
    })),
  }), 'utf8');
  chmodSync(overlayPath, 0o600);
  writeFileSync(join(roots.config, 'catalogue-snapshot.json'), JSON.stringify(Object.fromEntries(models.map((m) => [
    m.provider, { models: { [m.model]: { cost: m.cost, limit: { context: 128000 }, tool_call: true } } },
  ]))), 'utf8');
  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home, PATH: `${bin}:${process.env.PATH ?? '/usr/bin:/bin'}` };

  let child: ChildProcess | undefined;
  let serveOut = '';
  t.after(async () => {
    const c = child;
    if (c && c.exitCode === null && c.signalCode === null) {
      await new Promise<void>((done) => {
        const timer = setTimeout(() => c.kill('SIGKILL'), 15000);
        c.once('exit', () => { clearTimeout(timer); done(); });
        c.kill('SIGTERM');
      });
    }
    rmSync(home, { recursive: true, force: true });
  });

  const cli = (...args: string[]): string => {
    const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 30000 });
    assert.equal(r.status, 0, `devweft ${args.join(' ')} failed: ${r.stdout}\n${r.stderr}`);
    return r.stdout;
  };
  const jsonLines = <T>(out: string): T[] => out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l) as T);
  const events = (): Ev[] => jsonLines<Ev>(cli('logs', '--events', '--json'));
  const statuses = (): Record<string, string> => Object.fromEntries(
    jsonLines<{ id: string; status: string }>(cli('task', 'list', '--project', 'alpha', '--json')).map((x) => [x.id, x.status]));
  const waitFor = async (check: () => boolean, label: string, timeoutMs = 90000): Promise<void> => {
    const deadline = Date.now() + timeoutMs;
    while (!check()) {
      if (Date.now() > deadline) {
        assert.fail(`${label} not satisfied within ${timeoutMs}ms; statuses ${JSON.stringify(statuses())}; events ${JSON.stringify(events().slice(-15))}; serve ${serveOut.slice(-1500)}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const live = join(roots.data, 'livedata.json');
  child = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  child.stderr?.on('data', (c: Buffer) => { serveOut += c.toString('utf8'); });
  await waitFor(() => existsSync(live) && JSON.parse(readFileSync(live, 'utf8')).port > 0, 'serve published livedata.json', 60000);
  cli('project', 'add', 'alpha', join(home, 'repo'), '--create');
  for (const [id, provider] of Object.entries(accounts)) {
    cli('account', 'add', '--id', id, '--provider', provider);
    cli('account', 'sign-in', '--id', id);
  }
  cli('catalogue', 'refresh');

  const pause = (id: string, ms: number): void => {
    cli('account', 'pause', '--id', id, '--until', String(Date.now() + ms), '--source', 'official-store');
  };
  const plan = (id: string): void => {
    cli('task', 'plan', '--project', 'alpha', '--id', id, '--objective', 'Do the thing', '--acceptance', 'It works', '--change', 'r-v09b-stopped-routes-e2e');
  };
  return { cli, events, statuses, waitFor, pause, plan };
}

const launches = (events: Ev[]): Ev[] => events.filter((e) => e.kind === 'attempt-launched');

test('F04: every architect candidate limit-paused, ready tasks still finish and queue for review', { skip, timeout: 240000 }, async (t) => {
  const h = await setup(t, [PRIMARY, BACKUP, FREE], { 'arch-1': 'anthropic', 'arch-2': 'openai', 'worker-1': 'omniroute' });
  h.pause('arch-1', 600000);
  h.pause('arch-2', 600000);
  h.plan('t1');
  h.plan('t2');
  await h.waitFor(() => ['t1', 't2'].every((id) => h.statuses()[id] === 'awaiting-review'), 'both tasks awaiting review');

  const launched = launches(h.events());
  assert.deepEqual(launched.map((e) => e.taskId).sort(), ['t1', 't2'], 'each task launched exactly once');
  for (const e of launched) assert.ok(e.payload?.owner?.startsWith(`${FREE}/`), `launched on the worker route, got ${e.payload?.owner}`);

  const { plan } = JSON.parse(h.cli('architect', 'status', '--json')) as {
    plan: { activeArchitect: unknown; note: string; statuses: Array<{ tierId: string; role: string; reason: string; pausedUntil: number | null }> };
  };
  assert.equal(plan.activeArchitect, null, 'no architect is active');
  const architects = plan.statuses.filter((s) => s.role.startsWith('architect-'));
  assert.deepEqual(architects.map((s) => [s.tierId, s.reason]), [['claude-code', 'limit-paused'], ['codex', 'limit-paused']]);
  for (const s of architects) assert.ok((s.pausedUntil ?? 0) > Date.now(), `${s.tierId} names its reset`);
  assert.match(plan.note, /No architect is available: claude-code is limit-paused until \d{4}-/);
});

test('F09: free route limit-paused, ready task waits and the paid route is never used', { skip, timeout: 240000 }, async (t) => {
  const h = await setup(t, [FREE, PAID], { 'free-1': 'omniroute', 'paid-1': 'paid' });
  h.pause('free-1', 600000);
  h.plan('t1');
  // The first tick that sees the ready task either leases it or records why not.
  await h.waitFor(() => h.events().some((e) => e.taskId === 't1' && (e.kind === 'no-eligible-candidate' || e.kind === 'attempt-launched')), 'scheduler decided on t1');
  await h.waitFor(() => h.events().some((e) => e.kind === 'queue-reconciled' && e.payload?.classification === 'quota'), 'queue reports a quota wait', 30000);

  const waiting = h.events();
  assert.equal(launches(waiting).length, 0, 'zero launches, so zero paid calls');
  assert.equal(h.statuses()['t1'], 'ready');
  const why = waiting.find((e) => e.taskId === 't1' && e.kind === 'no-eligible-candidate');
  assert.deepEqual(why?.payload?.reasons, ['limit-paused']);
  assert.equal(why?.payload?.candidateCount, 2, 'the paid route was a candidate and was still not used');

  // Positive control: once the pause ends the same task runs, on the free route only.
  h.pause('free-1', 1000);
  await h.waitFor(() => h.statuses()['t1'] === 'awaiting-review', 't1 runs after the reset');
  const launched = launches(h.events());
  assert.equal(launched.length, 1);
  assert.equal(launched[0]?.payload?.owner, `${FREE}/free-1`);
});
