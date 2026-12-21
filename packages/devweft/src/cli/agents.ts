// `devweft agents` (R-U02b, ADR-017/018/021): a loopback client only.
// `agents list` reads the SAME `GET /v1/agents` records the hub/TUI render;
// `agents enable|disable <id>` POSTs the shared routes (the server's
// human gate decides; a refusal prints its detail verbatim). The store is
// never opened from here (ADR-018). No secret or key material ever prints.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, requestAllPages, showingLine } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the agents command needs (test seam). */
export interface AgentsApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One registered agent record as `GET /v1/agents` returns it (metadata only). */
export interface AgentListRecord {
  id: string;
  kind: string;
  displayName: string | null;
  command?: string[];
  sandboxLevel?: string;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AgentsCommandOptions {
  roots: DataRoots;
  /** Full `agents …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: AgentsApiClient | undefined;
}

export const AGENTS_USAGE =
  'Usage: devweft agents list|add|remove|enable|disable ... [--json]\n' +
  '  list                  registered agent records (the same rows the hub shows)\n' +
  '  add <id> [--name <n>] [--sandbox L0|L1|L2] -- <absolute-command> [args...]\n' +
  '                        register a custom agent CLI (same checks as the web form)\n' +
  '  remove <id>           delete an agent record\n' +
  '  enable|disable <id>   post the shared enable/disable route (local scope; enable needs a human principal)\n';

export async function runAgentsCommand(options: AgentsCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  // `add` takes the agent command after `--`; split it off first so that
  // the command's own flags are never read as devweft flags.
  const dashIndex = options.args.indexOf('--');
  const ownArgs = dashIndex === -1 ? options.args : options.args.slice(0, dashIndex);
  const commandArgs = dashIndex === -1 ? [] : options.args.slice(dashIndex + 1);
  try {
    parsed = parseArgs({
      args: ownArgs,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        name: { type: 'string' },
        sandbox: { type: 'string' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${AGENTS_USAGE}devweft agents: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const positionals = parsed.positionals;
  const [sub, id] = positionals;
  const isList = sub === 'list' && positionals.length === 1;
  const isStateChange = (sub === 'enable' || sub === 'disable') && id !== undefined && id !== '' && positionals.length === 2;
  const isAdd = sub === 'add' && id !== undefined && id !== '' && positionals.length === 2 && commandArgs.length > 0;
  const isRemove = sub === 'remove' && id !== undefined && id !== '' && positionals.length === 2;
  if (!isList && !isStateChange && !isAdd && !isRemove) {
    io.stderr(`${AGENTS_USAGE}devweft agents: expected "agents list", "agents add <id> -- <command>", "agents remove <id>" or "agents enable|disable <id>"\n`);
    return EXIT_USAGE;
  }

  let client: AgentsApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft agents: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (isList) {
    // R-U01b pagination contract: page through `{rows,total}` (100/page)
    // so a >25-row registry is never silently truncated at the default
    // first page. `--json` keeps this command's `{agents:[…]}` shape.
    const res = await requestAllPages<AgentListRecord>(client, (offset, limit) => `/v1/agents?limit=${limit}&offset=${offset}`);
    if (!res.ok) {
      io.stderr(`devweft agents: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const rows = res.value.rows;
    if (options.json) {
      io.stdout(`${jsonLine({ agents: rows })}\n`);
    } else if (rows.length === 0) {
      io.stdout('no registered agents (discovered agents seed on serve start; add your own: devweft agents add <id> -- <command>)\n');
    } else {
      for (const r of rows) {
        const state = r.enabled ? 'enabled' : 'disabled';
        const level = r.sandboxLevel !== undefined ? `  ${sanitize(r.sandboxLevel)}` : '';
        const name = r.displayName !== null && r.displayName !== '' ? `  ${sanitize(r.displayName)}` : '';
        const cmd = r.command !== undefined && r.command.length > 0 ? `  ${sanitize(r.command[0] as string)}` : '';
        io.stdout(`${sanitize(r.id)}  ${sanitize(r.kind)}  ${state}${level}${name}${cmd}\n`);
      }
      io.stdout(`${showingLine(rows.length, res.value.total)}\n`);
    }
    return EXIT_OK;
  }

  if (isAdd) {
    const addBody: Record<string, unknown> = {
      id,
      kind: 'custom-cli',
      command: commandArgs,
      sandboxLevel: typeof parsed.values.sandbox === 'string' ? parsed.values.sandbox : 'L1',
      ...(typeof parsed.values.name === 'string' ? { displayName: parsed.values.name } : {}),
    };
    const res = await client.request<{ agent: AgentListRecord }>('POST', '/v1/agents', addBody);
    if (!res.ok) {
      io.stderr(`devweft agents: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    const a = res.value.agent;
    if (options.json) io.stdout(`${jsonLine(a)}\n`);
    else {
      io.stdout(`registered ${sanitize(a.id)}  ${sanitize(a.kind)}  ${a.enabled ? 'enabled' : 'disabled'}\n`);
      io.stdout(`next: devweft agents enable ${sanitize(a.id)}\n`);
    }
    return EXIT_OK;
  }

  if (isRemove) {
    const res = await client.request<unknown>('DELETE', `/v1/agents/${encodeURIComponent(id as string)}`);
    if (!res.ok) {
      io.stderr(`devweft agents: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    if (options.json) io.stdout(`${jsonLine({ removed: id })}\n`);
    else io.stdout(`removed ${sanitize(id as string)}\n`);
    return EXIT_OK;
  }

  const action = sub === 'enable' ? 'enable' : 'disable';
  const res = await client.request<{ agent: AgentListRecord }>('POST', `/v1/agents/${encodeURIComponent(id as string)}/${action}`);
  if (!res.ok) {
    io.stderr(`devweft agents: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  const a = res.value.agent;
  if (options.json) {
    io.stdout(`${jsonLine(a)}\n`);
  } else {
    io.stdout(`${sanitize(a.id)} ${a.enabled ? 'enabled' : 'disabled'}\n`);
  }
  return EXIT_OK;
}
