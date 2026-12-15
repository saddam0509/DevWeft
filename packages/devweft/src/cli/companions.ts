// Design-companions CLI (R-P01d, DW-025; ADR-017, ADR-018, ADR-028):
// `devweft companions list|status|show <id>`. The CLI never opens the store
// (ADR-017 single writer) and never probes anything itself: reads go
// through the read-only loopback routes on the running controller
// (`devweft serve`) — `GET /v1/design-companions`,
// `GET /v1/design-companions/:id/detect` and
// `GET /v1/design-companions/:id/guidance`. When no controller is running,
// the client reports the same "controller unreachable" failure other
// commands give. Probe verdicts and guidance text are rendered as data —
// nothing is downloaded, installed, launched or executed.
import type { DataRoots } from '../platform/index.ts';
import type { CompanionDetection, CompanionView, InstallGuidance } from '../companions/index.ts';
import { sanitize } from './render.ts';
import { LoopbackClient, requestAllPages } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import type { CliIo } from './index.ts';

export interface CompanionCliOptions {
  roots: DataRoots;
  json: boolean;
  host?: string | undefined;
  port?: number | undefined;
  /**
   * Test seam: connect through a stubbed client instead of a real
   * controller. Production callers omit it and use `LoopbackClient.connect`.
   */
  connect?: ((config: ClientConfig) => Promise<ClientOutcome<LoopbackClient>>) | undefined;
}

async function connectCompanions(options: CompanionCliOptions): Promise<ClientOutcome<LoopbackClient>> {
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  return connect({ roots: options.roots, host: options.host, port: options.port });
}

function rowLine(row: CompanionView): string {
  const parts = [
    `${sanitize(row.id)}  ${sanitize(row.name)}  ${sanitize(row.label)}`,
    row.licence !== row.label ? sanitize(row.licence) : null,
    sanitize(row.role),
    row.isDefault ? 'default' : null,
  ].filter((p): p is string => p !== null && p !== '');
  return parts.join('  ');
}

/**
 * `devweft companions list|status|show <id>`.
 * - `list`: the catalogue in served order (OpenDesign first/default,
 *   Pencil.dev last, labelled may-be-paid).
 * - `status`: one read-only probe per companion; verdicts rendered
 *   verbatim (`unknown` stays unknown — a timed-out probe is never
 *   reported as absent).
 * - `show <id>`: the owner-run install guidance, unchanged, licence line
 *   included; unknown ids fail closed from the controller envelope.
 */
export async function runCompanionsCommand(
  options: CompanionCliOptions & { action: 'list' | 'status' | 'show'; companion?: string | undefined },
  io: CliIo,
): Promise<number> {
  if (options.action === 'show' && (options.companion === undefined || options.companion === '')) {
    io.stderr('Usage: devweft companions show <companion-id>\n');
    return 2;
  }
  const connected = await connectCompanions(options);
  if (!connected.ok) {
    io.stderr(`devweft companions: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;

  if (options.action === 'show') {
    const id = options.companion as string;
    const res = await client.request<InstallGuidance>('GET', `/v1/design-companions/${encodeURIComponent(id)}/guidance`);
    if (!res.ok) {
      io.stderr(`devweft companions: ${res.message}\n`);
      return res.exitCode;
    }
    const guidance = res.value;
    if (options.json) {
      io.stdout(`${JSON.stringify(guidance)}\n`);
    } else {
      io.stdout(`${sanitize(guidance.title)}\n`);
      io.stdout(`  ${sanitize(guidance.licenceLine)}\n`);
      io.stdout(`  source: ${sanitize(guidance.sourceUrl)}\n`);
      for (const step of guidance.steps) io.stdout(`  - ${sanitize(step)}\n`);
      for (const warning of guidance.warnings) io.stdout(`  ! ${sanitize(warning)}\n`);
    }
    return 0;
  }

  // Bounded page-through: the catalogue is small (5 rows) but the contract
  // is every row, never a silent first page (same bound as other lists).
  const catalogue = await requestAllPages<CompanionView>(
    client,
    (offset, limit) => `/v1/design-companions?limit=${limit}&offset=${offset}`,
  );
  if (!catalogue.ok) {
    io.stderr(`devweft companions: ${catalogue.message}\n`);
    return catalogue.exitCode;
  }
  const rows = catalogue.value.rows;
  if (rows.length === 0) {
    if (!options.json) io.stdout('(no design companions)\n');
    return 0;
  }

  if (options.action === 'list') {
    if (options.json) {
      for (const row of rows) io.stdout(`${JSON.stringify(row)}\n`);
    } else {
      for (const row of rows) io.stdout(`${rowLine(row)}\n`);
    }
    return 0;
  }

  // status: probe each companion through the controller, in catalogue order.
  const detections: CompanionDetection[] = [];
  for (const row of rows) {
    const res = await client.request<CompanionDetection>('GET', `/v1/design-companions/${encodeURIComponent(row.id)}/detect`);
    if (!res.ok) {
      io.stderr(`devweft companions: ${res.message}\n`);
      return res.exitCode;
    }
    detections.push(res.value);
  }
  if (options.json) {
    for (const detection of detections) io.stdout(`${JSON.stringify(detection)}\n`);
  } else {
    for (const detection of detections) {
      const row = rows.find((r) => r.id === detection.companionId);
      const evidenceText = detection.evidence.map((e) => `${sanitize(e.kind)} ${sanitize(e.target)}: ${sanitize(e.detail)}`).join('; ');
      io.stdout(`${sanitize(row?.name ?? detection.companionId)}  ${sanitize(detection.verdict)}${evidenceText !== '' ? `  ${evidenceText}` : ''}\n`);
    }
  }
  return 0;
}
