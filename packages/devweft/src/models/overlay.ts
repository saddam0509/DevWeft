// Model overlay: reviewed local overlay file for M1-14 (#31)
// ---------------------------------------------------------------
// DevWeft reads a user-level reviewed-overlay.json at startup and turns
// each entry that also appears in allowedRunners into an eligible candidate.
// The whole file is refused when it is not owner-only, fails validation,
// lacks review fields, or declares a gateway route.
// This module is pure (no I/O in overlayCandidates); loadReviewedOverlay
// does the file I/O and stat checks. Tests inject stat and read to keep
// everything deterministic and offline.
// ---------------------------------------------------------------

import { mkdirSync, renameSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, win32 } from 'node:path';

import { Platform } from '../platform/index.ts';
import type { OwnerOnlyDirCheck } from '../platform/index.ts';
import type { Candidate } from './index.ts';

/**
 * The reviewed local overlay entry fields.
 * Fields follow the schema design from design.md:
 * schema, entries[] with one entry per provider+model.
 */
export interface ReviewedOverlayEntry {
  /** Must be one of: local, api-key, free-tier, subscription-cli */
  access: string;
  /** True when the provider trains on prompts; undefined means not stated. */
  trainsOnPrompts?: boolean | undefined;
  /** Zero or more cost cents; absent → price unknown. */
  cost?: { input?: number; output?: number } | undefined;
  /** Optional; if absent the entry has no context limit. */
  limit?: { context?: number } | undefined;
  /** Tool calls permitted for this model. */
  toolCall: boolean;
  /** Model/provider that this entry is for. */
  provider: string;
  /** Model name that this entry is for. */
  model: string;
  /** Who reviewed this entry (e.g. 'owner'). */
  reviewedBy: string;
  /** When the review happened (ISO date string). */
  reviewedAt: string;
  /** Human-readable evidence for the review. */
  evidence: string;
  /**
   * Maps env var names to vault key IDs whose secrets should be injected
   * into the worker environment. The overlay file is owner-reviewed, so
   * this is a deliberate owner decision — not an accidental leak.
   * Example: `{ "OMNIROUTE_API_KEY": "key-wcflJeXU4MJb" }`
   */
  secretEnv?: Record<string, string> | undefined;
  /** When present and true, the entry requires M2 route evidence and the
   *  whole file is refused in M1 with gateway-route-evidence-required. */
  gateway?: boolean;
  /**
   * R-U02b re-review item 1: the provider origin (`scheme://host[:port]`)
   * this attestation was made against, stamped per entry by serve at
   * write time. The attestation joins only while the provider's CURRENT
   * origin still equals this per-(provider, model) stamp — attesting
   * model B at a new origin must never resurrect model A's stale 0/0.
   * Absent on pre-registry entries (legacy join behaviour).
   */
  attestedOrigin?: string | undefined;
}

/** Result of loading a reviewed overlay file. */
export interface ReviewedOverlayResult {
  /** Entries parsed and validated from the file. Empty when the file is
   *  refused (no overlay candidates produced). */
  entries: ReadonlyArray<ReviewedOverlayEntry>;
  /** Refusal reason when the whole file is rejected; undefined when the
   *  file loads cleanly.  When present, entries is always []. */
  refused?: { reason: string; detail?: string };
}

