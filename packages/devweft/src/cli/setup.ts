// `devweft setup` (M9-03, ADR-041 decision 5; ADR-017/018; DW-005): a
// loopback client only. `setup detect` reads the controller's cached
// discovery report (`GET /v1/setup/discovery`), `--refresh` rescans
// (`POST /v1/setup/discovery/refresh`). The store is never opened from
// here, so with no controller running it fails with the standard
// "controller unreachable" outcome. The report is rendered as data
// (ADR-020): environment key NAMES only, never values.
import { parseArgs } from 'node:util';
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the setup command needs (test seam). */
export interface SetupApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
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
  }>;
  gateways: Array<{ id: string; name: string; url: string | null; reachable: boolean; authRequired?: boolean | undefined; models: string[] }>;
  localServers: Array<{ id: string; url: string | null; reachable: boolean; authRequired?: boolean | undefined; models: Array<{ id: string; sizeGb: number | null }> }>;
  envKeys: Array<{ variable: string; provider: string }>;
  device: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number };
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
  'Usage: devweft setup detect [--refresh] [--json]\n' +
  '  Show locally discovered agents, loopback gateways/local servers, environment key names and the device summary.\n';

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

export async function runSetupCommand(options: SetupCommandOptions, io: CliIo): Promise<number> {
  let parsed: ReturnType<typeof parseArgs>;
  try {
    parsed = parseArgs({
      args: options.args,
      allowPositionals: true,
      options: {
        json: { type: 'boolean' },
        refresh: { type: 'boolean' },
        help: { type: 'boolean' },
        h: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    io.stderr(`${SETUP_USAGE}devweft setup: ${(err as Error).message}\n`);
    return EXIT_USAGE;
  }
  const positionals = parsed.positionals;
  if (positionals.length !== 1 || positionals[0] !== 'detect') {
    io.stderr(`${SETUP_USAGE}devweft setup: expected "detect"\n`);
    return EXIT_USAGE;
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
