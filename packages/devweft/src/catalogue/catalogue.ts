// Provider catalogue (ADR-021, ADR-035; DW-005, DW-006, DW-011, DW-023):
// three read-only layers behind the `eligible()` Candidate contract —
// (a) a models.dev-shaped snapshot loaded from an owner-supplied file under
// the user config root (no third-party snapshot data is bundled in the repo),
// (b) a live provider listing behind the `LiveListing` port, and (c) the
// reviewed overlay, populated only from the M1-14 loader in `models/`.
// DevWeft never writes the reviewed overlay file. Missing/unreadable
// catalogue is an explicit failure state (`catalogue_missing`), never silent
// ineligibility. Refresh is opt-in only: off by default, explicit command +
// config flag, destination registered via Platform, never called in tests.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import type { Store } from '../store/index.ts';
import type { CatalogueSnapshotRow } from '../store/index.ts';
import { loadReviewedOverlay } from '../models/index.ts';
import type { Candidate, ModelEntry, ReviewedOverlayEntry } from '../models/index.ts';

/** Owner-supplied snapshot filename under the user config root. */
export const SNAPSHOT_FILENAME = 'catalogue-snapshot.json';

/** Default refresh destination (registered with the platform when opted in). */
export const DEFAULT_REFRESH_DESTINATION = 'https://models.dev/api.json';

/** `catalogue_meta` key holding the last refresh outcome (`ok` | `refresh_failure`). */
export const LAST_REFRESH_META_KEY = 'last_refresh';

/**
 * Live-listing port (ADR-021 layer b): the model ids a provider or native
 * agent currently lists. Implementations are injected; the catalogue fails
 * closed (unlisted) when a listing throws, never inventing models.
 */
export interface LiveListing {
  list(provider: string): Promise<ReadonlySet<string>>;
}

/** Result of loading a snapshot file: entries, or an explicit failure reason. */
export type SnapshotLoadResult =
  | { ok: true; entries: CatalogueSnapshotRow[]; snapshotAt: number }
  | { ok: false; reason: 'catalogue_missing' | 'catalogue-unreadable'; detail: string };

/** Catalogue health: `ok`, explicit missing, or serving stale after a failed refresh. */
export interface CatalogueStatus {
  status: 'ok' | 'catalogue_missing' | 'refresh_failure';
  snapshotAt: number | null;
  providers: string[];
  models: number;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Parse models.dev-shaped JSON text (`{provider: {models: {model: entry}}}`)
 * into snapshot rows. The whole document is refused on any malformed shape:
 * a partial catalogue must never be served as if complete.
 */
export function parseSnapshotText(text: string, snapshotAt: number): SnapshotLoadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'catalogue-unreadable', detail: 'invalid-json' };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, reason: 'catalogue-unreadable', detail: 'not-an-object' };
  }
  const entries: CatalogueSnapshotRow[] = [];
  for (const [provider, pvalue] of Object.entries(parsed)) {
    if (!isPlainObject(pvalue) || !isPlainObject(pvalue['models'])) {
      return { ok: false, reason: 'catalogue-unreadable', detail: `provider:${provider}` };
    }
    for (const [model, mvalue] of Object.entries(pvalue['models'] as Record<string, unknown>)) {
      if (!isPlainObject(mvalue)) {
        return { ok: false, reason: 'catalogue-unreadable', detail: `model:${provider}/${model}` };
      }
      entries.push({ provider, model, entry: mvalue });
    }
  }
  if (entries.length === 0) {
    return { ok: false, reason: 'catalogue_missing', detail: 'empty-snapshot' };
  }
  entries.sort((a, b) => (a.provider === b.provider ? (a.model < b.model ? -1 : 1) : a.provider < b.provider ? -1 : 1));
  return { ok: true, entries, snapshotAt };
}

/** Load and parse the owner-supplied snapshot file at `path`. */
export function loadSnapshotFile(
  path: string,
  options?: { now?: () => number; read?: (path: string) => string },
): SnapshotLoadResult {
  let text: string;
  try {
    text = options?.read?.(path) ?? readFileSync(path, 'utf8');
  } catch (err) {
    if ((err as { code?: string }).code === 'ENOENT') {
      return { ok: false, reason: 'catalogue_missing', detail: 'no-snapshot-file' };
    }
    return { ok: false, reason: 'catalogue-unreadable', detail: 'cannot-read' };
  }
  return parseSnapshotText(text, (options?.now ?? Date.now)());
}

/**
 * Load the owner snapshot file into the store (atomic replace). On any
 * failure the store is untouched and the failure reason is returned.
 */
export function replaceSnapshotFromFile(
  store: Store,
  path: string,
  options?: { now?: () => number; read?: (path: string) => string },
): SnapshotLoadResult {
  const loaded = loadSnapshotFile(path, options);
  if (!loaded.ok) return loaded;
  store.replaceCatalogueSnapshot(loaded.entries, loaded.snapshotAt);
  store.setCatalogueMeta(LAST_REFRESH_META_KEY, 'ok');
  return loaded;
}