/**
 * Load and validate a reviewed-overlay.json at the given path.
 *
 * The caller passes optional `stat` and `read` overrides so that tests
 * can inject stat (for ownership checks) and read (for file content)
 * without hitting the real filesystem.
 *
 * Returns `{entries: [...], refused: undefined}` when the file is valid.
 * Returns `{entries: [], refused: {reason, detail}}` when the file is
 * refused for any reason.  On file-not-found: `{entries: [], refused: undefined}`
 * (no error, just no overlay candidates).
 *
 * Stateless checks:
 *   - schema must be exactly "urn:devweft:schema:reviewed-overlay:v1"
 *   - entries array, each entry must have all required keys present
 *   - unknown entry keys are rejected (file refused)
 *   - `gateway: true` → refuses whole file with `gateway-route-evidence-required`
 *   - access must be one of: local, api-key, free-tier, subscription-cli
 *   - `reviewedBy`, `reviewedAt`, `evidence` must be present on every entry
 *
 * Stateful checks:
 *   - POSIX: `uid` from `stat` must equal `process.getuid()` and
 *     `(mode & 0o077)` must be `0` (owner-only, 0600).
 *   - Windows: a real ACL check on the containing directory (owner-only
 *     root ⇒ file protected); a non-owner-only directory refuses the file.
 *
 * @param path          Path to the reviewed-overlay.json file
 * @param options.stat  Override for `statSync`; when omitted the real
 *                      `statSync` runs.  Must provide `mode` and `uid` fields
 *                      in the returned object.
 * @param options.read  Override for `readFileSync`; when omitted the real
 *                      `readFileSync` runs.  Returns the raw JSON text.
 * @returns             {entries, refused?} result object
 *
 * Security: only the user-level config root is read; never a project .devweft
 * directory.  The function refuses the whole file on any validation,
 * review-field, ownership or mode failure.  Gateway entries are refused in M1.
 */
export const REVIEWED_OVERLAY_SCHEMA = 'urn:devweft:schema:reviewed-overlay:v1';

/** The user confirmation behind an overlay write (ADR-041 decision 3). */
export interface OverlayConfirmation {
  reviewedBy: string;
  acknowledged: boolean;
  evidence: string;
}

/** Outcome of `appendOverlayEntry`: the stored entry, or a named refusal. */
export type AppendOverlayResult =
  | { ok: true; entry: ReviewedOverlayEntry }
  | { ok: false; reason: string };

const OVERLAY_ENTRY_KEYS = new Set([
  'provider', 'model', 'access', 'cost', 'limit', 'toolCall',
  'trainsOnPrompts', 'reviewedBy', 'reviewedAt', 'evidence', 'gateway', 'attestedOrigin', 'secretEnv',
]);
const AUTHORISED_ACCESS_VALUES = new Set(['local', 'api-key', 'free-tier', 'subscription-cli']);

/**
 * Validate one overlay entry with exactly the loader's rules (shared by
 * the loader's per-entry checks and the write path, M9-05 D1). Returns
 * every issue found (empty = valid) plus the gateway refusal reason
 * when `gateway: true`. `null` entries and non-objects are refused.
 */
