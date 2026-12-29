// Group A playground runtime admission, availability detection and
// serving-config model (learning-playgrounds tasks 3.1/3.2, DW-025/DW-026/
// DW-023; EDU-03/EDU-06; AC-15; ADR-013/019/021/026; design D4/D5):
//
// 3.1 admission/serving model for OA-33 Group A optional packs (Pyodide,
// Blockly, JupyterLite) in an opaque-origin sandboxed iframe:
// - fetched only when a profile needs them and after the R-N19 licence
//   gate — nothing fetches on a clean install, and no gate evidence
//   (explicit pass, or an injected gate probe that passes) refuses before
//   any fetch, fail-closed (the scale-floor probing precedent);
// - bytes are verified against the SHA-256 in the lock record before any
//   ready/running state; a mismatch refuses, naming the runtime;
// - self-hosted bytes only: an absolute/CDN source reference is refused
//   before any fetch;
// - Group B/C/D references refuse naming the group (OA-33; R-N19), and an
//   unknown runtime refuses fail-closed;
// - the frame posture is data here, for the serve/UI layer to compose:
//   `sandbox='allow-scripts'` never `allow-same-origin`, loaded by `src`
//   from a dedicated loopback route (never `srcdoc`), with the frame's own
//   CSP (`default-src 'none'; script-src 'self' 'wasm-unsafe-eval';
//   connect-src 'none'`) on that route only — the main Web UI CSP stays
//   byte-identical (no `wasm-unsafe-eval` there), and the frame is labelled
//   honestly as not isolation.
//
// 3.2 availability detection: pack absent / digest mismatch / frame
// unsupported / fetch failed (plus licence-gate and missing-lock-record)
// route to the D5 authored deterministic text alternative naming the
// missing runtime, with prediction/modification still submittable and no
// implicit download — the offline fallback (AC-15). Proven-installed
// self-hosted bytes verify offline; `online: false` never blocks them.
//
// SCOPE (honest): this slice is the admission + availability +
// serving-config MODEL the serve/UI layer composes over, with an injected
// fetcher. No actual iframe page bytes are served and no real network
// fetch happens here; the dedicated loopback route, the
// `script-src 'self'` opaque-origin loading verification, and the UI
// embedding remain the serving layer's work (tasks 3.1/3.2 remainder).
// Node built-ins only; no network in this module.
import { createHash, timingSafeEqual } from 'node:crypto';

/** OA-33 Group A optional-pack browser runtimes (owner, 2026-12-14; R-N19). */
export const GROUP_A_PLAYGROUND_RUNTIMES = ['pyodide', 'blockly', 'jupyterlite'] as const;

export type GroupAPlaygroundRuntime = (typeof GROUP_A_PLAYGROUND_RUNTIMES)[number];

/** OA-33 groups a runtime reference can classify into (plus `unknown`). */
export type PlaygroundRuntimeGroup = 'A' | 'B' | 'C' | 'D' | 'unknown';

/**
 * CSP for the dedicated playground-frame route only (design D4). Widened
 * directives (`'wasm-unsafe-eval'`) exist here and nowhere else.
 */
export const PLAYGROUND_FRAME_CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'";

/**
 * The main Web UI CSP, byte-identical to the API layer's `UI_CSP`
 * (packages/devweft/src/api/api.ts — the single source the serving layer
 * sends on main-UI responses). Duplicated here, as the checker duplicates
 * its executable-field list, so the unchanged-main-CSP rule is checkable
 * at this seam without a layering inversion; any drift from this pinned
 * value reads as "changed" via `isMainUiCspUnchanged`.
 */
export const PLAYGROUND_MAIN_UI_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

/** Dedicated loopback route prefix serving the frame document (never srcdoc). */
export const PLAYGROUND_FRAME_ROUTE_PREFIX = '/playground-frame/';

/** Honest labelling (brief §8.2): a sandboxed iframe is not isolation. */
export const PLAYGROUND_IFRAME_HONESTY_LABEL =
  'Sandboxed iframe runtime — a convenience execution surface, not isolation. Browser results are self-reported; only a host validator re-running the submitted code at L2 verifies evidence.';