/**
 * Map validated reviewed-overlay entries (M1-14 loader output) to overlay
 * rows for the store. ToS fields have no source in the M1-14 file shape and
 * stay absent until an upstream overlay schema exists.
 */
export function overlayRowsFromReviewed(entries: readonly ReviewedOverlayEntry[]) {
  return entries.map((e) => ({
    provider: e.provider,
    model: e.model as string | null,
    access: e.access,
    ...(e.trainsOnPrompts !== undefined ? { trainsOnPrompts: e.trainsOnPrompts } : {}),
    source: 'local',
    verifiedBy: e.reviewedBy,
  }));
}

/**
 * Load the user-level reviewed overlay file (M1-14, fail-closed) and replace
 * the store's overlay rows from it. A refused file yields no rows; a missing
 * file yields no rows without error. The overlay file is never written.
 */
export function replaceOverlayFromFile(store: Store, configRoot: string): { rows: number; refused?: string } {
  const result = loadReviewedOverlay(join(configRoot, 'reviewed-overlay.json'));
  if (result.refused) {
    store.replaceOverlayRows([]);
    return { rows: 0, refused: result.refused.reason };
  }
  const rows = overlayRowsFromReviewed(result.entries);
  store.replaceOverlayRows(rows);
  return { rows: rows.length };
}

/**
 * Refresh the catalogue from the local owner-supplied files (M2-01
 * correction of ADR-017 single writer): reload the snapshot file and the
 * reviewed overlay file into `store`, which belongs to the running
 * controller (`devweft serve`). The CLI never calls this directly; it asks
 * the controller via `POST /v1/catalogue/refresh`. No network fetch here:
 * the opt-in remote refresh is M2-08. A refused/absent overlay still reloads
 * (no rows), and a missing/invalid snapshot leaves the previous snapshot
 * untouched.
 */
export function reloadCatalogueFromFiles(store: Store, configRoot: string): { snapshot: string; overlayRows: number } {
  let snapshotDetail = 'catalogue_missing';
  const snapshotPath = join(configRoot, SNAPSHOT_FILENAME);
  if (existsSync(snapshotPath)) {
    const loaded = replaceSnapshotFromFile(store, snapshotPath);
    snapshotDetail = loaded.ok ? `loaded ${loaded.entries.length} model(s)` : loaded.reason;
  }
  const overlay = replaceOverlayFromFile(store, configRoot);
  return { snapshot: snapshotDetail, overlayRows: overlay.rows };
}

interface OverlayJoin {
  access: string;
  trainsOnPrompts?: boolean;
}

/**
 * Build `eligible()` candidates from the three layers: snapshot entry (base
 * data), live listing (`listed`, fail-closed on listing errors), and overlay
 * (model-specific row beats provider-wide row). Reviewed-entry cost/limit/
 * tool_call overrides (M1-14 `overlayCandidates` semantics) apply when the
 * candidate is built from the reviewed file directly; the store snapshot
 * entry is the base data here.
 */
export async function catalogueCandidates(store: Store, listing: LiveListing): Promise<Candidate[]> {
  const snapshot = store.listCatalogueSnapshot();
  const overlayRows = store.listOverlayRows();
  const byKey = new Map<string, OverlayJoin>();
  const byProvider = new Map<string, OverlayJoin>();
  for (const row of overlayRows) {
    const joinRow: OverlayJoin = {
      access: row.access,
      ...(row.trainsOnPrompts !== undefined ? { trainsOnPrompts: row.trainsOnPrompts } : {}),
    };
    if (row.model === null) byProvider.set(row.provider, joinRow);
    else byKey.set(`${row.provider}/${row.model}`, joinRow);
  }

  const listedByProvider = new Map<string, ReadonlySet<string>>();
  const providers = [...new Set(snapshot.map((r) => r.provider))].sort();
  for (const provider of providers) {
    try {
      listedByProvider.set(provider, await listing.list(provider));
    } catch {
      listedByProvider.set(provider, new Set());
    }
  }

  return snapshot.map((row) => {
    const key = `${row.provider}/${row.model}`;
    const overlay = byKey.get(key) ?? byProvider.get(row.provider);
    const entry: ModelEntry = { ...(row.entry as ModelEntry) };
    const candidate: Candidate = {
      provider: row.provider,
      model: row.model,
      entry,
      listed: listedByProvider.get(row.provider)?.has(row.model) ?? false,
    };
    if (overlay) {
      candidate.overlay = {
        access: overlay.access,
        ...(overlay.trainsOnPrompts !== undefined ? { trainsOnPrompts: overlay.trainsOnPrompts } : {}),
      };
    }
    return candidate;
  });
}

/**
 * Catalogue health for doctor/CLI/API. Empty snapshot ⇒ `catalogue_missing`;
 * a snapshot left serving after a failed opted-in refresh reports
 * `refresh_failure` (data still served, never a 500).
 */
