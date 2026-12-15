// Design-companions CLI (R-P01d, DW-025; ADR-017, ADR-018, ADR-028;
// R-P01f task 3.5 manual route): `devweft companions
// list|status|show <id>|import <file>|manual`. The CLI never opens the
// store (ADR-017 single writer) and never probes anything itself: reads go
// through the read-only loopback routes on the running controller
// (`devweft serve`) — `GET /v1/design-companions`,
// `GET /v1/design-companions/:id/detect` and
// `GET /v1/design-companions/:id/guidance`. When no controller is running,
// the client reports the same "controller unreachable" failure other
// commands give. Probe verdicts and guidance text are rendered as data —
// nothing is downloaded, installed, launched or executed. The manual
// route is the one exception: `import` is file-in / evidence-out, copying
// a user-exported design file into the checkout's `design/` folder via
// the companions port (no store access, no execution, no network), and
// always offers Mermaid. Store-backed evidence linking stays with the
// controller-side task (3.3).
import type { DataRoots } from '../platform/index.ts';
import type { CompanionDetection, CompanionLaunchResult, CompanionView, InstallGuidance } from '../companions/index.ts';
import { importExportedDesignFile, manualRouteOffer } from '../companions/index.ts';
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
  /** `import`: the local exported file to copy into the checkout. */
  importFrom?: string | undefined;
  /** `import`: the task checkout root the evidence lands in. */
  checkout?: string | undefined;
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
 * `devweft companions list|status|show <id>|import <file>|manual`.
 * - `list`: the catalogue in served order (OpenDesign first/default,
 *   Pencil.dev last, labelled may-be-paid).
 * - `status`: one read-only probe per companion; verdicts rendered
 *   verbatim (`unknown` stays unknown — a timed-out probe is never
 *   reported as absent).
 * - `show <id>`: the owner-run install guidance, unchanged, licence line
 *   included; unknown ids fail closed from the controller envelope.
 * - `import <file>`: the manual route (3.5, QA-06) — copy a user-exported
 *   design file into the checkout's `design/` folder as evidence.
 * - `manual`: the manual-route offer (import formats + always-available
 *   Mermaid) with the honest detection status.
 */
export async function runCompanionsCommand(
  options: CompanionCliOptions & { action: 'list' | 'status' | 'show' | 'import' | 'manual' | 'launch'; companion?: string | undefined },
  io: CliIo,
): Promise<number> {
  if (options.action === 'show' && (options.companion === undefined || options.companion === '')) {
    io.stderr('Usage: devweft companions show <companion-id>\n');
    return 2;
  }
  if (options.action === 'launch' && (options.companion === undefined || options.companion === '')) {
    io.stderr('Usage: devweft companions launch <companion-id>\n');
    return 2;
  }
  // Manual route import (3.5, QA-06): file-in / evidence-out. No controller
  // connection — the bytes land in the checkout's design/ folder only, and
  // every refusal stores nothing (research refusal precedents).
  if (options.action === 'import') {
    if ((options.importFrom ?? '') === '') {
      io.stderr('Usage: devweft companions import <file> [--project <id>] [--task <id>]\n');
      return 2;
    }
    const result = importExportedDesignFile({
      sourcePath: options.importFrom as string,
      checkoutRoot: options.checkout ?? io.cwd,
      ...(options.companion !== undefined && options.companion !== '' ? { into: options.companion } : {}),
    });
    if (!result.ok) {
      io.stderr(`devweft companions import: ${sanitize(result.reason)}\n`);
      return 1;
    }
    const evidence = result.evidence;
    if (options.json) {
      io.stdout(`${JSON.stringify(evidence)}\n`);
    } else {
      io.stdout(`imported ${sanitize(evidence.path)} (${evidence.bytes} bytes, sha256 ${evidence.sha256})\n`);
      io.stdout(`Mermaid diagrams are always available: write a .mmd file or use the built-in Mermaid companion.\n`);
    }
    return 0;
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

  if (options.action === 'launch') {
    // Explicit action (R-P01h, DW-025; design D3): running this command is
    // the explicit user action. The POST carries only an empty body — any
    // explicitAction/allowPaidRoute a body might claim is bound by serve,
    // never sent from here. The controller seam runs the R-P01e gate BEFORE
    // its opener: a refusal comes back as a failed request (403) and is
    // rendered as a refusal, never as launched. list/status/show/import/
    // manual never reach this route and never launch anything.
    const id = options.companion as string;
    const res = await client.request<CompanionLaunchResult>('POST', `/v1/design-companions/${encodeURIComponent(id)}/launch`, {});
    if (!res.ok) {
      io.stderr(`devweft companions: ${res.message}\n`);
      return res.exitCode;
    }
    const result = res.value;
    if (result.launched === true) {
      if (options.json) {
        io.stdout(`${JSON.stringify(result)}\n`);
      } else {
        io.stdout(`launched ${sanitize(result.companionId)} (${sanitize(result.target.kind)}: ${sanitize(result.target.target)})\n`);
      }
      return 0;
    }
    io.stderr(`devweft companions: ${sanitize(result.detail)}\n`);
    for (const alternative of result.alternatives) io.stderr(`  - ${sanitize(alternative)}\n`);
    return 1;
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
  if (options.action === 'manual') {
    const offer = manualRouteOffer(detections);
    if (options.json) {
      io.stdout(`${JSON.stringify(offer)}\n`);
    } else {
      io.stdout(`${sanitize(offer.status)}\n`);
      io.stdout(`  ${sanitize(offer.message)}\n`);
      io.stdout(`  import formats: ${offer.importFormats.map((f) => sanitize(f)).join(', ')}\n`);
      io.stdout(`  Mermaid (${sanitize(offer.mermaid.id)}): always available — import a .mmd file or use the Web UI renderer\n`);
    }
    return 0;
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