export interface PlaygroundRuntimeRequest {
  playgroundId: string;
  /** Runtime by OA-33 name (`pyodide`, `blockly`, `jupyterlite`, …). */
  runtime: string;
  /**
   * Whether a selected profile needs this runtime. Only an explicit
   * `true` may fetch; absent/false is the clean-install case (fetch
   * nothing).
   */
  profileNeedsRuntime?: boolean | undefined;
  /** Lock record pinned at install: the SHA-256 the bytes must hash to. */
  lockRecord?: { sha256: string } | undefined;
  /**
   * Optional declared byte source. Self-hosted only: any absolute URL
   * (CDN or otherwise) refuses before fetch.
   */
  sourceUrl?: string | undefined;
  /** Authored D5 deterministic text alternative for this exercise. */
  textAlternative?: string | undefined;
}

export interface PlaygroundRuntimeDeps {
  /**
   * Injected pack-byte fetcher: the self-hosted bytes source (a local
   * installation read in production). Called only after admission, the
   * licence gate, the lock record and frame support all pass — and never
   * when the profile does not need the runtime or offline with the pack
   * absent. Counting fakes prove the no-fetch rules in tests.
   */
  fetchPackBytes?: ((runtime: GroupAPlaygroundRuntime) => Promise<Uint8Array> | Uint8Array) | undefined;
  /** R-N19 licence-gate evidence: an explicit pass for this candidate. */
  licenceGatePassed?: boolean | undefined;
  /** Injected licence-gate probe; takes precedence when configured. */
  licenceGate?: ((runtime: string) => boolean | Promise<boolean>) | undefined;
  /**
   * Whether the host context can run a sandboxed iframe (browser/TUI/
   * headless detection). Absent or not-true is frame-unsupported.
   */
  frameSupported?: boolean | (() => boolean | Promise<boolean>) | undefined;
  /** Whether the pack bytes are already installed locally (self-hosted). */
  packInstalled?: boolean | undefined;
  /** Whether a network is available; false + pack absent never downloads. */
  online?: boolean | undefined;
}

export type PlaygroundRuntimeTextAlternativeReason =
  | 'licence-gate-refused'
  | 'missing-lock-record'
  | 'frame-unsupported'
  | 'pack-absent'
  | 'fetch-failed'
  | 'digest-mismatch';

export type PlaygroundRuntimeRefusalReason = 'invalid-request' | 'refused-group' | 'cdn-source-refused';

/** Serving posture the serve/UI layer composes over (no page bytes here). */
export interface PlaygroundFrameServingConfig {
  /** Dedicated loopback route the frame loads by `src` (never srcdoc). */
  route: string;
  src: string;
  sandbox: string;
  csp: string;
  headers: Record<string, string>;
  honestyLabel: string;
}

export type PlaygroundRuntimeOutcome =
  | { status: 'not-needed'; runtime: string; detail: string }
  | {
      status: 'ready';
      runtime: GroupAPlaygroundRuntime;
      digestSha256: string;
      byteLength: number;
      serving: PlaygroundFrameServingConfig;
    }
  | {
      status: 'text-alternative';
      reason: PlaygroundRuntimeTextAlternativeReason;
      missingRuntime: string;
      detail: string;
      textAlternative: string | null;
      canSubmitPredictionAndModification: true;
    }
  | {
      status: 'refused';
      reason: PlaygroundRuntimeRefusalReason;
      detail: string;
      group?: PlaygroundRuntimeGroup | undefined;
    };

export type PlaygroundRuntimeAdmission =
  | { ok: true; runtime: GroupAPlaygroundRuntime; group: 'A' }
  | {
      ok: false;
      reason: PlaygroundRuntimeRefusalReason | 'licence-gate-refused' | 'missing-lock-record';
      detail: string;
      group: PlaygroundRuntimeGroup;
      missingRuntime: string | null;
      textAlternative: string | null;
    };

