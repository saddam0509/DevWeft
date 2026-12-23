// `devweft tui` workspace wiring (tui-lazygit-redesign; ADR-020, ADR-044):
// binds the workspace to the loopback client, local path completion and repo
// detection, and runs the attach loop — Ink unmounts, `tmux attach` owns the
// terminal (mouse tracking off), then the workspace comes back with its state.
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve, sep } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import type { TuiMouseEvent } from '../tui/pure.ts';
import { colorDepthFromEnv, enableMouseMode, installMouseInputFilter } from '../tui/pure.ts';
import type { TuiApiClient } from './tui.ts';
import { readTaskLogLines } from './tui.ts';

export function expandHome(p: string, home = homedir()): string {
  return p === '~' ? home : p.startsWith('~/') ? join(home, p.slice(2)) : p;
}
export function resolveUserPath(p: string, home = homedir()): string {
  return resolve(expandHome(p.trim(), home));
}

/** Directory completions for a typed path; keeps the `~/` the person typed. Dot-folders only when asked for. */
export function completeDirs(prefix: string, home = homedir()): string[] {
  const typed = prefix === '' ? '~/' : prefix;
  const abs = expandHome(typed, home);
  const dir = typed.endsWith('/') ? abs : dirname(abs);
  const part = typed.endsWith('/') ? '' : basename(abs);
  let names: string[];
  try { names = readdirSync(dir); } catch { return []; }
  const shown = typed.endsWith('/') ? typed : typed.slice(0, typed.length - part.length);
  return names
    .filter((n) => n.startsWith(part) && (part.startsWith('.') || !n.startsWith('.')))
    .filter((n) => { try { return statSync(join(dir, n)).isDirectory(); } catch { return false; } })
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 50)
    .map((n) => `${shown}${n}/`);
}

/** Git repository check plus its current branch (TUI-44: register with the real branch). */
export function detectRepo(path: string): { ok: true; path: string; branch: string | null } | { ok: false; message: string } {
  if (!existsSync(path)) return { ok: false, message: `${path} does not exist — use n (new project) to create it` };
  try {
    const top = execFileSync('git', ['-C', path, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).trim();
    let branch: string | null = null;
    try { branch = execFileSync('git', ['-C', top, 'symbolic-ref', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000 }).trim() || null; } catch { /* detached HEAD */ }
    return { ok: true, path: top.split('/').join(sep), branch };
  } catch {
    return { ok: false, message: `${path} is not a git repository — pick a repo, or use n (new project) to create one` };
  }
}

/** ADR-044 private tmux server: `devweft-<sha256(data root)[0..10]>`, config in the data root (mirrors sessions/host.ts). */
export function tmuxAttachArgv(roots: DataRoots, sessionId: string): string[] {
  const socket = `devweft-${createHash('sha256').update(roots.data).digest('hex').slice(0, 10)}`;
  return ['tmux', '-L', socket, '-f', join(roots.data, 'tmux.conf'), 'attach-session', '-t', `=${sessionId}`];
}

export interface WorkspaceRunOptions {
  roots: DataRoots;
  client: TuiApiClient;
  project?: string | undefined;
  noColor: boolean;
  noMouse: boolean;
  signal: AbortSignal;
}

export async function runWorkspace(opts: WorkspaceRunOptions): Promise<void> {
  const ink = await import('../tui/index.ts');
  const req = (m: string, p: string, b?: unknown) => opts.client.request<unknown>(m, p, b);
  const wsClient = ink.createWorkspaceClient(req);
  const listeners = new Set<(e: TuiMouseEvent) => void>();
  let mouse = { active: false, disable: () => {} };
  let removeFilter = (): void => {};
  const mouseOn = (): void => {
    mouse = enableMouseMode({ stdout: process.stdout, enabled: !opts.noMouse });
    removeFilter = mouse.active ? installMouseInputFilter(process.stdin, (e) => { for (const l of listeners) l(e); }) : () => {};
  };
  const mouseOff = (): void => { removeFilter(); mouse.disable(); };
  const offOnExit = (): void => mouse.disable();
  process.once('exit', offOnExit);
  const depth = opts.noColor ? 'none' : colorDepthFromEnv(process.env);
  let state: import('../tui/index.ts').WsState | undefined;
  let learn = false;
  try {
    for (;;) {
      let attach: import('../tui/index.ts').WsSession | null = null;
      learn = false;
      mouseOn();
      const instance = ink.renderWorkspace({
        client: wsClient,
        home: homedir(),
        project: opts.project,
        depth,
        ascii: process.env.DEVWEFT_ASCII === '1',
        initialState: state,
        onLearn: (st) => { state = st; instance.unmount(); learn = true; },
        completePath: (p) => completeDirs(p),
        detectRepo,
        resolvePath: (p) => resolveUserPath(p),
        taskLog: async (id) => readTaskLogLines(opts.roots, id),
        mouse: mouse.active ? { subscribe: (cb) => { listeners.add(cb); return () => { listeners.delete(cb); }; } } : undefined,
        events: {
          follow: (h) => {
            const ac = new AbortController();
            const stop = (): void => ac.abort();
            opts.signal.addEventListener('abort', stop, { once: true });
            h.onStatus('connecting');
            void opts.client.followEvents({ lastId: 0, signal: ac.signal, roots: opts.roots, retryWindowMs: 15_000, onOpen: () => h.onStatus('connected'), onEvent: h.onEvent })
              .then((o) => { if (!ac.signal.aborted) h.onStatus(o.interrupted ? 'unreachable' : 'connecting'); });
            return () => { opts.signal.removeEventListener('abort', stop); stop(); };
          },
        },
        onAttach: (session, st) => { attach = session; state = st; instance.unmount(); },
      });
      await instance.waitUntilExit();
      mouseOff();
      if (learn) {
        // Learn lives in the classic view: run it as a child on the same terminal; quitting it returns here.
        const project = state?.scope ?? opts.project;
        const argv = [...process.execArgv, process.argv[1] ?? '', 'tui', '--classic', '--learn', ...(project ? ['--project', project] : []), ...(opts.noColor ? ['--no-color'] : []), ...(opts.noMouse ? ['--no-mouse'] : [])];
        spawnSync(process.execPath, argv, { stdio: 'inherit', env: process.env });
        continue;
      }
      if (attach === null) return;
      // Hand the terminal to tmux; detaching (Ctrl-b d) brings the workspace back.
      const argv = tmuxAttachArgv(opts.roots, (attach as { id: string }).id);
      const env = { ...process.env };
      delete env.TMUX; // a different (private) server, so nesting is fine
      process.stdout.write(`\x1b[2J\x1b[H(devweft) attaching to ${(attach as { name: string }).name} — detach with Ctrl-b d\n`);
      const r = spawnSync(argv[0] as string, argv.slice(1), { stdio: 'inherit', env });
      if (r.error) process.stderr.write(`devweft tui: attach failed: ${r.error.message}\n`);
    }
  } finally {
    mouseOff();
    process.removeListener('exit', offOnExit);
  }
}
