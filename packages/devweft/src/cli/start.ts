// `devweft start` (guided-onboarding-and-plain-ux; DW-001, DW-003, DW-021):
// one-command launcher. Reuses a healthy controller when one already listens
// on livedata.json, otherwise starts `devweft serve` and waits until
// `/v1/version` answers. Prints a fresh one-time Web UI URL (bootstrap route),
// opens the browser unless `--no-open`, or attaches the TUI with `--tui`.
// Never installs tools and never mutates global config.

import { spawn } from 'node:child_process';
import { isSea } from 'node:sea';
import { LoopbackClient, EXIT_OK, EXIT_USAGE, EXIT_FAILURE } from './client.ts';
import { sanitize } from './render.ts';
import type { DataRoots } from '../platform/index.ts';
import type { CliIo } from './index.ts';

export interface StartOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  signal?: AbortSignal | undefined;
}

type StartClient = Pick<LoopbackClient, 'request'>;

export interface StartDeps {
  connect(): Promise<{ ok: true; client: StartClient } | { ok: false; message: string }>;
  spawnServe(): Promise<void>;
  openUrl(url: string): void;
  sleep(ms: number): Promise<void>;
  /** Total wait after spawning serve (default 30000 ms; cold first-run seeding can take ~12 s). */
  waitMs?: number | undefined;
  /** ORC-11: apply the free OmniRoute gateway recipe (only on `--free-route`, the owner's confirmation). */
  applyFreeRoute?: (() => Promise<number>) | undefined;
}

const START_USAGE =
  'Usage: devweft start [--tui] [--no-open] [--project <id>] [--free-route]\n' +
  '  --free-route applies the free OmniRoute gateway recipe when no runner is configured.\n' +
  '  Reuse a healthy controller or start devweft serve, print a fresh Web UI URL,\n' +
  '  open it in the browser (unless --no-open), or attach the TUI (--tui).';

function sleepDefault(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function openUrlDefault(url: string): void {
  try {
    const child = process.platform === 'win32'
      ? spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' })
      : process.platform === 'darwin'
        ? spawn('open', [url], { detached: true, stdio: 'ignore' })
        : spawn('xdg-open', [url], { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {
    // No opener available: the URL was already printed.
  }
}

/** Arguments for re-launching this CLI as `serve`. A single executable is its own entry: argv[1] repeats the binary path, so passing it would run `devweft <binary> serve` (unknown command). */
export function serveSpawnArgs(sea: boolean, entry: string | undefined): string[] | null {
  if (sea) return ['serve'];
  return entry ? [entry, 'serve'] : null;
}

function spawnServeDefault(): Promise<void> {
  const args = serveSpawnArgs(isSea(), process.argv[1]);
  if (!args) return Promise.resolve();
  try {
    const child = spawn(process.execPath, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  } catch {
    // Spawn failure is reported by the wait loop (controller did not start).
  }
  return Promise.resolve();
}

function defaultDeps(options: StartOptions, io: CliIo): StartDeps {
  return {
    connect: async () => {
      const res = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
      if (!res.ok) return { ok: false, message: res.message };
      return { ok: true, client: res.value };
    },
    spawnServe: spawnServeDefault,
    openUrl: openUrlDefault,
    sleep: sleepDefault,
    applyFreeRoute: async () => {
      const { runRecipeCommand } = await import('./recipe.ts');
      return runRecipeCommand({ roots: options.roots, args: ['apply', 'omniroute-gateway', '--confirm-overlay'], json: false, host: options.host, port: options.port }, io);
    },
  };
}

export async function runStartCommand(
  options: StartOptions,
  io: CliIo,
  deps: StartDeps = defaultDeps(options, io),
): Promise<number> {
  let tui = false;
  let noOpen = false;
  let freeRoute = false;
  let project: string | undefined;
  for (let i = 0; i < options.args.length; i += 1) {
    const arg = options.args[i] as string;
    if (arg === '--tui') tui = true;
    else if (arg === '--no-open') noOpen = true;
    else if (arg === '--free-route') freeRoute = true;
    else if (arg === '--project') {
      const next = options.args[i + 1];
      if (next === undefined || next.startsWith('--')) {
        io.stderr(`devweft start: --project needs a value\n${START_USAGE}\n`);
        return EXIT_USAGE;
      }
      project = next;
      i += 1;
    } else {
      io.stderr(`devweft start: unknown option "${sanitize(arg)}"\n${START_USAGE}\n`);
      return EXIT_USAGE;
    }
  }

  let connected = await deps.connect();
  const reused = connected.ok;
  if (!connected.ok) {
    io.stdout('devweft start: no live controller — starting devweft serve…\n');
    await deps.spawnServe();
    const waitMs = deps.waitMs ?? 30_000;
    const deadline = Date.now() + waitMs;
    while (!connected.ok && Date.now() < deadline) {
      await deps.sleep(250);
      connected = await deps.connect();
    }
  }
  if (!connected.ok) {
    io.stderr(`devweft start: the controller did not start (${sanitize(connected.message)})\n`);
    return EXIT_FAILURE;
  }

  const res = await connected.client.request<{ url?: unknown }>('POST', '/v1/ui/bootstrap', {});
  if (!res.ok) {
    io.stderr(`devweft start: ${sanitize(res.message)}\n`);
    return res.exitCode ?? EXIT_FAILURE;
  }
  const url = typeof res.value?.url === 'string' ? res.value.url : '';
  if (url === '') {
    io.stderr('devweft start: the controller answered without a Web UI URL\n');
    return EXIT_FAILURE;
  }
  if (reused) io.stdout('devweft start: reusing the running controller.\n');
  // ORC-11: a fresh install has no runner, so nothing would ever run. Say so
  // and offer the one fix; apply it only on the owner's explicit --free-route.
  const verdicts = await connected.client.request<{ rows?: unknown }>('GET', '/v1/model-verdicts?limit=100').catch(() => null);
  if (verdicts?.ok === true && Array.isArray(verdicts.value?.rows) && verdicts.value.rows.length === 0) {
    if (freeRoute && deps.applyFreeRoute) {
      io.stdout('devweft start: no runner configured — applying the free OmniRoute gateway recipe (--free-route).\n');
      const applied = await deps.applyFreeRoute();
      if (applied !== EXIT_OK) io.stderr('devweft start: the free route recipe did not apply; see the message above.\n');
    } else {
      io.stdout('devweft start: no runner configured — tasks will wait and nothing runs. Fix: allow the built-in free router in Setup › Free models, or devweft start --free-route (applies devweft recipe apply omniroute-gateway --confirm-overlay).\n');
    }
  }
  if (options.json) io.stdout(`${JSON.stringify({ url, reused })}\n`);
  else io.stdout(`DevWeft is ready. Web UI URL (one-time login): ${url}\n`);

  if (tui) {
    const { runTuiCommand } = await import('./tui.ts');
    return runTuiCommand(
      {
        roots: options.roots,
        args: project === undefined ? [] : ['--project', project],
        json: options.json,
        host: options.host,
        port: options.port,
        signal: options.signal,
      },
      io,
    );
  }
  if (!noOpen) deps.openUrl(url);
  return EXIT_OK;
}