export function catalogueStatus(store: Store): CatalogueStatus {
  const rows = store.listCatalogueSnapshot();
  const snapshotAt = store.catalogueSnapshotAt();
  if (rows.length === 0 || snapshotAt === null) {
    return { status: 'catalogue_missing', snapshotAt: null, providers: [], models: 0 };
  }
  const providers = [...new Set(rows.map((r) => r.provider))].sort();
  const last = store.catalogueMeta(LAST_REFRESH_META_KEY);
  return {
    status: last === 'refresh_failure' ? 'refresh_failure' : 'ok',
    snapshotAt,
    providers,
    models: rows.length,
  };
}

/**
 * Doctor check for the catalogue (ADR-032): `fail` with `catalogue_missing`
 * detail when no snapshot is loaded or the owner snapshot file is unreadable;
 * `warn` when serving stale after a failed refresh; otherwise `ok`.
 */
export function catalogueDoctorCheck(input: { configRoot: string; store: Store }): { status: 'ok' | 'warn' | 'fail'; detail: string } {
  const status = catalogueStatus(input.store);
  if (status.status === 'catalogue_missing') {
    return { status: 'fail', detail: `catalogue_missing: no catalogue snapshot loaded (expected ${join(input.configRoot, SNAPSHOT_FILENAME)} or a loaded snapshot)` };
  }
  if (status.status === 'refresh_failure') {
    return { status: 'warn', detail: `refresh_failure: serving snapshot from ${status.snapshotAt} after a failed opted-in refresh` };
  }
  return { status: 'ok', detail: `catalogue loaded: ${status.models} model(s) across ${status.providers.length} provider(s)` };
}

/**
 * Read the opt-in refresh flag leniently from the raw user config JSON.
 * The published config schema is closed and registering `catalogueRefresh`
 * in `KEY_SPECS` is outside this task's allowed files (recorded follow-up);
 * anything other than exactly `true` — including a missing/unreadable file —
 * means refresh is off.
 */
export function readCatalogueRefreshEnabled(userConfigPath: string): boolean {
  try {
    const parsed = JSON.parse(readFileSync(userConfigPath, 'utf8')) as unknown;
    return isPlainObject(parsed) && parsed['catalogueRefresh'] === true;
  } catch {
    return false;
  }
}

/** Injected snapshot fetch behind the refresh port; never called in tests by default. */
export type SnapshotFetch = (destination: string) => Promise<unknown>;

export interface RefreshCatalogueOptions {
  /** Explicit opt-in (config flag). Anything but `true` refuses without fetching. */
  enabled: boolean;
  /** Injected fetch port returning parsed snapshot JSON. */
  fetchSnapshot: SnapshotFetch;
  /** Destination registered with the platform before fetching. */
  destination?: string;
  /** Injectable clock (epoch ms). */
  now?: () => number;
}

export type RefreshResult =
  | { refreshed: true; snapshotAt: number; models: number }
  | { refreshed: false; reason: 'refresh-not-enabled' | 'refresh_failure'; detail?: string };

/**
 * Opt-in snapshot refresh (ADR-021, ADR-035): off by default — when not
 * enabled the fetch port is never called and no destination is registered.
 * When enabled, the destination is registered through
 * `Platform.registerOutboundDestination` before fetching, and the new
 * snapshot replaces the old atomically. Any fetch/parse failure preserves
 * the previous snapshot and records `refresh_failure`. There is no
 * background/scheduled path in this module.
 */
export async function refreshCatalogue(store: Store, options: RefreshCatalogueOptions): Promise<RefreshResult> {
  if (options.enabled !== true) {
    return { refreshed: false, reason: 'refresh-not-enabled' };
  }
  const destination = options.destination ?? DEFAULT_REFRESH_DESTINATION;
  const unregister = Platform.registerOutboundDestination(destination);
  try {
    const raw = await options.fetchSnapshot(destination);
    const text = typeof raw === 'string' ? raw : JSON.stringify(raw);
    const parsed = parseSnapshotText(text, (options.now ?? Date.now)());
    if (!parsed.ok) {
      store.setCatalogueMeta(LAST_REFRESH_META_KEY, 'refresh_failure');
      return { refreshed: false, reason: 'refresh_failure', detail: parsed.detail };
    }
    store.replaceCatalogueSnapshot(parsed.entries, parsed.snapshotAt);
    store.setCatalogueMeta(LAST_REFRESH_META_KEY, 'ok');
    return { refreshed: true, snapshotAt: parsed.snapshotAt, models: parsed.entries.length };
  } catch (err) {
    store.setCatalogueMeta(LAST_REFRESH_META_KEY, 'refresh_failure');
    return { refreshed: false, reason: 'refresh_failure', detail: err instanceof Error ? err.message : String(err) };
  } finally {
    unregister();
  }
}
