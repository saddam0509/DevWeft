// `devweft session list|new|attach|send|kill|revive` (ADR-044, live-agent-sessions):
// a loopback client of the `/v1/sessions` routes; `attach` hands the terminal
// to `tmux attach` on DevWeft's private server (detach with Ctrl-b d).
import { spawn } from 'node:child_process';
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { createTmuxSessionHost, SESSION_ID_RE } from '../sessions/index.ts';
import { LoopbackClient, EXIT_FAILURE, EXIT_OK, EXIT_USAGE } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { jsonLine, sanitize } from './render.ts';
import type { CliIo } from './index.ts';

export interface SessionApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface SessionCommandOptions {
  roots: DataRoots;
  args: string[];
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  client?: SessionApiClient | undefined;
  /** Test seam: runs the attach argv; default spawns it with the terminal inherited. */
  runAttach?: (argv: string[]) => Promise<number>;
}

interface SessionJson {
  id: string; projectId: string; agentId: string; model: string | null; name: string; status: string;
  exitCode: number | null; branch: string | null; worktree: string | null; cwd: string;
}

export const SESSION_USAGE =
  'Usage: devweft session list|new|attach|send|kill|revive ... [--json]\n' +
  '  list [--project <id>]               live and finished agent sessions\n' +
  '  new --project <id> --agent <cli> [--model m] [--effort e] [--worktree <slug>] [--prompt "..."]\n' +
  '                                      start an interactive agent (claude-code, codex, cursor-agent, agy, opencode, gemini-cli, grok, shell)\n' +
  '  attach <id>                         take over the terminal (detach: Ctrl-b d)\n' +
  '  send <id> <text...> [--key <name>]  type into the session (Enter is sent after the text unless --no-enter)\n' +
  '  kill <id> | revive <id>             stop it, or continue its conversation\n' +
  'Sessions run unsandboxed (L0) in the project or its worktree.\n';

function defaultAttach(argv: string[]): Promise<number> {
  return new Promise((done) => {
    const env = { ...process.env };
    delete env.TMUX; // attaching from inside another tmux is allowed: it is a different server
    const child = spawn(argv[0] as string, argv.slice(1), { stdio: 'inherit', env });
    child.on('error', () => done(EXIT_FAILURE));
    child.on('exit', (code) => done(code ?? EXIT_FAILURE));
  });
}

export async function runSessionCommand(options: SessionCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' }, project: { type: 'string' }, agent: { type: 'string' }, model: { type: 'string' },
        effort: { type: 'string' }, worktree: { type: 'string' }, prompt: { type: 'string' }, name: { type: 'string' },
        key: { type: 'string', multiple: true }, 'no-enter': { type: 'boolean' }, help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${SESSION_USAGE}devweft session: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const v = parsed.values;
  const [sub, id, ...rest] = parsed.positionals;
  const json = options.json || v.json === true;
  if (v.help === true || sub === undefined) {
    (v.help === true ? io.stdout : io.stderr)(SESSION_USAGE);
    return v.help === true ? EXIT_OK : EXIT_USAGE;
  }
  const needsId = sub === 'attach' || sub === 'send' || sub === 'kill' || sub === 'revive';
  if (!['list', 'new', 'attach', 'send', 'kill', 'revive'].includes(sub) || (needsId && (id === undefined || !SESSION_ID_RE.test(id)))) {
    io.stderr(`${SESSION_USAGE}devweft session: expected a subcommand${needsId ? ' and a session id (dw-…)' : ''}\n`);
    return EXIT_USAGE;
  }
  if (sub === 'new' && (typeof v.project !== 'string' || typeof v.agent !== 'string')) {
    io.stderr(`${SESSION_USAGE}devweft session: new needs --project and --agent\n`);
    return EXIT_USAGE;
  }

  let client: SessionApiClient;
  if (options.client) client = options.client;
  else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft session: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }
  const fail = (r: { message: string; exitCode: number }): number => {
    io.stderr(`devweft session: ${sanitize(r.message)}\n`);
    return r.exitCode;
  };
  const line = (s: SessionJson): string =>
    `${s.id}  ${sanitize(s.agentId)}${s.model ? `/${sanitize(s.model)}` : ''}  ${s.status}${s.exitCode !== null ? `(${s.exitCode})` : ''}  ${sanitize(s.name)}  ${sanitize(s.branch ?? s.cwd)}  unsandboxed`;

  switch (sub) {
    case 'list': {
      const q = typeof v.project === 'string' ? `?project=${encodeURIComponent(v.project)}` : '';
      const r = await client.request<{ sessions: SessionJson[]; available: true | string }>('GET', `/v1/sessions${q}`);
      if (!r.ok) return fail(r);
      if (json) io.stdout(`${jsonLine(r.value)}\n`);
      else {
        if (r.value.available !== true) io.stdout(`${sanitize(String(r.value.available))}\n`);
        if (r.value.sessions.length === 0) io.stdout('no sessions (start one: devweft session new --project <id> --agent claude-code)\n');
        for (const s of r.value.sessions) io.stdout(`${line(s)}\n`);
      }
      return EXIT_OK;
    }
    case 'new': {
      const body: Record<string, unknown> = { projectId: v.project, agentId: v.agent };
      for (const k of ['model', 'effort', 'worktree', 'prompt', 'name'] as const) if (typeof v[k] === 'string') body[k] = v[k];
      const cols = process.stdout.columns; const rows = process.stdout.rows;
      if (typeof cols === 'number' && typeof rows === 'number') { body.cols = cols; body.rows = rows; }
      const r = await client.request<{ session: SessionJson }>('POST', '/v1/sessions', body);
      if (!r.ok) return fail(r);
      if (json) io.stdout(`${jsonLine(r.value.session)}\n`);
      else io.stdout(`${line(r.value.session)}\nattach: devweft session attach ${r.value.session.id}\n`);
      return EXIT_OK;
    }
    case 'attach': {
      const r = await client.request<{ session: SessionJson }>('GET', `/v1/sessions/${id}`);
      if (!r.ok) return fail(r);
      if (r.value.session.status === 'killed') {
        io.stderr(`devweft session: ${id} is killed; revive it first (devweft session revive ${id})\n`);
        return EXIT_FAILURE;
      }
      const argv = createTmuxSessionHost({ home: options.roots.data }).attachArgv(id as string);
      return (options.runAttach ?? defaultAttach)(argv);
    }
    case 'send': {
      const text = rest.join(' ');
      const keys = [...(Array.isArray(v.key) ? v.key : []), ...(text !== '' && v['no-enter'] !== true ? ['Enter'] : [])];
      const r = await client.request<{ ok: true }>('POST', `/v1/sessions/${id}/input`, { ...(text !== '' ? { text } : {}), keys });
      if (!r.ok) return fail(r);
      if (json) io.stdout(`${jsonLine({ ok: true })}\n`);
      return EXIT_OK;
    }
    default: {
      const r = await client.request<{ session: SessionJson }>('POST', `/v1/sessions/${id}/${sub}`, {});
      if (!r.ok) return fail(r);
      io.stdout(json ? `${jsonLine(r.value.session)}\n` : `${line(r.value.session)}\n`);
      return EXIT_OK;
    }
  }
}
