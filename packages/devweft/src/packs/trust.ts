// Pack trust boundaries (R-Q03): host-derived trust tiers, quarantine,
// digest-scoped capability grants, the absolute sandbox floor for referenced
// runners/validators, and admission-side content invariants. No signing, no
// registry and no network; packs execute no code of their own.
import type {
  PackTrustTier,
  StoredPackGrant,
  StoredPackInstallation,
  StoredPackQuarantine,
  Store,
} from '../store/index.ts';
import { PackLifecycleError } from './lifecycle.ts';
import { PACK_PERMISSION_KEYS } from './manifest.ts';
import type { PackPermissionKey } from './manifest.ts';

export const UNTRUSTED_CONTENT_LABEL = 'untrusted-pack-content';

const CAPABILITY_EFFECTS: Record<PackPermissionKey, string> = {
  network: 'make network requests from host-reviewed runners (never during install)',
  shell: 'run shell commands inside host-reviewed runners',
  externalWrite: 'write files outside its own copy through host-reviewed runners',
  modelUse: 'ask a configured eligible model; free-only eligibility still applies and is never bypassed',
};

/** Plain-language effect text for one declared capability. */
export function capabilityEffect(capability: PackPermissionKey): string {
  return CAPABILITY_EFFECTS[capability];
}

/** Capabilities a manifest actually requests (true flags, or modelUse other than none). */
export function declaredCapabilities(manifest: Record<string, unknown>): PackPermissionKey[] {
  const requested = manifest.permissionsRequested;
  if (typeof requested !== 'object' || requested === null || Array.isArray(requested)) return [];
  const record = requested as Record<string, unknown>;
  return PACK_PERMISSION_KEYS.filter((key) => (key === 'modelUse' ? typeof record[key] === 'string' && record[key] !== 'none' : record[key] === true));
}

export interface PackCapabilityPrompt {
  packId: string;
  version: string;
  digest: string;
  capability: PackPermissionKey;
  effect: string;
  via: string;
}

/**
 * Prompt set for activating `installation`: its own requested capabilities
 * plus every installed dependency's own requested capabilities, each scoped
 * to that dependency's digest (never inherited). Duplicate digest/capability
 * pairs collapse to one prompt.
 */
