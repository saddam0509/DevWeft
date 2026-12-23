// `devweft setup` (M9-03, ADR-041 decision 5; ADR-017/018; DW-005): a
// loopback client only. `setup detect` reads the controller's cached
// discovery report (`GET /v1/setup/discovery`), `--refresh` rescans
// (`POST /v1/setup/discovery/refresh`). The store is never opened from
// here, so with no controller running it fails with the standard
// "controller unreachable" outcome. The report is rendered as data
// (ADR-020): environment key NAMES only, never values.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient, requestAllPages } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the setup command needs (test seam). */
export interface SetupApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One detected agent plugin in the discovery report (ADR-042). */
export interface DiscoveryPluginBody {
  id: string;
  installed: boolean | null;
  enabled: boolean | null;
  version: string | null;
}

/** The `GET /v1/setup/discovery` response body (contract shape). */
export interface DiscoveryReportBody {
  scannedAt: string;
  agents: Array<{
    id: string;
    name: string;
    installed: boolean;
    path: string | null;
    version: string | null;
    signedIn: boolean | null;
    models: string[];
    plugins?: DiscoveryPluginBody[];
  }>;
  gateways: Array<{ id: string; name: string; url: string | null; reachable: boolean; authRequired?: boolean | undefined; models: string[] }>;
  localServers: Array<{ id: string; url: string | null; reachable: boolean; authRequired?: boolean | undefined; models: Array<{ id: string; sizeGb: number | null }> }>;
  envKeys: Array<{ variable: string; provider: string }>;
  device: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number };
}

/** The `GET /v1/setup/plugins` response body (contract shape, ADR-042). */
export interface AgentPluginOfferBody {
  id: string;
  name: string;
  licence: string;
  summary: string;
  changes: string[];
  agents: Array<{ agent: string; installed: boolean | null; installable: boolean; reason: string | null }>;
}

export interface AgentPluginsBody {
  rows: AgentPluginOfferBody[];
  total: number;
}

/** The `POST /v1/setup/plugins/:id/install` response body (contract shape). */
export interface AgentPluginInstallBody {
  ok: boolean;
  detail: string;
  commands: string[][];
}

export interface SetupCommandOptions {
  roots: DataRoots;
  /** Full `setup …` argv after the command word. */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: SetupApiClient | undefined;
}

export const SETUP_USAGE =
  'Usage: devweft setup detect [--refresh] [--json] | accounts [--yes] | plugins [--json] | plugins install <id> --agent <agent> [--yes]\n' +
  '  Show locally discovered agents, loopback gateways/local servers, environment key names and the device summary;\n' +
  '  list agent plugins (TokenEconomizer, EGM) with per-agent install state, or install one after confirmation.\n';

function printPluginOffers(io: CliIo, body: AgentPluginsBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  io.stdout('devweft setup plugins\n\n');
  for (const offer of body.rows) {
    io.stdout(`${sanitize(offer.id)}  ${sanitize(offer.name)} (${sanitize(offer.licence)})\n`);
    io.stdout(`  ${sanitize(offer.summary)}\n`);
    for (const change of offer.changes) io.stdout(`  - ${sanitize(change)}\n`);
    for (const row of offer.agents) {
      const state = row.installed === true
        ? 'installed'
        : row.installed === false
          ? 'not installed'
          : 'state unknown';
      const installable = row.installable ? 'installable' : `not installable${row.reason ? ` — ${sanitize(row.reason)}` : ''}`;
      io.stdout(`  ${sanitize(row.agent)}: ${state} · ${installable}\n`);
    }
    io.stdout('\n');
  }
  io.stdout('Install with: devweft setup plugins install <id> --agent <agent>\n');
}

