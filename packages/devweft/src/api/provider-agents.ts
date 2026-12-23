// R-U02b provider/agent registry handlers (ADR-017/018/021/041; UF-07/08;
// DW-005/006/022/023): the GET/POST/PUT/DELETE/enable/disable surface over
// the `providers`/`agents` tables (migration 18; v17 is R-U03b's). Admission (`admit()`,
// Host → Origin → credential → scope) has already run before this module —
// a foreign Origin is refused there, before any human check here. This
// module applies the privileged-direction human gate (provider
// enable/create/update/delete and agent create/update need a human;
// provider/agent disable and agent delete need only `local`), validation
// naming the offending field, the key-to-origin binding (a `baseUrl`
// change unbinds), the `409 provider-in-use` delete gate with
// reassignment, and one audit event per successful mutation (ids and
// field names only — never values, never key material).
import { lstatSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { setConfigValue, loadConfig } from '../config/index.ts';
import { requireHumanPrincipal } from '../accounts/index.ts';
import type { AccountsError } from '../accounts/index.ts';
import { PROVIDER_BASE_URLS } from '../discovery/index.ts';
import type { ProviderRecordKind, Store, StoredAgentRecord, StoredProviderRecord } from '../store/index.ts';
import type { Principal } from './types.ts';
import { paginate, parsePageParams } from './api.ts';

/** Injected registry seams; serve wires the production values. */
export interface ProviderAgentsSeam {
  /** Catalogue provider ids a `custom` record must not collide with. */
  catalogueIds: readonly string[];
  /** Minimum sandbox level a custom-cli agent may declare. */
  sandboxFloor: 'L0' | 'L1' | 'L2';
  /** User config file rewritten on provider reassignment (`allowedRunners`). */
  configFile?: string | undefined;
  /**
   * Executable trust seam (tests inject a fake; production `lstat`s the
   * realpath). Review item 4: the executable AND its parent directory must
   * be owner-owned (`uid === process uid`) and not group/world-writable —
   * a world-writable parent lets another user swap the binary after
   * registration, so registration checks the realpath's parent too.
   */
  statExecutable?: (path: string) => ExecutableTrust | null;
}

/** Trust metadata for one executable path (review item 4). */
export interface ExecutableTrust {
  mode: number;
  isFile: boolean;
  uid: number;
  /** Parent directory of the realpath: mode + owner uid. */
  parentMode: number;
  parentUid: number;
}

export interface ProviderAgentsResult {
  status: number;
  body: unknown;
}

interface PaError {
  status: number;
  code: string;
  message: string;
}

function failure(status: number, code: string, message: string): PaError {
  return { status, code, message };
}

function isLoopbackUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
  } catch {
    return false;
  }
}