export function validateOverlayEntry(entry: unknown): { issues: string[]; gateway: boolean } {
  const issues: string[] = [];
  if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
    return { issues: ['entry-not-object'], gateway: false };
  }
  const e = entry as Record<string, unknown>;
  for (const key of Object.keys(e)) {
    if (!OVERLAY_ENTRY_KEYS.has(key)) issues.push(`unknown-key:${key}`);
  }
  for (const key of ['provider', 'model', 'access', 'toolCall', 'reviewedBy', 'reviewedAt', 'evidence']) {
    if (!(key in e)) issues.push(`missing-${key}`);
  }
  for (const key of ['provider', 'model', 'access', 'reviewedBy', 'reviewedAt', 'evidence']) {
    if (key in e) {
      const value = e[key];
      if (typeof value !== 'string' || value === '') issues.push(`${key}-empty-or-not-string`);
    }
  }
  if ('toolCall' in e && typeof e.toolCall !== 'boolean') issues.push('toolCall-not-boolean');
  if ('trainsOnPrompts' in e && e.trainsOnPrompts !== undefined && typeof e.trainsOnPrompts !== 'boolean') {
    issues.push('trainsOnPrompts-not-boolean');
  }
  if ('gateway' in e && e.gateway !== undefined && typeof e.gateway !== 'boolean') {
    issues.push('gateway-not-boolean');
  }
  // attestedOrigin, when present: a non-empty origin string
  // (`scheme://host[:port]` shape — the candidates join compares it
  // verbatim against the provider row's current origin).
  if ('attestedOrigin' in e && e.attestedOrigin !== undefined) {
    const origin = e.attestedOrigin;
    if (typeof origin !== 'string' || origin === '' || !/^[a-z][a-z0-9+.-]*:\/\/[^/\s]+$/i.test(origin)) {
      issues.push('attestedOrigin-invalid');
    }
  }
  if ('cost' in e && e.cost !== undefined) {
    const cost = e.cost;
    if (typeof cost !== 'object' || cost === null || Array.isArray(cost)) {
      issues.push('cost-not-object');
    } else {
      const c = cost as Record<string, unknown>;
      for (const key of Object.keys(c)) {
        if (key !== 'input' && key !== 'output') issues.push('cost-unknown-key');
        const value = c[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) issues.push('cost-invalid');
      }
    }
  }
  if ('limit' in e && e.limit !== undefined) {
    const limit = e.limit;
    if (typeof limit !== 'object' || limit === null || Array.isArray(limit)) {
      issues.push('limit-not-object');
    } else {
      const l = limit as Record<string, unknown>;
      for (const key of Object.keys(l)) {
        if (key !== 'context') issues.push('limit-unknown-key');
      }
      const context = l.context;
      if (typeof context !== 'number' || !Number.isInteger(context) || context <= 0) {
        issues.push('limit-context-invalid');
      }
    }
  }
  if ('access' in e && typeof e.access === 'string' && e.access !== '' && !AUTHORISED_ACCESS_VALUES.has(e.access)) {
    issues.push(`bad-access:${e.access}`);
  }
  if ('secretEnv' in e && e.secretEnv !== undefined) {
    if (typeof e.secretEnv !== 'object' || e.secretEnv === null || Array.isArray(e.secretEnv)) {
      issues.push('secretEnv-not-object');
    } else {
      for (const [k, v] of Object.entries(e.secretEnv as Record<string, unknown>)) {
        if (typeof k !== 'string' || !/^[A-Z_][A-Z0-9_]*$/.test(k)) issues.push(`secretEnv-bad-key:${k}`);
        if (typeof v !== 'string' || v === '') issues.push(`secretEnv-bad-value:${k}`);
      }
    }
  }
  return { issues, gateway: e.gateway === true };
}

/** Narrow an already-validated entry object to the stored shape. */
function toStoredEntry(entry: Record<string, unknown>): ReviewedOverlayEntry {
  return {
    provider: entry.provider as string,
    model: entry.model as string,
    access: entry.access as string,
    cost: entry.cost as ReviewedOverlayEntry['cost'],
    limit: entry.limit as ReviewedOverlayEntry['limit'],
    toolCall: entry.toolCall as boolean,
    trainsOnPrompts: entry.trainsOnPrompts as boolean | undefined,
    reviewedBy: entry.reviewedBy as string,
    reviewedAt: entry.reviewedAt as string,
    evidence: entry.evidence as string,
    ...(typeof entry.attestedOrigin === 'string' && entry.attestedOrigin !== ''
      ? { attestedOrigin: entry.attestedOrigin }
      : {}),
    ...(entry.gateway === true ? { gateway: true } : {}),
    ...(entry.secretEnv !== undefined && typeof entry.secretEnv === 'object' && !Array.isArray(entry.secretEnv)
      ? { secretEnv: entry.secretEnv as Record<string, string> }
      : {}),
  };
}

/**
 * Append (or replace, by provider/model) one confirmed entry in the
 * reviewed-overlay file (M9-05, ADR-041 decision 3). Refuses without
 * `confirmation.acknowledged === true`, refuses gateway routes and any
 * entry the loader would refuse, and refuses to rewrite an existing
 * file that does not load cleanly. The stored `reviewedBy`/`evidence`
 * come from the confirmation and `reviewedAt` from `nowIso` (the
 * controller clock) — never from the entry itself. The write is atomic
 * (sibling temp at 0600 + rename, the config/write.ts pattern); on
 * Windows the owner-only ACL is re-applied through the platform module.
 */
