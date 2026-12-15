// Read-only free-resource catalogue CLI (R-P04b, ADR-017/021/031/035;
// DW-005/023; FR-06): `devweft resource list` and the explicit opt-in
// `devweft resource refresh`. The CLI never opens the store (ADR-017 single
// writer): reads go through `GET /v1/resources` and refresh through
// `POST /v1/resources/refresh` on the running controller (`devweft serve`).
// No network lookup happens unless the user opted in via config.
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';
import type { ResourceRecord } from '../resources/index.ts';
import { loadConfig } from '../config/index.ts';
import { sanitize } from './render.ts';
import { LoopbackClient } from './client.ts';
import type { ClientConfig, ClientOutcome } from './client.ts';
import type { CliIo } from './index.ts';

export interface ResourceCliOptions {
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

interface ResourcePageBody {
  rows?: ResourceRecord[];
  total?: number;
}

interface ResourcesStatusBody {
  status?: string;
  records?: number;
  refreshed?: boolean;
  reason?: string;
  warnings?: string[];
  proposed?: number;
}

async function connectResources(options: ResourceCliOptions): Promise<ClientOutcome<LoopbackClient>> {
  const connect = options.connect ?? ((config: ClientConfig) => LoopbackClient.connect(config));
  return connect({ roots: options.roots, host: options.host, port: options.port });
}

/** `devweft resource list`: stored records, no credentials. */
export async function runResourceList(options: ResourceCliOptions, io: CliIo): Promise<number> {
  const connected = await connectResources(options);
  if (!connected.ok) {
    io.stderr(`devweft resource: ${connected.message}\n`);
    return connected.exitCode;
  }
  const client = connected.value;
  const res = await client.request<ResourcePageBody>('GET', '/v1/resources?limit=1000&offset=0');
  if (!res.ok) {
    io.stderr(`devweft resource: ${res.message}\n`);
    return res.exitCode;
  }
  const rows = Array.isArray(res.value.rows) ? res.value.rows : [];
  if (options.json) {
    for (const row of rows) io.stdout(`${JSON.stringify(row)}\n`);
  } else {
    for (const row of rows) {
      io.stdout(
        `${sanitize(row.resource_id)}  ${sanitize(row.provider)}/${sanitize(row.plan)}  ${sanitize(row.cost_class)}  trust: ${sanitize(row.trust_state)}\n`,
      );
    }
    if (rows.length === 0) io.stdout('(no resource records)\n');
  }
  return 0;
}

/**
 * `devweft resource refresh`: explicit opt-in only; refused unless enabled.
 * The controller enforces the key (R-P04b decision, mirroring M2-08a
 * decision 5); this pre-check reads the validated config so the CLI never
 * makes a pointless controller call. No network lookup without opt-in.
 */
export async function runResourceRefresh(options: ResourceCliOptions, io: CliIo): Promise<number> {
  let enabled = false;
  try {
    enabled = loadConfig({ userFile: join(options.roots.config, 'config.json') }).get('resourceCatalogueRefresh') === true;
  } catch {
    enabled = false;
  }
  if (!enabled) {
    const message = 'resource catalogue refresh is not enabled (set "resourceCatalogueRefresh": true in user config to opt in)';
    if (options.json) io.stdout(`${JSON.stringify({ refreshed: false, reason: 'refresh-not-enabled', message })}\n`);
    else io.stderr(`devweft resource refresh: ${message}\n`);
    return 1;
  }
  const connected = await connectResources(options);
  if (!connected.ok) {
    io.stderr(`devweft resource refresh: ${connected.message}\n`);
    return connected.exitCode;
  }
  const res = await connected.value.request<ResourcesStatusBody>('POST', '/v1/resources/refresh', {});
  if (!res.ok) {
    io.stderr(`devweft resource refresh: ${res.message}\n`);
    return res.exitCode;
  }
  const body = res.value;
  if (options.json) {
    io.stdout(`${JSON.stringify({ refreshed: body.refreshed ?? false, status: body.status, records: body.records, warnings: body.warnings ?? [], proposed: body.proposed ?? 0 })}\n`);
  } else if (body.warnings && body.warnings.length > 0) {
    io.stderr(`devweft resource refresh: ${body.warnings.length} proposed change(s) — review before adoption:\n`);
    for (const w of body.warnings) io.stderr(`  ${sanitize(w)}\n`);
  } else {
    io.stdout(`resource catalogue refreshed: ${body.records ?? 0} record(s)\n`);
  }
  return 0;
}