export function packCapabilityPrompts(store: Store, installation: StoredPackInstallation): PackCapabilityPrompt[] {
  const rows: StoredPackInstallation[] = [installation];
  const deps = Array.isArray(installation.manifest.dependencies) ? installation.manifest.dependencies : [];
  for (const dep of deps) {
    if (typeof dep !== 'object' || dep === null) continue;
    const id = (dep as { id?: unknown }).id;
    if (typeof id !== 'string') continue;
    const installed = store.listPackInstallations().filter((p) => p.id === id);
    if (installed.length === 0) continue;
    const target = installed.find((p) => p.state === 'active') ?? installed[0];
    if (target && !rows.some((r) => r.digest === target.digest && r.id === target.id)) rows.push(target);
  }
  const seen = new Set<string>();
  const out: PackCapabilityPrompt[] = [];
  for (const row of rows) {
    for (const capability of declaredCapabilities(row.manifest)) {
      const key = `${row.id}\0${row.version}\0${row.digest}\0${capability}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        packId: row.id,
        version: row.version,
        digest: row.digest,
        capability,
        effect: capabilityEffect(capability),
        via: row.id === installation.id && row.digest === installation.digest ? 'own' : 'dependency',
      });
    }
  }
  return out;
}

/** Record one digest-scoped capability decision; non-interactive defaults to denied. */
export function recordPackGrant(
  store: Store,
  pack: { id: string; version: string; digest: string },
  capability: PackPermissionKey,
  decision: 'granted' | 'denied',
  decidedVia: string,
): StoredPackGrant {
  if (!PACK_PERMISSION_KEYS.includes(capability)) {
    throw new PackLifecycleError('refused', `unknown pack capability: ${String(capability)}`);
  }
  return store.recordPackGrant({ id: pack.id, version: pack.version, digest: pack.digest, capability, decision, decidedVia });
}

export interface PackCapabilityEvaluation {
  granted: PackPermissionKey[];
  denied: PackPermissionKey[];
  undecided: PackPermissionKey[];
}

/** Evaluate the current grant records for one pack copy's own declared capabilities. */
export function evaluatePackCapabilities(store: Store, installation: StoredPackInstallation): PackCapabilityEvaluation {
  const grants = store.listPackGrants({ id: installation.id, version: installation.version, digest: installation.digest });
  const granted: PackPermissionKey[] = [];
  const denied: PackPermissionKey[] = [];
  const undecided: PackPermissionKey[] = [];
  for (const capability of declaredCapabilities(installation.manifest)) {
    const grant = grants.find((g) => g.capability === capability);
    if (!grant) undecided.push(capability);
    else if (grant.decision === 'granted') granted.push(capability);
    else denied.push(capability);
  }
  return { granted, denied, undecided };
}

/** Set a host-derived trust tier (controller-mediated). A pack never raises its own tier. */
export function setPackTrustTier(
  store: Store,
  id: string,
  version: string,
  digest: string,
  tier: PackTrustTier,
): StoredPackInstallation {
  return store.setPackInstallationTier(id, version, digest, tier);
}

/** Mark an installed copy revoked: runner/validator starts are blocked; learner records stay readable. */
export function revokePack(store: Store, id: string, version: string, digest: string): StoredPackInstallation {
  return store.setPackInstallationTier(id, version, digest, 'revoked');
}

/** Record a quarantine row naming the reason; same-digest re-import stays refused until cleared. */
export function quarantinePack(
  store: Store,
  input: { id: string; version: string; digest: string; reason: string },
): StoredPackQuarantine {
  return store.recordPackQuarantine(input);
}

/** Clear a quarantine record explicitly (the only way past the same-digest refusal). */
export function clearPackQuarantine(store: Store, id: string, version: string, digest: string): boolean {
  return store.clearPackQuarantine(id, version, digest);
}

/** Return the active quarantine row for a pack digest, or null. */
export function activePackQuarantine(store: Store, id: string, version: string, digest: string): StoredPackQuarantine | null {
  const row = store.getPackQuarantine(id, version, digest);
  return row !== null && row.clearedAt === null ? row : null;
}

export type PackExecutionRole = 'runner' | 'validator';

export type PackExecutionFloor =
  | { ok: true; level: 'L1' | 'L2'; sealed: boolean }
  | { ok: false; required: 'L1' | 'L2'; reason: string };

/**
 * Absolute sandbox floor for host-reviewed runners and validators referenced
 * by a pack: runners need L1, validators need sealed L2. No L0 fallback; a
 * missing level refuses with an honest reduced-isolation message. Plain data
 * reading needs no sandbox level and never calls this.
 */
export function packExecutionFloor(role: PackExecutionRole, available: readonly string[]): PackExecutionFloor {
  const required: 'L1' | 'L2' = role === 'validator' ? 'L2' : 'L1';
  const has = required === 'L2' ? available.includes('L2') : available.includes('L1') || available.includes('L2');
  if (has) return { ok: true, level: required, sealed: required === 'L2' };
  const what = required === 'L2' ? 'sealed L2' : 'L1';
  const fallback = available.includes('L0') ? ' this host only has L0 reduced isolation' : '';
  return {
    ok: false,
    required,
    reason: `pack ${role} requires ${what} sandbox level which is unavailable on this host;${fallback || ' no lower level is used as a fallback'}`,
  };
}

/** Wrap pack text as labelled untrusted content for any model context (EDU-09). */
export function labelUntrustedPackContent(text: string): { label: typeof UNTRUSTED_CONTENT_LABEL; content: string } {
  return { label: UNTRUSTED_CONTENT_LABEL, content: text };
}

/** Find remote asset URLs in pack text. Read-only: nothing is ever fetched by this function. */
export function findPackRemoteAssets(text: string): string[] {
  const scheme = 'https' + '?:\\/\\/';
  const matches = text.match(new RegExp(scheme + '[^\\s)"\'<>]+', 'gi')) ?? [];
  return [...new Set(matches)].sort();
}

/**
 * Admission-side content policy check: remote tracking assets are reported so
 * the reader can keep them inert (never auto-fetched), and prompt-like text
 * stays data only. Returns metadata only; performs no network request.
 */
export function inspectPackContentPolicy(text: string): { remoteAssets: string[]; untrustedLabel: typeof UNTRUSTED_CONTENT_LABEL } {
  return { remoteAssets: findPackRemoteAssets(text), untrustedLabel: UNTRUSTED_CONTENT_LABEL };
}