export function appendOverlayEntry(
  path: string,
  entry: ReviewedOverlayEntry,
  confirmation: OverlayConfirmation,
  nowIso: string,
): AppendOverlayResult {
  if (confirmation.acknowledged !== true) {
    return { ok: false, reason: 'confirmation-not-acknowledged' };
  }
  if (typeof confirmation.reviewedBy !== 'string' || confirmation.reviewedBy === '') {
    return { ok: false, reason: 'confirmation-reviewedBy-missing' };
  }
  if (typeof confirmation.evidence !== 'string' || confirmation.evidence === '') {
    return { ok: false, reason: 'confirmation-evidence-missing' };
  }
  if (typeof nowIso !== 'string' || nowIso === '') {
    return { ok: false, reason: 'reviewedAt-missing' };
  }
  // The confirmation is the evidence the user accepted: a non-empty
  // entry evidence that disagrees with it is refused rather than
  // silently replaced; an empty entry evidence takes the confirmation's.
  if (typeof entry.evidence === 'string' && entry.evidence !== '' && entry.evidence !== confirmation.evidence) {
    return { ok: false, reason: 'confirmation-evidence-mismatch' };
  }
  const candidate: Record<string, unknown> = {
    ...(entry as unknown as Record<string, unknown>),
    reviewedBy: confirmation.reviewedBy,
    reviewedAt: nowIso,
    evidence: confirmation.evidence,
  };
  const { issues, gateway } = validateOverlayEntry(candidate);
  if (gateway) return { ok: false, reason: 'gateway-route-evidence-required' };
  if (issues.length > 0) return { ok: false, reason: issues[0] as string };
  const stored = toStoredEntry(candidate);

  // Merge into the current file. An existing file that does not load
  // cleanly is never overwritten — the owner fixes it by hand first.
  let existing: ReviewedOverlayEntry[] = [];
  let statResult: ReturnType<typeof statSync> | undefined;
  try {
    statResult = statSync(path);
  } catch (err) {
    if ((err as { code?: string }).code !== 'ENOENT') {
      return { ok: false, reason: 'overlay-file-unreadable' };
    }
  }
  if (statResult !== undefined) {
    const loaded = loadReviewedOverlay(path);
    if (loaded.refused) return { ok: false, reason: loaded.refused.reason };
    existing = [...loaded.entries];
  }
  const keyOf = (e: ReviewedOverlayEntry): string => `${e.provider}/${e.model}`;
  const merged = existing.filter((e) => keyOf(e) !== keyOf(stored));
  merged.push(stored);

  const dir = dirname(path);
  mkdirSync(dir, { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  const text = JSON.stringify({ schema: REVIEWED_OVERLAY_SCHEMA, entries: merged }, null, 2) + '\n';
  writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, path);
  if (process.platform === 'win32') {
    // ADR-032: keep the directory owner-only through the platform ACL.
    Platform.applyOwnerOnlyAcl(dir);
  }
  return { ok: true, entry: stored };
}

/** Outcome of the shared owner-only file check. */
export type OwnerOnlyCheck =
  | { ok: true }
  | { ok: false; reason: string; detail: string };

/** Injectable seams for the shared owner-only file check (Windows ACL). */
export interface OwnerOnlyFileOptions {
  /** Containing-directory ACL check on Windows; defaults to the platform check. */
  aclCheck?: OwnerOnlyDirCheck | undefined;
  /** Node platform string; defaults to process.platform. */
  platform?: string | undefined;
}

/**
 * Shared owner-only file check (M2-08a task 1.4; M8-02 for Windows): stat
 * first; on POSIX the file must be owned by the current user and not
 * group- or world-readable. On Windows the file's own ACL and its
 * containing directory's ACL are both read back — an independently
 * permissive explicit ACE on the child fails even under an owner-only
 * root, and a non-owner-only directory refuses. Used by
 * `loadReviewedOverlay` here and by the gateway-token reader in
 * `cli/serve.ts`, so both files follow identical rules. An absent file
 * is not an error: it simply yields no entries/token (stat runs before
 * any ACL work).
 */
export function checkOwnerOnlyFile(
  path: string,
  statOverride?: typeof statSync,
  options?: OwnerOnlyFileOptions,
): OwnerOnlyCheck | { absent: true } {
  let ownStat;
  try {
    ownStat = statOverride?.(path) ?? statSync(path);
  } catch (err) {
    if ((err as { code?: string }).code === 'ENOENT') return { absent: true };
    return { ok: false, reason: 'owner-only-file-unreadable', detail: 'cannot-stat' };
  }
  const platform = options?.platform ?? process.platform;
  if (platform === 'win32') {
    if (typeof ownStat.isFile === 'function' && !ownStat.isFile()) {
      return { ok: false, reason: 'owner-only-file-not-regular', detail: `not-regular:${path}` };
    }
    const check = options?.aclCheck;
    const fileCheck = (check ?? Platform.ownerOnlyPathCheck)(path);
    if (!fileCheck.ok) {
      return { ok: false, reason: 'owner-only-file-not-owner-only', detail: `file:${path}:${fileCheck.problems.join('; ')}` };
    }
    const dir = platform === 'win32' ? win32.dirname(path) : dirname(path);
    const dirCheck = (check ?? Platform.ownerOnlyDirCheck)(dir);
    if (!dirCheck.ok) {
      return { ok: false, reason: 'owner-only-dir-not-owner-only', detail: `dir:${dir}:${dirCheck.problems.join('; ')}` };
    }
    return { ok: true };
  }
  const realUid = typeof process !== 'undefined' && process.getuid ? process.getuid() : 0;
  if (ownStat.uid !== undefined && ownStat.mode !== undefined) {
    if (ownStat.uid !== realUid) {
      return { ok: false, reason: 'owner-only-file-not-owner', detail: `uid:${ownStat.uid}!=${realUid}` };
    }
    if ((ownStat.mode & 0o077) !== 0) {
      return { ok: false, reason: 'owner-only-file-mode-not-owner-only', detail: `mode:${ownStat.mode.toString(8)}` };
    }
  }
  return { ok: true };
}

type RefusedResult = { entries: []; refused: { reason: string; detail?: string } };

function refused(reason: string, detail: string): RefusedResult {
  return { entries: [], refused: { reason, detail } };
}

export function loadReviewedOverlay(
  path: string,
  options?: {
    stat?: typeof statSync;
    read?: typeof readFileSync;
    aclCheck?: OwnerOnlyDirCheck | undefined;
    platform?: string | undefined;
  }
): ReviewedOverlayResult {
  // --- ownership / ACL check FIRST -----------------------------------------
  // Content from a file that is not owner-only is never trusted, let alone read.
  const ownerCheck = checkOwnerOnlyFile(path, options?.stat, {
    aclCheck: options?.aclCheck,
    platform: options?.platform,
  });
  if ('absent' in ownerCheck) return { entries: [] };
  if (!ownerCheck.ok) {
    if (ownerCheck.reason === 'owner-only-file-unreadable') {
      return refused('overlay-file-unreadable', ownerCheck.detail);
    }
    if (ownerCheck.reason === 'owner-only-file-not-owner') {
      return refused('overlay-file-not-owner', ownerCheck.detail);
    }
    if (ownerCheck.reason === 'owner-only-file-not-regular') {
      return refused('overlay-file-not-regular', ownerCheck.detail);
    }
    if (ownerCheck.reason === 'owner-only-file-not-owner-only') {
      return refused('overlay-file-not-owner-only', ownerCheck.detail);
    }
    if (ownerCheck.reason === 'owner-only-dir-not-owner-only') {
      return refused('overlay-dir-not-owner-only', ownerCheck.detail);
    }
    return refused('overlay-file-mode-not-owner-only', ownerCheck.detail);
  }

  // --- read the file -------------------------------------------------------
  let raw: string;
  try {
    const readResult = options?.read?.(path);
    raw = typeof readResult === 'string' ? readResult : (readResult ?? readFileSync(path, 'utf8')).toString('utf8');
  } catch (err) {
    // Only ENOENT means "no overlay"; any other read error refuses the file.
    if ((err as { code?: string }).code === 'ENOENT') return { entries: [] };
    return refused('overlay-file-unreadable', 'cannot-read');
  }

  // --- parse JSON ----------------------------------------------------------
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return refused('overlay-invalid', 'invalid-json');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return refused('overlay-invalid', 'not-an-object');
  }

  // --- validate top-level keys ---------------------------------------------
  for (const key of Object.keys(parsed)) {
    if (key !== 'schema' && key !== 'entries') {
      return refused('overlay-invalid', `unknown-key:${key}`);
    }
  }

  const root = parsed as { schema?: unknown; entries?: unknown };
  if (
    typeof root.schema !== 'string' ||
    root.schema !== 'urn:devweft:schema:reviewed-overlay:v1'
  ) {
    return refused('overlay-invalid', 'bad-schema');
  }

  if (!Array.isArray(root.entries)) {
    return refused('overlay-invalid', 'entries-not-array');
  }

  // --- validate each entry (field types are checked, not just key presence) -
  const entries: ReviewedOverlayEntry[] = [];
  for (let i = 0; i < root.entries.length; i += 1) {
    const entry = root.entries[i];
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
      return refused('overlay-invalid', `entries.${i}.not-object`);
    }

    // Required keys present
    const requiredKeys = ['provider', 'model', 'access', 'toolCall', 'reviewedBy', 'reviewedAt', 'evidence'];
    for (const key of requiredKeys) {
      if (!(key in entry)) {
        return refused('overlay-entry-incomplete', `entries.${i}.missing-${key}`);
      }
    }

    // Unknown keys are rejected
    const allowedEntryKeys = new Set([
      'provider', 'model', 'access', 'cost', 'limit', 'toolCall',
      'trainsOnPrompts', 'reviewedBy', 'reviewedAt', 'evidence', 'gateway', 'attestedOrigin', 'secretEnv',
    ]);
    for (const key of Object.keys(entry)) {
      if (!allowedEntryKeys.has(key)) {
        return refused('overlay-invalid', `entries.${i}.unknown-key:${key}`);
      }
    }

    // Field types: non-empty strings for identity/review fields. An empty
    // review field is incomplete evidence; an empty/absent provider or model
    // cannot identify the runner at all.
    for (const key of ['provider', 'model', 'reviewedBy', 'reviewedAt', 'evidence']) {
      const value = entry[key];
      if (typeof value !== 'string' || value === '') {
        return refused('overlay-entry-incomplete', `entries.${i}.${key}`);
      }
    }

    if (typeof entry.toolCall !== 'boolean') {
      return refused('overlay-invalid', `entries.${i}.toolCall`);
    }
    if ('trainsOnPrompts' in entry && typeof entry.trainsOnPrompts !== 'boolean') {
      return refused('overlay-invalid', `entries.${i}.trainsOnPrompts`);
    }
    if ('gateway' in entry && typeof entry.gateway !== 'boolean') {
      return refused('overlay-invalid', `entries.${i}.gateway`);
    }
    if ('attestedOrigin' in entry && entry.attestedOrigin !== undefined) {
      const origin = entry.attestedOrigin;
      if (typeof origin !== 'string' || origin === '' || !/^[a-z][a-z0-9+.-]*:\/\/[^/\s]+$/i.test(origin)) {
        return refused('overlay-invalid', `entries.${i}.attestedOrigin`);
      }
    }

    // cost, when present: only input/output, each a finite number >= 0.
    if ('cost' in entry && entry.cost !== undefined) {
      const cost = entry.cost;
      if (typeof cost !== 'object' || cost === null || Array.isArray(cost)) {
        return refused('overlay-invalid', `entries.${i}.cost`);
      }
      for (const key of Object.keys(cost)) {
        if (key !== 'input' && key !== 'output') {
          return refused('overlay-invalid', `entries.${i}.cost`);
        }
        const value = cost[key];
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
          return refused('overlay-invalid', `entries.${i}.cost`);
        }
      }
    }

    // limit, when present: only context, a positive integer.
    if ('limit' in entry && entry.limit !== undefined) {
      const limit = entry.limit;
      if (typeof limit !== 'object' || limit === null || Array.isArray(limit)) {
        return refused('overlay-invalid', `entries.${i}.limit`);
      }
      for (const key of Object.keys(limit)) {
        if (key !== 'context') {
          return refused('overlay-invalid', `entries.${i}.limit`);
        }
      }
      const context = limit.context;
      if (typeof context !== 'number' || !Number.isInteger(context) || context <= 0) {
        return refused('overlay-invalid', `entries.${i}.limit`);
      }
    }

    // Access must be authorised
    const authorised = new Set(['local', 'api-key', 'free-tier', 'subscription-cli']);
    if (!authorised.has(entry.access)) {
      return refused('overlay-invalid', `entries.${i}.bad-access:${entry.access}`);
    }

    // Gateway: true rejects the whole file in M1
    if (entry.gateway === true) {
      return refused('gateway-route-evidence-required', `entries.${i}.gateway-true`);
    }

    // Collect the validated entry
    const validatedEntry: ReviewedOverlayEntry = {
      access: entry.access,
      trainsOnPrompts: entry.trainsOnPrompts,
      cost: entry.cost,
      limit: entry.limit,
      toolCall: entry.toolCall,
      provider: entry.provider,
      model: entry.model,
      reviewedBy: entry.reviewedBy,
      reviewedAt: entry.reviewedAt,
      evidence: entry.evidence,
      ...(typeof entry.attestedOrigin === 'string' && entry.attestedOrigin !== ''
        ? { attestedOrigin: entry.attestedOrigin }
        : {}),
      ...(entry.gateway === true ? { gateway: true } : {}),
      ...(entry.secretEnv !== undefined && typeof entry.secretEnv === 'object' && !Array.isArray(entry.secretEnv)
        ? { secretEnv: entry.secretEnv as Record<string, string> }
        : {}),
    };
    entries.push(validatedEntry);
  }

  return { entries };
}

