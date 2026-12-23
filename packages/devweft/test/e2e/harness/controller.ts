// Isolated real controller for E2E tests: temp DEVWEFT_HOME, `serve --port 0`, always torn down.
// Never touches the installed data root. The bearer token is read from <config>/api-token and
// never printed. The stand-in agent follows cli/acceptance/task-lifecycle-e2e.test.ts (which keeps
// its helpers private, so the fixture is restated here).
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../../../src/platform/index.ts';
import { apiClient, type ApiClient } from './api.ts';

export const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../../..');
export const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');

// Commits its prompt in the task worktree and reports through the real MCP task_complete tool.
// A task id starting `busy` stays running.
const STAND_IN = `#!/bin/sh
if [ "$1" = "--version" ]; then echo "opencode v2.4.4"; exit 0; fi
if [ "$1" = "models" ]; then echo "local/opencode"; exit 0; fi
me=$(basename "$PWD")
case "$me" in busy*) sleep 120; exit 0;; esac
sleep 3
printf '%s\\n' "$*" > "prompt-$me.txt"
git add "prompt-$me.txt"
git -c user.email=t@example.invalid -c user.name=t commit -qm "stand-in done $me"
{ printf '%s\\n' '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"task_complete","arguments":{}}}'; sleep 2; } | $DEVWEFT_MCP_SERVER
exit 0
`;

export interface Controller {
  home: string;
  roots: ReturnType<typeof Platform.paths>;
  /** Environment for any child (CLI, TUI) that must talk to this controller. */
  env: NodeJS.ProcessEnv;
  port: number;
  base: string;
  api: ApiClient;
  cli(...args: string[]): { status: number; stdout: string; stderr: string };
  /** Stop and start `serve` again on the same home (port changes). */
  restart(): Promise<void>;
  stop(): Promise<void>;
}

export interface ControllerOptions {
  /** Put the stand-in `opencode` on PATH and allow it as a free local runner (tasks can execute). */
  standInAgent?: boolean;
  maxWorkers?: number;
}

export async function waitFor<T>(check: () => T | Promise<T>, label: string, timeoutMs = 30_000): Promise<NonNullable<T>> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const v = await check();
    if (v) return v as NonNullable<T>;
    if (Date.now() > deadline) throw new Error(`timed out after ${timeoutMs}ms waiting for ${label}`);
    await new Promise((r) => setTimeout(r, 100));
  }
}

function seedStandIn(home: string, configDir: string, maxWorkers: number): string {
  const bin = join(home, 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'opencode'), STAND_IN, 'utf8');
  chmodSync(join(bin, 'opencode'), 0o755);
  writeFileSync(join(configDir, 'config.json'), JSON.stringify({
    $schema: 'urn:devweft:schema:config:v1', allowedRunners: ['local/opencode'], catalogueRefresh: true, maxWorkers,
  }), 'utf8');
  const overlay = join(configDir, 'reviewed-overlay.json');
  writeFileSync(overlay, JSON.stringify({
    schema: 'urn:devweft:schema:reviewed-overlay:v1',
    entries: [{
      provider: 'local', model: 'opencode', access: 'local', cost: { input: 0, output: 0 }, limit: { context: 128000 },
      toolCall: true, trainsOnPrompts: false, reviewedBy: 'test', reviewedAt: '2026-12-10', evidence: 'Stand-in on PATH; no network.',
    }],
  }), 'utf8');
  chmodSync(overlay, 0o600);
  writeFileSync(join(configDir, 'catalogue-snapshot.json'), JSON.stringify({
    local: { models: { opencode: { cost: { input: 0, output: 0 }, limit: { context: 128000 }, tool_call: true } } },
  }), 'utf8');
  return bin;
}

export async function startController(opts: ControllerOptions = {}): Promise<Controller> {
  const home = mkdtempSync(join(tmpdir(), 'devweft-e2e-'));
  const roots = Platform.paths({ home, env: { DEVWEFT_HOME: home }, cwd: home });
  mkdirSync(roots.config, { recursive: true });
  const env: NodeJS.ProcessEnv = { ...process.env, DEVWEFT_HOME: home };
  delete env.TMUX;
  delete env.NO_COLOR;
  if (opts.standInAgent) env.PATH = `${seedStandIn(home, roots.config, opts.maxWorkers ?? 2)}:${env.PATH ?? '/usr/bin:/bin'}`;

  let output = '';
  let child: ReturnType<typeof spawn>;
  const live = join(roots.data, 'livedata.json');

  async function start(): Promise<{ port: number; token: string }> {
    rmSync(live, { force: true });
    child = spawn(process.execPath, [MAIN, 'serve', '--port', '0'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const collect = (c: Buffer): void => { output = (output + c.toString('utf8')).slice(-4000); };
    child.stdout?.on('data', collect);
    child.stderr?.on('data', collect);
    const port = await waitFor(() => {
      if (child.exitCode !== null) throw new Error(`serve exited ${child.exitCode}: ${output}`);
      if (!existsSync(live)) return 0;
      try { return (JSON.parse(readFileSync(live, 'utf8')) as { port?: number }).port ?? 0; } catch { return 0; }
    }, 'serve to publish livedata.json');
    return { port, token: readFileSync(join(roots.config, 'api-token'), 'utf8').trim() };
  }
  async function halt(): Promise<void> {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = new Promise<void>((r) => child.once('exit', () => r()));
    child.kill('SIGTERM');
    const t = setTimeout(() => child.kill('SIGKILL'), 5000);
    await exited;
    clearTimeout(t);
  }
  // Agent sessions live on a private tmux server named after the data root (sessions/host.ts).
  const sessionSocket = `devweft-${createHash('sha256').update(roots.data).digest('hex').slice(0, 10)}`;

  const controller: Controller = {
    home, roots, env, port: 0, base: '', api: undefined as unknown as ApiClient,
    cli(...args) {
      const r = spawnSync(process.execPath, [MAIN, ...args], { cwd: REPO_ROOT, env, encoding: 'utf8', timeout: 60_000 });
      return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
    },
    async restart() { await halt(); connect(await start()); },
    async stop() {
      await halt();
      spawnSync('tmux', ['-L', sessionSocket, 'kill-server'], { stdio: 'ignore' });
      rmSync(home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
  function connect(c: { port: number; token: string }): void {
    controller.port = c.port;
    controller.base = `http://127.0.0.1:${c.port}`;
    controller.api = apiClient(controller.base, c.token);
  }
  try {
    connect(await start());
  } catch (err) {
    await controller.stop().catch(() => {});
    throw err;
  }
  return controller;
}
