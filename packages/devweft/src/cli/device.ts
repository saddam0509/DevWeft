// `devweft device` (M6-01, DW-016/021; ADR-017/018/023): a loopback
// client only. The running controller (`devweft serve`) owns the live
// device probe; this command goes through `LoopbackClient` and renders
// the profile and the current recommendation as data — the store, the
// probe and the config are never opened from here, so with no controller
// running it fails with the standard "controller unreachable" outcome.
// Profile values are sanitised, never interpreted (ADR-020).
import type { DataRoots } from '../platform/index.ts';
import { LoopbackClient } from './client.ts';
import type { ClientOutcome } from './client.ts';
import { EXIT_OK, EXIT_USAGE } from './client.ts';
import { sanitize, jsonLine } from './render.ts';
import type { CliIo } from './index.ts';

/** Structural slice of LoopbackClient the device command needs (test seam). */
export interface DeviceApiClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

/** One sourced reading as the API returns it. */
export interface DeviceReading {
  value: unknown;
  source: string;
  confidence: string;
}

/** The device profile as the API returns it (M6-01 wire shape). */
export interface DeviceProfileBody {
  os: DeviceReading;
  cpus: DeviceReading;
  totalRamMb: DeviceReading;
  freeRamMb: DeviceReading;
  load1: DeviceReading;
  freeDiskMb: DeviceReading;
  nearlyFull: boolean;
  gpusList: Array<Record<string, unknown>>;
  tools: Array<Record<string, unknown>>;
  sandboxAvailability: Array<{ level: string; available: boolean; label: string; reason?: string }>;
}

/** The `GET /v1/device` response body. */
export interface DeviceSnapshotBody {
  profile: DeviceProfileBody;
  maxWorkers: number;
  recommendation: { workers: number; reasons: string[] };
  sandbox: { level: string; label: string; reasons: string[] };
  running: number;
  /** Swap and memory pressure (memory-pressure-gate); absent on older controllers. */
  memory?: { swapTotalMb: number | null; swapUsedMb: number | null; pressure: string; source: string; launchesHeld: boolean };
}

export interface DeviceCommandOptions {
  roots: DataRoots;
  /** Full `device …` argv after the command word (no subcommands). */
  args: string[];
  json: boolean;
  /** Endpoint override; the CLI defaults to livedata.json discovery. */
  host?: string | undefined;
  port?: number | undefined;
  /** Injected client seam for tests; defaults to a LoopbackClient connection. */
  client?: DeviceApiClient | undefined;
}

const DEVICE_USAGE = 'Usage: devweft device [--json]\n';

function printSnapshot(io: CliIo, body: DeviceSnapshotBody, json: boolean): void {
  if (json) {
    io.stdout(`${jsonLine(body)}\n`);
    return;
  }
  const p = body.profile;
  const val = (r: DeviceReading | undefined): string => {
    if (r === undefined) return 'unknown';
    if (r.value === null || r.value === undefined) return `unknown (${sanitize(r.source)}: ${sanitize(r.confidence)})`;
    return `${sanitize(String(r.value))} (${sanitize(r.source)}: ${sanitize(r.confidence)})`;
  };
  io.stdout('devweft device\n\n');
  io.stdout(`  os:         ${val(p.os)}\n`);
  io.stdout(`  cpus:       ${val(p.cpus)}\n`);
  io.stdout(`  load (1m):  ${val(p.load1)}\n`);
  io.stdout(`  total RAM:  ${val(p.totalRamMb)}\n`);
  io.stdout(`  free RAM:   ${val(p.freeRamMb)}\n`);
  io.stdout(`  free disk (data root): ${val(p.freeDiskMb)}${p.nearlyFull ? '  [nearly full]' : ''}\n`);
  if (body.memory) {
    const m = body.memory;
    const swap = m.swapTotalMb === null || m.swapUsedMb === null ? 'unknown' : m.swapTotalMb === 0 ? 'none' : `${m.swapUsedMb} of ${m.swapTotalMb} MB used`;
    io.stdout(`  swap:       ${swap}\n`);
    io.stdout(`  memory pressure: ${m.pressure === 'unknown' ? 'not available on this system' : sanitize(m.pressure)} (${sanitize(m.source)})${m.launchesHeld ? ' — new workers wait for memory' : ''}\n`);
  }
  io.stdout(`  GPUs:       ${p.gpusList.length === 0 ? 'none detected' : `${p.gpusList.length} detected`}\n`);
  for (const tool of p.tools) {
    const name = sanitize(String(tool.name ?? ''));
    const present = tool.present === true;
    const version = typeof tool.version === 'string' ? sanitize(tool.version) : '';
    const path = typeof tool.path === 'string' ? sanitize(tool.path) : '';
    io.stdout(`  tool ${name}: ${present ? `present${version ? ` ${version}` : ''}${path ? ` (${path})` : ''}` : 'absent'}\n`);
  }
  io.stdout('\nSandbox levels:\n');
  for (const level of p.sandboxAvailability ?? []) {
    io.stdout(`  ${sanitize(level.label)}: ${level.available ? 'available' : `unavailable${level.reason ? `: ${sanitize(level.reason)}` : ''}`}\n`);
  }
  io.stdout('\nRecommendation:\n');
  io.stdout(`  workers: ${body.recommendation.workers} (cap maxWorkers ${body.maxWorkers}; ${body.running} running)\n`);
  for (const reason of body.recommendation.reasons ?? []) {
    io.stdout(`  reason: ${sanitize(reason)}\n`);
  }
  io.stdout(`  sandbox level: ${sanitize(body.sandbox.label)} (${sanitize(body.sandbox.level)})\n`);
  for (const reason of body.sandbox.reasons ?? []) {
    io.stdout(`  reason: ${sanitize(reason)}\n`);
  }
}

export async function runDeviceCommand(options: DeviceCommandOptions, io: CliIo): Promise<number> {
  // No subcommands or flags of its own; --json is lifted by the global
  // parser (and tolerated here), anything else is a usage error before
  // any connection is made.
  const unknown = options.args.filter((a) => a !== '--json');
  if (unknown.length > 0) {
    io.stderr(`${DEVICE_USAGE}devweft device: unknown option "${sanitize(unknown[0] as string)}"\n`);
    return EXIT_USAGE;
  }

  // Connect (or use the injected seam). With no live controller this is
  // the standard unreachable outcome (exit 4) — never a store fallback.
  let client: DeviceApiClient;
  if (options.client) {
    client = options.client;
  } else {
    const connected = await LoopbackClient.connect({ roots: options.roots, host: options.host, port: options.port });
    if (!connected.ok) {
      io.stderr(`devweft device: ${sanitize(connected.message)}\n`);
      return connected.exitCode;
    }
    client = connected.value;
  }

  const res = await client.request<DeviceSnapshotBody>('GET', '/v1/device');
  if (!res.ok) {
    io.stderr(`devweft device: ${sanitize(res.message)}\n`);
    return res.exitCode;
  }
  printSnapshot(io, res.value, options.json);
  return EXIT_OK;
}