/**
 * Convert reviewed overlay entries into `Candidate` values, filtering only
 * those whose `provider/model` key appears in `allowedRunners`.
 *
 * For each matching entry, the returned candidate carries the overlay data:
 *   - `entry` populated from the overlay entry (cost, limit, toolCall)
 *   - `listed: true` (the owner's review standing in for a listing, until M2)
 *   - `overlay` holding `{access, trainsOnPrompts}`
 *
 * Non-matching entries are silently dropped; the caller (serve) is responsible
 * for merging these candidates with the bare ones from `allowedRunners`.
 *
 * @param entries       The overlay entries from `loadReviewedOverlay`
 * @param allowedRunners  Array of `provider/model` strings (e.g. `['acme/reasoning-model', 'local/llama']`)
 * @returns             Candidate[] — only entries whose key is in allowedRunners
 */
export function overlayCandidates(entries: ReadonlyArray<ReviewedOverlayEntry>, allowedRunners: string[]): Candidate[] {
  const result: Candidate[] = [];
  const runnerMap = new Map(allowedRunners.map(k => [k, true]));

  for (const entry of entries) {
    const key = `${entry.provider}/${entry.model}`;
    if (runnerMap.has(key)) {
      const hasSecretEnv = entry.secretEnv !== undefined && Object.keys(entry.secretEnv).length > 0;
      result.push({
        provider: entry.provider,
        model: entry.model,
        entry: {
          cost: entry.cost,
          limit: entry.limit,
          tool_call: entry.toolCall,
        },
        listed: true,
        overlay: {
          access: entry.access,
          trainsOnPrompts: entry.trainsOnPrompts,
        },
        ...(hasSecretEnv ? { account: { id: `overlay:${key}`, signedIn: true } } : {}),
      } satisfies Candidate);
    }
  }
  return result;
}