function printInstallResult(io: CliIo, result: AgentPluginInstallBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(result)}\n`);
    return;
  }
  io.stdout(`${sanitize(result.detail)}\n`);
  if (result.commands.length > 0) {
    io.stdout('Commands run:\n');
    for (const argv of result.commands) io.stdout(`  ${argv.map((a) => sanitize(a)).join(' ')}\n`);
  }
}

function printReport(io: CliIo, report: DiscoveryReportBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(report)}\n`);
    return;
  }
  io.stdout('devweft setup detect\n\n');
  io.stdout(`Scanned: ${sanitize(report.scannedAt)}\n\n`);
  io.stdout('Agents:\n');
  for (const agent of report.agents) {
    const bits: string[] = [];
    bits.push(sanitize(agent.id));
    if (agent.installed) {
      bits.push('installed');
      if (agent.version) bits.push(sanitize(agent.version));
      if (agent.path) bits.push(`(${sanitize(agent.path)})`);
      bits.push(agent.signedIn === true ? 'signed in' : agent.signedIn === false ? 'signed out' : 'sign-in unknown');
      if (agent.models.length > 0) {
        // CORRECTION 2: summarise by provider prefix — never one long line.
        // The full list stays in --json output.
        const counts = new Map<string, number>();
        for (const m of agent.models) {
          const slash = m.indexOf('/');
          const prefix = slash > 0 ? m.slice(0, slash) : m;
          counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
        }
        const parts = [...counts.entries()]
          .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
          .map(([prefix, n]) => `${sanitize(prefix)} ${n}`);
        bits.push(`${agent.models.length} models · ${parts.join(' · ')} (--json for the full list)`);
      }
    } else {
      bits.push('not installed');
    }
    io.stdout(`  ${bits.join('  ')}\n`);
  }
  io.stdout('\nGateways:\n');
  for (const gw of report.gateways) {
    if (gw.reachable && gw.authRequired === true) {
      io.stdout(`  ${sanitize(gw.id)}  reachable at ${sanitize(gw.url ?? '')} · needs a key to list models (devweft key add ${sanitize(gw.id)})\n`);
    } else {
      io.stdout(gw.reachable
        ? `  ${sanitize(gw.id)}  reachable at ${sanitize(gw.url ?? '')}  ${gw.models.length} models (--json for the full list)\n`
        : `  ${sanitize(gw.id)}  unreachable\n`);
    }
  }
  io.stdout('\nLocal servers:\n');
  for (const srv of report.localServers) {
    if (srv.reachable && srv.authRequired === true) {
      io.stdout(`  ${sanitize(srv.id)}  reachable at ${sanitize(srv.url ?? '')} · needs a key to list models (devweft key add ${sanitize(srv.id)})\n`);
    } else {
      io.stdout(srv.reachable
        ? `  ${sanitize(srv.id)}  reachable at ${sanitize(srv.url ?? '')}  ${srv.models.length} models (--json for the full list)\n`
        : `  ${sanitize(srv.id)}  unreachable\n`);
    }
  }
  io.stdout('\nEnvironment keys (names only):\n');
  if (report.envKeys.length === 0) {
    io.stdout('  (none found)\n');
  } else {
    for (const key of report.envKeys) {
      io.stdout(`  ${sanitize(key.variable)}  (${sanitize(key.provider)})\n`);
    }
  }
  io.stdout('\nDevice:\n');
  io.stdout(`  cpuCores: ${report.device.cpuCores}  memoryGb: ${report.device.memoryGb}  gpu: ${report.device.gpu === null ? 'unknown' : sanitize(report.device.gpu)}  recommendedWorkers: ${report.device.recommendedWorkers}\n`);
}

/** ORC-10: detected agent id -> account provider name (matches the stop-signal families). */
const ACCOUNT_PROVIDER: Readonly<Record<string, string>> = {
  'claude-code': 'claude', codex: 'codex', 'gemini-cli': 'gemini', grok: 'grok', 'cursor-agent': 'cursor', antigravity: 'antigravity',
};

/**
 * ORC-10: signed-in agent CLIs become accounts (so pauses, quota and
 * failover can key off them), once, after the owner confirms. Existing
 * account ids are never touched; nothing is created without confirmation.
 */
