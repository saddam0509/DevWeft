// `devweft plugin add|list|show|approve|reject|revoke` (ADR-034, ADR-024,
// ADR-020; DW-005, DW-012, DW-022; M7-02b): a loopback client only. The
// running controller (`devweft serve`) is the single store writer (ADR-017);
// this command sends requests through `LoopbackClient` and renders the
// replies — it never opens the store and never runs migrations. Reads use
// read scope; decisions are local-scope writes gated server-side by the
// human-principal check (ADR-018/024) — a remote, agent, or architect
// principal is refused before any write. `show` and `approve` print the
// approval description verbatim, including the full-network disclosure;
// approving a plugin that declares origins requires
// `--acknowledge-full-network`, otherwise this command exits non-zero with
// the disclosure text and no state change.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_FAILURE, EXIT_OK, EXIT_USAGE, pageQuery, parsePageArgs, requestAllPages, showingLine } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the plugin command needs (test seam). */
export interface PluginApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface PluginCommandOptions {
  roots: DataRoots;
  /** Full `plugin …` argv after the command word (subcommand first). */
  args: string[];
  json: boolean;
  /** Endpoint override for tests; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: PluginApiClient | undefined;
}

const PLUGIN_USAGE =
  'Usage: devweft plugin add|list|show|approve|reject|revoke … [options]\n' +
  '  add                        <plugin-dir>\n' +
  '  list                       [--status <status>] [--limit <1-100>] [--offset <n>]\n' +
  '  show                       --id <intake-id>\n' +
  '  approve                    --id <intake-id> [--acknowledge-full-network]\n' +
  '  reject                     --id <intake-id>\n' +
  '  revoke                     --id <intake-id>\n';

const SUBCOMMANDS = new Set(['add', 'list', 'show', 'approve', 'reject', 'revoke']);

interface PluginSummary {
  id: string;
  sourceName: string;
  status: string;
  licence: string | null;
  treeDigest: string | null;
  name?: string;
  port?: string;
  risk?: string;
  fullNetwork?: boolean;
  [key: string]: unknown;
}

interface PluginApproval {
  intakeId: string;
  name: string;
  port: string;
  status: string;
  treeDigest: string;
  approver?: string;
  [key: string]: unknown;
}

interface PluginRevocation {
  intakeId: string;
  name: string;
  digest: string;
  status: string;
  stopped: boolean;
  [key: string]: unknown;
}

function printSummary(io: CliIo, plugin: PluginSummary, json: boolean): void {
  if (json) {
    const row: Record<string, unknown> = { ...(plugin as unknown as Record<string, unknown>) };
    for (const key of Object.keys(row)) {
      if (row[key] === undefined) delete row[key];
    }
    io.stdout(`${jsonLine(row)}\n`);
    return;
  }
  const licence = plugin.licence === null || plugin.licence === undefined ? 'unknown' : String(plugin.licence);
  const name = plugin.name ?? plugin.sourceName;
  const port = plugin.port !== undefined ? `  port: ${sanitize(String(plugin.port))}` : '';
  io.stdout(`${sanitize(plugin.id)}  ${sanitize(name)}  status: ${sanitize(plugin.status)}${port}  licence: ${sanitize(licence)}\n`);
  if (plugin.risk) io.stdout(`  risk: ${sanitize(String(plugin.risk))}\n`);
  if (plugin.fullNetwork === true) io.stdout('  network: full network access (declared origins are not enforced)\n');
}

function fail(io: CliIo, sub: string, outcome: Extract<ClientOutcome<unknown>, { ok: false }>): number {
  io.stderr(`devweft plugin ${sub}: ${sanitize(outcome.message)}\n`);
  return outcome.exitCode;
}

export async function runPluginCommand(options: PluginCommandOptions, io: CliIo): Promise<number> {
  const sub = options.args[0] ?? '';
  const rest = options.args.slice(1);
  if (!SUBCOMMANDS.has(sub)) {
    io.stderr(PLUGIN_USAGE);
    return EXIT_USAGE;
  }

  let values: Record<string, string | boolean>;
  let positionals: string[];
  try {
    const parsed = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        id: { type: 'string' },
        status: { type: 'string' },
        limit: { type: 'string' },
        offset: { type: 'string' },
        'acknowledge-full-network': { type: 'boolean' },
        json: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
    values = parsed.values as Record<string, string | boolean>;
    positionals = parsed.positionals;
  } catch (err) {
    io.stderr(`devweft plugin ${sub}: ${err instanceof Error ? err.message : String(err)}\n\n${PLUGIN_USAGE}`);
    return EXIT_USAGE;
  }
  // `add` takes its one positional (<plugin-dir>); every other subcommand
  // takes none, as with `devweft skill`.
  if (sub !== 'add' && positionals.length > 0) {
    io.stderr(`devweft plugin ${sub}: unexpected argument "${sanitize(positionals[0] as string)}"\n\n${PLUGIN_USAGE}`);
    return EXIT_USAGE;
  }
  if (sub === 'add' && positionals.length !== 1) {
    io.stderr(`devweft plugin add: exactly one <plugin-dir> argument is required\n\n${PLUGIN_USAGE}`);
    return EXIT_USAGE;
  }

  const id = values.id as string | undefined;
  if (sub !== 'list' && sub !== 'add' && !id) {
    io.stderr(`devweft plugin ${sub}: --id <intake-id> is required\n\n${PLUGIN_USAGE}`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is the
  // standard unreachable outcome (exit 4) — never a store fallback.
  let client: PluginApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft plugin ${sub}: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  switch (sub) {
    case 'add': {
      // Resolve client-side so the controller gets an absolute path even
      // when the owner passes a relative folder; the server refuses empty
      // or relative paths as defence in depth.
      const sourceDir = resolve(positionals[0] as string);
      const res = await client.request<{ intakeId: string; name: string; port: string; risk: string; status: string; fullNetwork: boolean }>('POST', '/v1/plugins', { sourceDir });
      if (!res.ok) return fail(io, sub, res);
      if (options.json) {
        io.stdout(`${jsonLine({ intakeId: res.value.intakeId, name: res.value.name, port: res.value.port, risk: res.value.risk, status: res.value.status, fullNetwork: res.value.fullNetwork })}\n`);
      } else {
        io.stdout(`intake: ${sanitize(res.value.intakeId)}\n  plugin: ${sanitize(res.value.name)}  port: ${sanitize(res.value.port)}\n  risk: ${sanitize(res.value.risk)}\n  status: ${sanitize(res.value.status)}\n`);
        if (res.value.fullNetwork) io.stdout('  network: full network access (declared origins are not enforced)\n');
      }
      return EXIT_OK;
    }
    case 'list': {
      const status = values.status as string | undefined;
      const pageArgs = parsePageArgs(values);
      if ('error' in pageArgs) {
        io.stderr(`devweft plugin list: ${pageArgs.error}\n\n${PLUGIN_USAGE}`);
        return EXIT_USAGE;
      }
      const explicit = pageArgs.limit !== undefined || pageArgs.offset !== undefined;
      const pageFor = (offset: number, limit: number): string => {
        const qs = new URLSearchParams();
        if (status) qs.set('status', status);
        qs.set('limit', String(limit));
        qs.set('offset', String(offset));
        return `/v1/plugins?${qs.toString()}`;
      };
      const res = explicit
        ? await client.request<{ rows: PluginSummary[]; total: number }>(
            'GET',
            `/v1/plugins?${[status ? `status=${encodeURIComponent(status)}` : '', pageQuery(pageArgs).slice(1)].filter((s) => s !== '').join('&')}`,
          )
        : await requestAllPages<PluginSummary>(client, pageFor);
      if (!res.ok) return fail(io, sub, res);
      for (const plugin of res.value.rows ?? []) printSummary(io, plugin, options.json);
      // M8-04 (DW-012): an empty list is printed, never silence (human only).
      if (!options.json) {
        if ((res.value.rows ?? []).length === 0) io.stdout(explicit ? '(no plugins on this page)\n' : '(no plugins)\n');
        io.stdout(`${showingLine((res.value.rows ?? []).length, res.value.total)}\n`);
      }
      return EXIT_OK;
    }
    case 'show': {
      const res = await client.request<{ plugin: PluginSummary & { text?: string; findings?: unknown[] } }>('GET', `/v1/plugins/${encodeURIComponent(id as string)}`);
      if (!res.ok) return fail(io, sub, res);
      const plugin = res.value.plugin;
      if (options.json) {
        printSummary(io, plugin, true);
      } else if (typeof plugin.text === 'string' && plugin.text !== '') {
        // The approval description, verbatim (sanitised as data).
        io.stdout(`${sanitize(plugin.text)}\n`);
      } else {
        printSummary(io, plugin, false);
      }
      return EXIT_OK;
    }
    case 'approve': {
      // Show the declared capabilities first (ADR-034): the approval
      // description prints verbatim before anything is approved. A plugin
      // that declares origins gets full network access; without the
      // explicit acknowledgement flag this exits non-zero with that text
      // and no state change (no POST is sent).
      const detail = await client.request<{ plugin: PluginSummary & { text?: string; fullNetwork?: boolean } }>('GET', `/v1/plugins/${encodeURIComponent(id as string)}`);
      if (!detail.ok) return fail(io, sub, detail);
      const description = detail.value.plugin;
      const text = typeof description.text === 'string' ? description.text : '';
      if (!options.json && text !== '') {
        io.stdout(`${sanitize(text)}\n`);
      }
      if (description.fullNetwork === true && values['acknowledge-full-network'] !== true) {
        io.stderr(`devweft plugin approve: refused: this plugin declares network origins but DevWeft cannot restrict network to those origins — the plugin gets full network access. Re-run with --acknowledge-full-network to approve it.\n`);
        if (text !== '') io.stderr(`${sanitize(text)}\n`);
        return EXIT_FAILURE;
      }
      const res = await client.request<{ plugin: PluginApproval }>('POST', `/v1/plugins/${encodeURIComponent(id as string)}/commands`, {
        command: 'approve',
        acknowledgeFullNetwork: values['acknowledge-full-network'] === true,
      });
      if (!res.ok) return fail(io, sub, res);
      const approved = res.value.plugin;
      printSummary(io, {
        id: approved.intakeId,
        sourceName: approved.name,
        status: approved.status,
        licence: null,
        treeDigest: approved.treeDigest,
        name: approved.name,
        port: approved.port,
      }, options.json);
      return EXIT_OK;
    }
    case 'reject': {
      const res = await client.request<{ plugin: { intakeId: string; status: string; approved: boolean } }>('POST', `/v1/plugins/${encodeURIComponent(id as string)}/commands`, { command: 'reject' });
      if (!res.ok) return fail(io, sub, res);
      if (options.json) {
        io.stdout(`${jsonLine({ intakeId: res.value.plugin.intakeId, status: res.value.plugin.status, approved: res.value.plugin.approved })}\n`);
      } else {
        io.stdout(`${sanitize(res.value.plugin.intakeId)}  status: ${sanitize(res.value.plugin.status)}  approved: ${res.value.plugin.approved ? 'true' : 'false'}\n`);
      }
      return EXIT_OK;
    }
    case 'revoke': {
      const res = await client.request<{ revocation: PluginRevocation }>('POST', `/v1/plugins/${encodeURIComponent(id as string)}/commands`, { command: 'revoke' });
      if (!res.ok) return fail(io, sub, res);
      const revocation = res.value.revocation;
      if (options.json) {
        io.stdout(`${jsonLine({ intakeId: revocation.intakeId, name: revocation.name, digest: revocation.digest, status: revocation.status, stopped: revocation.stopped })}\n`);
      } else {
        io.stdout(`${sanitize(revocation.intakeId)}  ${sanitize(revocation.name)}  status: ${sanitize(revocation.status)}  digest: ${sanitize(revocation.digest)}  stopped: ${revocation.stopped ? 'true' : 'false'}\n`);
      }
      return EXIT_OK;
    }
    default:
      return EXIT_USAGE;
  }
}