// OA-33 groups by canonical runtime name (R-N19 evidence table; owner
// decision 2026-12-14). Group A is the only group a playground may run;
// B is detect-only, C sandbox-only, D refused (R-Q08B D8) — a playground
// pack referencing any of them is refused here naming the group.
const GROUP_B_RUNTIMES: ReadonlySet<string> = new Set(['qemu', 'containerlab', 'mininet', 'renode', 'godot', 'opentofu']);
const GROUP_D_RUNTIMES: ReadonlySet<string> = new Set(['sandpack', 'killercoda', 'wokwi']);
const GROUP_A_SET: ReadonlySet<string> = new Set(GROUP_A_PLAYGROUND_RUNTIMES);

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
const DETAIL_MAX = 2000;

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** Normalise a runtime reference: lowercase, separators collapsed to `-`. */
function normalizeRuntimeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Classify a runtime reference into its OA-33 group (case/whitespace
 * insensitive; a leading token match covers `pyodide.js`-style and
 * `sandpack-hosted-bundler`-style references). Unknown names classify
 * `unknown` and are refused fail-closed by callers.
 */
export function classifyPlaygroundRuntimeReference(raw: unknown): { group: PlaygroundRuntimeGroup; runtime: string } {
  const normalized = normalizeRuntimeName(raw);
  if (normalized === '') return { group: 'unknown', runtime: '' };
  const firstToken = normalized.split('-')[0] ?? normalized;
  if (GROUP_A_SET.has(normalized)) return { group: 'A', runtime: normalized };
  if (GROUP_A_SET.has(firstToken)) return { group: 'A', runtime: firstToken };
  if (normalized.includes('juice-shop')) return { group: 'C', runtime: 'juice-shop' };
  if (GROUP_B_RUNTIMES.has(normalized)) return { group: 'B', runtime: normalized };
  if (GROUP_B_RUNTIMES.has(firstToken)) return { group: 'B', runtime: firstToken };
  if (GROUP_D_RUNTIMES.has(normalized)) return { group: 'D', runtime: normalized };
  if (GROUP_D_RUNTIMES.has(firstToken)) return { group: 'D', runtime: firstToken };
  return { group: 'unknown', runtime: normalized };
}