async function setupAccounts(client: SetupApiClient, io: CliIo, yes: boolean): Promise<number> {
  const report = await client.request<DiscoveryReportBody>('GET', '/v1/setup/discovery');
  if (!report.ok) {
    io.stderr(`devweft setup accounts: ${sanitize(report.message)}\n`);
    return report.exitCode;
  }
  const existing = await client.request<{ rows?: Array<{ id: string }> }>('GET', '/v1/accounts?limit=100');
  const have = new Set((existing.ok ? existing.value.rows ?? [] : []).map((r) => r.id));
  const todo = report.value.agents.filter((a) => a.installed && a.signedIn === true && ACCOUNT_PROVIDER[a.id] !== undefined && !have.has(a.id));
  if (todo.length === 0) {
    io.stdout('devweft setup accounts: no new signed-in agent CLIs to add\n');
    return EXIT_OK;
  }
  io.stdout(`Signed-in agent CLIs without an account: ${todo.map((a) => sanitize(a.id)).join(', ')}\n`);
  if (!yes) {
    const answer = await io.prompt('Create an account for each (used for limit pauses and failover)? (y/N) ');
    if (!/^y/i.test(answer.trim())) {
      io.stderr('devweft setup accounts: refused — confirmation not given; nothing was created\n');
      return EXIT_USAGE;
    }
  }
  for (const agent of todo) {
    const add = await client.request('POST', '/v1/accounts', { id: agent.id, provider: ACCOUNT_PROVIDER[agent.id] });
    if (!add.ok) {
      io.stderr(`devweft setup accounts: ${sanitize(agent.id)}: ${sanitize(add.message)}\n`);
      return add.exitCode;
    }
    const signIn = await client.request('POST', `/v1/accounts/${encodeURIComponent(agent.id)}/commands`, { command: 'sign-in' });
    if (!signIn.ok) {
      io.stderr(`devweft setup accounts: ${sanitize(agent.id)} added, but sign-in failed: ${sanitize(signIn.message)}\n`);
      return signIn.exitCode;
    }
    io.stdout(`account ${sanitize(agent.id)} (${ACCOUNT_PROVIDER[agent.id]}) added, signed in\n`);
  }
  return EXIT_OK;
}

export async function runSetupCommand(options: SetupCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        refresh: { type: 'boolean' },
        agent: { type: 'string' },
        yes: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${SETUP_USAGE}devweft setup: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const positionals = parsed.positionals;
  const isDetect = positionals.length === 1 && positionals[0] === 'detect';
  const isList = positionals.length === 1 && positionals[0] === 'plugins';
  const isInstall = positionals.length === 3 && positionals[0] === 'plugins' && positionals[1] === 'install';
  const isAccounts = positionals.length === 1 && positionals[0] === 'accounts';
  if (!isDetect && !isList && !isInstall && !isAccounts) {
    io.stderr(`${SETUP_USAGE}devweft setup: expected "detect", "accounts", "plugins", or "plugins install <id> --agent <agent>"\n`);
    return EXIT_USAGE;
  }
  if (isInstall) {
    const agent = parsed.values.agent;
    if (typeof agent !== 'string' || agent === '') {
      io.stderr(`${SETUP_USAGE}devweft setup: plugins install requires --agent <agent>\n`);
      return EXIT_USAGE;
    }
    // Confirmation before dialling (M10-01, ADR-042): without `--yes`,
    // anything but a `y…` answer refuses with nothing dialled.
    if (parsed.values.yes !== true) {
      const answer = await io.prompt(`Install ${positionals[2]} for ${agent}? (y/N) `);
      if (!/^y/i.test(answer.trim())) {
        io.stderr(`devweft setup plugins install: refused — confirmation not given; nothing was installed\n`);
        return EXIT_USAGE;
      }
    }
  }
  const refresh = parsed.values.refresh === true;

  let client: SetupApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft setup: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  if (isAccounts) return setupAccounts(client, io, parsed.values.yes === true);

  if (isDetect) {
    const res = refresh
      ? await client.request<DiscoveryReportBody>('POST', '/v1/setup/discovery/refresh', {})
      : await client.request<DiscoveryReportBody>('GET', '/v1/setup/discovery');
    if (!res.ok) {
      io.stderr(`devweft setup: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    printReport(io, res.value, options.json);
    return EXIT_OK;
  }

  if (isList) {
    // Page through (bounded) so a >25-offer catalogue prints every
    // offer, never a silent first page (opus review fix 2).
    const res = await requestAllPages<AgentPluginOfferBody>(
      client,
      (offset, limit) => `/v1/setup/plugins?limit=${limit}&offset=${offset}`,
    );
    if (!res.ok) {
      io.stderr(`devweft setup: ${sanitize(res.message)}\n`);
      return res.exitCode;
    }
    printPluginOffers(io, { rows: res.value.rows, total: res.value.total }, options.json);
    return EXIT_OK;
  }

  // isInstall: prompt already answered (or --yes); the server re-checks
  // confirm + human principal before running anything.
  const pluginId = positionals[2] as string;
  const agent = parsed.values.agent as string;
  const res = await client.request<AgentPluginInstallBody>(
    'POST',
    `/v1/setup/plugins/${encodeURIComponent(pluginId)}/install`,
    { agent, confirm: true },
  );
  if (!res.ok) {
    io.stderr(`devweft setup: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  printInstallResult(io, res.value, options.json);
  // `ok: false` (refused/failed install) is a failure the user must see.
  return res.value.ok ? EXIT_OK : 1;
}
