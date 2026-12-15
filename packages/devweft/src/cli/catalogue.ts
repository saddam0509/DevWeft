// Read-only catalogue CLI (ADR-021, ADR-035; DW-011): `devweft provider
// list|show`, `devweft model list`, and the explicit opt-in
// `devweft catalogue refresh`. The CLI never opens the store (ADR-017 single
// writer): reads go through the existing `GET /v1/...` routes and refresh
// through `POST /v1/catalogue/refresh`, delegated to the running controller
// (`devweft serve`). When no controller is running, the client reports the
// same "controller unreachable" failure other commands give. Missing
// catalogue is an explicit failure (`catalogue_missing`), never silent.
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import type { OverlayRow } from '../store/index.ts';
import { loadConfig } from '../config/index.ts';
import { SNAPSHOT_FILENAME } from '../catalogue/index.ts';
import { sanitize } from './render.ts';
import { LoopbackClient, requestAllPages } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import type { CliIo } from './index.ts';

export interface CatalogueCliOptions {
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

interface CatalogueStatusBody {
  status: string;
  snapshotAt: number | null;
  providers: string[];
  models: number;
}

function overlayFor(overlayRows: readonly OverlayRow[], provider: string, model: string | null): string {
  const match = overlayRows.find((r) => r.provider === provider && r.model === model)
    ?? overlayRows.find((r) => r.provider === provider && r.model === null);
  return match ? `verified (${match.access as string})` : 'unverified';
}

async function connectCatalogue(options: CatalogueCliOptions): Promise<ClientOutcome<LoopbackClient>> {
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  return connect({ roots: options.roots, host: options.host, port: options.port });
}

/** How to obtain a catalogue (M8-04): the refresh steps plus the exact
 * snapshot path the loader reads (`<config root>/SNAPSHOT_FILENAME`). */
function printCatalogueMissingGuidance(options: CatalogueCliOptions, io: CliIo): void {
  const snapshotPath = join(options.roots.config, SNAPSHOT_FILENAME);
  io.stderr('To get a catalogue: enable the opt-in refresh and run `devweft catalogue refresh`\n');
  io.stderr(`  (set "catalogueRefresh": true in ${join(options.roots.config, 'config.json')})\n`);
  io.stderr(`or place a models.dev-shaped snapshot at: ${snapshotPath}\n`);
}

/** `devweft provider list|show [provider]`, `devweft model list [--provider p]`. */
export async function runCatalogueCommand(
  options: CatalogueCliOptions & { subject: 'provider' | 'model'; action: string; provider?: string | undefined },
  io: CliIo,
): Promise<number> {
  const connected = await connectCatalogue(options);
  if (!connected.ok) {
    io.stderr(`devweft ${options.subject}: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;

  const statusRes = await client.request<CatalogueStatusBody>('GET', '/v1/catalogue');
  if (!statusRes.ok) {
    io.stderr(`devweft ${options.subject}: ${statusRes.message}\n`);
    // M8-04 (DW-011): keep exit 1, but say how to get a catalogue — the
    // envelope text for `catalogue_missing` is "catalogue missing".
    if (/catalogue missing/i.test(statusRes.message)) printCatalogueMissingGuidance(options, io);
    return statusRes.exitCode;
  }
  const status = statusRes.value;
  const providers = Array.isArray(status.providers) ? status.providers : [];

  // Full overlay + snapshot: page through until `total` (bounded) so
  // provider/model counts never read a silent first page (opus fix 2).
  const overlayRes = await requestAllPages<OverlayRow>(
    client,
    (offset, limit) => `/v1/overlay?limit=${limit}&offset=${offset}`,
  );
  if (!overlayRes.ok) {
    io.stderr(`devweft ${options.subject}: ${overlayRes.message}\n`);
    return overlayRes.exitCode;
  }
  const overlayRows = overlayRes.value.rows;

  const modelsRes = await requestAllPages<{ provider: string; model: string; entry: Record<string, unknown> }>(
    client,
    (offset, limit) => {
      const qs = new URLSearchParams();
      if (options.provider !== undefined && options.subject === 'model') qs.set('provider', options.provider);
      qs.set('limit', String(limit));
      qs.set('offset', String(offset));
      return `/v1/models?${qs.toString()}`;
    },
  );
  if (!modelsRes.ok) {
    io.stderr(`devweft ${options.subject}: ${modelsRes.message}\n`);
    return modelsRes.exitCode;
  }
  const snapshot = modelsRes.value.rows;

  if (options.subject === 'provider' && options.action === 'list') {
    if (options.json) {
      for (const provider of providers) {
        io.stdout(`${JSON.stringify({ provider, overlay: overlayFor(overlayRows, provider, null), models: snapshot.filter((r) => r.provider === provider).length })}\n`);
      }
    } else {
      for (const provider of providers) {
        const count = snapshot.filter((r) => r.provider === provider).length;
        io.stdout(`${sanitize(provider)}  ${count} model(s)  overlay: ${overlayFor(overlayRows, provider, null)}\n`);
      }
    }
    return 0;
  }

  if (options.subject === 'provider' && options.action === 'show') {
    const provider = options.provider;
    if (!provider) {
      io.stderr(`Usage: devweft provider show <provider>\n`);
      return 2;
    }
    const rows = snapshot.filter((r) => r.provider === provider);
    if (rows.length === 0) {
      io.stderr(`devweft provider show: provider "${sanitize(provider)}" not in catalogue\n`);
      return 1;
    }
    if (options.json) {
      io.stdout(`${JSON.stringify({ provider, overlay: overlayFor(overlayRows, provider, null), models: rows.map((r) => r.model) })}\n`);
    } else {
      io.stdout(`${sanitize(provider)}  overlay: ${overlayFor(overlayRows, provider, null)}\n`);
      for (const row of rows) {
        io.stdout(`  ${sanitize(row.model)}  overlay: ${overlayFor(overlayRows, provider, row.model)}\n`);
      }
    }
    return 0;
  }

  if (options.subject === 'model' && options.action === 'list') {
    const rows = options.provider ? snapshot.filter((r) => r.provider === options.provider) : snapshot;
    if (options.json) {
      for (const row of rows) {
        io.stdout(`${JSON.stringify({ provider: row.provider, model: row.model, overlay: overlayFor(overlayRows, row.provider, row.model) })}\n`);
      }
    } else {
      for (const row of rows) {
        io.stdout(`${sanitize(row.provider)}/${sanitize(row.model)}  overlay: ${overlayFor(overlayRows, row.provider, row.model)}\n`);
      }
      if (rows.length === 0) io.stdout('(no models in catalogue)\n');
    }
    return 0;
  }

  io.stderr(`Usage: devweft ${options.subject} list|show\n`);
  return 2;
}

/**
 * `devweft catalogue refresh`: explicit opt-in only; refused unless enabled.
 * The controller enforces the key (M2-08a decision 5); this pre-check reads
 * the validated config so the CLI never makes a pointless controller call.
 */
export async function runCatalogueRefresh(options: CatalogueCliOptions, io: CliIo): Promise<number> {
  let enabled = false;
  try {
    enabled = loadConfig({ userFile: join(options.roots.config, 'config.json') }).get('catalogueRefresh') === true;
  } catch {
    enabled = false;
  }
  if (!enabled) {
    const message = 'catalogue refresh is not enabled (set "catalogueRefresh": true in user config to opt in)';
    if (options.json) io.stdout(`${JSON.stringify({ refreshed: false, reason: 'refresh-not-enabled', message })}\n`);
    else io.stderr(`devweft catalogue refresh: ${message}\n`);
    return 1;
  }
  const connected = await connectCatalogue(options);
  if (!connected.ok) {
    io.stderr(`devweft catalogue refresh: ${connected.message}\n`);
    return connected.exitCode;
  }
  const res = await connected.value.request<CatalogueStatusBody & { refreshed?: boolean }>(
    'POST',
    '/v1/catalogue/refresh',
    {},
  );
  if (!res.ok) {
    io.stderr(`devweft catalogue refresh: ${res.message}\n`);
    return res.exitCode;
  }
  const body = res.value;
  if (options.json) {
    io.stdout(`${JSON.stringify({ refreshed: body.refreshed ?? false, status: body.status, snapshotAt: body.snapshotAt, models: body.models })}\n`);
  } else if (body.status === 'catalogue_missing') {
    io.stderr(`devweft catalogue refresh: catalogue_missing (${body.status})\n`);
    return 1;
  } else {
    io.stdout(`catalogue refreshed: ${body.models} model(s), snapshot at ${body.snapshotAt}\n`);
  }
  return body.status === 'catalogue_missing' ? 1 : 0;
}