function originOf(raw: string | null): string | null {
  if (raw === null) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

const SHELL_METACHARS = /[;|&$`<>\n\r]/;

function validateCommand(command: unknown, statExecutable: NonNullable<ProviderAgentsSeam['statExecutable']>): { ok: true; argv: string[] } | { ok: false; message: string } {
  if (!Array.isArray(command) || command.length === 0) {
    return { ok: false, message: 'command is required and must be an argv array (strings only)' };
  }
  for (const part of command) {
    if (typeof part !== 'string' || part === '' || part.includes('\0') || SHELL_METACHARS.test(part)) {
      return { ok: false, message: 'command must be an argv array of plain strings: no shell operators, template syntax or NUL bytes' };
    }
  }
  const executable = command[0] as string;
  if (!isAbsolute(executable)) {
    return { ok: false, message: 'command[0] must be an absolute executable path (no PATH lookup)' };
  }
  const st = statExecutable(executable);
  if (st === null || !st.isFile) {
    return { ok: false, message: `command[0] "${executable}" is not an existing file` };
  }
  if ((st.mode & 0o022) !== 0) {
    return { ok: false, message: `command[0] "${executable}" must not be group- or world-writable` };
  }
  // Review item 4: owner uid must be the process uid or root (re-review
  // item 5: system installs such as /usr/local/bin/claude are root-owned
  // 0755 — another NON-root user's binary can be swapped under us), and
  // the parent directory of the realpath must be process-/root-owned
  // and not group/world-writable (a writable parent lets anyone replace
  // the binary wholesale). The writable checks apply regardless of owner.
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  if (uid !== null && st.uid !== uid && st.uid !== 0) {
    return { ok: false, message: `command[0] "${executable}" is not owned by the current user or root` };
  }
  if ((st.parentMode & 0o022) !== 0) {
    return { ok: false, message: `command[0] "${executable}" sits in a group- or world-writable directory` };
  }
  if (uid !== null && st.parentUid !== uid && st.parentUid !== 0) {
    return { ok: false, message: `command[0] "${executable}" sits in a directory owned by another user` };
  }
  return { ok: true, argv: command as string[] };
}

const LEVEL_ORDER: Record<string, number> = { L0: 0, L1: 1, L2: 2 };

function validateLevel(level: unknown, floor: string): { ok: true; level: string } | { ok: false; message: string } {
  if (typeof level !== 'string' || !(level in LEVEL_ORDER)) {
    return { ok: false, message: 'sandboxLevel must be one of L0, L1, L2' };
  }
  if ((LEVEL_ORDER[level] as number) < (LEVEL_ORDER[floor] ?? 0)) {
    return { ok: false, message: `sandboxLevel ${level} is weaker than the configured floor ${floor}` };
  }
  return { ok: true, level };
}

function defaultStatExecutable(path: string): ExecutableTrust | null {
  try {
    // Realpath first (review item 4): symlinks resolve to the file that
    // would actually run, and the trust checks judge THAT file + parent.
    const real = realpathSync(path);
    const st = lstatSync(real);
    const parent = lstatSync(dirname(real));
    return {
      mode: st.mode,
      isFile: st.isFile(),
      uid: st.uid,
      parentMode: parent.mode,
      parentUid: parent.uid,
    };
  } catch {
    return null;
  }
}

export function serializeProvider(
  record: StoredProviderRecord,
  extra?: { models?: readonly string[]; runningOnDisabledCount?: number },
): Record<string, unknown> {
  return {
    id: record.id,
    kind: record.kind,
    displayName: record.displayName,
    ...(record.baseUrl !== null ? { baseUrl: record.baseUrl } : {}),
    ...(record.keyId !== null ? { keyId: record.keyId } : {}),
    ...(record.keyOrigin !== null ? { keyOrigin: record.keyOrigin } : {}),
    ...(extra?.models !== undefined && extra.models.length > 0 ? { models: [...extra.models] } : {}),
    enabled: record.enabled,
    ...(extra?.runningOnDisabledCount !== undefined && extra.runningOnDisabledCount > 0
      ? { runningOnDisabledCount: extra.runningOnDisabledCount }
      : {}),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/** Parse an owner-declared `models[]` body field: string array or refusal naming the field. */
function parseModelsField(value: unknown): { ok: true; models: string[] } | { ok: false; message: string } {
  if (value === undefined) return { ok: true, models: [] };
  if (!Array.isArray(value)) return { ok: false, message: 'models must be an array of model id strings' };
  const out: string[] = [];
  for (const m of value) {
    if (typeof m !== 'string' || m.trim() === '' || m.includes('\0')) {
      return { ok: false, message: 'models must be an array of non-empty model id strings' };
    }
    if (!out.includes(m)) out.push(m);
  }
  return { ok: true, models: out };
}

export function serializeAgent(record: StoredAgentRecord): Record<string, unknown> {
  return {
    id: record.id,
    kind: record.kind,
    displayName: record.displayName,
    ...(record.command !== null ? { command: record.command } : {}),
    ...(record.sandboxLevel !== null ? { sandboxLevel: record.sandboxLevel } : {}),
    enabled: record.enabled,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * Handle one provider/agent registry request. `method`/`path` mirror the
 * matched route; returns the envelope-ready `{status, body}` or a
 * `{status, code, message}` refusal the api layer writes verbatim.
 * `query` carries the raw query string for `?enabled=`/`?reassignTo=`.
 */
export function handleProviderAgentsRequest(input: {
  store: Store;
  seam: ProviderAgentsSeam;
  method: string;
  path: string;
  query: string;
  principal: Principal;
  scopes: readonly string[];
  body: Record<string, unknown> | null;
}): ProviderAgentsResult | PaError {
  const { store, seam } = input;
  const statExecutable = seam.statExecutable ?? defaultStatExecutable;
  const catalogue = new Set(seam.catalogueIds);

  const humanGate = (): PaError | null => {
    try {
      requireHumanPrincipal(input.principal);
      return null;
    } catch (err) {
      return failure(403, 'insufficient-scope', (err as AccountsError).message);
    }
  };
  const localGate = (): PaError | null =>
    input.principal.kind === 'remote' || !input.scopes.includes('local')
      ? failure(403, 'insufficient-scope', 'a local-scope principal is required')
      : null;

  const audit = (kind: string, id: string, changed: string[], extra?: Record<string, unknown>): void => {
    store.appendEvent({
      kind,
      actor: input.principal.id,
      payload: { id, kind: kind.split('-')[0], changed, ...extra },
    });
  };

  const enabledFilter = (): boolean | 'any' => {
    const params = new URLSearchParams(input.query);
    const raw = params.get('enabled');
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return 'any';
  };

  // R-U01b pagination contract (web-ui-consistency 1.1): list routes
  // accept `limit`/`offset` (default 25, max 100 clamped; malformed
  // refused in the envelope) and return `{rows, total}` where `total`
  // is the filtered count before slicing. Shared parser/paginator from
  // `api.ts` (same module family; no cycle — api.ts imports this
  // handler, which imports only the two pure helpers).
  const pageParams = () =>
    parsePageParams(new URL(`http://127.0.0.1/${input.query.length > 0 ? `?${input.query}` : ''}`), { limit: 25, max: 100 });
  const pageRefusal = (r: { field: 'limit' | 'offset'; raw: string }): PaError =>
    failure(400, 'bad-request', `invalid ${r.field} "${r.raw}"`);

  const pathParts = input.path.split('/').filter((p) => p !== '');
  const resource = pathParts[1]; // 'providers' | 'agents'
  const id = pathParts[2] !== undefined ? decodeURIComponent(pathParts[2]) : null;
  const action = pathParts[3] ?? null;
  const method = input.method;
  const body = input.body ?? {};

  const notFound = (what: string, key: string): PaError =>
    failure(404, 'not-found', `unknown ${what} "${key}"`);

  // ---------------------------------------------------------------- providers
  if (resource === 'providers') {
    // Live-lease count on disabled providers rides every read (design §2):
    // hub/TUI show it as text beside the Disabled state word.
    const disabledCounts = store.runningOnDisabledCount();
    const serializeWithExtras = (row: StoredProviderRecord): Record<string, unknown> =>
      serializeProvider(row, {
        models: store.listCustomModels(row.id).map((m) => m.model),
        runningOnDisabledCount: disabledCounts[row.id] ?? 0,
      });
    if (method === 'GET' && id === null) {
      const page = pageParams();
      if (!page.ok) return pageRefusal(page);
      const all = store.listProviders({ enabled: enabledFilter() }).map(serializeWithExtras);
      return { status: 200, body: paginate(all, page.limit, page.offset) };
    }
    if (method === 'GET' && id !== null && action === null) {
      const row = store.getProvider(id);
      if (row === null) return notFound('provider', id);
      return { status: 200, body: { provider: serializeWithExtras(row) } };
    }
    if (method === 'POST' && id === null) {
      const gate = humanGate();
      if (gate) return gate;
      const pid = typeof body.id === 'string' ? body.id.trim() : '';
      if (pid === '') return failure(400, 'bad-request', 'id is required');
      const kind = body.kind;
      if (kind !== 'known' && kind !== 'custom' && kind !== 'local') {
        return failure(400, 'bad-request', 'kind must be one of known, custom, local');
      }
      if (kind === 'custom' && catalogue.has(pid)) {
        return failure(409, 'provider-in-use', `provider id "${pid}" collides with a catalogue provider id; register it as kind "known" instead`);
      }
      let baseUrl: string | null = null;
      // Review item 6: a `known` record whose baseUrl is NOT the catalogue
      // URL for that id becomes `custom` (mirroring PUT's known→custom
      // conversion) — otherwise the record would claim catalogue identity
      // for an endpoint the catalogue never vouched for.
      let effectiveKind: ProviderRecordKind = kind;
      if (kind === 'custom') {
        if (typeof body.baseUrl !== 'string' || body.baseUrl.trim() === '') {
          return failure(400, 'bad-request', 'baseUrl is required for a custom provider');
        }
        baseUrl = body.baseUrl;
      } else if (kind === 'known') {
        const catalogueUrl = PROVIDER_BASE_URLS[pid] ?? null;
        if (typeof body.baseUrl === 'string' && body.baseUrl !== '') {
          baseUrl = body.baseUrl;
          // Review item 6 (residual): a known→custom conversion must fire
          // whenever the baseUrl origin is not the catalogue origin —
          // including when the id has NO catalogue entry at all (catalogueUrl
          // null): the endpoint is then by definition non-catalogue and the
          // record must not claim known identity for it.
          if (catalogueUrl === null || originOf(baseUrl) !== originOf(catalogueUrl)) {
            effectiveKind = 'custom';
          }
        } else {
          baseUrl = catalogueUrl;
        }
        if (baseUrl === null) {
          return failure(400, 'bad-request', `no catalogue base URL is known for provider "${pid}"; supply baseUrl or register as custom`);
        }
      } else {
        if (typeof body.baseUrl !== 'string' || !isLoopbackUrl(body.baseUrl)) {
          return failure(400, 'bad-request', 'baseUrl must be a loopback URL for a local provider');
        }
        baseUrl = body.baseUrl;
      }
      const keyId = typeof body.keyId === 'string' && body.keyId !== '' ? body.keyId : null;
      const displayName = typeof body.displayName === 'string' && body.displayName !== '' ? body.displayName : null;
      // Owner-declared custom models (design §5): stored as unpriced
      // listing evidence (source `custom`), never routed until attested.
      const declared = parseModelsField(body.models);
      if (!declared.ok) return failure(400, 'bad-request', declared.message);
      if (declared.models.length > 0 && effectiveKind !== 'custom') {
        return failure(400, 'bad-request', 'models may be declared only on a custom provider');
      }
      let created: StoredProviderRecord;
      try {
        created = store.withTransaction(() => {
          const row = store.insertProvider({
            id: pid,
            kind: effectiveKind,
            displayName,
            baseUrl,
            keyId,
            keyOrigin: keyId !== null ? originOf(baseUrl) : null,
          });
          if (declared.models.length > 0) store.setCustomModels(pid, declared.models);
          store.appendEvent({
            kind: 'provider-created',
            actor: input.principal.id,
            payload: { id: pid, kind: 'provider', changed: ['kind', 'displayName', 'baseUrl', ...(keyId !== null ? ['keyId'] : []), ...(declared.models.length > 0 ? ['models'] : [])] },
          });
          return row;
        });
      } catch (err) {
        if (err instanceof Error && /duplicate provider id/.test(err.message)) {
          return failure(409, 'provider-in-use', `provider id "${pid}" already exists`);
        }
        throw err;
      }
      return { status: 201, body: { provider: serializeWithExtras(created) } };
    }
    if (method === 'PUT' && id !== null && action === null) {
      const gate = humanGate();
      if (gate) return gate;
      const existing = store.getProvider(id);
      if (existing === null) return notFound('provider', id);
      const patch: {
        kind?: StoredProviderRecord['kind'];
        displayName?: string | null;
        baseUrl?: string | null;
        keyId?: string | null;
        keyOrigin?: string | null;
        attestedOrigin?: string | null;
      } = {};
      const changed: string[] = [];
      if (body.displayName !== undefined) {
        if (typeof body.displayName !== 'string') return failure(400, 'bad-request', 'displayName must be a string');
        patch.displayName = body.displayName;
        changed.push('displayName');
      }
      if (body.baseUrl !== undefined) {
        if (typeof body.baseUrl !== 'string' || body.baseUrl.trim() === '') {
          return failure(400, 'bad-request', 'baseUrl must be a non-empty string');
        }
        if (existing.kind === 'local' && !isLoopbackUrl(body.baseUrl)) {
          return failure(400, 'bad-request', 'baseUrl must be a loopback URL for a local provider');
        }
        const originChanged = originOf(body.baseUrl) !== originOf(existing.baseUrl);
        patch.baseUrl = body.baseUrl;
        changed.push('baseUrl');
        if (existing.kind === 'known') {
          patch.kind = 'custom';
          changed.push('kind');
        }
        if (originChanged && existing.keyId !== null) {
          patch.keyId = null;
          patch.keyOrigin = null;
          changed.push('keyId', 'keyOrigin');
        }
        // R-U02b review item 1: an origin change also clears the attested
        // origin — the attestation was made against the OLD origin and
        // must never silently carry to the new one (a human re-attests).
        if (originChanged && existing.attestedOrigin !== null) {
          patch.attestedOrigin = null;
          if (!changed.includes('attestedOrigin')) changed.push('attestedOrigin');
        }
      }
      let declaredModels: string[] | undefined;
      if (body.models !== undefined) {
        const declared = parseModelsField(body.models);
        if (!declared.ok) return failure(400, 'bad-request', declared.message);
        // Declared models exist only on custom records (a known→custom
        // conversion in this same request promotes the record first).
        const effectiveKind = patch.kind ?? existing.kind;
        if (effectiveKind !== 'custom') {
          return failure(400, 'bad-request', 'models may be declared only on a custom provider');
        }
        declaredModels = declared.models;
        changed.push('models');
      }
      if (body.keyId !== undefined) {
        if (patch.baseUrl !== undefined && originOf(patch.baseUrl) !== originOf(existing.baseUrl)) {
          // A new baseUrl in the same request already unbound the old key;
          // a keyId supplied alongside binds to the NEW origin.
          if (typeof body.keyId === 'string' && body.keyId !== '') {
            patch.keyId = body.keyId;
            patch.keyOrigin = originOf(patch.baseUrl ?? existing.baseUrl);
            if (!changed.includes('keyId')) changed.push('keyId');
          }
        } else if (typeof body.keyId === 'string' && body.keyId !== '') {
          patch.keyId = body.keyId;
          patch.keyOrigin = originOf(existing.baseUrl);
          changed.push('keyId');
        }
      }
      const updated = store.withTransaction(() => {
        const row = store.updateProvider(id, patch);
        if (declaredModels !== undefined) store.setCustomModels(id, declaredModels);
        store.appendEvent({
          kind: 'provider-updated',
          actor: input.principal.id,
          payload: { id, kind: 'provider', changed },
        });
        return row;
      });
      return { status: 200, body: { provider: serializeWithExtras(updated) } };
    }
    if (method === 'POST' && id !== null && (action === 'enable' || action === 'disable')) {
      const gate = action === 'enable' ? humanGate() : localGate();
      if (gate) return gate;
      if (store.getProvider(id) === null) return notFound('provider', id);
      const enable = action === 'enable';
      const updated = store.withTransaction(() => {
        const row = store.setProviderEnabled(id, enable);
        store.appendEvent({
          kind: enable ? 'provider-enabled' : 'provider-disabled',
          actor: input.principal.id,
          payload: { id, kind: 'provider', changed: ['enabled'] },
        });
        return row;
      });
      return { status: 200, body: { provider: serializeWithExtras(updated) } };
    }
    if (method === 'DELETE' && id !== null && action === null) {
      const gate = humanGate();
      if (gate) return gate;
      const existing = store.getProvider(id);
      if (existing === null) return notFound('provider', id);
      const params = new URLSearchParams(input.query);
      const reassignTo = params.get('reassignTo') ?? (typeof body.reassignTo === 'string' ? body.reassignTo : null);
      // Review item 7: the reference count is read INSIDE the delete
      // transaction (below), so the count that decides refusal/reassignment
      // is the count at commit time — a reference arriving between the
      // pre-check and the delete cannot slip past the gate.
      let refs: ReturnType<Store['providerReferenceCount']> | null = null;
      let refused: PaError | null = null;
      let staleEntries: string[] = [];
      // Snapshot the deleted provider's own allowedRunners entries BEFORE
      // the move, so a config-rewrite failure can still name them even
      // when the config file itself is the thing that broke.
      let preMoveEntries: string[] = [];
      const preRefs = store.providerReferenceCount(id);
      if (seam.configFile !== undefined && preRefs.total > 0 && reassignTo !== null) {
        try {
          preMoveEntries = (loadConfig({ userFile: seam.configFile }).get('allowedRunners') as string[])
            .filter((r) => r.startsWith(`${id}/`));
        } catch { /* file unreadable before the move too: nothing to name */ }
      }
      // Refusals ride out of the transaction via `refused` (throws would
      // roll back nothing — no writes happen before the check).
      store.withTransaction(() => {
        const current = store.providerReferenceCount(id);
        refs = current;
        if (current.total > 0) {
          if (reassignTo === null || reassignTo === '') {
            refused = failure(409, 'provider-in-use', `provider "${id}" is still referenced (${current.total} reference${current.total === 1 ? '' : 's'}: ${current.accounts} accounts, ${current.overlay} overlay, ${current.vaultKeys} vault keys, ${current.leasedTasks} leased tasks); supply ?reassignTo=<enabled provider> to move routing references`);
            return;
          }
          const target = store.getProvider(reassignTo);
          if (target === null || !target.enabled) {
            refused = failure(400, 'bad-request', `reassignTo must name an enabled provider; "${reassignTo}" is ${target === null ? 'unknown' : 'disabled'}`);
            return;
          }
        }
        if (current.total > 0 && reassignTo !== null) {
          store.reassignProviderReferences(id, reassignTo);
        }
        store.deleteProvider(id);
      });
      if (refused !== null) return refused;
      const finalRefs: ReturnType<Store['providerReferenceCount']> =
        refs ?? { total: 0, accounts: 0, overlay: 0, vaultKeys: 0, leasedTasks: 0 };
      // Config lives outside the store: rewrite allowedRunners AFTER the
      // store commit (honest, not atomic — design §3). A failure names the
      // stale entries in the response and in the audit event; the record
      // stays deleted.
      if (seam.configFile !== undefined && finalRefs.total > 0 && reassignTo !== null) {
        try {
          const current = loadConfig({ userFile: seam.configFile }).get('allowedRunners') as string[];
          const next = current.map((r) => {
            const slash = r.indexOf('/');
            return slash > 0 && r.slice(0, slash) === id ? `${reassignTo}${r.slice(slash)}` : r;
          });
          setConfigValue(seam.configFile, 'allowedRunners', next as never);
        } catch {
          // The rewrite failed: name the pre-move entries (the honest
          // record of what config still points at the deleted provider).
          // Never resurrect, never hide the partial state.
          staleEntries = preMoveEntries;
        }
      }
      audit('provider-deleted', id, ['record'], {
        ...(reassignTo !== null && finalRefs.total > 0 ? { reassignTo } : {}),
        ...(staleEntries.length > 0 ? { staleAllowedRunners: staleEntries } : {}),
      });
      return {
        status: 200,
        body: {
          deleted: true,
          ...(reassignTo !== null && finalRefs.total > 0 ? { reassignedTo: reassignTo } : {}),
          ...(staleEntries.length > 0
            ? { staleAllowedRunners: staleEntries, warning: `allowedRunners still names the deleted provider: ${staleEntries.join(', ')}` }
            : {}),
        },
      };
    }
    return failure(404, 'not-found', 'unknown providers path');
  }

  // ---------------------------------------------------------------- agents
  if (resource === 'agents') {
    if (method === 'GET' && id === null) {
      const page = pageParams();
      if (!page.ok) return pageRefusal(page);
      const all = store.listAgents({ enabled: enabledFilter() }).map(serializeAgent);
      return { status: 200, body: paginate(all, page.limit, page.offset) };
    }
    if (method === 'GET' && id !== null && action === null) {
      const row = store.getAgent(id);
      if (row === null) return notFound('agent', id);
      return { status: 200, body: { agent: serializeAgent(row) } };
    }
    if (method === 'POST' && id === null) {
      const gate = humanGate();
      if (gate) return gate;
      const aid = typeof body.id === 'string' ? body.id.trim() : '';
      if (aid === '') return failure(400, 'bad-request', 'id is required');
      if (body.kind !== undefined && body.kind !== 'custom-cli') {
        return failure(400, 'bad-request', 'kind must be custom-cli: discovered agents are seeded by discovery, never registered');
      }
      const cmd = validateCommand(body.command, statExecutable);
      if (!cmd.ok) return failure(400, 'bad-request', cmd.message);
      const lvl = validateLevel(body.sandboxLevel ?? seam.sandboxFloor, seam.sandboxFloor);
      if (!lvl.ok) return failure(400, 'bad-request', lvl.message);
      const displayName = typeof body.displayName === 'string' && body.displayName !== '' ? body.displayName : null;
      let created: StoredAgentRecord;
      try {
        created = store.withTransaction(() => {
          const row = store.insertAgent({
            id: aid,
            kind: 'custom-cli',
            displayName,
            command: cmd.argv,
            sandboxLevel: lvl.level,
          });
          store.appendEvent({
            kind: 'agent-created',
            actor: input.principal.id,
            payload: { id: aid, kind: 'agent', changed: ['kind', 'displayName', 'command', 'sandboxLevel'] },
          });
          return row;
        });
      } catch (err) {
        if (err instanceof Error && /duplicate agent id/.test(err.message)) {
          return failure(409, 'provider-in-use', `agent id "${aid}" already exists`);
        }
        throw err;
      }
      return { status: 201, body: { agent: serializeAgent(created) } };
    }
    if (method === 'PUT' && id !== null && action === null) {
      const gate = humanGate();
      if (gate) return gate;
      const existing = store.getAgent(id);
      if (existing === null) return notFound('agent', id);
      if (existing.kind === 'discovered') {
        return failure(403, 'insufficient-scope', 'discovered agents are managed by discovery');
      }
      const patch: { displayName?: string | null; command?: readonly string[] | null; sandboxLevel?: string | null } = {};
      const changed: string[] = [];
      if (body.displayName !== undefined) {
        if (typeof body.displayName !== 'string') return failure(400, 'bad-request', 'displayName must be a string');
        patch.displayName = body.displayName;
        changed.push('displayName');
      }
      if (body.command !== undefined) {
        const cmd = validateCommand(body.command, statExecutable);
        if (!cmd.ok) return failure(400, 'bad-request', cmd.message);
        patch.command = cmd.argv;
        changed.push('command');
      }
      if (body.sandboxLevel !== undefined) {
        const lvl = validateLevel(body.sandboxLevel, seam.sandboxFloor);
        if (!lvl.ok) return failure(400, 'bad-request', lvl.message);
        patch.sandboxLevel = lvl.level;
        changed.push('sandboxLevel');
      }
      const updated = store.withTransaction(() => {
        const row = store.updateAgent(id, patch);
        store.appendEvent({
          kind: 'agent-updated',
          actor: input.principal.id,
          payload: { id, kind: 'agent', changed },
        });
        return row;
      });
      return { status: 200, body: { agent: serializeAgent(updated) } };
    }
    if (method === 'POST' && id !== null && (action === 'enable' || action === 'disable')) {
      const gate = localGate();
      if (gate) return gate;
      if (store.getAgent(id) === null) return notFound('agent', id);
      const enable = action === 'enable';
      const updated = store.withTransaction(() => {
        const row = store.setAgentEnabled(id, enable);
        store.appendEvent({
          kind: enable ? 'agent-enabled' : 'agent-disabled',
          actor: input.principal.id,
          payload: { id, kind: 'agent', changed: ['enabled'] },
        });
        return row;
      });
      return { status: 200, body: { agent: serializeAgent(updated) } };
    }
    if (method === 'DELETE' && id !== null && action === null) {
      const gate = localGate();
      if (gate) return gate;
      const existing = store.getAgent(id);
      if (existing === null) return notFound('agent', id);
      if (existing.kind === 'discovered') {
        return failure(403, 'insufficient-scope', 'discovered agents are managed by discovery');
      }
      // Refused while leased (design §3): a live attempt under this agent
      // blocks the delete; disabling never kills the runner, delete waits.
      // Review item 7: the leased count is read INSIDE the delete
      // transaction, so a lease granted between check and delete cannot
      // slip past the gate.
      let leasedAtDelete = 0;
      let leasedRefusal: PaError | null = null;
      store.withTransaction(() => {
        leasedAtDelete = store.agentLeasedCount(id);
        if (leasedAtDelete > 0) {
          leasedRefusal = failure(409, 'agent-in-use', `agent "${id}" is currently leased (${leasedAtDelete} live attempt${leasedAtDelete === 1 ? '' : 's'}); disable it instead, or wait for the attempts to finish`);
          return;
        }
        store.deleteAgent(id);
        store.appendEvent({
          kind: 'agent-deleted',
          actor: input.principal.id,
          payload: { id, kind: 'agent', changed: ['record'] },
        });
      });
      if (leasedRefusal !== null) return leasedRefusal;
      return { status: 200, body: { deleted: true } };
    }
    return failure(404, 'not-found', 'unknown agents path');
  }

  return failure(404, 'not-found', 'unknown registry path');
}