/** SHA-256 (hex) of pack bytes — the lock-record digest form. */
export function sha256HexOfPlaygroundPackBytes(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * Verify pack bytes against the lock record's SHA-256. Fail-closed:
 * missing bytes, a malformed expected digest, or any mismatch is false —
 * mismatched bytes are refused before running, never partially trusted.
 */
export function verifyPlaygroundPackDigest(bytes: Uint8Array | undefined, expectedSha256: unknown): boolean {
  if (bytes === undefined || typeof expectedSha256 !== 'string' || !SHA256_HEX_RE.test(expectedSha256.trim())) {
    return false;
  }
  const actual = Buffer.from(sha256HexOfPlaygroundPackBytes(bytes), 'hex');
  const expected = Buffer.from(expectedSha256.trim().toLowerCase(), 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** One route segment: URL-safe, traversal-proof (no dots/slashes survive). */
function sanitizeSegment(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned === '' ? 'playground' : cleaned;
}

/**
 * Iframe attributes for a runtime frame (design D4): `sandbox=
 * 'allow-scripts'` — never `allow-same-origin` — loaded by `src` from the
 * dedicated loopback route. There is deliberately no `srcdoc` attribute:
 * pack-controlled markup is never inlined into the embedding page.
 */
export function buildPlaygroundIframeAttributes(
  runtime: string,
  playgroundId: string,
): { sandbox: string; src: string } {
  const src = `${PLAYGROUND_FRAME_ROUTE_PREFIX}${sanitizeSegment(runtime)}/${sanitizeSegment(playgroundId)}`;
  return { sandbox: 'allow-scripts', src };
}

/**
 * The serving configuration for one runtime frame: its dedicated route,
 * sandboxed-iframe attributes, the frame route's own CSP headers (the
 * widened directives exist only here), and the honest not-isolation
 * label. The serve layer sends these headers on that route and leaves
 * the main Web UI CSP untouched.
 */
export function playgroundFrameServingConfig(runtime: string, playgroundId: string): PlaygroundFrameServingConfig {
  const attrs = buildPlaygroundIframeAttributes(runtime, playgroundId);
  return {
    route: attrs.src,
    src: attrs.src,
    sandbox: attrs.sandbox,
    csp: PLAYGROUND_FRAME_CSP,
    headers: {
      'content-security-policy': PLAYGROUND_FRAME_CSP,
      'x-content-type-options': 'nosniff',
      'cache-control': 'no-store',
    },
    honestyLabel: PLAYGROUND_IFRAME_HONESTY_LABEL,
  };
}

/**
 * True exactly when `csp` is the unchanged main Web UI CSP. Any widening
 * — `wasm-unsafe-eval` leaking onto the main UI, the frame CSP served on
 * main responses, or any other drift — reads as changed (fail-closed).
 */
export function isMainUiCspUnchanged(csp: unknown): boolean {
  return typeof csp === 'string' && csp === PLAYGROUND_MAIN_UI_CSP;
}

function textAlternativeFor(request: Record<string, unknown>): string | null {
  return nonEmptyString(request['textAlternative']);
}

function fallback(
  request: Record<string, unknown>,
  reason: PlaygroundRuntimeTextAlternativeReason,
  missingRuntime: string,
  detail: string,
): PlaygroundRuntimeOutcome {
  return {
    status: 'text-alternative',
    reason,
    missingRuntime,
    detail: truncate(detail),
    textAlternative: textAlternativeFor(request),
    canSubmitPredictionAndModification: true,
  };
}

function refusedOutcome(
  reason: PlaygroundRuntimeRefusalReason,
  detail: string,
  group?: PlaygroundRuntimeGroup,
): PlaygroundRuntimeOutcome {
  return {
    status: 'refused',
    reason,
    detail: truncate(detail),
    ...(group !== undefined ? { group } : {}),
  };
}

interface AdmissionCore {
  ok: boolean;
  runtime: GroupAPlaygroundRuntime | null;
  group: PlaygroundRuntimeGroup;
  refusal?: { reason: PlaygroundRuntimeRefusalReason; detail: string };
}

function admitRuntimeCore(request: Record<string, unknown>): AdmissionCore {
  const classified = classifyPlaygroundRuntimeReference(request['runtime']);
  if (classified.group === 'A') {
    return { ok: true, runtime: classified.runtime as GroupAPlaygroundRuntime, group: 'A' };
  }
  if (classified.group === 'B' || classified.group === 'C' || classified.group === 'D') {
    const what =
      classified.group === 'B'
        ? 'detect-only heavy tools are never installed or bundled as playground packs'
        : classified.group === 'C'
          ? 'sandbox-only runtimes are not playground browser runtimes'
          : 'hosted services are refused — learner code is never sent to a third party';
    return {
      ok: false,
      runtime: null,
      group: classified.group,
      refusal: {
        reason: 'refused-group',
        detail: `playground runtime "${truncate(classified.runtime)}" is an OA-33 Group ${classified.group} reference (${what}); the playground is refused naming Group ${classified.group} and the pack is not fetched`,
      },
    };
  }
  return {
    ok: false,
    runtime: null,
    group: 'unknown',
    refusal: {
      reason: 'invalid-request',
      detail: `unknown playground runtime "${truncate(classified.runtime)}" (closed Group A set: ${GROUP_A_PLAYGROUND_RUNTIMES.join(', ')}); refusing fail-closed, nothing is fetched`,
    },
  };
}

function isCdnOrAbsoluteSource(sourceUrl: unknown): boolean {
  if (typeof sourceUrl !== 'string') return false;
  const value = sourceUrl.trim();
  return value.startsWith('//') || /^https?:\/\//i.test(value);
}

function lockDigestOf(request: Record<string, unknown>): string | null {
  const lock = request['lockRecord'];
  if (!isRecord(lock)) return null;
  const digest = lock['sha256'];
  return typeof digest === 'string' && SHA256_HEX_RE.test(digest.trim()) ? digest.trim().toLowerCase() : null;
}

/**
 * Synchronous admission (tasks 3.1): shape, OA-33 group, self-hosted-only
 * source, R-N19 licence evidence and the lock record — all before any
 * fetch. `licenceGatePassed` is evidence the caller obtained from the
 * gate; absent evidence refuses fail-closed. Admission alone fetches
 * nothing and starts nothing.
 */
export function admitPlaygroundRuntimePack(
  input: PlaygroundRuntimeRequest,
  opts?: { licenceGatePassed?: boolean | undefined },
): PlaygroundRuntimeAdmission {
  const raw: unknown = input;
  const request: Record<string, unknown> = isRecord(raw) ? raw : {};
  const textAlternative = textAlternativeFor(request);
  const playgroundId = nonEmptyString(request['playgroundId']);
  const runtimeRaw = nonEmptyString(request['runtime']);
  if (playgroundId === null || runtimeRaw === null) {
    return {
      ok: false,
      reason: 'invalid-request',
      detail: 'playground runtime admission needs a non-empty playgroundId and runtime name',
      group: 'unknown',
      missingRuntime: runtimeRaw,
      textAlternative,
    };
  }
  const core = admitRuntimeCore(request);
  if (!core.ok) {
    return {
      ok: false,
      reason: core.refusal!.reason,
      detail: core.refusal!.detail,
      group: core.group,
      missingRuntime: core.runtime,
      textAlternative,
    };
  }
  const runtime = core.runtime as GroupAPlaygroundRuntime;
  if (isCdnOrAbsoluteSource(request['sourceUrl'])) {
    return {
      ok: false,
      reason: 'cdn-source-refused',
      detail: `runtime "${runtime}" declares an absolute/CDN source "${truncate(String(request['sourceUrl']))}"; playground packs are self-hosted bytes only (no CDN at runtime) — refused before any fetch`,
      group: 'A',
      missingRuntime: runtime,
      textAlternative,
    };
  }
  if (opts?.licenceGatePassed !== true) {
    return {
      ok: false,
      reason: 'licence-gate-refused',
      detail: `runtime "${runtime}" has no R-N19 licence-gate pass on record; the gate runs before any fetch — refused, nothing fetched`,
      group: 'A',
      missingRuntime: runtime,
      textAlternative,
    };
  }
  if (lockDigestOf(request) === null) {
    return {
      ok: false,
      reason: 'missing-lock-record',
      detail: `runtime "${runtime}" names no usable SHA-256 lock record; bytes that cannot be verified are never fetched or run`,
      group: 'A',
      missingRuntime: runtime,
      textAlternative,
    };
  }
  return { ok: true, runtime, group: 'A' };
}

async function licenceGateAllows(runtime: string, deps: PlaygroundRuntimeDeps): Promise<boolean> {
  try {
    if (typeof deps?.licenceGate === 'function') {
      return (await deps.licenceGate(runtime)) === true;
    }
    return deps?.licenceGatePassed === true;
  } catch {
    return false;
  }
}

async function frameAllows(deps: PlaygroundRuntimeDeps): Promise<boolean> {
  try {
    const probe = deps?.frameSupported;
    if (typeof probe === 'function') return (await probe()) === true;
    return probe === true;
  } catch {
    return false;
  }
}

/**
 * Resolve one playground runtime need (tasks 3.1+3.2): admit, gate,
 * verify, then either `ready` with the serving config, `not-needed` (no
 * profile need — nothing fetched), `refused` (group/CDN/invalid — nothing
 * fetched), or `text-alternative` (the D5 authored fallback naming the
 * missing runtime, prediction/modification still submittable, no implicit
 * download) for licence-gate refusal, a missing lock record, an
 * unsupported frame, an absent pack while offline, a failed fetch, or a
 * digest mismatch. Never throws to the caller; every probe failure is
 * fail-closed. Order is deliberate: provenance (group/CDN) and need
 * first, then licence + lock, then frame support, then the offline
 * pack-absent rule, then obtain-and-verify — so bytes are fetched only
 * when every earlier refusal has passed, and mismatched bytes never
 * reach `ready`.
 */
export async function resolvePlaygroundRuntime(
  input: PlaygroundRuntimeRequest,
  deps: PlaygroundRuntimeDeps,
): Promise<PlaygroundRuntimeOutcome> {
  const raw: unknown = input;
  const request: Record<string, unknown> = isRecord(raw) ? raw : {};
  const playgroundId = nonEmptyString(request['playgroundId']);
  const runtimeRaw = nonEmptyString(request['runtime']);
  if (playgroundId === null || runtimeRaw === null) {
    return refusedOutcome(
      'invalid-request',
      'resolving a playground runtime needs a non-empty playgroundId and runtime name; refusing fail-closed, nothing fetched',
    );
  }

  const core = admitRuntimeCore(request);
  if (!core.ok) {
    return refusedOutcome(core.refusal!.reason, core.refusal!.detail, core.group);
  }
  const runtime = core.runtime as GroupAPlaygroundRuntime;

  if (request['profileNeedsRuntime'] !== true) {
    return {
      status: 'not-needed',
      runtime,
      detail: `no selected profile needs the "${runtime}" Group A pack; nothing is fetched on a clean install`,
    };
  }

  if (isCdnOrAbsoluteSource(request['sourceUrl'])) {
    return refusedOutcome(
      'cdn-source-refused',
      `runtime "${runtime}" declares an absolute/CDN source "${truncate(String(request['sourceUrl']))}"; playground packs are self-hosted bytes only (no CDN at runtime) — refused before any fetch, and the frame route's connect-src 'none' would forbid it regardless`,
    );
  }

  if (!(await licenceGateAllows(runtime, deps ?? {}))) {
    return fallback(
      request,
      'licence-gate-refused',
      runtime,
      `the "${runtime}" pack has not passed the R-N19 licence gate, so it is unavailable; the authored text alternative is shown naming the missing runtime "${runtime}" and nothing is fetched`,
    );
  }

  const expectedDigest = lockDigestOf(request);
  if (expectedDigest === null) {
    return fallback(
      request,
      'missing-lock-record',
      runtime,
      `the "${runtime}" pack names no usable SHA-256 lock record, so its bytes cannot be verified; the authored text alternative is shown naming the missing runtime "${runtime}" and nothing is fetched`,
    );
  }

  if (!(await frameAllows(deps ?? {}))) {
    return fallback(
      request,
      'frame-unsupported',
      runtime,
      `this context cannot run the sandboxed iframe the "${runtime}" runtime needs (no frame support proven — e.g. TUI or headless hosts show the text alternative); the authored text alternative is shown naming the missing runtime "${runtime}" and no fetch is attempted`,
    );
  }

  if (deps?.packInstalled !== true && deps?.online === false) {
    return fallback(
      request,
      'pack-absent',
      runtime,
      `the "${runtime}" pack is not installed and there is no network; the authored text alternative is shown naming the missing runtime "${runtime}" and no download is attempted`,
    );
  }

  if (typeof deps?.fetchPackBytes !== 'function') {
    return fallback(
      request,
      'fetch-failed',
      runtime,
      `no self-hosted byte source is configured for the "${runtime}" pack, so it is unavailable; the authored text alternative is shown naming the missing runtime "${runtime}"`,
    );
  }
  let bytes: Uint8Array;
  try {
    const fetched = await deps.fetchPackBytes(runtime);
    bytes = fetched instanceof Uint8Array ? fetched : new Uint8Array(fetched as ArrayLike<number>);
  } catch (err) {
    return fallback(
      request,
      'fetch-failed',
      runtime,
      `fetching the self-hosted "${runtime}" pack bytes failed (${truncate(err instanceof Error ? err.message : String(err))}); the authored text alternative is shown naming the missing runtime "${runtime}"`,
    );
  }
  if (bytes.length === 0) {
    return fallback(
      request,
      'fetch-failed',
      runtime,
      `the self-hosted "${runtime}" pack bytes are empty, so the runtime is unavailable; the authored text alternative is shown naming the missing runtime "${runtime}"`,
    );
  }

  if (!verifyPlaygroundPackDigest(bytes, expectedDigest)) {
    return fallback(
      request,
      'digest-mismatch',
      runtime,
      `the "${runtime}" pack bytes hash to ${sha256HexOfPlaygroundPackBytes(bytes)}, not the SHA-256 ${expectedDigest} in the lock record; the runtime is refused before running and the authored text alternative is shown naming the missing runtime "${runtime}"`,
    );
  }

  return {
    status: 'ready',
    runtime,
    digestSha256: sha256HexOfPlaygroundPackBytes(bytes),
    byteLength: bytes.length,
    serving: playgroundFrameServingConfig(runtime, playgroundId),
  };
}
