// Loopback HTTP/JSON + SSE server (ADR-018): `node:http` bound to 127.0.0.1
// only, one `admit()` gate before every route, the shared error envelope,
// `GET /v1/version`, store-backed task reads, and an SSE stream resumed by
// `Last-Event-ID`. Write routes delegate to an injected handler; the
// controller module is never imported here (M1-06/M1-11). UI sessions are
// stored hashed in the durable store (ADR-017/018, M1-04b) — hashing stays
// here, storage is the store port's; no sidecar database file exists.
import http from 'node:http';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { VERSION } from '../index.ts';
import type { UpdateCheckResult } from '../update/index.ts';
import { createRedactor } from '../log/index.ts';
import type { RouterApiSeam } from './router.ts';
import type { Redactor } from '../log/index.ts';
import { DEFAULT_LEADERSHIP_MIN_HOLD_MS, DEFAULT_LEADERSHIP_TTL_MS } from '../store/index.ts';
import type { Store, StoredAccount, StoredEvent, StoredSkillIntake, StoredVaultKey } from '../store/index.ts';
import { NOTE_MAX_CHARS, cleanNoteText, integrationConflicts, listTaskNotes } from '../controller/index.ts';
import { catalogueStatus } from '../catalogue/index.ts';
import { listResourceCatalogue, resourceCatalogueStatus } from '../resources/index.ts';
import { skillPathsFor, verdictFor } from '../skills/index.ts';
import type { SkillPathPlatform } from '../skills/index.ts';
import { describeForApproval } from '../plugins/index.ts';
import { serializeVaultKey, VaultError } from '../vault/index.ts';
import { isSecretName } from '../projectfiles/index.ts';
import type { VaultStatus } from '../vault/index.ts';
import { admit } from './admit.ts';
import { createPhone } from './phone.ts';
import type { Phone, ReconfirmRoute } from './phone.ts';
import { handleProviderAgentsRequest } from './provider-agents.ts';
import type { ProviderAgentsSeam } from './provider-agents.ts';
import { requireBearerToken } from './token.ts';
import { ApiError } from './types.ts';
import type { TaskConversationBody, TaskConversationEntry } from './types.ts';
import { serializeSession } from '../sessions/index.ts';
import { redactRemoteUrl } from '../remote/index.ts';
import type { SessionService } from '../sessions/index.ts';
import type {
  AdmitInput,
  ApiServer,
  ApiServerOptions,
  Principal,
  RouteDecl,
  Scope,
  TaskCommandRequest,
  TaskCommandResult,
  UiAssetSource,
} from './types.ts';

const DEFAULT_API_VERSION = '1.0.0';
const COOKIE_NAME = 'dw_session';
/** The port this request reached: the session cookie name carries it (cookies ignore ports). */
function localPort(req: import('node:http').IncomingMessage): number {
  return req.socket.localPort ?? 0;
}
// M7-03 remote access (ADR-027): pairing codes live 5 minutes, remote
// sessions 12 h; the session cookie is a `__Host-` cookie.
const REMOTE_COOKIE_NAME = '__Host-dw_remote';
const PAIRING_TTL_MS = 5 * 60_000;
const REMOTE_SESSION_TTL_MS = 12 * 3_600_000;
// M8-04 (DW-003): UI bootstrap token lives 1 hour so a human can click it
// without racing; still single-use once consumed.
const BOOTSTRAP_TTL_MS = 60 * 60_000;

/**
 * Injected knowledge search (M3-02, ADR-025): the api module never imports
 * the knowledge module — serve passes the controller-owned `KnowledgeIndex`
 * (structurally identical) through `createApiServer` options. Absent ⇒ the
 * route answers 501 like other unwired handlers.
 */
export interface KnowledgeSearchSeam {
  search(input: { projectId: string; query: string; limit?: number | undefined }): Array<{
    path: string;
    kind: string;
    snippet: string;
    score: number;
  }>;
  /**
   * R-K20 F5 (optional: older seams omit it): true once the project's
   * index has synced at least once. The search route reports it
   * additively (`synced`/`documents`) so the web view can show
   * "Nothing indexed yet" honestly instead of "No matches".
   */
  synced?(projectId: string): boolean;
  /** R-K20 F5: indexed document count for the project (optional seam method). */
  documentCount?(projectId: string): number;
}

/**
 * Global-search seam (web-ui-consistency 1.2, UF-09; ADR-018/025): the
 * agents/providers kinds belong to serve-owned views the api module must
 * not import. Serve injects rows structurally; absent ⇒ that kind group
 * answers 501 `not-implemented` with detail, never fabricated rows.
 * Snippets are plain data (inert everywhere).
 */
export interface GlobalSearchSeam {
  agents?(input: { projectId: string; query: string; limit: number }): Array<{
    id: string;
    name: string;
    detail?: string;
  }>;
  providers?(input: { query: string; limit: number }): Array<{
    id: string;
    name: string;
    detail?: string;
  }>;
}

// --- M6-01 adaptive concurrency (ADR-023, DW-016/021; design decision 5) ---
// Injected device seam: the api module never imports the device module —
// serve passes a snapshotter over its live probe through
// `createApiServer` options (same pattern as KnowledgeSearchSeam above).
// Absent ⇒ the route answers 501 like other unwired handlers.
export interface DeviceSeam {
  snapshot(): Promise<{
    profile: {
      os: { value: string | null; source: string; confidence: string };
      cpus: { value: number | null; source: string; confidence: string };
      totalRamMb: { value: number | null; source: string; confidence: string };
      freeRamMb: { value: number | null; source: string; confidence: string };
      load1: { value: number | null; source: string; confidence: string };
      freeDiskMb: { value: number | null; source: string; confidence: string };
      nearlyFull: boolean;
      gpusList: Array<Record<string, unknown>>;
      gpusReading: { value: unknown; source: string; confidence: string; sourcesTried: string[] };
      tools: Array<Record<string, unknown>>;
      sandboxLevels: { value: string[] | null; source: string; confidence: string };
      sandboxAvailability: Array<{ level: string; available: boolean; label: string; reason?: string }>;
      cpuCount: number | null;
    };
    maxWorkers: number;
    recommendation: { workers: number; reasons: string[] };
    sandbox: { level: string; label: string; reasons: string[] };
    running: number;
    /** Swap and memory pressure (memory-pressure-gate); optional for older seams. */
    memory?: DeviceMemoryView;
  }>;
}

/** Swap use, pressure level and whether new launches wait for memory. */
export interface DeviceMemoryView {
  swapTotalMb: number | null;
  swapUsedMb: number | null;
  pressure: 'normal' | 'elevated' | 'high' | 'unknown';
  source: string;
  launchesHeld: boolean;
}

/**
 * Injected local-models seam (R-N05, DW-018; ADR-018/021/023): serve passes
 * a reader over its catalogue + live device probe + config through
 * `createApiServer` options. The api module never imports the localmodels
 * or config modules; it serves the rows verbatim. Absent ⇒ 501, throwing
 * ⇒ 503. Read-only: nothing is downloaded, installed, or written.
 */
export interface LocalModelsSeam {
  recommendations(): Promise<{
    recommendations: Array<{
      provider: string;
      model: string;
      fit: 'fits-gpu' | 'fits-cpu-slow' | 'does-not-fit' | 'unknown';
      requiredMb: number | null;
      quantBits: number | null;
      contextTokens: number | null;
      toolSupport: 'supported' | 'unsupported' | 'unknown';
      recommended: boolean;
      reasons: string[];
      offer: { sizeMb: number | null; licence: string; needsApproval: true } | null;
    }>;
    policy: { spendPolicy: string; approvalMode: string };
  }>;
}

/**
 * Injected quota view (M2-09, ADR-017/021): the api module never imports
 * the accounts module — serve passes the controller-owned quota view
 * builder through `createApiServer` options. Absent ⇒ the route answers
 * 501 like other unwired handlers. The seam returns ready-serialisable
 * rows; readers run controller-side only, each with its own timeout.
 */
export interface QuotaSeam {
  quota(): Promise<Array<Record<string, unknown>>>;
}

/**
 * Injected roles view (M9-04, ADR-041 decision 6; ADR-017/018): serve
 * passes a reader over its resolved `roles` config, live candidates and
 * preview computation through `createApiServer` options. The api module
 * never imports the roles or config modules. Absent ⇒ the roles routes
 * answer 501 like other unwired seams. Shapes are declared structurally
 * here.
 */
export interface RolesSeam {
  roles(): unknown;
  preview(): unknown;
}

/**
 * Injected recipes view (M9-05, ADR-041 decision 4; ADR-017/018): serve
 * passes the controller-owned recipes module through `createApiServer`
 * options. The api module never imports the recipes module. Absent ⇒
 * the recipe routes answer 501 like other unwired seams. Shapes are
 * declared structurally here.
 */
export interface RecipesSeam {
  list(): unknown;
  get(id: string): unknown;
}

/**
 * Injected task-templates view (M11-04, DW-009/DW-024; ADR-017/018):
 * serve passes the pure bundled-catalogue reader through
 * `createApiServer` options. The api module never imports the
 * task-templates module. Absent ⇒ the template routes answer 501
 * like other unwired seams. Shapes are declared structurally here.
 */
export interface TaskTemplatesSeam {
  list(): unknown;
  get(id: string): unknown;
  /**
   * User templates (custom-task-templates). Optional: a seam without them
   * answers 501 on the write routes. Failures throw an Error with a `code`
   * of `invalid`, `conflict`, `read-only` or `not-found`.
   */
  create?(body: unknown): unknown;
  update?(id: string, body: unknown): unknown;
  remove?(id: string): void;
}

/**
 * Injected pack storage/trust seam (R-Q02/R-Q03): serve binds the lifecycle
 * over the controller's store and data roots. The api module never imports
 * the packs module. Errors thrown by the seam carry a `code` string that the
 * api maps to a status (400 manifest/admission, 404 missing, 409 conflict or
 * refusal, 400 approval-required).
 */
export interface LearningPathsSeam {
  list(): unknown;
  /** The learner's current goal (goal-only career-paths record), or null. */
  goal?(): { pathId: string } | null;
  /** Set the learner goal only; refuses an unknown path. */
  setGoal?(input: { pathId: string }):
    | { ok: true; goal: { pathId: string } }
    | { ok: false; reason: string; detail: string };
  /** Install the bundled pack(s) of one path or one pack (local copy only). */
  install?(input: { pathId?: string; packId?: string }):
    | { ok: true; installed: unknown[] }
    | { ok: false; reason: string; detail: string };
}

export interface PacksSeam {
  list(): unknown;
  install(input: { sourceDir: string; apply: boolean }): Promise<unknown> | unknown;
  remove(input: { id: string; version?: string; digest?: string; apply: boolean }): Promise<unknown> | unknown;
  clean(input: { apply: boolean }): Promise<unknown> | unknown;
  setState(input: { id: string; version?: string; digest?: string; action: 'enable' | 'disable' }): Promise<unknown> | unknown;
  grant(input: { id: string; version: string; digest: string; capability: string; decision: 'granted' | 'denied'; decidedVia?: string }): Promise<unknown> | unknown;
  setTier(input: { id: string; version: string; digest: string; tier: 'built-in' | 'local' | 'revoked' }): Promise<unknown> | unknown;
  quarantine(input: { id: string; version: string; digest: string; reason: string }): Promise<unknown> | unknown;
  clearQuarantine(input: { id: string; version: string; digest: string }): Promise<unknown> | unknown;
  profiles(): unknown;
  profileShow(id: string): unknown;
  profilePlan(input: { id: string; sourceDirs?: Record<string, string>; freeBytes?: number; policy?: 'free-only' | 'standard' }): Promise<unknown> | unknown;
  profileApply(input: { id: string; approved: boolean; sourceDirs?: Record<string, string>; freeBytes?: number; policy?: 'free-only' | 'standard' }): Promise<unknown> | unknown;
  profileEdit(input: { id: string; draft: unknown }): Promise<unknown> | unknown;
  profilePreview(input: { packIds: string[] }): Promise<unknown> | unknown;
}

/**
 * Injected spec-sync seam (R-U03b task-openspec-sync; DW-003/DW-004/DW-024;
 * ADR-018/036): serve passes the controller-backed change list + explicit
 * sync over `createApiServer` options. The api module never imports the
 * specsync or controller modules — metadata is read from the project tree
 * by the seam, never here. Absent ⇒ the spec routes answer 501 like other
 * unwired seams. Shapes are declared structurally here.
 */
export interface SpecSyncSeam {
  listChanges(projectId: string): Array<{ name: string; archived: boolean; ticked: number; total: number }>;
  sync(projectId: string, changeName: string | undefined, actor: string): import('../specsync/index.ts').SyncResult;
  linkStandaloneTasks(projectId: string, changeName: string): { linked: string[]; legacy: string[] };
}

/** Seam result envelope used by ideation/readiness routes (status + JSON body). */
export interface SeamOutcome {
  status: number;
  body: unknown;
}

/**
 * Injected ideation seam (ai-requirements-chat-and-spec-pipeline): serve owns
 * the store, adapters and project files; the api module only routes calls.
 * Absent ⇒ the routes answer 501.
 */
export interface IdeationSeam {
  listSessions(): unknown;
  /** `seed` is server-side only (Learn interview/mentor): stored as the session's system context. */
  createSession(body: Record<string, unknown>, seed?: string): SeamOutcome;
  getSession(id: string): SeamOutcome;
  /** Switch the session's adapter/model/route (web-chat-workspace); absent ⇒ 501. */
  updateRoute?(id: string, body: Record<string, unknown>): SeamOutcome;
  /** Rename a session (web-chat-manage); absent ⇒ 501. */
  renameSession?(id: string, body: Record<string, unknown>): SeamOutcome;
  /** Delete a session and its messages, never project files (web-chat-manage); absent ⇒ 501. */
  deleteSession?(id: string): SeamOutcome;
  sendMessage(id: string, content: string): Promise<SeamOutcome>;
  /** chat-streaming: same as sendMessage, reporting reply deltas as they arrive; absent ⇒ `?stream=1` answers JSON. */
  sendMessageStream?(id: string, content: string, stream: { onDelta(text: string): void; signal?: AbortSignal | undefined }): Promise<SeamOutcome>;
  exportBrs(id: string, slug: string, overwrite: boolean): SeamOutcome;
  draftOpenSpec(id: string, slug: string, sync: boolean, overwrite?: boolean): Promise<SeamOutcome>;
}

/**
 * Injected live-agent-sessions seam (ADR-044): serve owns the tmux host, the
 * store and the CLI probe; the api module only routes. Absent ⇒ 501.
 */
export interface SessionsSeam {
  service: SessionService;
  /** Installed agent CLIs: id, label, absolute path, version, models, efforts, paid. */
  listClis(): Promise<unknown>;
  /** Bounded, redacted tail of a task attempt's worker transcript, with normalised turns. */
  transcript(taskId: string, opts: { attempt?: number | undefined; maxBytes?: number | undefined }): unknown;
}

/** Injected read-only project readiness seam (default-quality-stack-and-deploy-lifecycle). */
export interface ReadinessSeam {
  get(projectId: string): SeamOutcome;
}

/**
 * Injected design-companions view (R-P01d, DW-025; ADR-017, ADR-018,
 * ADR-028): serve passes the controller-owned companions port
 * (`listDesignCompanions` + `createCompanionProbePort().detect` +
 * `companionInstallGuidance`) through `createApiServer` options. The api
 * module never imports the companions module and probes nothing itself;
 * it serves the seam's rows and guidance text verbatim. Absent ⇒ the
 * routes answer 501 like other unwired seams; a throwing seam ⇒ 503.
 * Read-only: nothing is downloaded, installed, launched or written, and
 * an unknown companion id is refused — never a fabricated row.
 */
export interface CompanionsSeam {
  catalogue(): unknown;
  detect(id: string): Promise<unknown>;
  guidance(id: string): unknown;
  /**
   * Pre-dispatch model-route gate (R-P01e, DW-025; ADR-021; QA-07): the
   * companions module decides whether work may be dispatched to this
   * companion, given only the optional provider/model hints. The explicit
   * paid allowance is bound by serve from config in the seam — never
   * accepted from the request body. A refusal is data
   * (`{ allowed: false, reason, detail, alternatives }`), answered 403
   * with the reason and the eligible alternatives; an unknown companion id
   * throws the standard `unknown design companion: <id>` refusal ⇒ 404.
   * Optional on the seam: an unwired gate answers 501 (fail closed, never a
   * fabricated allow); a throwing seam answers 503.
   */
  checkDispatch?(input: {
    companionId: string;
    provider?: string | undefined;
    model?: string | undefined;
  }): Promise<unknown>;
  /**
   * Explicit-action launch (R-P01h, DW-025; ADR-017/018/021; design D3):
   * serve binds `launchCompanion` with the config-bound paid allowance and a
   * production opener — the api layer forwards only the companion id and
   * the optional provider/model hints; an explicit-action flag or paid
   * allowance in the body is ignored (the seam binds `explicitAction: true`
   * because this POST *is* the explicit user action, never a body flag).
   * The gate refuses before the opener runs (403 with reason+alternatives);
   * success (200) reports the opened catalogue target. Unknown id throws
   * ⇒ 404. Optional on the seam: unwired ⇒ 501; failing seam ⇒ 503.
   * Detect/list/import never call this — nothing auto-launches.
   */
  launch?(input: {
    companionId: string;
    provider?: string | undefined;
    model?: string | undefined;
  }): Promise<unknown>;
}

/**
 * Injected mission-progress seam (learning-paths task 1.4, DW-026, QA-24;
 * ADR-017/018/028): serve binds `createMissionProgressSeam` (learning
 * module) through `createApiServer` options. The api module never imports
 * the learning module and holds no mission semantics — admission
 * (loopback Host/Origin/bearer + route scope) runs before this call, and
 * the seam owns project authorisation + progress refusals, mapping them
 * onto `{status, body}` with the shared error envelope. Absent ⇒ routes
 * answer 501 like other unwired seams; a throwing seam ⇒ 503.
 */
export interface MissionProgressRequest {
  action: 'read' | 'enrol' | 'start' | 'block' | 'verify' | 'complete' | 'reopen' | 'reset';
  projectId: string;
  missionId: string;
  chapterId?: string | undefined;
  /** Read only: no enrolment answers 200 `{snapshot: null}` instead of 404. */
  optional?: boolean | undefined;
  body: unknown;
}

export interface MissionProgressResult {
  status: number;
  body: unknown;
}

export interface MissionProgressApiSeam {
  handle(request: MissionProgressRequest): Promise<MissionProgressResult>;
}

/**
 * Injected playground-frame seam (learning-playgrounds tasks 3.1/3.2,
 * DW-025/DW-026/DW-023; EDU-03; AC-15; ADR-013/017/019/021/022/026/028/
 * 035): serve binds the learning module's `createPlaygroundFrameSeam`
 * (which composes the settled runtime model core — Group A only,
 * licence-gated, SHA-256-verified against the lock record, self-hosted
 * bytes only) through `createApiServer` options. The api module never
 * imports the learning module: it owns only admission (`admit()`,
 * read scope — the same gate as static UI serving) and the wire
 * headers. The dedicated loopback route
 * (`/playground-frame/<runtime>/<playgroundId>[/<asset>]`) serves the
 * iframe page bytes under the frame CSP
 * (`default-src 'none'; script-src 'self' 'wasm-unsafe-eval';
 * connect-src 'none'`) — the widened directives exist only here; the
 * main Web UI CSP stays byte-identical. Availability failures (pack
 * absent / digest mismatch / frame unsupported / fetch failed) answer
 * 409 with the machine-readable reason, the missing runtime named, and
 * the D5 text alternative — prediction/modification stay submittable
 * offline, no implicit download. Absent seam ⇒ 501 like other unwired
 * seams; a throwing seam ⇒ 503.
 */
export interface PlaygroundFrameRequest {
  runtime: string;
  playgroundId: string;
  /** Route-relative asset name (`''` ⇒ the page document). */
  asset: string;
}

export type PlaygroundFrameResult =
  | {
      status: 200;
      /** Page/asset bytes (`Uint8Array`, or string in test fixtures). */
      bytes: Uint8Array | string;
      contentType: string;
      /** Canonical Group A runtime that sourced the bytes (surface projection). */
      runtime?: string | undefined;
      /** Requested playground id (surface projection). */
      playgroundId?: string | undefined;
    }
  | {
      status: 409;
      reason: string;
      detail: string;
      group?: string | undefined;
      missingRuntime?: string | undefined;
      textAlternative?: string | null | undefined;
    };

export interface PlaygroundFrameSeam {
  serveFrame(request: PlaygroundFrameRequest): Promise<PlaygroundFrameResult>;
}

/**
 * Injected licences view (M5-02, DW-001; ADR-028): serve passes a reader
 * over the shipped THIRD-PARTY-NOTICES.md (the same parser as
 * `devweft about --licences`) through `createApiServer` options. Absent
 * seam, or a `null` result (notices file missing), ⇒ the route answers
 * 501 with the dedicated `licences-unavailable` code (missing data, not
 * an unwired write handler) — never a fabricated empty list. The api
 * module reads no notices file itself.
 */
export interface LicenceEntry {
  name: string;
  version: string;
  license: string;
}

export interface LicencesSeam {
  licences(): LicenceEntry[] | null;
}

/**
 * Injected key-vault service (M9-02, ADR-041 decision 2): serve passes the
 * controller-owned vault service through `createApiServer` options. The api
 * module reads metadata from the store for the read routes and delegates
 * every secret-bearing write through the seam, registering each accepted
 * secret with the shared redactor so it can never be echoed (ADR-033).
 * Absent ⇒ the vault routes answer 501 like other unwired seams.
 */
export interface VaultSeam {
  status(): VaultStatus;
  addKey(input: { provider: string; label: string; account?: string | undefined; secret: string; expiresAt?: number | undefined }): import('../vault/index.ts').VaultKey;
  applyCommand(id: string, input: { command: string; secret?: string | undefined; remindAt?: number | undefined }): Promise<{ key: import('../vault/index.ts').VaultKey; result?: import('../vault/index.ts').ConnectionTestResult | undefined }>;
  removeKey(id: string): boolean;
  exportBundle(passphrase: string): string;
  importBundle(file: string, passphrase: string): { imported: number; skipped: number };
  /** WFN-10: unlock the encrypted-file fallback (optional on fakes). */
  unlock?(passphrase: string): VaultStatus;
}

/**
 * Injected learning aids view (M6-04, DW-021; ADR-017/018/025): serve passes
 * the controller-owned learning module's aids (structure view, Git command
 * equivalents, checklist entry point) through `createApiServer` options. The
 * api module never imports the learning module. Absent ⇒ 501 like other
 * seams; failing seam ⇒ 503.
 */
export interface LearningSeam {
  aids(projectId: string): {
    projectId: string;
    learningOn: boolean;
    state: 'indexed' | 'not-indexed';
    entries: Array<{ path: string; kind: string }>;
    git: Array<{ action: string; command: string; effect: string }>;
    checklistEntryPoint: { id: string; label: string } | null;
  };
}

/**
 * Injected discovery seam (M9-03, ADR-041 decision 5; ADR-017/018): serve
 * passes the controller-owned discovery service through `createApiServer`
 * options. The api module never imports the discovery module and probes
 * nothing itself. `scan(false)` returns the cached report (scanning once
 * when cold); `scan(true)` rescans. Absent ⇒ 501, failing ⇒ 503.
 */
export interface DiscoveryReportSeam {
  scannedAt: string;
  agents: Array<{
    id: string;
    name: string;
    installed: boolean;
    path: string | null;
    version: string | null;
    signedIn: boolean | null;
    models: string[];
    /** Agent plugin detection (ADR-042); absent when not checked. */
    plugins?: Array<{
      id: string;
      installed: boolean | null;
      enabled: boolean | null;
      version: string | null;
    }>;
  }>;
  gateways: Array<{ id: string; name: string; url: string | null; reachable: boolean; models: string[] }>;
  localServers: Array<{ id: string; url: string | null; reachable: boolean; models: Array<{ id: string; sizeGb: number | null }> }>;
  envKeys: Array<{ variable: string; provider: string }>;
  device: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number };
}

export interface DiscoverySeam {
  scan(refresh: boolean): Promise<DiscoveryReportSeam>;
}

/**
 * Injected dashboard seam (M9-03, DW-003/DW-006; ADR-017/018/021): serve
 * builds the summary read-only from the store, supervision view and quota
 * view. Unknown health/quota stays `null`; unknown-price runs count in
 * neither free nor paid. Absent ⇒ 501, failing ⇒ 503.
 */
/** Shared server-computed overview KPIs (project-files-and-overview D1/D2). */
export interface OverviewView {
  projectId: string | null;
  reviewQueue: { count: number; oldestAgeMs: number | null } | null;
  firstPassRate: { passed: number; decided: number } | null;
  workerUtilisation: { active: number; capacity: number | null } | null;
  freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
  integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
}

/** Injected project-files seam (project-files-and-overview D3–D6): the cli handler binds the controller-owned port. */
export interface ProjectFilesSeam {
  list(input: { projectId: string; after: string | null }): Promise<unknown>;
  preview(input: { projectId: string; path: string }): Promise<unknown>;
  open(input: { projectId: string; path: string; actor: string }): Promise<{ ok: boolean; reason?: string }>;
}

export interface DashboardSeam {
  /** `projectId` scopes `overview` to one registered project; absent = workspace. */
  dashboard(projectId?: string): Promise<{
    agents: Array<{ taskId: string; title: string; model: string; role: string | null; state: string; startedAt: string | null; attempt: number }>;
    taskCounts: Record<string, number>;
    providers: Array<{ id: string; healthy: boolean | null; quotaUsedPct: number | null }>;
    recentEscalations: Array<{ taskId: string; at: string; reason: string }>;
    freeRuns: number;
    paidRuns: number;
    /** TokenEconomizer's own measurements (ADR-042); absent when none. */
    tokenEconomizer?: Array<{
      projectId: string;
      host: string;
      sessions: number;
      effectiveTokens: number;
      overheadTokens: number;
      factsInjected: number;
      nudges: number;
      toolpruneProposal: string[];
    }>;
    /**
     * Latest finished EGM review per task (M10-02, ADR-042), derived
     * from the event stream by serve; absent when no review finished.
     * Counts are `null` when the report did not yield them.
     */
    egmReview?: Array<{
      taskId: string;
      outcome: string;
      reviewerAgent: string | null;
      blockers: number | null;
      majors: number | null;
      nits: number | null;
      reviewDir: string | null;
      reports: string[];
      reason?: string;
    }>;
    /** Additive shared overview (D1); absent on older controllers. */
    overview?: OverviewView | undefined;
  }>;
}

/**
 * Injected agent-plugins seam (M10-01, ADR-042): serve passes the
 * controller-owned agentplugins service (catalogue + consent-gated
 * install) through `createApiServer` options. The api module never
 * imports the agentplugins module; the human-principal gate for
 * install is applied here (mirroring the vault gate) and re-checked
 * by the seam. Absent ⇒ 501, failing ⇒ 503.
 */
export interface AgentPluginsSeam {
  catalogue(): Promise<Array<{
    id: string;
    name: string;
    licence: string;
    summary: string;
    changes: string[];
    agents: Array<{ agent: string; installed: boolean | null; installable: boolean; reason: string | null }>;
  }>>;
  install(input: {
    pluginId: string;
    agent: string;
    confirm: boolean;
    principalKind: string;
    principalScopes: readonly string[];
  }): Promise<{ ok: boolean; detail: string; commands: string[][] }>;
}

/**
 * Injected doctor seam (m12-tui-setup-web-settings-doctor, DW-002/DW-023/
 * DW-024; ADR-018/032/035): serve passes a reader over its live
 * `Platform.doctor()` report through `createApiServer` options. The api
 * module never imports the platform module; it serves the report verbatim.
 * Absent ⇒ the route answers 501 like other unwired handlers; a throwing
 * seam ⇒ 503. Read-scope only — the report never mutates settings or files.
 */
export interface DoctorSeam {
  report(): {
    supported: boolean;
    refusal?: string | undefined;
    paths: { config: string; data: string; logs: string; cache: string };
    warnings: string[];
    checks: Array<{ id: string; status: 'ok' | 'warn' | 'fail'; detail: string }>;
    outboundDestinations: string[];
  };
}

/**
 * Injected architect-plan seam (architect-tiers; ADR-017/018): serve passes
 * the read-only plan built from `architecture.json`, the listed model keys
 * and the recorded pauses. The api module opens no store and runs no
 * planner. Absent ⇒ the route answers 501; a throwing seam ⇒ 503. Read-scope
 * only: the view never writes the config or the store.
 */
export interface ArchitectureSeam {
  view(weight?: string): unknown;
}

/** Local-scope read-only directory browser for opening existing projects. */
export interface FsBrowseSeam {
  browse(path: string | null): unknown;
}

/**
 * Injected store-recovery seam (store recovery follow-ups; ADR-017/018):
 * serve passes a read-only `checkStore` report over the live store and its
 * pre-migration snapshots. The api module opens no store itself. Absent ⇒
 * the route answers 501; a throwing seam ⇒ 503. Read-scope only: the report
 * never restores, deletes or writes anything.
 */
export interface RecoverySeam {
  report(): {
    ok: boolean;
    storeFile: string;
    schemaVersion: number;
    latestSchemaVersion: number;
    counts: { tasks: number; events: number; evidence: number; projects: number; schemaVersion: number };
    integrity: string[];
    foreignKeyViolations: number;
    sizes: { bytes: number; walBytes: number; shmBytes: number };
    evidence: {
      rows: number;
      files: number;
      missingFiles: string[];
      missingTotal: number;
      untrackedFiles: string[];
      untrackedTotal: number;
      checkedDir: string | null;
    };
    snapshots: Array<{
      file: string;
      version: number;
      bytes: number;
      createdAt: number;
      verified: boolean;
      problems: string[];
    }>;
    problems: string[];
  };
}

/**
 * Injected task-diff seam (R-H10): computes the task branch diff from git
 * when no checkpoint diff is recorded. Absent or '' ⇒ source 'none'.
 */
export interface TaskDiffSeam {
  diff(input: { projectId: string; taskId: string; targetBranch: string }): Promise<string>;
  pinned?(taskId: string): Promise<{ diff: string; headSha: string } | null>;
}

/**
 * Injected provider connection-test seam (M9-03, ADR-041 decision 5): serve
 * passes the controller-owned tester (one minimal call, 10 s, key from the
 * vault seam or environment). Response content is never stored by the seam.
 * Absent ⇒ 501, failing ⇒ 503.
 */
export interface ConnectionTestSeam {
  test(input: { providerId: string; model?: string | undefined; keyId?: string | undefined }): Promise<{
    ok: boolean;
    latencyMs: number | null;
    detail: string;
    checkedAt: string;
  }>;
}

/**
 * Injected provider/agent registry seam (R-U02b, ADR-017/018/041): serve
 * passes the catalogue-collision set, the sandbox floor, and the user
 * config file the `allowedRunners` rewrite targets. The registry reads
 * and writes go through the store directly (the api module owns the store
 * port); the seam only carries controller-side facts. Absent ⇒ the
 * registry routes answer 501 like other unwired seams.
 */
export type { ProviderAgentsSeam } from './provider-agents.ts';

interface Route {
  method: string;
  segments: string[]; // ':param' for path params
  scope: Scope;
  kind: 'version' | 'task-list' | 'history' | 'task-get' | 'account-list' | 'account-get' | 'leadership-get' | 'events' | 'command' | 'catalogue' | 'overlay' | 'models' | 'model-verdicts' | 'catalogue-refresh' | 'resources' | 'resources-refresh' | 'remote-list' | 'remote-get' | 'skill-list' | 'skill-get' | 'knowledge-search' | 'skill-registry-list' | 'skill-registry-get' | 'skill-paths' | 'supervision' | 'device' | 'quota' | 'learning-aids' | 'learning-explanations' | 'mission-progress' | 'pairing-issue' | 'pair-redeem' | 'remote-revoke' | 'remote-access' | 'task-diff' | 'licences' | 'plugin-list' | 'plugin-get' | 'project-list' | 'ui-bootstrap' | 'roles-get' | 'roles-preview' | 'recipes-list' | 'recipes-get' | 'task-templates-list' | 'task-templates-get' | 'discovery' | 'discovery-refresh' | 'dashboard' | 'provider-test' | 'provider-registry' | 'agent-registry' | 'vault-status' | 'vault-keys' | 'vault-command' | 'agent-plugins' | 'agent-plugin-install' |   'doctor' | 'recovery' | 'architecture' | 'fs-browse' | 'task-note' | 'task-conversation' | 'task-runs' | 'model-report' | 'local-models' | 'global-search' | 'project-files' | 'project-files-preview' | 'project-files-open' | 'spec-changes-list' | 'spec-sync' | 'spec-link' | 'companions-list' | 'companions-detect' | 'companions-guidance' | 'companions-route-check' | 'companions-launch' | 'packs-list' | 'packs-install' | 'packs-remove' | 'packs-clean' | 'packs-state' | 'packs-profiles' | 'packs-profile-get' | 'packs-profile-plan' | 'packs-profile-apply' | 'packs-profile-edit' | 'packs-profile-preview' | 'packs-grant' | 'packs-tier' | 'packs-quarantine' | 'learning-paths' | 'learning-install' | 'learning-goal' | 'ideation-sessions-list' | 'ideation-session-create' | 'ideation-session-get' | 'ideation-session-route' | 'ideation-session-title' | 'ideation-session-delete' | 'ideation-message' | 'ideation-export' | 'ideation-draft-openspec' | 'task-templates-write' | 'readiness' | 'sessions-list' | 'session-create' | 'session-get' | 'session-screen' | 'session-input' | 'session-resize' | 'session-kill' | 'session-revive' | 'session-merge' | 'session-stream' | 'agent-clis' | 'task-transcript' | 'router' | 'phone' | 'update';
}

const ROUTES: readonly Route[] = [
  { method: 'GET', segments: ['v1', 'version'], scope: 'read', kind: 'version' },
  { method: 'GET', segments: ['v1', 'update'], scope: 'read', kind: 'update' },
  // Project registry (M8-04, ADR-017/018; DW-009): reads are read-scope and
  // store-backed; writes are local-scope and delegate to the handler
  // (validation, git work-tree check and live dispatch maps live there).
  { method: 'GET', segments: ['v1', 'projects'], scope: 'read', kind: 'project-list' },
  // ADR-046: registering a folder exposes its files to the phone, so it stays at the computer.
  { method: 'POST', segments: ['v1', 'projects'], scope: 'local', kind: 'command' },
  { method: 'DELETE', segments: ['v1', 'projects', ':id'], scope: 'operate', kind: 'command' },
  // default-quality-stack: OpenSpec/Graphify/Ponytail per project.
  { method: 'GET', segments: ['v1', 'projects', ':id', 'quality'], scope: 'read', kind: 'command' },
  { method: 'PUT', segments: ['v1', 'projects', ':id', 'quality'], scope: 'operate', kind: 'command' },
  // project-checks: confirmed project checks, served by the store.
  { method: 'GET', segments: ['v1', 'projects', ':id', 'auto-integrate'], scope: 'read', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':id', 'auto-integrate', 'enable'], scope: 'operate', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':id', 'auto-integrate', 'disable'], scope: 'operate', kind: 'command' },
  { method: 'GET', segments: ['v1', 'projects', ':id', 'merge-preview'], scope: 'read', kind: 'command' },
  { method: 'POST', segments: ['v1', 'tasks', ':id', 'undo-integration'], scope: 'operate', kind: 'command' },
  { method: 'GET', segments: ['v1', 'projects', ':id', 'checks'], scope: 'read', kind: 'command' },
  { method: 'PUT', segments: ['v1', 'projects', ':id', 'checks'], scope: 'operate', kind: 'command' },
  { method: 'GET', segments: ['v1', 'projects', ':id', 'checks', 'detect'], scope: 'read', kind: 'command' },
  { method: 'POST', segments: ['v1', 'setup', 'quality', 'graphify', 'install'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'setup', 'quality', 'openspec', 'install'], scope: 'local', kind: 'command' },
  // Fresh UI bootstrap (M8-04, ADR-018; DW-003): authenticated local-only
  // mint of a new one-time token; delegated to the handler seam.
  { method: 'POST', segments: ['v1', 'ui', 'bootstrap'], scope: 'local', kind: 'ui-bootstrap' },
  // Supervision view (M3-09, DW-005; ADR-018): read scope, read-only. The
  // view is built from the injected seam (serve binds the controller's
  // buildSupervisionView to the dispatcher's activity map); absent ⇒ 501.
  { method: 'GET', segments: ['v1', 'supervision'], scope: 'read', kind: 'supervision' },
  { method: 'GET', segments: ['v1', 'tasks'], scope: 'read', kind: 'task-list' },
  // Global search (web-ui-consistency 1.2, UF-09; ADR-018/025): read
  // scope behind admit(); grouped, project-scoped, inert results.
  { method: 'GET', segments: ['v1', 'search'], scope: 'read', kind: 'global-search' },
  { method: 'GET', segments: ['v1', 'history'], scope: 'read', kind: 'history' },
  { method: 'GET', segments: ['v1', 'tasks', ':id'], scope: 'read', kind: 'task-get' },
  // Recorded task diff (M5-02, DW-003/DW-024; ADR-019): read scope,
  // store-backed from the latest checkpoint state; read-only.
  { method: 'GET', segments: ['v1', 'tasks', ':id', 'diff'], scope: 'read', kind: 'task-diff' },
  // Task-acceptance-gate: every recorded checks run for a task, oldest first.
  { method: 'GET', segments: ['v1', 'tasks', ':id', 'runs'], scope: 'read', kind: 'task-runs' },
  // Licence view entries (M5-02, DW-001; ADR-028): read scope, served
  // from the injected licences seam (same parser as the CLI); absent
  // seam or missing notices file ⇒ 501.
  { method: 'GET', segments: ['v1', 'about', 'licences'], scope: 'read', kind: 'licences' },
  { method: 'GET', segments: ['v1', 'events'], scope: 'read', kind: 'events' },
  // Read-only catalogue views (ADR-021, M2-01): no mutation, no credentials.
  { method: 'GET', segments: ['v1', 'catalogue'], scope: 'read', kind: 'catalogue' },
  { method: 'GET', segments: ['v1', 'overlay'], scope: 'read', kind: 'overlay' },
  { method: 'GET', segments: ['v1', 'models'], scope: 'read', kind: 'models' },
  { method: 'GET', segments: ['v1', 'models', 'report'], scope: 'read', kind: 'model-report' },
  { method: 'GET', segments: ['v1', 'model-verdicts'], scope: 'read', kind: 'model-verdicts' },
  // Opt-in catalogue refresh (ADR-017 single writer, M2-01 correction): a
  // write, so `local` scope; delegated to the handler serve supplies.
  { method: 'POST', segments: ['v1', 'catalogue', 'refresh'], scope: 'operate', kind: 'catalogue-refresh' },
  // Free-resource catalogue (R-P04b, ADR-017/021/031/035): read-only list
  // (read scope, no credentials) + opt-in refresh (local scope, controller-
  // mediated via the command handler).
  { method: 'GET', segments: ['v1', 'resources'], scope: 'read', kind: 'resources' },
  { method: 'POST', segments: ['v1', 'resources', 'refresh'], scope: 'operate', kind: 'resources-refresh' },
  // Design companions (R-P01d, DW-025; ADR-017/018/028): read-only
  // catalogue + probe-status + owner-run guidance. Read scope, served
  // from the injected companions seam (serve binds the companions port);
  // the api module probes nothing itself. Writes are refused 405 by
  // method matching before admission — there is no write route at all.
  { method: 'GET', segments: ['v1', 'design-companions'], scope: 'read', kind: 'companions-list' },
  { method: 'GET', segments: ['v1', 'design-companions', ':id', 'detect'], scope: 'read', kind: 'companions-detect' },
  { method: 'GET', segments: ['v1', 'design-companions', ':id', 'guidance'], scope: 'read', kind: 'companions-guidance' },
  // Pre-dispatch model-route gate (R-P01e, DW-025; ADR-021; QA-07): local
  // scope like every other action route. The gate only decides — nothing is
  // launched or written; an unknown or paid route is refused here.
  { method: 'POST', segments: ['v1', 'design-companions', ':id', 'route-check'], scope: 'operate', kind: 'companions-route-check' },
  // Explicit-action launch (R-P01h, DW-025; ADR-017/018/021; design D3):
  // local scope like route-check. This POST *is* the explicit user action —
  // the seam binds explicitAction (never a body flag) and the R-P01e gate
  // decides before any opener runs. Detect/list/import reach no launch route.
  { method: 'POST', segments: ['v1', 'design-companions', ':id', 'launch'], scope: 'local', kind: 'companions-launch' },
  // Pack storage lifecycle and trust (R-Q02/R-Q03): read-only list is read
  // scope; every mutation is local scope with confirm-after-preview (plan
  // call with apply=false, then apply=true).
  { method: 'GET', segments: ['v1', 'packs'], scope: 'read', kind: 'packs-list' },
  { method: 'POST', segments: ['v1', 'packs', 'install'], scope: 'local', kind: 'packs-install' },
  { method: 'POST', segments: ['v1', 'packs', 'remove'], scope: 'operate', kind: 'packs-remove' },
  { method: 'POST', segments: ['v1', 'packs', 'clean'], scope: 'operate', kind: 'packs-clean' },
  { method: 'POST', segments: ['v1', 'packs', 'state'], scope: 'local', kind: 'packs-state' },
  { method: 'GET', segments: ['v1', 'packs', 'profiles'], scope: 'read', kind: 'packs-profiles' },
  { method: 'GET', segments: ['v1', 'packs', 'profiles', ':id'], scope: 'read', kind: 'packs-profile-get' },
  { method: 'POST', segments: ['v1', 'packs', 'profiles', 'plan'], scope: 'operate', kind: 'packs-profile-plan' },
  { method: 'POST', segments: ['v1', 'packs', 'profiles', 'apply'], scope: 'local', kind: 'packs-profile-apply' },
  { method: 'POST', segments: ['v1', 'packs', 'profiles', 'edit'], scope: 'local', kind: 'packs-profile-edit' },
  { method: 'POST', segments: ['v1', 'packs', 'profiles', 'preview'], scope: 'operate', kind: 'packs-profile-preview' },
  { method: 'POST', segments: ['v1', 'packs', 'grant'], scope: 'local', kind: 'packs-grant' },
  { method: 'POST', segments: ['v1', 'packs', 'tier'], scope: 'local', kind: 'packs-tier' },
  { method: 'POST', segments: ['v1', 'packs', 'quarantine'], scope: 'local', kind: 'packs-quarantine' },
  { method: 'POST', segments: ['v1', 'tasks'], scope: 'operate', kind: 'command' },
  { method: 'POST', segments: ['v1', 'tasks', ':id', 'commands'], scope: 'operate', kind: 'command' },
  // R-H13 owner steering note (local scope; same admit() Origin/CSRF gate as
  // every UI write) and the merged task conversation (read scope).
  { method: 'POST', segments: ['v1', 'tasks', ':id', 'notes'], scope: 'operate', kind: 'task-note' },
  { method: 'GET', segments: ['v1', 'tasks', ':id', 'conversation'], scope: 'read', kind: 'task-conversation' },
  { method: 'GET', segments: ['v1', 'tasks', ':id', 'transcript'], scope: 'read', kind: 'task-transcript' },
  // live-agent-sessions (ADR-044): list/get are read; the screen (it may show
  // secrets), input and every mutation need the local human scope.
  { method: 'GET', segments: ['v1', 'sessions'], scope: 'read', kind: 'sessions-list' },
  { method: 'POST', segments: ['v1', 'sessions'], scope: 'operate', kind: 'session-create' },
  { method: 'GET', segments: ['v1', 'sessions', ':id'], scope: 'read', kind: 'session-get' },
  { method: 'GET', segments: ['v1', 'sessions', ':id', 'screen'], scope: 'operate', kind: 'session-screen' },
  { method: 'GET', segments: ['v1', 'sessions', ':id', 'stream'], scope: 'operate', kind: 'session-stream' },
  { method: 'POST', segments: ['v1', 'sessions', ':id', 'input'], scope: 'operate', kind: 'session-input' },
  { method: 'POST', segments: ['v1', 'sessions', ':id', 'resize'], scope: 'operate', kind: 'session-resize' },
  { method: 'POST', segments: ['v1', 'sessions', ':id', 'kill'], scope: 'operate', kind: 'session-kill' },
  { method: 'POST', segments: ['v1', 'sessions', ':id', 'revive'], scope: 'operate', kind: 'session-revive' },
  { method: 'POST', segments: ['v1', 'sessions', ':id', 'merge'], scope: 'operate', kind: 'session-merge' },
  { method: 'POST', segments: ['v1', 'tasks', ':id', 'approve-merge'], scope: 'approve', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':id', 'merge-integration'], scope: 'approve', kind: 'command' },
  { method: 'POST', segments: ['v1', 'tasks', ':id', 'approve-reject'], scope: 'approve', kind: 'command' },
  // Provider accounts (ADR-021; M2-03): reads are read-scope and served
  // from the store like task reads; writes delegate to the handler, which
  // gates them with the human-principal check (ADR-017 single writer).
  { method: 'GET', segments: ['v1', 'accounts'], scope: 'read', kind: 'account-list' },
  { method: 'GET', segments: ['v1', 'accounts', ':id'], scope: 'read', kind: 'account-get' },
  // Provider quota view (M2-09, DW-006/DW-008; ADR-021/017): read scope,
  // served from the injected controller-owned quota seam — the api module
  // never imports the accounts module and opens no store beyond its own.
  // No default readers exist, so unknown quota never touches the network.
  { method: 'GET', segments: ['v1', 'quota'], scope: 'read', kind: 'quota' },
  { method: 'POST', segments: ['v1', 'accounts'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'accounts', ':id', 'commands'], scope: 'local', kind: 'command' },
  // Per-project leadership config and current lease (DW-007, M2-08b): the
  // read is read-scope and store-backed; the write delegates to the
  // handler, which gates it with the human-principal check — scope
  // admission alone never authorises a leadership change.
  { method: 'GET', segments: ['v1', 'projects', ':id', 'leadership'], scope: 'read', kind: 'leadership-get' },
  // Project knowledge search (DW-013, M3-02, ADR-025/018): read scope,
  // served from the injected controller-owned KnowledgeIndex seam — the
  // api module opens no index file. Results are labelled data.
  { method: 'GET', segments: ['v1', 'projects', ':id', 'knowledge', 'search'], scope: 'read', kind: 'knowledge-search' },
  // Device profile + concurrency recommendation (M6-01, ADR-023): read
  // scope, served from the injected live-probe seam — the api module
  // probes nothing itself.
  { method: 'GET', segments: ['v1', 'device'], scope: 'read', kind: 'device' },
  // Local-model recommendations (R-N05, DW-018): read scope, served from
  // the injected catalogue+probe seam; read-only, downloads nothing.
  { method: 'GET', segments: ['v1', 'local-models'], scope: 'read', kind: 'local-models' },
  // Automatic local discovery (M9-03, ADR-041 decision 5; DW-005): the read
  // returns the cached scan (scanning once when cold); the refresh is
  // local-scope and rescans. Both are served from the injected
  // controller-owned discovery seam — the api module probes nothing itself.
  { method: 'GET', segments: ['v1', 'setup', 'discovery'], scope: 'read', kind: 'discovery' },
  { method: 'POST', segments: ['v1', 'setup', 'discovery', 'refresh'], scope: 'operate', kind: 'discovery-refresh' },
  // Dashboard summary (M9-03, DW-003/DW-006): read scope, built read-only
  // from the store, supervision view and quota view by the injected seam.
  { method: 'GET', segments: ['v1', 'dashboard'], scope: 'read', kind: 'dashboard' },
  // Project files (project-files-and-overview D3–D6; UF-12): LOCAL scope —
  // admission strips `local` from remote principals, so a read-scope route
  // would serve file content to remote sessions. Delegated to the injected
  // project-files seam; absent ⇒ 501.
  { method: 'GET', segments: ['v1', 'projects', ':id', 'files'], scope: 'operate', kind: 'project-files' },
  { method: 'GET', segments: ['v1', 'projects', ':id', 'files', 'preview'], scope: 'operate', kind: 'project-files-preview' },
  { method: 'POST', segments: ['v1', 'projects', ':id', 'files', 'open'], scope: 'operate', kind: 'project-files-open' },
  // --- Doctor report (m12-tui-setup-web-settings-doctor, DW-002/DW-023/
  // DW-024; ADR-018/032/035) ---
  // Read-scope `GET /v1/doctor` serves the injected DoctorSeam's
  // `Platform.doctor()` report (supported flag, paths, warnings, checks,
  // outbound destinations) read-only — the api module imports no platform
  // code and invents no checks. Unwired ⇒ 501; a throwing seam ⇒ 503.
  { method: 'GET', segments: ['v1', 'doctor'], scope: 'read', kind: 'doctor' },
  // Store recovery view (store recovery follow-ups): read scope, served from
  // the injected controller seam. Read-only: listing snapshots and health
  // never restores, deletes or writes.
  { method: 'GET', segments: ['v1', 'recovery'], scope: 'read', kind: 'recovery' },
  // Architect plan (architect-tiers): read scope, served from the injected
  // seam. The same facts `devweft architect status` prints: active
  // architect (primary or backup), the model step and the hand-back time.
  { method: 'GET', segments: ['v1', 'architecture'], scope: 'read', kind: 'architecture' },
  // Local-scope directory browser for opening existing projects (project-open-and-workspace-resume).
  { method: 'GET', segments: ['v1', 'fs', 'browse'], scope: 'local', kind: 'fs-browse' },
  // Ideation chat + spec pipeline (ai-requirements-chat-and-spec-pipeline).
  { method: 'GET', segments: ['v1', 'ideation', 'sessions'], scope: 'operate', kind: 'ideation-sessions-list' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions'], scope: 'operate', kind: 'ideation-session-create' },
  { method: 'GET', segments: ['v1', 'ideation', 'sessions', ':id'], scope: 'operate', kind: 'ideation-session-get' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions', ':id', 'route'], scope: 'operate', kind: 'ideation-session-route' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions', ':id', 'title'], scope: 'operate', kind: 'ideation-session-title' },
  { method: 'DELETE', segments: ['v1', 'ideation', 'sessions', ':id'], scope: 'operate', kind: 'ideation-session-delete' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions', ':id', 'messages'], scope: 'operate', kind: 'ideation-message' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions', ':id', 'export'], scope: 'operate', kind: 'ideation-export' },
  { method: 'POST', segments: ['v1', 'ideation', 'sessions', ':id', 'draft-openspec'], scope: 'operate', kind: 'ideation-draft-openspec' },
  // Read-only release/deploy readiness (default-quality-stack-and-deploy-lifecycle).
  { method: 'GET', segments: ['v1', 'projects', ':id', 'readiness'], scope: 'read', kind: 'readiness' },
  // Agent plugin catalogue + consent-gated install (M10-01, ADR-042;
  // DW-005): the catalogue is read scope; the install is local scope and
  // additionally human-gated in the handler (scope admission alone never
  // authorises an install). Both delegate to the injected seam — the api
  // module never imports the agentplugins module or runs a command.
  { method: 'GET', segments: ['v1', 'setup', 'plugins'], scope: 'read', kind: 'agent-plugins' },
  { method: 'POST', segments: ['v1', 'setup', 'plugins', ':id', 'install'], scope: 'local', kind: 'agent-plugin-install' },
  // Provider connection test (M9-03, ADR-041 decision 5): local scope; one
  // minimal list-models call through the injected tester seam.
  { method: 'POST', segments: ['v1', 'providers', ':id', 'test'], scope: 'operate', kind: 'provider-test' },
  // --- R-U02b provider/agent registry (ADR-017/018/041; DW-005/006/022) ---
  // Reads are read-scope and store-backed (metadata only — no key material
  // ever leaves on these routes); writes are local-scope and delegate to
  // the registry handler, which applies the privileged-direction human
  // gate (create/update/delete/enable human; disable local-only) after
  // admission's Origin/CSRF check. Mutations append one audit event each.
  { method: 'GET', segments: ['v1', 'providers'], scope: 'read', kind: 'provider-registry' },
  { method: 'POST', segments: ['v1', 'providers'], scope: 'local', kind: 'provider-registry' },
  { method: 'GET', segments: ['v1', 'providers', ':id'], scope: 'read', kind: 'provider-registry' },
  { method: 'PUT', segments: ['v1', 'providers', ':id'], scope: 'local', kind: 'provider-registry' },
  { method: 'DELETE', segments: ['v1', 'providers', ':id'], scope: 'local', kind: 'provider-registry' },
  { method: 'POST', segments: ['v1', 'providers', ':id', 'enable'], scope: 'local', kind: 'provider-registry' },
  { method: 'POST', segments: ['v1', 'providers', ':id', 'disable'], scope: 'local', kind: 'provider-registry' },
  { method: 'GET', segments: ['v1', 'agents'], scope: 'read', kind: 'agent-registry' },
  { method: 'POST', segments: ['v1', 'agents'], scope: 'local', kind: 'agent-registry' },
  // live-agent-sessions (ADR-044): installed CLIs; before `agents/:id` (first match wins).
  { method: 'GET', segments: ['v1', 'agents', 'clis'], scope: 'read', kind: 'agent-clis' },
  // free-model-router 6.1 (ADR-045): reads carry no key id or token; changes are local
  // scope, and key attach, consent, token reveal and rotation also need a human principal.
  { method: 'GET', segments: ['v1', 'router', 'models'], scope: 'read', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'sources'], scope: 'read', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'sources', ':id'], scope: 'read', kind: 'router' },
  { method: 'PUT', segments: ['v1', 'router', 'sources', ':id'], scope: 'operate', kind: 'router' },
  { method: 'PUT', segments: ['v1', 'router', 'order'], scope: 'operate', kind: 'router' },
  { method: 'POST', segments: ['v1', 'router', 'test', ':id'], scope: 'operate', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'explain'], scope: 'read', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'usage'], scope: 'read', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'endpoint'], scope: 'read', kind: 'router' },
  { method: 'GET', segments: ['v1', 'router', 'endpoint', 'token'], scope: 'local', kind: 'router' },
  { method: 'POST', segments: ['v1', 'router', 'endpoint', 'rotate'], scope: 'local', kind: 'router' },
  { method: 'POST', segments: ['v1', 'router', 'oauth', 'start'], scope: 'local', kind: 'router' },
  { method: 'GET', segments: ['v1', 'agents', ':id'], scope: 'read', kind: 'agent-registry' },
  { method: 'PUT', segments: ['v1', 'agents', ':id'], scope: 'local', kind: 'agent-registry' },
  { method: 'DELETE', segments: ['v1', 'agents', ':id'], scope: 'local', kind: 'agent-registry' },
  { method: 'POST', segments: ['v1', 'agents', ':id', 'enable'], scope: 'local', kind: 'agent-registry' },
  { method: 'POST', segments: ['v1', 'agents', ':id', 'disable'], scope: 'local', kind: 'agent-registry' },
  // Learning aids (M6-04, DW-021; ADR-017/018/025): reads are read-scope and
  // served from the injected controller-owned learning seam — the api module
  // opens no index and imports no learning module. The explain write is
  // local-scope and delegates to the handler, which gates it with the
  // privileged-principal check and stores the labelled record as an event.
  { method: 'GET', segments: ['v1', 'learning', 'paths'], scope: 'read', kind: 'learning-paths' },
  // learning-path-packs: copy bundled packs into the data folder (local only).
  { method: 'POST', segments: ['v1', 'learning', 'paths', 'install'], scope: 'operate', kind: 'learning-install' },
  // Learner goal record (learning-path-catalogue): the goal-only career-paths
  // selection record. The read is read-scope; the write is local-scope and
  // changes nothing except that goal (never progress, evidence or packs).
  { method: 'GET', segments: ['v1', 'learning', 'goal'], scope: 'read', kind: 'learning-goal' },
  { method: 'POST', segments: ['v1', 'learning', 'goal'], scope: 'operate', kind: 'learning-goal' },
  { method: 'GET', segments: ['v1', 'learning', 'project', ':projectId', 'aids'], scope: 'read', kind: 'learning-aids' },
  { method: 'GET', segments: ['v1', 'learning', 'explanations'], scope: 'read', kind: 'learning-explanations' },
  // Mission progress (learning-paths task 1.4, DW-026, QA-24; ADR-017/018/
  // 028): read is read-scope; every mutation is local-scope (admission
  // strips `local` from remote principals, so a paired remote session can
  // never mutate progress). All delegate to the injected seam — the api
  // module holds no mission semantics; project authorisation lives in the
  // seam (fail-closed 404 for unregistered projects). Literal segments
  // (`progress`, `enrol`, chapter actions) keep the param routes exact.
  { method: 'GET', segments: ['v1', 'learning', 'missions'], scope: 'read', kind: 'mission-progress' },
  { method: 'GET', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'progress'], scope: 'read', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'enrol'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chapters', ':chapterId', 'start'], scope: 'operate', kind: 'mission-progress' },
  // learn-chapter-content: lesson text, local research notes, seeded chats.
  { method: 'GET', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'content'], scope: 'read', kind: 'mission-progress' },
  { method: 'GET', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'notes'], scope: 'read', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'notes'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chat'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chapters', ':chapterId', 'block'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chapters', ':chapterId', 'verify'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chapters', ':chapterId', 'complete'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'chapters', ':chapterId', 'reopen'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'projects', ':projectId', 'missions', ':missionId', 'reset'], scope: 'operate', kind: 'mission-progress' },
  { method: 'POST', segments: ['v1', 'learning', 'tasks', ':taskId', 'explain'], scope: 'operate', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':id', 'leadership'], scope: 'operate', kind: 'command' },
  // Git remotes (ADR-028; M4-01): reads are read-scope and served from the
  // store; writes (connect, scope changes, push, GitHub ops) are local-scope
  // and delegate to the handler — connecting/changing scopes require the
  // `local` scope via admission (ADR-018). The serialized remote shape
  // carries the auth method name/reference only, never a credential.
  { method: 'GET', segments: ['v1', 'remotes'], scope: 'read', kind: 'remote-list' },
  { method: 'GET', segments: ['v1', 'remotes', ':projectId'], scope: 'read', kind: 'remote-get' },
  { method: 'POST', segments: ['v1', 'remotes'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'remotes', ':projectId', 'commands'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':projectId', 'push'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'projects', ':projectId', 'github'], scope: 'local', kind: 'command' },
  // --- M3-05 skill registry (ADR-024; DW-012/DW-013/DW-022/DW-023) ---
  // Literal segments are listed before the intake `:id` routes so
  // `/v1/skills/registry` and `/v1/skills/paths` cannot shadow-match an
  // intake id. Reads are read-scope and served from the store; writes are
  // local-scope and delegate to the serve handler's registry method, which
  // gates them with the human-principal check (ADR-017 single writer).
  { method: 'GET', segments: ['v1', 'skills', 'registry'], scope: 'read', kind: 'skill-registry-list' },
  { method: 'GET', segments: ['v1', 'skills', 'registry', ':name'], scope: 'read', kind: 'skill-registry-get' },
  { method: 'GET', segments: ['v1', 'skills', 'paths'], scope: 'read', kind: 'skill-paths' },
  { method: 'POST', segments: ['v1', 'skills', 'registry', ':name', 'commands'], scope: 'local', kind: 'command' },
  // Skill intake (ADR-024, DW-012/DW-022; M3-04): reads are read-scope and
  // served from the store (intake + findings + scan runs + approvals +
  // verdict); adds and decisions are local-scope writes delegated to the
  // serve handler, which gates them with the human-principal check.
  { method: 'POST', segments: ['v1', 'skills'], scope: 'local', kind: 'command' },
  { method: 'GET', segments: ['v1', 'skills'], scope: 'read', kind: 'skill-list' },
  { method: 'GET', segments: ['v1', 'skills', ':id'], scope: 'read', kind: 'skill-get' },
  { method: 'POST', segments: ['v1', 'skills', ':id', 'commands'], scope: 'local', kind: 'command' },
  // --- M7-02b plugin intake (ADR-024/ADR-034; DW-012/DW-022) ---
  // Mirror of the skill intake routes: reads are read-scope and served from
  // the store (plugin rows only — kind isolation); writes are local-scope
  // and delegate to the serve handler, which gates them with the
  // human-principal check. Approval presents the declared capabilities
  // (approval description on the detail read); origins approval requires
  // the explicit full-network acknowledgement server-side.
  { method: 'POST', segments: ['v1', 'plugins'], scope: 'local', kind: 'command' },
  { method: 'GET', segments: ['v1', 'plugins'], scope: 'read', kind: 'plugin-list' },
  { method: 'GET', segments: ['v1', 'plugins', ':id'], scope: 'read', kind: 'plugin-get' },
  { method: 'POST', segments: ['v1', 'plugins', ':id', 'commands'], scope: 'local', kind: 'command' },
  // Project onboarding (DW-015; M4-02): a write, so `local` scope; delegated
  // to the handler, which additionally gates it with the human-principal
  // check (ADR-017). Nothing runs without an explicit choice in the body.
  { method: 'POST', segments: ['v1', 'projects', ':id', 'onboarding'], scope: 'operate', kind: 'command' },
  // --- M7-03 remote access (ADR-027, DW-019): pairing codes are issued
  // locally only (`local` scope, loopback Host); redemption happens on an
  // allowed remote Host (read scope via the pairing credential); revoke and
  // status are local-only. All pass the same admit() gate.
  { method: 'POST', segments: ['v1', 'remote', 'pairing'], scope: 'local', kind: 'pairing-issue' },
  { method: 'POST', segments: ['v1', 'remote', 'pair'], scope: 'read', kind: 'pair-redeem' },
  { method: 'POST', segments: ['v1', 'remote', 'revoke'], scope: 'local', kind: 'remote-revoke' },
  { method: 'GET', segments: ['v1', 'remote', 'access'], scope: 'local', kind: 'remote-access' },
  // ADR-046: a paired phone manages only its own passkey and push subscription (read scope; handlers require a remote session).
  { method: 'GET', segments: ['v1', 'remote', 'me'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'passkey', 'options'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'passkey', 'register'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'passkey', 'challenge'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'passkey', 'assert'], scope: 'read', kind: 'phone' },
  { method: 'GET', segments: ['v1', 'remote', 'push', 'key'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'push', 'subscribe'], scope: 'read', kind: 'phone' },
  { method: 'POST', segments: ['v1', 'remote', 'push', 'unsubscribe'], scope: 'read', kind: 'phone' },
  // --- M9-02 key vault (ADR-041 decision 2; DW-006/DW-023) ---
  // Status and list are read-scope and store-backed (metadata only — the
  // secret value never enters the store); every mutation is local-scope and
  // delegates to the vault seam, gated server-side by the human-principal
  // check in the serve handler. Secrets are accepted only in POST bodies,
  // registered with the redactor, and never returned.
  { method: 'GET', segments: ['v1', 'vault', 'status'], scope: 'read', kind: 'vault-status' },
  { method: 'GET', segments: ['v1', 'vault', 'keys'], scope: 'read', kind: 'vault-keys' },
  { method: 'POST', segments: ['v1', 'vault', 'keys'], scope: 'local', kind: 'vault-command' },
  { method: 'POST', segments: ['v1', 'vault', 'keys', ':id', 'commands'], scope: 'local', kind: 'vault-command' },
  { method: 'DELETE', segments: ['v1', 'vault', 'keys', ':id'], scope: 'local', kind: 'vault-command' },
  { method: 'POST', segments: ['v1', 'vault', 'export'], scope: 'local', kind: 'vault-command' },
  { method: 'POST', segments: ['v1', 'vault', 'import'], scope: 'local', kind: 'vault-command' },
  { method: 'POST', segments: ['v1', 'vault', 'unlock'], scope: 'local', kind: 'vault-command' },
  // --- M9-04 roles designer backend (ADR-041 decision 6; DW-011) ---
  // Literal `preview` segment is declared before any `:param` would be;
  // reads are read-scope and served from the injected roles seam; the
  // PUT is local-scope and delegates to the serve handler, which gates
  // it with the human-principal check and writes through the config
  // write path (ADR-017 single writer).
  { method: 'GET', segments: ['v1', 'roles'], scope: 'read', kind: 'roles-get' },
  { method: 'GET', segments: ['v1', 'roles', 'preview'], scope: 'read', kind: 'roles-preview' },
  { method: 'PUT', segments: ['v1', 'roles'], scope: 'operate', kind: 'command' },
  // WFN-01/ORC-12: write one validated user config key; the handler gates
  // to a local human and reloads the running controller.
  { method: 'GET', segments: ['v1', 'config'], scope: 'read', kind: 'command' },
  { method: 'PUT', segments: ['v1', 'config', ':key'], scope: 'operate', kind: 'command' },
  // --- M9-05 starter recipes + confirmed overlay writes (ADR-041
  // decisions 3–4; DW-005) ---
  // The literal `import` segment is declared before `:id` so it cannot
  // shadow-match. Reads are read-scope and served from the injected
  // recipes seam; mutations are local-scope and delegate to the serve
  // handler, which gates them with the human-principal check and writes
  // through the validated setters / confirmed overlay writer.
  { method: 'GET', segments: ['v1', 'recipes'], scope: 'read', kind: 'recipes-list' },
  { method: 'GET', segments: ['v1', 'recipes', ':id'], scope: 'read', kind: 'recipes-get' },
  // --- M11-04 bundled task templates (DW-009/DW-024; ADR-018) ---
  // Read-only catalogue of draft-field scaffolds: read scope, served
  // from the injected task-templates seam; admission refuses before
  // any catalogue bytes are sent. `?project=` is reserved (V1 returns
  // the bundled list regardless).
  { method: 'GET', segments: ['v1', 'task-templates'], scope: 'read', kind: 'task-templates-list' },
  { method: 'GET', segments: ['v1', 'task-templates', ':id'], scope: 'read', kind: 'task-templates-get' },
  // custom-task-templates (DW-009, DW-021): user templates; local scope.
  { method: 'POST', segments: ['v1', 'task-templates'], scope: 'operate', kind: 'task-templates-write' },
  { method: 'PUT', segments: ['v1', 'task-templates', ':id'], scope: 'operate', kind: 'task-templates-write' },
  { method: 'DELETE', segments: ['v1', 'task-templates', ':id'], scope: 'operate', kind: 'task-templates-write' },
  // OpenSpec change metadata + explicit sync (R-U03b, DW-003/DW-004/DW-024;
  // ADR-018/036): the list is read scope and served from the injected
  // spec-sync seam (metadata read from the project tree); the sync is a
  // write, so `local` scope, behind the same admission. No watcher is
  // started by either route — sync is explicit only.
  { method: 'GET', segments: ['v1', 'spec', 'changes'], scope: 'read', kind: 'spec-changes-list' },
  { method: 'POST', segments: ['v1', 'spec', 'sync'], scope: 'operate', kind: 'spec-sync' },
  { method: 'POST', segments: ['v1', 'spec', 'link'], scope: 'operate', kind: 'spec-link' },
  { method: 'POST', segments: ['v1', 'recipes', 'import'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'recipes', ':id', 'plan'], scope: 'operate', kind: 'command' },
  { method: 'POST', segments: ['v1', 'recipes', ':id', 'apply'], scope: 'local', kind: 'command' },
  { method: 'POST', segments: ['v1', 'overlay', 'entries'], scope: 'local', kind: 'command' },
];

/**
 * Fail-closed unknown-id check for the companions seam (R-P01d, DW-025):
 * the companions port throws `unknown design companion: <id>` for ids it
 * does not list, so the api layer maps that refusal to the standard
 * not-found envelope rather than a fabricated row. The port resolves
 * `unknown` verdicts (probe failure) as data — only the explicit
 * unknown-companion refusal reads as not-found here.
 */
function isUnknownCompanion(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (record.companionId === undefined && record.id === undefined) return true;
    const message = record.message;
    return typeof message === 'string' && message.includes('unknown design companion');
  }
  return false;
}

/**
 * The route-check gate's own shape (R-P01e): a verdict with an explicit
 * boolean `allowed` is data, never an unknown-companion refusal — the
 * `isUnknownCompanion` id fields belong to the detect/guidance payloads.
 * Only the gate's explicit `unknown design companion` message (or a
 * nullish result) reads as a refusal here.
 */
function isUnknownCompanionVerdict(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.allowed === 'boolean') return false;
    const message = record.message;
    return typeof message === 'string' && message.includes('unknown design companion');
  }
  return true;
}

/** The companions port throws `unknown design companion: <id>` for ids it
 *  does not list; that refusal reads as the standard not-found envelope,
 *  never as a 503 (which is reserved for a failing seam). */
function isUnknownCompanionError(err: unknown): boolean {
  return err instanceof Error && err.message.includes('unknown design companion');
}

function matchRoute(method: string, segments: string[]): { route: Route; params: Record<string, string> } | { methodNotAllowed: true } | null {
  let pathMatched = false;
  for (const route of ROUTES) {
    if (route.segments.length !== segments.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < segments.length; i++) {
      const seg = route.segments[i] as string;
      if (seg.startsWith(':')) {
        params[seg.slice(1)] = segments[i] as string;
      } else if (seg !== segments[i]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (route.method === method) return { route, params };
    pathMatched = true;
  }
  return pathMatched ? { methodNotAllowed: true } : null;
}

/** The remote read shape (ADR-028; M4-01): identity/scopes/method only — never a credential. */
function serializeRemote(row: import('../store/index.ts').StoredRemote): Record<string, unknown> {
  return {
    projectId: row.projectId,
    url: redactRemoteUrl(row.url),
    scopes: [...row.scopes],
    auth: row.auth,
    keychainRef: row.keychainRef,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Identity + sign-in state + current pause: the account read shape (ADR-021). */
function serializeSkillIntake(row: StoredSkillIntake): Record<string, unknown> {
  return {
    id: row.id,
    sourceName: row.sourceName,
    origin: row.origin,
    licence: row.licence,
    treeDigest: row.treeDigest,
    provisionalRisk: row.provisionalRisk,
    status: row.status,
    quarantinePath: row.quarantinePath,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeSkillDetail(store: Store, row: StoredSkillIntake): Record<string, unknown> {
  const verdict = verdictFor(store, row.id);
  return {
    ...serializeSkillIntake(row),
    findings: store.listSkillFindings(row.id),
    scanRuns: store.listSkillScanRuns(row.id),
    approvals: store.listSkillApprovals(row.id),
    risk: verdict.risk,
    verdict: verdict.label,
    incompleteScanners: verdict.incompleteScanners,
  };
}

/**
 * Plugin detail read shape (M7-02b, ADR-034): the intake row plus the
 * approval description (`describeForApproval` — declared capabilities,
 * full-network warning, rendered text) and stored findings. Reads never
 * mutate; kind isolation is enforced by the callers (plugin rows only).
 */
function serializePluginDetail(
  store: Store,
  row: StoredSkillIntake,
  description: ReturnType<typeof describeForApproval>,
): Record<string, unknown> {
  return {
    ...serializeSkillIntake(row),
    name: description.name,
    version: description.version,
    port: description.port,
    protocol: description.protocol,
    pluginKind: description.kind,
    entry: description.entry,
    readPaths: description.readPaths,
    writePaths: description.writePaths,
    origins: description.origins,
    maxMemoryMb: description.maxMemoryMb,
    maxTimeMs: description.maxTimeMs,
    fullNetwork: description.fullNetwork,
    windowsReducedIsolation: description.windowsReducedIsolation,
    risk: description.risk,
    warnings: description.warnings,
    text: description.text,
    findings: store.listSkillFindings(row.id),
  };
}

// --- M3-05 skill registry (ADR-024): the registry read shape. ---

/** Registry read shape: identity, approval snapshot, pin status — no paths beyond the pinned store path. */
function serializeSkillRegistryEntry(row: import('../store/index.ts').StoredSkillRegistryEntry): Record<string, unknown> {
  return {
    name: row.name,
    digest: row.digest,
    origin: row.origin,
    licence: row.licence,
    scannerVersions: row.scannerVersions,
    findings: row.findings,
    approver: row.approver,
    approvedAt: row.approvedAt,
    status: row.status,
    active: row.isActive,
    pinnedPath: row.pinnedPath,
    intakeId: row.intakeId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function skillsPathPlatform(value: string | null): SkillPathPlatform {
  return value === 'win32' || value === 'darwin' ? value : 'linux';
}

/** R-N02 (DW-007/DW-010; ADR-018; architect constraint 2026-12-14):
 *  additive handover history derived only from the stored
 *  `leadership.*` events, newest first, bounded (default 20, optional
 *  `?limit` capped at 50). Payload text is untrusted stored data: only
 *  known fields with checked types ride along — never raw payloads,
 *  tokens-as-secrets, env or paths. Entry shape (additive):
 *  `{ at, event, holder, epoch, reason, fromHolder, toHolder }` where
 *  `epoch` is the fencing token number (not a credential) and
 *  `fromHolder`/`toHolder` feed the brief's from→to column. */
const LEADERSHIP_HISTORY_KINDS = new Set(['leadership.acquired', 'leadership.transferred', 'leadership.vacant']);
const LEADERSHIP_HISTORY_DEFAULT_LIMIT = 20;
const LEADERSHIP_HISTORY_MAX_LIMIT = 50;

function leadershipHistoryRow(event: { kind: string; createdAt: number; payload: unknown }): Record<string, unknown> {
  const p = (event.payload ?? {}) as Record<string, unknown>;
  const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
  const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const reasonRaw = p.reason;
  const reason = typeof reasonRaw === 'string'
    ? reasonRaw
    : Array.isArray(reasonRaw)
      ? reasonRaw.filter((r): r is string => typeof r === 'string').join(', ')
      : null;
  return {
    at: event.createdAt,
    event: event.kind,
    holder: str(p.holder) ?? str(p.formerHolder),
    epoch: num(p.toToken) ?? num(p.token) ?? num(p.formerToken),
    reason,
    fromHolder: str(p.fromHolder),
    toHolder: str(p.toHolder),
  };
}

function serializeAccount(store: Store, row: StoredAccount): Record<string, unknown> {
  const pause = store.getLimitPause(row.id);
  return {
    id: row.id,
    provider: row.provider,
    signedIn: row.signedIn,
    signedInAt: row.signedInAt,
    pausedUntil: pause ? pause.pausedUntil : null,
    resetSource: pause ? pause.resetSource : null,
  };
}

/** ADR-046: the remote actions that need a fresh passkey assertion. */
function reconfirmRouteFor(method: string, path: string): ReconfirmRoute | null {
  if (method === 'POST' && /^\/v1\/projects\/[^/]+\/merge-integration$/.test(path)) return 'merge-integration';
  if (method === 'POST' && /^\/v1\/projects\/[^/]+\/auto-integrate\/enable$/.test(path)) return 'auto-integrate-enable';
  if (method === 'POST' && /^\/v1\/tasks\/[^/]+\/undo-integration$/.test(path)) return 'undo-integration';
  if (method === 'POST' && /^\/v1\/tasks\/[^/]+\/approve-merge$/.test(path)) return 'approve-merge';
  if (method === 'DELETE' && /^\/v1\/projects\/[^/]+$/.test(path)) return 'project-remove';
  // A live session merge names its own target branch, so it is a merge too.
  if (method === 'POST' && /^\/v1\/sessions\/[^/]+\/merge$/.test(path)) return 'session-merge';
  return null;
}

/** ADR-046: settings a phone may not change (isolation, spend, review bypass, host commands, routing to new endpoints). */
const REMOTE_LOCAL_CONFIG_KEYS = new Set([
  'allowedRunners', 'egressAllowlist', 'sandboxToolchainPaths', 'gatewayBaseUrl', 'executionBackend',
  'agyTrustSessionWorktrees', 'budgetCeiling', 'spendPolicy', 'approvalMode', 'testCommand', 'editor.command',
]);

/** A malformed key fails closed (treated as local-only). */
function remoteLocalConfigKey(raw: string): boolean {
  try { return REMOTE_LOCAL_CONFIG_KEYS.has(decodeURIComponent(raw)); } catch { return true; }
}

function hashId(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function randomId(): string {
  return randomBytes(32).toString('base64url');
}

/** Constant-time string equality (length guard first; gate-proven shape). */
function secretEqual(presented: string, expected: string | null): boolean {
  if (expected === null || presented === '' || expected === '') return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function packErrorOutcome(err: unknown): { status: number; code: string; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  const code = typeof (err as { code?: unknown } | null)?.code === 'string' ? String((err as { code?: unknown }).code) : '';
  if (code === 'not-found') return { status: 404, code: 'not-found', message };
  if (code === 'invalid-manifest' || code === 'admission-refused' || code === 'ambiguous' || code === 'invalid-profile') return { status: 400, code: code === 'invalid-profile' ? 'invalid-profile' : 'pack-refused', message };
  if (code === 'not-approved') return { status: 400, code: 'approval-required', message };
  if (code === 'blocked') return { status: 409, code: 'profile-blocked', message };
  if (code === 'insufficient-disk' || code === 'conflict' || code === 'illegal-transition' || code === 'target-exists' || code === 'verification-failed' || code === 'refused' || code === 'pack-conflict') {
    return { status: 409, code: 'pack-conflict', message };
  }
  return { status: 503, code: 'packs-unavailable', message };
}

async function packPost(
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
  internals: { packs?: PacksSeam | undefined },
  redactor: ReturnType<typeof createRedactor>,
  run: (seam: PacksSeam, body: Record<string, unknown>) => unknown | Promise<unknown>,
): Promise<void> {
  const seam = internals.packs;
  if (!seam) {
    writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
    return;
  }
  const body = await readJsonObjectBody(req);
  if (!body.ok) {
    writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
    return;
  }
  try {
    writeJson(res, 200, await run(seam, body.value), redactor);
  } catch (err) {
    writePackSeamError(res, err, redactor);
  }
}

function writePackSeamError(res: import('node:http').ServerResponse, err: unknown, redactor: ReturnType<typeof createRedactor>): void {
  const outcome = packErrorOutcome(err);
  writeEnvelope(res, outcome.status, outcome.code, outcome.message, redactor);
}

async function readJsonObjectBody(req: import('node:http').IncomingMessage): Promise<{ ok: true; value: Record<string, unknown> } | { ok: false }> {
  const raw = await readBody(req);
  if (raw.trim() === '') return { ok: true, value: {} };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { ok: false };
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false };
  }
}

interface ApiInternals {
  store: Store;
  token: string;
  redactor: Redactor;
  now: () => number;
  apiVersion: string;
  devweftVersion: string;
  handlers?: ApiServerOptions['handlers'] | undefined;
  /** Injected knowledge search seam (M3-02); absent ⇒ route answers 501. */
  knowledge?: KnowledgeSearchSeam | undefined;
  /** Injected global-search seam (web-ui-consistency 1.2); absent kinds ⇒ group 501. */
  globalSearch?: GlobalSearchSeam | undefined;
  /** Injected supervision view builder (M3-09); absent ⇒ route answers 501. */
  supervision?: import('./types.ts').SupervisionSeam | undefined;
  /** Injected device seam (M6-01); absent ⇒ route answers 501. */
  device?: DeviceSeam | undefined;
  /** Injected local-models seam (R-N05); absent ⇒ route answers 501. */
  localModels?: LocalModelsSeam | undefined;
  /** Injected quota view seam (M2-09); absent ⇒ route answers 501. */
  quota?: QuotaSeam | undefined;
  /** Injected learning aids seam (M6-04); absent ⇒ route answers 501. */
  learning?: LearningSeam | undefined;
  /** Injected licences seam (M5-02); absent ⇒ route answers 501. */
  licences?: LicencesSeam | undefined;
  /** Injected vault seam (M9-02); absent ⇒ vault routes answer 501. */
  vault?: VaultSeam | undefined;
  /** Injected discovery seam (M9-03); absent ⇒ route answers 501. */
  discovery?: DiscoverySeam | undefined;
  /** Injected update-check seam; absent ⇒ route answers 501. */
  update?: (() => Promise<UpdateCheckResult | null>) | undefined;
  /** Injected dashboard seam (M9-03); absent ⇒ route answers 501. */
  dashboard?: DashboardSeam | undefined;
  /** Scheduler eligibility per candidate (web-ux-pass-1 U13); absent ⇒ route answers 501. */
  modelVerdicts?: (() => unknown[]) | undefined;
  /** Injected agent-plugins seam (M10-01); absent ⇒ routes answer 501. */
  agentPlugins?: AgentPluginsSeam | undefined;
  /** Injected connection-test seam (M9-03); absent ⇒ route answers 501. */
  connectionTest?: ConnectionTestSeam | undefined;
  /** Injected provider/agent registry seam (R-U02b); absent ⇒ routes answer 501. */
  providerAgents?: ProviderAgentsSeam | undefined;
  /** Injected roles seam (M9-04); absent ⇒ roles routes answer 501. */
  roles?: RolesSeam | undefined;
  /** Injected recipes seam (M9-05); absent ⇒ recipe routes answer 501. */
  recipes?: RecipesSeam | undefined;
  /** Injected task-templates seam (M11-04); absent ⇒ template routes answer 501. */
  taskTemplates?: TaskTemplatesSeam | undefined;
  /** Injected pack storage/trust seam (R-Q02/R-Q03); absent ⇒ pack routes answer 501. */
  packs?: PacksSeam | undefined;
  /** Injected read-only learning-path catalogue seam; absent ⇒ route answers 501. */
  learningPaths?: LearningPathsSeam | undefined;
  /** Injected spec-sync seam (R-U03b); absent ⇒ spec routes answer 501. */
  specSync?: SpecSyncSeam | undefined;
  /** Injected design-companions seam (R-P01d); absent ⇒ companions routes answer 501. */
  companions?: CompanionsSeam | undefined;
  /** Injected mission-progress seam (learning-paths 1.4); absent ⇒ mission routes answer 501. */
  missionProgress?: MissionProgressApiSeam | undefined;
  /** Injected doctor seam (m12-tui-setup-web-settings-doctor, DW-002/DW-023/DW-024; ADR-018/032/035); absent ⇒ route answers 501. */
  doctor?: DoctorSeam | undefined;
  /** Injected store-recovery seam (store recovery follow-ups); absent ⇒ 501. */
  recovery?: RecoverySeam | undefined;
  /** Injected architect-plan seam (architect-tiers); absent ⇒ 501. */
  architecture?: ArchitectureSeam | undefined;
  fsBrowse?: FsBrowseSeam | undefined;
  ideation?: IdeationSeam | undefined;
  readiness?: ReadinessSeam | undefined;
  sessions?: SessionsSeam | undefined;
  /** Injected free-model router management seam (ADR-045); absent ⇒ 501. */
  router?: RouterApiSeam | undefined;
  /** Injected task-branch diff seam (R-H10); absent ⇒ checkpoint diff only. */
  taskDiff?: TaskDiffSeam | undefined;
  /** Injected project-files seam (project-files-and-overview); absent ⇒ 501. */
  projectFiles?: ProjectFilesSeam | undefined;
  /** Injected playground-frame seam (learning-playgrounds 3.1/3.2); absent ⇒ frame route answers 501. */
  playgroundFrame?: PlaygroundFrameSeam | undefined;
  unusedBootstrap: string | null;
  consumedBootstrap: string | null;
  bootstrapCreatedAt: number | null;
  ssePollMs: number;
  subscribers: Set<(event: StoredEvent) => void>;
  /** Built web UI dir (M5-01); null ⇒ static serving disabled. */
  uiDistDir: string | null;
  /** Embedded web UI asset set (sea-embed-web-ui-assets); null ⇒ not packaged-with-assets. */
  uiAssets: UiAssetSource | null;
  /** Exact remote Host allowlist, lower-cased (M7-03); empty ⇒ remote mode off. */
  remoteHosts: ReadonlySet<string>;
  /** Live SSE responses per remote session hash (M7-03 revocation). */
  remoteStreams: Map<string, Set<http.ServerResponse>>;
  /** ADR-046: passkey re-confirm and Web Push for paired phones. */
  phone: Phone;
}

const KNOWLEDGE_KINDS = new Set(['doc', 'spec', 'adr', 'task', 'code']);
const KNOWLEDGE_PORT_MAX = 100;

// --- Paginated list contract (web-ui-consistency 1.1, UF-05; ADR-018) ---
// Every list route accepts `limit`/`offset` and returns `{ rows, total }`:
// default limit 25, maximum 100 clamped; malformed (non-numeric,
// negative, fractional offset) values are refused in the error envelope;
// an offset at or past the end returns empty rows with the true total.
// Existing filters compose: `total` counts the filtered set before slicing.
const PAGE_DEFAULT_LIMIT = 25;
const PAGE_MAX_LIMIT = 100;
const SEARCH_DEFAULT_LIMIT = 20;
const SEARCH_MAX_LIMIT = 50;

type PageParse = { ok: true; limit: number; offset: number } | { ok: false; field: 'limit' | 'offset'; raw: string };

/** Shared paginated-list parser (R-U01b 1.1). Exported for the
 *  provider/agent registry handlers, which page through the same
 *  `{rows,total}` contract. */
export function parsePageParams(url: URL, defaults: { limit: number; max: number }): PageParse {
  const limitRaw = url.searchParams.get('limit');
  const offsetRaw = url.searchParams.get('offset');
  let limit = defaults.limit;
  let offset = 0;
  if (limitRaw !== null && limitRaw !== '') {
    const n = Number(limitRaw);
    // `limit=0` is malformed on every list route: several callers slice
    // with `arr.slice(-limit)`, where `-0` means "the whole array" — the
    // review's HIGH-adjacent footgun. Refuse it here in the shared parser.
    if (!Number.isFinite(n) || n < 1 || !Number.isInteger(n)) return { ok: false, field: 'limit', raw: limitRaw };
    limit = Math.min(n, defaults.max);
  }
  if (offsetRaw !== null && offsetRaw !== '') {
    const n = Number(offsetRaw);
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return { ok: false, field: 'offset', raw: offsetRaw };
    offset = n;
  }
  return { ok: true, limit, offset };
}

/** Slice a filtered array to one page; `total` is the pre-slice count.
 *  Non-array seam results degrade to an empty page (never a throw past
 *  the caller's 503 guard). Exported for the registry handlers. */
export function paginate<T>(all: readonly T[] | unknown, limit: number, offset: number): { rows: T[]; total: number } {
  const list = Array.isArray(all) ? (all as readonly T[]) : [];
  return { rows: list.slice(offset, offset + limit), total: list.length };
}

function writePageRefusal(res: http.ServerResponse, refusal: { field: 'limit' | 'offset'; raw: string }, redactor: Redactor): void {
  writeEnvelope(res, 400, 'bad-request', `invalid ${refusal.field} "${refusal.raw}"`, redactor);
}

function errorMessageFor(code: string): string {
  switch (code) {
    case 'bad-host': return 'Host is not DevWeft loopback authority';
    case 'bad-origin': return 'Origin is not DevWeft origin';
    case 'ui-origin-required': return 'cookie-authenticated mutation requires DevWeft Origin';
    case 'remote-host': return 'host is not in the remote allowlist';
    case 'bearer-remote-refused': return 'bearer token is never accepted through a remote host';
    case 'remote-origin-required': return 'remote mutation requires the https Origin of the exact host';
    case 'pairing-expired': return 'pairing code expired';
    case 'unauthenticated': return 'missing or invalid credentials';
    case 'insufficient-scope': return 'principal lacks the required scope';
    case 'no-scope-declared': return 'route declares no scope';
    case 'bad-request': return 'malformed request';
    case 'not-found': return 'not found';
    case 'method-not-allowed': return 'method not allowed';
    case 'not-implemented': return 'write handler not wired';
    case 'licences-unavailable': return 'licence entries unavailable';
    case 'catalogue_missing': return 'catalogue missing';
    case 'bootstrap-token-reused': return 'bootstrap token already used';
    case 'internal': return 'internal error';
    default: return 'request failed';
  }
}

function writeEnvelope(
  res: http.ServerResponse,
  status: number,
  code: string,
  rawMessage: string,
  redactor: Redactor,
  extra?: { alternatives?: string[] | undefined; reason?: string | undefined },
): void {
  const error: Record<string, unknown> = { code, message: redactor.redact(rawMessage) };
  if (extra?.alternatives !== undefined && extra.alternatives.length > 0) {
    error.alternatives = extra.alternatives;
  }
  if (typeof extra?.reason === 'string' && extra.reason !== '') {
    error.reason = extra.reason;
  }
  const body = JSON.stringify({ error });
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(body);
}

/**
 * Map a project-files port refusal to the shared envelope.
 *
 * A `ProjectFilesError` carries a deliberate, path-free refusal message
 * and may be shown. Anything else is unexpected: details (which can
 * contain absolute filesystem paths) stay server-side in the log sink,
 * and the wire gets only the generic internal-error text.
 */
function writeProjectFilesError(res: http.ServerResponse, err: unknown, redactor: Redactor): void {
  const e = err as { status?: unknown; code?: unknown; message?: unknown; name?: unknown } | null;
  if (e?.name === 'ProjectFilesError' && typeof e?.message === 'string' && e.message !== '') {
    const status = typeof e.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
    const code = typeof e.code === 'string' && e.code !== '' ? e.code : 'internal';
    writeEnvelope(res, status, code, e.message, redactor);
    return;
  }
  process.stderr.write(`project-files error: ${e?.message ?? String(err)}\n`);
  const status = typeof e?.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500;
  const code = typeof e?.code === 'string' && e.code !== '' ? e.code : 'internal';
  writeEnvelope(res, status, code, errorMessageFor(code), redactor);
}

function writeAdmitRefusal(res: http.ServerResponse, status: number, code: string, redactor: Redactor): void {
  writeEnvelope(res, status, code, errorMessageFor(code), redactor);
}

function writeJson(res: http.ServerResponse, status: number, value: unknown, redactor: Redactor): void {
  const body = JSON.stringify(value);
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(redactor.redact(body));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c: Buffer) => {
      data += c.toString('utf8');
      if (data.length > 1_048_576) {
        reject(new ApiError('request body too large', 'bad-request', 400));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function readOptionalJsonObject(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  redactor: Redactor,
): Promise<Record<string, unknown> | null> {
  const raw = await readBody(req);
  if (raw.trim() === '') return {};
  try {
    const body = JSON.parse(raw) as unknown;
    return body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  } catch {
    writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
    return null;
  }
}

/** ORC-17: events replayed to a fresh SSE connection with no resume id. */
export const SSE_DEFAULT_TAIL = 200;
const SSE_MAX_TAIL = 10_000;

function parseLastEventId(header: string | string[] | undefined): number {
  if (header === undefined) return 0;
  const raw = Array.isArray(header) ? header[0] : header;
  if (raw === undefined || raw === '') return 0;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) {
    throw new ApiError('invalid Last-Event-ID', 'bad-request', 400);
  }
  return n;
}

function sseFrame(event: StoredEvent, redactor: Redactor): string {
  const data = redactor.redact(JSON.stringify(event));
  return `id: ${event.id}\ndata: ${data}\n\n`;
}

// --- M5-01 web UI static serving (ADR-019): built SPA behind admit(). ---

const UI_CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

/**
 * Frame CSP for the dedicated playground-frame route ONLY
 * (learning-playgrounds task 3.1, design D4): the widened
 * `'wasm-unsafe-eval'` directive exists here and nowhere else — the
 * main Web UI CSP above stays byte-identical. Byte-identical to the
 * learning module's `PLAYGROUND_FRAME_CSP` (duplicated here, as that
 * constant is duplicated there, so the api module never imports the
 * learning module; the seams' tests pin both values).
 */
const PLAYGROUND_FRAME_CSP = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'";

const UI_CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
};

/** Hashed assets are immutable; the shell, manifest and service worker must revalidate. */
function uiCacheControl(key: string): string {
  const revalidate = /(\.html|\.webmanifest|(^|[\\/])sw\.js)$/i.test(key);
  return revalidate ? 'no-cache' : 'public, max-age=31536000, immutable';
}

/** Resolve a request path under the dist dir; null ⇒ refuse (traversal/unsafe). */
function resolveUiPath(distDir: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\\') || decoded.includes('\0')) return null;
  const parts = decoded.split('/').filter((s) => s !== '' && s !== '.');
  if (parts.some((p) => p === '..')) return null;
  const root = resolve(distDir);
  const candidate = resolve(root, ...parts);
  if (candidate !== root && !candidate.startsWith(root + sep)) return null;
  return candidate;
}

function serveUiFile(
  res: http.ServerResponse,
  method: string,
  distDir: string,
  pathname: string,
  redactor: Redactor,
): void {
  const candidate = resolveUiPath(distDir, pathname);
  if (candidate === null) {
    writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
    return;
  }
  let filePath = candidate;
  let stat: ReturnType<typeof statSync> | null = null;
  try {
    stat = statSync(filePath);
  } catch {
    stat = null;
  }
  if (stat !== null && stat.isDirectory()) {
    filePath = join(filePath, 'index.html');
    try {
      stat = statSync(filePath);
    } catch {
      stat = null;
    }
  }
  if (stat === null || !stat.isFile()) {
    // SPA fallback: extensionless paths serve the shell; missing assets 404.
    if (extname(candidate) === '') {
      filePath = join(resolve(distDir), 'index.html');
      try {
        stat = statSync(filePath);
      } catch {
        stat = null;
      }
      if (stat === null || !stat.isFile()) {
        writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
        return;
      }
    } else {
      writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
      return;
    }
  }
  let body: Buffer;
  try {
    body = readFileSync(filePath);
  } catch {
    writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
    return;
  }
  const contentType = UI_CONTENT_TYPES[extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': contentType,
    'content-security-policy': UI_CSP,
    'x-content-type-options': 'nosniff',
    'cache-control': uiCacheControl(filePath),
    'content-length': String(body.length),
  });
  res.end(method === 'HEAD' ? undefined : body);
}

/**
 * Resolve a request path against the embedded key set; null ⇒ refuse
 * (traversal/unsafe), exactly mirroring `resolveUiPath`'s segment rules:
 * decoded, no backslash or NUL, no `..` segment. The result is a
 * dist-relative POSIX key, never a filesystem path. An empty result (or
 * a trailing-slash directory request) resolves to that directory's
 * `index.html`.
 */
function resolveEmbeddedUiKey(source: UiAssetSource, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\\') || decoded.includes('\0')) return null;
  if (decoded.includes('..')) return null;
  const parts = decoded.split('/').filter((s) => s !== '' && s !== '.');
  if (parts.some((p) => p === '..')) return null;
  const key = parts.join('/');
  if (key === '') return 'index.html';
  if (decoded.endsWith('/') && source.has(`${key}/index.html`)) return `${key}/index.html`;
  return key;
}

/**
 * Serve one embedded asset (sea-embed-web-ui-assets; ADR-019/020): the
 * embedded sibling of `serveUiFile`, with identical admission-adjacent
 * rules — SPA fallback for extensionless paths, the 404 envelope for
 * missing extensioned assets and for traversal, strict CSP, no-cache
 * for html and immutable for hashed assets, nosniff. Bytes are read
 * per-request behind the port; `getAsset` control flow is never used
 * for presence (the captured key set answers that).
 */
function serveUiAsset(
  res: http.ServerResponse,
  method: string,
  source: UiAssetSource,
  pathname: string,
  redactor: Redactor,
): void {
  const key = resolveEmbeddedUiKey(source, pathname);
  if (key === null) {
    writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
    return;
  }
  let servedKey = key;
  if (!source.has(servedKey)) {
    // SPA fallback: extensionless paths serve the shell; missing assets 404.
    const lastSegment = servedKey.slice(servedKey.lastIndexOf('/') + 1);
    if (!lastSegment.includes('.')) {
      servedKey = 'index.html';
      if (!source.has(servedKey)) {
        writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
        return;
      }
    } else {
      writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
      return;
    }
  }
  const body = source.read(servedKey);
  if (body === null) {
    writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
    return;
  }
  const contentType = UI_CONTENT_TYPES[extname(servedKey).toLowerCase()] ?? 'application/octet-stream';
  res.writeHead(200, {
    'content-type': contentType,
    'content-security-policy': UI_CSP,
    'x-content-type-options': 'nosniff',
    'cache-control': uiCacheControl(servedKey),
    'content-length': String(body.length),
  });
  res.end(method === 'HEAD' ? undefined : body);
}

/** Create the loopback api server (ADR-018). Does not listen until `listen()`. */
// Expired one-time-link page (U12): the dark theme colours from the web
// tokens, no external asset; the CSP admits exactly this style by hash.
const EXPIRED_STYLE = 'body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090e1c;color:#f1f5ff;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}main{max-width:28rem;margin:1rem;padding:2rem;background:#111a2c;border-radius:10px}h1{font-size:1.25rem;margin:0 0 .75rem}code{font-family:ui-monospace,monospace;background:#090e1c;padding:.1em .4em;border-radius:4px}';
const EXPIRED_STYLE_HASH = `sha256-${createHash('sha256').update(EXPIRED_STYLE).digest('base64')}`;
// ADR-046: the page a phone sees before it is paired. No script; the form posts the code to the pairing route.
const PAIR_STYLE = `${EXPIRED_STYLE}label{display:block;margin:1rem 0 .25rem}input{box-sizing:border-box;width:100%;font:inherit;padding:.75rem;border-radius:8px;border:1px solid #33405c;background:#090e1c;color:inherit}button{margin-top:1rem;width:100%;min-height:44px;font:inherit;font-weight:600;border:0;border-radius:8px;background:#4c7dff;color:#fff}`;
const PAIR_STYLE_HASH = `sha256-${createHash('sha256').update(PAIR_STYLE).digest('base64')}`;
const pairPage = (error = ''): string => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Pair this phone with DevWeft</title><style>${PAIR_STYLE}</style></head><body><main><h1>Pair this phone with DevWeft</h1><p>On the computer running DevWeft, run <code>devweft remote-access pair</code> or open Settings, Security, and create a pairing code. Codes work once, for 5 minutes.</p>${error === '' ? '' : `<p role="alert"><strong>${error}</strong></p>`}<form method="post" action="/v1/remote/pair"><label for="code">Pairing code</label><input id="code" name="code" autocomplete="one-time-code" autocapitalize="off" spellcheck="false" required><button type="submit">Pair</button></form></main></body></html>\n`;
function writePairPage(res: http.ServerResponse, error = '', status = error === '' ? 200 : 401): void {
  res.writeHead(status, {
    'content-type': 'text/html; charset=utf-8',
    'content-security-policy': `default-src 'none'; style-src '${PAIR_STYLE_HASH}'; form-action 'self'; frame-ancestors 'none'`,
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store',
  });
  res.end(pairPage(error));
}

export function createApiServer(options: ApiServerOptions & { knowledge?: KnowledgeSearchSeam | undefined; globalSearch?: GlobalSearchSeam | undefined; device?: DeviceSeam | undefined; localModels?: LocalModelsSeam | undefined; quota?: QuotaSeam | undefined; roles?: RolesSeam | undefined; recipes?: RecipesSeam | undefined;   taskTemplates?: TaskTemplatesSeam | undefined; packs?: PacksSeam | undefined; learningPaths?: LearningPathsSeam | undefined; specSync?: SpecSyncSeam | undefined; learning?: LearningSeam | undefined; licences?: LicencesSeam | undefined; supervision?: import('./types.ts').SupervisionSeam | undefined; discovery?: DiscoverySeam | undefined; dashboard?: DashboardSeam | undefined; modelVerdicts?: (() => unknown[]) | undefined; connectionTest?: ConnectionTestSeam | undefined; vault?: VaultSeam | undefined; agentPlugins?: AgentPluginsSeam | undefined;   doctor?: DoctorSeam | undefined;
  /** Injected store-recovery seam; absent ⇒ route answers 501. */
  recovery?: RecoverySeam | undefined;
  /** Injected architect-plan seam; absent ⇒ route answers 501. */
  architecture?: ArchitectureSeam | undefined;
  fsBrowse?: FsBrowseSeam | undefined;
  ideation?: IdeationSeam | undefined;
  readiness?: ReadinessSeam | undefined;
  sessions?: SessionsSeam | undefined;
  router?: RouterApiSeam | undefined;
  taskDiff?: TaskDiffSeam | undefined; providerAgents?: ProviderAgentsSeam | undefined; projectFiles?: ProjectFilesSeam | undefined; companions?: CompanionsSeam | undefined; missionProgress?: MissionProgressApiSeam | undefined; playgroundFrame?: PlaygroundFrameSeam | undefined;
  /** Injected update-check seam; absent ⇒ `/v1/update` answers 501. */
  update?: (() => Promise<UpdateCheckResult | null>) | undefined }): ApiServer {
  const now = options.now ?? Date.now;
  const token = requireBearerToken(options.tokenFile);
  const redactor = options.redactor ?? createRedactor();
  redactor.registerSecret(token);

  const internals: ApiInternals = {
    store: options.store,
    token,
    redactor,
    now,
    apiVersion: options.apiVersion ?? DEFAULT_API_VERSION,
    devweftVersion: options.devweftVersion ?? VERSION,
    handlers: options.handlers,
    knowledge: options.knowledge,
    globalSearch: options.globalSearch,
    supervision: options.supervision,
    device: options.device,
    localModels: options.localModels,
    quota: options.quota,
    learning: options.learning,
    licences: options.licences,
    vault: options.vault,
    discovery: options.discovery,
    dashboard: options.dashboard,
    modelVerdicts: options.modelVerdicts,
    agentPlugins: options.agentPlugins,
    connectionTest: options.connectionTest,
    providerAgents: options.providerAgents,
    roles: options.roles,
    recipes: options.recipes,
    taskTemplates: options.taskTemplates,
    packs: options.packs,
    learningPaths: options.learningPaths,
    specSync: options.specSync,
    doctor: options.doctor,
    recovery: options.recovery,
    architecture: options.architecture,
    fsBrowse: options.fsBrowse,
    ideation: options.ideation,
    readiness: options.readiness,
    sessions: options.sessions,
    router: options.router,
    taskDiff: options.taskDiff,
    projectFiles: options.projectFiles,
    companions: options.companions,
    missionProgress: options.missionProgress,
    playgroundFrame: options.playgroundFrame,
    update: options.update,
    unusedBootstrap: options.uiBootstrapToken ?? null,
    consumedBootstrap: null,
    bootstrapCreatedAt: null,
    ssePollMs: options.ssePollMs ?? 50,
    subscribers: new Set(),
    uiDistDir: options.uiDistDir !== undefined && existsSync(join(options.uiDistDir, 'index.html')) ? resolve(options.uiDistDir) : null,
    uiAssets: options.uiAssets !== undefined && options.uiAssets.has('index.html') ? options.uiAssets : null,
    // M7-03 (ADR-027): serve-time allowlist only (flag/env), never a config
    // file (ADR-031). Entries are exact Host values, matched lower-cased.
    remoteHosts: new Set((options.remoteAccess?.allowedHosts ?? [])
      .map((h) => h.trim().toLowerCase())
      .filter((h) => h !== '')),
    remoteStreams: new Map(),
    phone: options.phone ?? createPhone({ store: options.store, now }),
  };

  const host = options.host ?? '127.0.0.1';
  // Loopback only (ADR-018); remote access is a separate, approved mode (ADR-027, M7).
  if (host !== '127.0.0.1' && host !== '::1') throw new ApiError(`refusing non-loopback host ${host}`, 'non-loopback-host', 500);
  let boundPort: number | null = null;

  function authoritiesAndOrigins(): { authorities: Set<string>; origins: Set<string> } {
    const port = boundPort ?? options.port ?? 0;
    const authorities = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
    const origins = new Set([...authorities].map((a) => `http://${a}`));
    return { authorities, origins };
  }

  async function handleCommand(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    path: string,
    principal: Principal,
    scopes: readonly Scope[],
    method: 'POST' | 'DELETE' | 'PUT' | 'GET' = 'POST',
  ): Promise<void> {
    if (!internals.handlers) {
      writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
      return;
    }
    const raw = await readBody(req);
    let body: unknown = null;
    if (raw.trim() !== '') {
      try {
        body = JSON.parse(raw) as unknown;
      } catch {
        writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
        return;
      }
    }
    // Manual-create link requirement (R-U03b client-api; ADR-018/036):
    // a manual create MUST name its OpenSpec change — standalone exists
    // only for legacy rows. Checked at this boundary (before delegation)
    // so the controller's internal/legacy creators stay unconstrained.
    // Runs only after the unwired-handler 501 above, so the shared
    // envelope keeps precedence for servers without a handler.
    if (method === 'POST' && path === '/v1/tasks') {
      const b = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const cn = typeof b.changeName === 'string' ? b.changeName.trim() : '';
      if (cn === '') {
        writeEnvelope(res, 400, 'bad-request', 'changeName is required on manual task creation (name the OpenSpec change this task belongs to)', redactor);
        return;
      }
      if (!/^[a-z0-9][a-z0-9-]*$/.test(cn)) {
        writeEnvelope(res, 400, 'bad-request', 'changeName must match ^[a-z0-9][a-z0-9-]*$', redactor);
        return;
      }
      // specItemId grammar (R-U03b review #5): a user-supplied id must
      // be a dotted decimal — no newline can smuggle a second line into
      // tasks.md, and the refusal happens before any delegation.
      if (b.specItemId !== undefined && b.specItemId !== null && !(typeof b.specItemId === 'string' && /^[0-9]+(\.[0-9]+)*$/.test(b.specItemId))) {
        writeEnvelope(res, 400, 'bad-request', 'specItemId must match ^[0-9]+(\\.[0-9]+)*$', redactor);
        return;
      }
    }
    // ADR-046: a phone may change ordinary settings, never isolation, spend, review bypass or host commands.
    if (principal.kind === 'remote' && method === 'PUT' && path.startsWith('/v1/config/')
      && remoteLocalConfigKey(path.slice('/v1/config/'.length))) {
      writeEnvelope(res, 403, 'insufficient-scope', 'This setting can only be changed at the computer running DevWeft.', redactor);
      return;
    }
    const command: TaskCommandRequest = { method, path, principal, scopes, body };
    try {
      const result: TaskCommandResult = await internals.handlers.handleCommand(command);
      const status = Number.isInteger(result.status) && result.status >= 100 && result.status <= 599 ? result.status : 200;
      writeJson(res, status, result.body ?? {}, redactor);
    } catch (err) {
      const e = err as { status?: unknown; code?: unknown; message?: unknown };
      const status = typeof e.status === 'number' && Number.isInteger(e.status) && e.status >= 100 && e.status <= 599 ? e.status : 500;
      const code = typeof e.code === 'string' && e.code !== '' ? e.code : (status === 500 ? 'internal' : 'bad-request');
      const message = typeof e.message === 'string' && e.message !== '' ? e.message : errorMessageFor(code);
      writeEnvelope(res, status, code, message, redactor);
    }
  }

  /**
   * Vault mutations (M9-02, ADR-041 decision 2): the body is parsed here,
   * every secret-shaped field is registered with the redactor before use,
   * then the injected vault seam (controller-owned) applies the operation
   * after the human-principal check the serve handler performs. Responses
   * carry metadata only — a secret is never returned or echoed, and the
   * request body is never logged.
   */
  async function handleVaultCommand(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    path: string,
    principal: Principal,
    scopes: readonly Scope[],
    method: 'POST' | 'DELETE',
  ): Promise<void> {
    if (!internals.vault) {
      writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
      return;
    }
    // Human-principal gate (ADR-017/018): scope admission alone never
    // authorises a vault mutation; a remote/agent/architect principal is
    // refused before the body is even read.
    if (principal.kind === 'remote' || !scopes.includes('local')) {
      writeEnvelope(res, 403, 'insufficient-scope', 'a human principal at the local CLI/TUI/UI is required to change vault state', redactor);
      return;
    }
    let body: Record<string, unknown> = {};
    if (method === 'POST') {
      const raw = await readBody(req);
      if (raw.trim() !== '') {
        try {
          const parsed = JSON.parse(raw) as unknown;
          if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
            body = parsed as Record<string, unknown>;
          }
        } catch {
          writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
          return;
        }
      }
    }
    // Register every secret-shaped field with the redactor BEFORE any use,
    // so neither an error message nor a stored event can echo it.
    for (const field of ['secret', 'passphrase']) {
      const value = body[field];
      if (typeof value === 'string' && value !== '') redactor.registerSecret(value);
    }
    const vault = internals.vault;
    const fail = (err: unknown): void => {
      if (err instanceof VaultError) {
        const status = err.code === 'not-found' ? 404 : err.code === 'unavailable' ? 503 : 400;
        writeEnvelope(res, status, err.code === 'not-found' ? 'not-found' : err.code, err.message, redactor);
        return;
      }
      const message = err instanceof Error ? err.message : 'internal error';
      writeEnvelope(res, 500, 'internal', message, redactor);
    };
    try {
      if (method === 'DELETE') {
        const m = /^\/v1\/vault\/keys\/([^/]+)$/.exec(path);
        const id = m ? decodeURIComponent(m[1] as string) : '';
        if (id === '') {
          writeEnvelope(res, 400, 'bad-request', 'vault key id is required', redactor);
          return;
        }
        if (!vault.removeKey(id)) {
          writeEnvelope(res, 404, 'not-found', `unknown vault key "${id}"`, redactor);
          return;
        }
        writeJson(res, 200, { removed: true }, redactor);
        return;
      }
      if (path === '/v1/vault/keys') {
        const provider = typeof body.provider === 'string' ? body.provider : '';
        const label = typeof body.label === 'string' ? body.label : '';
        const secret = typeof body.secret === 'string' ? body.secret : '';
        if (secret.trim() === '') {
          writeEnvelope(res, 400, 'bad-request', 'secret is required', redactor);
          return;
        }
        const expiresAt = typeof body.expiresAt === 'string' ? Date.parse(body.expiresAt) : NaN;
        const key = vault.addKey({
          provider,
          label,
          ...(typeof body.account === 'string' && body.account !== '' ? { account: body.account } : {}),
          secret,
          ...(Number.isFinite(expiresAt) ? { expiresAt } : {}),
        });
        writeJson(res, 201, { key }, redactor);
        return;
      }
      const commandsMatch = /^\/v1\/vault\/keys\/([^/]+)\/commands$/.exec(path);
      if (commandsMatch) {
        const id = decodeURIComponent(commandsMatch[1] as string);
        const command = typeof body.command === 'string' ? body.command : '';
        if (command !== 'verify' && command !== 'rotate' && command !== 'set-reminder') {
          writeEnvelope(res, 400, 'bad-request', `unknown vault command "${command}"`, redactor);
          return;
        }
        const remindAt = typeof body.remindAt === 'string' ? Date.parse(body.remindAt) : NaN;
        const outcome = await vault.applyCommand(id, {
          command,
          ...(typeof body.secret === 'string' ? { secret: body.secret } : {}),
          ...(Number.isFinite(remindAt) ? { remindAt } : {}),
        });
        writeJson(res, 200, outcome.result !== undefined ? { key: outcome.key, result: outcome.result } : { key: outcome.key }, redactor);
        return;
      }
      if (path === '/v1/vault/export') {
        const passphrase = typeof body.passphrase === 'string' ? body.passphrase : '';
        if (passphrase.trim() === '') {
          writeEnvelope(res, 400, 'bad-request', 'passphrase is required', redactor);
          return;
        }
        const file = vault.exportBundle(passphrase);
        writeJson(res, 200, { file }, redactor);
        return;
      }
      if (path === '/v1/vault/unlock') {
        // WFN-10: unlock the encrypted-file fallback from the UI (ADR-041 decision 2).
        if (typeof vault.unlock !== 'function') {
          writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
          return;
        }
        writeJson(res, 200, { status: vault.unlock(typeof body.passphrase === 'string' ? body.passphrase : '') }, redactor);
        return;
      }
      if (path === '/v1/vault/import') {
        const file = typeof body.file === 'string' ? body.file : '';
        const passphrase = typeof body.passphrase === 'string' ? body.passphrase : '';
        if (file === '' || passphrase.trim() === '') {
          writeEnvelope(res, 400, 'bad-request', 'file and passphrase are required', redactor);
          return;
        }
        const result = vault.importBundle(file, passphrase);
        writeJson(res, 200, result, redactor);
        return;
      }
      writeEnvelope(res, 404, 'not-found', 'unknown vault path', redactor);
    } catch (err) {
      fail(err);
    }
  }

  /**
   * Resolve a plaintext remote session id to its live hashed session
   * (M7-03): `{ id: <hash>, scopes }` for a live, unexpired row, else
   * `null`; an expired row is pruned lazily on read (single writer).
   * Hashing stays here, storage is the store port's (as with UI sessions).
   */
  function resolveRemoteSession(sid: string): { id: string; scopes: readonly Scope[] } | null {
    const idHash = hashId(sid);
    const row = internals.store.getRemoteSession(idHash);
    if (row === null) return null;
    if (row.expiresAt <= now()) {
      internals.store.deleteRemoteSession(idHash);
      return null;
    }
    const scopes = row.scopes.filter(
      (s): s is Scope => s === 'read' || s === 'approve' || s === 'operate' || s === 'local',
    );
    return { id: idHash, scopes };
  }

  /** End every live SSE stream of one remote session hash, at once (M7-03). */
  function closeRemoteStreams(idHash: string): void {
    const streams = internals.remoteStreams.get(idHash);
    if (streams === undefined) return;
    internals.remoteStreams.delete(idHash);
    for (const res of streams) {
      try { res.end(); } catch { /* stream already gone */ }
    }
  }

  /**
   * live-agent-sessions routes (ADR-044). Input text is never logged or put
   * in an event; session errors map to their status and code.
   */
  async function handleSessionRoute(
    kind: Route['kind'],
    req: http.IncomingMessage,
    res: http.ServerResponse,
    url: URL,
    id: string | undefined,
    seam: SessionsSeam,
  ): Promise<void> {
    const svc = seam.service;
    try {
      switch (kind) {
        case 'agent-clis':
          writeJson(res, 200, { clis: await seam.listClis() }, redactor);
          return;
        case 'task-transcript': {
          if (internals.store.getTask(id as string) === null) {
            writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
            return;
          }
          const num = (k: string): number | undefined => {
            const v = url.searchParams.get(k);
            return v !== null && /^\d{1,9}$/.test(v) ? Number(v) : undefined;
          };
          writeJson(res, 200, seam.transcript(id as string, { attempt: num('attempt'), maxBytes: num('maxBytes') }), redactor);
          return;
        }
        case 'sessions-list': {
          const project = url.searchParams.get('project') ?? undefined;
          const rows = await svc.list(project);
          writeJson(res, 200, { sessions: rows.map(serializeSession), available: (await svc.unavailableReason()) ?? true }, redactor);
          return;
        }
        case 'session-get':
          writeJson(res, 200, { session: serializeSession(await svc.get(id as string)) }, redactor);
          return;
        case 'session-screen': {
          const out = await svc.screen(id as string, url.searchParams.get('ansi') !== '0');
          writeJson(res, 200, { session: serializeSession(out.session), screen: out.screen }, redactor);
          return;
        }
        case 'session-stream': {
          await svc.get(id as string); // 404 before the stream opens
          res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
          res.flushHeaders();
          const unsubscribe = svc.subscribe(id as string, (frame) => {
            res.write(`event: frame\ndata: ${JSON.stringify(frame)}\n\n`);
          });
          const keepAlive = setInterval(() => res.write(': keep-alive\n\n'), 15000);
          keepAlive.unref?.();
          req.on('close', () => { clearInterval(keepAlive); unsubscribe(); });
          return;
        }
        case 'session-kill':
          writeJson(res, 200, { session: serializeSession(await svc.kill(id as string)) }, redactor);
          return;
        case 'session-revive':
          writeJson(res, 200, { session: serializeSession(await svc.revive(id as string)) }, redactor);
          return;
        default:
          break;
      }
      const body = await readOptionalJsonObject(req, res, redactor);
      if (body === null) return;
      const str = (k: string): string | undefined => (typeof body[k] === 'string' && body[k] !== '' ? body[k] as string : undefined);
      switch (kind) {
        case 'session-create': {
          const row = await svc.create({
            projectId: str('projectId') ?? '', agentId: str('agentId') ?? '', model: str('model'), effort: str('effort'),
            prompt: str('prompt'), taskId: str('taskId'), name: str('name'), worktree: str('worktree'), cwd: str('cwd'),
            cols: typeof body.cols === 'number' ? body.cols : undefined, rows: typeof body.rows === 'number' ? body.rows : undefined,
          });
          writeJson(res, 201, { session: serializeSession(row) }, redactor);
          return;
        }
        case 'session-input':
          await svc.send(id as string, { text: body.text, keys: body.keys });
          writeJson(res, 200, { ok: true }, redactor);
          return;
        case 'session-resize':
          await svc.resize(id as string, body.cols, body.rows);
          writeJson(res, 200, { ok: true }, redactor);
          return;
        case 'session-merge': {
          const target = str('target');
          if (target === undefined) {
            writeEnvelope(res, 400, 'bad-request', 'target is required', redactor);
            return;
          }
          writeJson(res, 200, await svc.merge(id as string, target), redactor);
          return;
        }
        default:
          writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
      }
    } catch (err) {
      const e = err as { status?: unknown; code?: unknown; message?: unknown; paths?: unknown };
      if (typeof e.status === 'number' && typeof e.code === 'string') {
        if (res.headersSent) { res.end(); return; }
        const paths = Array.isArray(e.paths) && e.paths.length > 0 ? { paths: e.paths } : {};
        writeJson(res, e.status, { error: { code: e.code, message: String(e.message ?? e.code), ...paths } }, redactor);
        return;
      }
      throw err;
    }
  }

  // chat-streaming: `POST …/messages?stream=1`. The SSE response opens at the
  // first delta, so failures before any text (unknown chat, policy refusal,
  // provider error) keep their plain JSON status; later failures are an
  // `error` event. A client that goes away aborts the provider call.
  async function streamIdeationMessage(seam: IdeationSeam, id: string, content: string, res: http.ServerResponse): Promise<void> {
    const abort = new AbortController();
    res.on('close', () => { if (!res.writableFinished) abort.abort(); });
    let keepAlive: ReturnType<typeof setInterval> | null = null;
    const event = (name: string, value: unknown): void => { res.write(`event: ${name}\ndata: ${redactor.redact(JSON.stringify(value))}\n\n`); };
    const open = (): void => {
      if (res.headersSent) return;
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
      res.flushHeaders();
      keepAlive = setInterval(() => res.write(': keep-alive\n\n'), 15000);
      keepAlive.unref?.();
    };
    try {
      const out = await seam.sendMessageStream!(id, content, {
        signal: abort.signal,
        onDelta: (text) => { if (abort.signal.aborted) return; open(); event('delta', { text }); },
      });
      if (abort.signal.aborted) { res.end(); return; }
      const body = (out.body ?? {}) as { error?: { code?: string; message?: string }; messages?: Array<{ role?: string }> };
      if (out.status === 200) {
        open();
        event('done', { message: body.messages?.at(-1) ?? null, ...body });
        res.end();
      } else if (res.headersSent) {
        event('error', { code: body.error?.code ?? 'upstream-error', message: body.error?.message ?? 'reply failed' });
        res.end();
      } else {
        writeJson(res, out.status, out.body, redactor);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'ideation unavailable';
      if (res.headersSent) { event('error', { code: 'ideation-unavailable', message }); res.end(); } else writeEnvelope(res, 503, 'ideation-unavailable', message, redactor);
    } finally {
      if (keepAlive !== null) clearInterval(keepAlive);
    }
  }

  function handleEvents(req: http.IncomingMessage, res: http.ServerResponse, principal?: Principal): void {
    let afterId: number;
    // ORC-17: a resume (Last-Event-ID header, or `?since=<id>`) replays from
    // that id; a fresh connection replays only the newest `?tail=<n>` events
    // (default SSE_DEFAULT_TAIL) instead of the whole history every time.
    let tail: number | null = null;
    // `?taskId=` narrows the stream to one task, so a task page sees its whole history, not the global tail.
    let taskFilter: string | undefined;
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const since = url.searchParams.get('since');
      const taskParam = url.searchParams.get('taskId');
      if (taskParam !== null && taskParam !== '') taskFilter = taskParam;
      const tailParam = url.searchParams.get('tail');
      if (req.headers['last-event-id'] !== undefined) {
        afterId = parseLastEventId(req.headers['last-event-id']);
      } else if (since !== null) {
        afterId = parseLastEventId(since);
      } else {
        afterId = 0;
        const n = tailParam === null ? SSE_DEFAULT_TAIL : Number(tailParam);
        if (!Number.isInteger(n) || n < 0) throw new ApiError('invalid tail', 'bad-request', 400);
        tail = Math.min(n, SSE_MAX_TAIL);
      }
    } catch {
      writeEnvelope(res, 400, 'bad-request', 'invalid Last-Event-ID, since or tail', redactor);
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    // Node buffers headers until the first write; flush so the client knows
    // the stream is open before any event flows (gate flush mutant).
    res.flushHeaders();

    // Replay and subscribe in one synchronous step, so no event falls
    // between them (gate pattern); the poll below also closes any gap.
    let lastSent = afterId;
    let replay: StoredEvent[];
    if (tail === null) {
      replay = internals.store.listEvents({ afterId, ...(taskFilter === undefined ? {} : { taskId: taskFilter }) });
    } else {
      const newest = internals.store.listEvents({ newestFirst: true, limit: Math.max(tail, 1), ...(taskFilter === undefined ? {} : { taskId: taskFilter }) });
      // The resume point is the newest id even when tail=0 (live only).
      lastSent = newest[0]?.id ?? 0;
      replay = tail === 0 ? [] : newest.reverse();
      if (replay.length > 0) lastSent = (replay[0]?.id ?? 1) - 1;
    }
    for (const event of replay) {
      res.write(sseFrame(event, redactor));
      lastSent = event.id;
    }
    // M8-05 correction (#79): one named `replay-complete` marker right
    // after the replay, so bounded one-shot readers (`logs --events`
    // without `-f`) can end deterministically instead of guessing with an
    // idle timer. It carries no `id:` line, so it never moves a client's
    // Last-Event-ID, and it is a *named* event, so `EventSource.onmessage`
    // handlers (web UI) never receive it. Sent exactly once per
    // connection, also when nothing replayed (`lastId` = the resume id).
    res.write(`event: replay-complete\ndata: {"lastId":${lastSent}}\n\n`);
    const send = (event: StoredEvent): void => {
      if (taskFilter !== undefined && event.taskId !== taskFilter) return;
      if (event.id > lastSent) {
        res.write(sseFrame(event, redactor));
        lastSent = event.id;
      }
    };
    internals.subscribers.add(send);
    const poll = setInterval(() => {
      try {
        for (const event of internals.store.listEvents({ afterId: lastSent, ...(taskFilter === undefined ? {} : { taskId: taskFilter }) })) {
          send(event);
        }
      } catch {
        // Store closed under us (shutdown): end the stream quietly.
        clearInterval(poll);
        res.end();
      }
    }, internals.ssePollMs);
    poll.unref?.();
    // M7-03: a remote principal's streams are tracked by session hash so
    // local revocation can close them immediately.
    if (principal !== undefined && principal.kind === 'remote') {
      const idHash = principal.id;
      let set = internals.remoteStreams.get(idHash);
      if (set === undefined) {
        set = new Set();
        internals.remoteStreams.set(idHash, set);
      }
      set.add(res);
    }
    req.on('close', () => {
      clearInterval(poll);
      internals.subscribers.delete(send);
      if (principal !== undefined && principal.kind === 'remote') {
        const set = internals.remoteStreams.get(principal.id);
        if (set !== undefined) {
          set.delete(res);
          if (set.size === 0) internals.remoteStreams.delete(principal.id);
        }
      }
    });
  }

  const server = http.createServer((req, res) => {
    void (async () => {
      try {
        const url = new URL(req.url ?? '/', 'http://127.0.0.1');
        const method = (req.method ?? 'GET').toUpperCase();
        const segments = url.pathname.split('/').filter((s) => s !== '');

        // Bootstrap path: not a routed API route, but Host/Origin still run
        // first (gate pattern: bootstrap checks its own one-time token).
        if (url.pathname === '/ui' && method === 'GET') {
          const { authorities, origins } = authoritiesAndOrigins();
          const hostHeader = req.headers.host ?? '';
          if (!authorities.has(hostHeader)) {
            writeAdmitRefusal(res, 421, 'bad-host', redactor);
            return;
          }
          const origin = req.headers.origin;
          if (origin !== undefined && !origins.has(origin)) {
            writeAdmitRefusal(res, 403, 'bad-origin', redactor);
            return;
          }
          const presented = url.searchParams.get('t') ?? '';
          // M8-04 (DW-003): a spent/invalid bootstrap token answers a small
          // HTML guidance page (strict CSP, no script, no token), not the
          // JSON envelope — the browser user just needs `devweft ui` again.
          const created = internals.bootstrapCreatedAt ?? 0;
          const stale = now() - created > BOOTSTRAP_TTL_MS;
          if (secretEqual(presented, internals.consumedBootstrap) || !secretEqual(presented, internals.unusedBootstrap) || stale) {
            const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DevWeft UI link expired</title><style>${EXPIRED_STYLE}</style></head><body><main><h1>This DevWeft UI link has expired</h1><p>Run <code>devweft ui</code> in your terminal to get a fresh one-time link.</p></main></body></html>\n`;
            res.writeHead(401, {
              'content-type': 'text/html; charset=utf-8',
              'content-security-policy': `default-src 'none'; style-src '${EXPIRED_STYLE_HASH}'`,
              'x-content-type-options': 'nosniff',
              'cache-control': 'no-store',
            });
            res.end(html);
            return;
          }
          internals.consumedBootstrap = internals.unusedBootstrap;
          internals.unusedBootstrap = null; // single-use
          const sid = randomId();
          // Hashed in the store (ADR-018): only the SHA-256 hash is kept.
          options.store.addUiSession(hashId(sid), now());
          res.writeHead(303, {
            location: '/',
            'set-cookie': `${COOKIE_NAME}_${localPort(req)}=${sid}; HttpOnly; SameSite=Strict; Path=/`,
          });
          res.end();
          return;
        }

        // OpenRouter OAuth callback (free-model-router 6.3): a browser redirect
        // from openrouter.ai to localhost carries no session cookie (that is
        // set for 127.0.0.1), so it is admitted by Host plus the one-time
        // PKCE state checked in the router seam. Answers a static page only.
        if (url.pathname === '/v1/router/oauth/callback' && method === 'GET') {
          if (!authoritiesAndOrigins().authorities.has(req.headers.host ?? '')) {
            writeAdmitRefusal(res, 421, 'bad-host', redactor);
            return;
          }
          const state = url.searchParams.get('state') ?? '';
          const code = url.searchParams.get('code') ?? '';
          const result = internals.router === undefined || state === '' || code === ''
            ? { ok: false as const, reason: 'Sign-in was cancelled or incomplete. Start again from Free router.' }
            : await internals.router.oauthCallback(state, code);
          const title = result.ok ? 'OpenRouter connected' : 'OpenRouter sign-in did not finish';
          const text = result.ok ? 'DevWeft saved the key in your vault and turned on OpenRouter. You can close this tab and go back to DevWeft.' : result.reason;
          const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
          res.writeHead(result.ok ? 200 : 400, {
            'content-type': 'text/html; charset=utf-8',
            'content-security-policy': `default-src 'none'; style-src '${EXPIRED_STYLE_HASH}'`,
            'x-content-type-options': 'nosniff',
            'cache-control': 'no-store',
            'referrer-policy': 'no-referrer',
          });
          res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${EXPIRED_STYLE}</style></head><body><main><h1>${esc(title)}</h1><p>${esc(text)}</p></main></body></html>\n`);
          return;
        }

        // --- Playground frame serving (learning-playgrounds 3.1/3.2,
        // design D4): the dedicated loopback route serving iframe page
        // bytes for Group A packs. Same single admit() gate (read
        // scope) as the static UI serving below — an unadmitted request
        // is refused before the seam runs, so nothing is fetched on a
        // clean install. The frame CSP rides only on this route; the
        // main Web UI CSP is unchanged. Bytes come from the injected
        // seam (SHA-256 verified against the lock record there);
        // availability failures answer 409 naming the reason + missing
        // runtime with the D5 text alternative (AC-15). Placed before
        // the UI static block so the frame route is never swallowed by
        // the SPA fallback. NOTE: iframe loads always carry the UI
        // session cookie / bearer from the embedding page's origin —
        // the frame document itself is opaque-origin
        // (sandbox='allow-scripts' without allow-same-origin), so its
        // scripts cannot read cookies; `script-src 'self'` resolves
        // subresources (e.g. ./runtime.js) against this same loopback
        // origin, which is why the route serves assets too.
        if ((url.pathname === '/playground-frame' || url.pathname.startsWith('/playground-frame/')) && !url.pathname.startsWith('/v1/')) {
          const { authorities, origins } = authoritiesAndOrigins();
          const frameResult = admit(
            {
              method,
              headers: {
                host: req.headers.host,
                origin: req.headers.origin,
                authorization: req.headers.authorization,
                cookie: req.headers.cookie,
              },
              authorities,
              origins,
              bearerToken: token,
              hasUiSession: (id) => options.store.hasUiSession(hashId(id)),
            },
            { scope: 'read' },
          );
          if (!frameResult.ok) {
            writeAdmitRefusal(res, frameResult.status, frameResult.code, redactor);
            return;
          }
          if (method !== 'GET' && method !== 'HEAD') {
            writeEnvelope(res, 405, 'method-not-allowed', errorMessageFor('method-not-allowed'), redactor);
            return;
          }
          const parts = url.pathname.split('/').filter((s) => s !== '');
          // Shape: playground-frame/<runtime>/<playgroundId>[/<asset>]
          const malformed =
            parts.length < 3 || parts.length > 4 ||
            parts.some((p) => p === '.' || p === '..' || p.includes('\\') || p.includes('\0'));
          if (malformed) {
            writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
            return;
          }
          let runtime = '';
          let playgroundId = '';
          let asset = '';
          try {
            runtime = decodeURIComponent(parts[1] as string);
            playgroundId = decodeURIComponent(parts[2] as string);
            asset = parts.length === 4 ? decodeURIComponent(parts[3] as string) : '';
          } catch {
            writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
            return;
          }
          if (runtime === '' || playgroundId === '' || asset.includes('..') || asset.includes('/') || asset.includes('\\')) {
            writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
            return;
          }
          if (!internals.playgroundFrame) {
            writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
            return;
          }
          let frameOutcome: PlaygroundFrameResult;
          try {
            frameOutcome = await internals.playgroundFrame.serveFrame({ runtime, playgroundId, asset });
          } catch {
            res.writeHead(503, {
              'content-type': 'application/json',
              'content-security-policy': PLAYGROUND_FRAME_CSP,
              'cache-control': 'no-store',
            });
            res.end(JSON.stringify({
              error: {
                code: 'playground-runtime-unavailable',
                message: 'playground frame unavailable',
                reason: 'fetch-failed',
                missingRuntime: runtime,
              },
            }));
            return;
          }
          if (frameOutcome.status === 200) {
            const frameBytes = typeof frameOutcome.bytes === 'string'
              ? Buffer.from(frameOutcome.bytes, 'utf8')
              : Buffer.from(frameOutcome.bytes);
            res.writeHead(200, {
              'content-type': frameOutcome.contentType,
              'content-security-policy': PLAYGROUND_FRAME_CSP,
              'x-content-type-options': 'nosniff',
              'cache-control': 'no-store',
              'content-length': String(frameBytes.length),
            });
            res.end(method === 'HEAD' ? undefined : frameBytes);
            return;
          }
          const refusedGroup = frameOutcome.reason === 'refused-group' || frameOutcome.reason === 'cdn-source-refused' || frameOutcome.reason === 'invalid-request';
          const body: Record<string, unknown> = {
            error: {
              code: refusedGroup ? 'playground-runtime-refused' : 'playground-runtime-unavailable',
              message: redactor.redact(frameOutcome.detail),
              reason: frameOutcome.reason,
              ...(frameOutcome.group !== undefined ? { group: frameOutcome.group } : {}),
              ...(frameOutcome.missingRuntime !== undefined ? { missingRuntime: frameOutcome.missingRuntime } : {}),
              textAlternative: frameOutcome.textAlternative ?? null,
              canSubmitPredictionAndModification: !refusedGroup,
            },
          };
          res.writeHead(409, {
            'content-type': 'application/json',
            'content-security-policy': PLAYGROUND_FRAME_CSP,
            'x-content-type-options': 'nosniff',
            'cache-control': 'no-store',
          });
          res.end(JSON.stringify(body));
          return;
        }

        // --- M5-01 UI static serving (ADR-019) + sea-embed-web-ui-assets:
        // same admit() gate, read scope, before any asset existence is
        // revealed. An explicit on-disk dist wins; the embedded set serves
        // only a packaged build with no on-disk dist. Falls through to the
        // 404 envelope when neither source is present (API-only behaviour).
        if ((internals.uiDistDir !== null || internals.uiAssets !== null) && !url.pathname.startsWith('/v1/') && url.pathname !== '/v1') {
          const { authorities, origins } = authoritiesAndOrigins();
          const uiResult = admit(
            {
              method,
              headers: {
                host: req.headers.host,
                origin: req.headers.origin,
                authorization: req.headers.authorization,
                cookie: req.headers.cookie,
              },
              authorities,
              origins,
              bearerToken: token,
              hasUiSession: (id) => options.store.hasUiSession(hashId(id)),
              // ADR-046: a paired phone loads the app through its allowed remote Host.
              remoteHosts: internals.remoteHosts,
              resolveRemoteSession: (sid) => resolveRemoteSession(sid),
            },
            { scope: 'read' },
          );
          if (!uiResult.ok && uiResult.code === 'unauthenticated' && method === 'GET'
            && internals.remoteHosts.has((req.headers.host ?? '').toLowerCase())) {
            writePairPage(res);
            return;
          }
          if (!uiResult.ok) {
            // A browser page load with no session (cookie expired, cleared, or another
            // instance on this host replaced it) gets the guidance page, not raw JSON.
            if (uiResult.code === 'unauthenticated' && method === 'GET' && (req.headers.accept ?? '').includes('text/html')) {
              const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DevWeft: sign in again</title><style>${EXPIRED_STYLE}</style></head><body><main><h1>This browser is not signed in to DevWeft</h1><p>Run <code>devweft ui</code> in your terminal and open the one-time link it prints.</p></main></body></html>\n`;
              res.writeHead(401, {
                'content-type': 'text/html; charset=utf-8',
                'content-security-policy': `default-src 'none'; style-src '${EXPIRED_STYLE_HASH}'`,
                'x-content-type-options': 'nosniff',
                'cache-control': 'no-store',
              });
              res.end(html);
              return;
            }
            writeAdmitRefusal(res, uiResult.status, uiResult.code, redactor);
            return;
          }
          if (method !== 'GET' && method !== 'HEAD') {
            writeEnvelope(res, 405, 'method-not-allowed', errorMessageFor('method-not-allowed'), redactor);
            return;
          }
          if (internals.uiDistDir !== null) {
            serveUiFile(res, method, internals.uiDistDir, url.pathname, redactor);
          } else if (internals.uiAssets !== null) {
            serveUiAsset(res, method, internals.uiAssets, url.pathname, redactor);
          }
          return;
        }

        const matched = matchRoute(method, segments);
        if (matched === null) {
          writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
          return;
        }
        if ('methodNotAllowed' in matched) {
          writeEnvelope(res, 405, 'method-not-allowed', errorMessageFor('method-not-allowed'), redactor);
          return;
        }

        const { route, params } = matched;
        const routeDecl: RouteDecl = { scope: route.scope };
        const { authorities, origins } = authoritiesAndOrigins();

        // --- M7-03 pairing redemption (ADR-027): the pairing code is the
        // credential, and it travels in the body, which admit() never reads.
        // Resolve it here exactly as the other credential resolvers are
        // resolved: peek (never consume) a live code and, only when the
        // request Host is in the remote allowlist, supply the override
        // principal admit() then subjects to the full Host/Origin/bearer/
        // scope gauntlet. An expired code is consumed on presentation and
        // its 401 is remapped to `pairing-expired` below. The handler
        // consumes a live code atomically after admission passes, so a
        // refusal (bad Origin, bearer, ...) never burns the code.
        let pairBody: unknown = null;
        let pairExpired = false;
        let pairOverride: Principal | undefined;
        let pairForm = false;
        if (route.kind === 'pair-redeem') {
          let raw = '';
          try {
            raw = await readBody(req);
          } catch {
            raw = '';
          }
          pairForm = (req.headers['content-type'] ?? '').startsWith('application/x-www-form-urlencoded');
          if (pairForm) {
            // ADR-046: the pre-pairing page posts a plain HTML form.
            pairBody = { code: new URLSearchParams(raw).get('code')?.trim() ?? '' };
          } else if (raw.trim() !== '') {
            try {
              pairBody = JSON.parse(raw) as unknown;
            } catch {
              pairBody = null;
            }
          }
          const presentedCode = pairBody !== null && typeof pairBody === 'object' && !Array.isArray(pairBody)
            ? (pairBody as { code?: unknown }).code
            : undefined;
          if (typeof presentedCode === 'string' && presentedCode !== '') {
            const codeHash = hashId(presentedCode);
            const row = internals.store.getPairingCode(codeHash);
            if (row !== null && secretEqual(codeHash, row.codeHash)) {
              if (row.expiresAt <= now()) {
                internals.store.consumePairingCode(codeHash);
                pairExpired = true;
              } else if (internals.remoteHosts.has((req.headers.host ?? '').toLowerCase())) {
                pairOverride = { kind: 'remote', id: `pairing:${codeHash.slice(0, 12)}`, scopes: ['read'] };
              }
            }
          }
        }

        const admitInput: AdmitInput = {
          method,
          headers: {
            host: req.headers.host,
            origin: req.headers.origin,
            authorization: req.headers.authorization,
            cookie: req.headers.cookie,
          },
          authorities,
          origins,
          bearerToken: token,
          hasUiSession: (id) => options.store.hasUiSession(hashId(id)),
          remoteHosts: internals.remoteHosts,
          resolveRemoteSession: (sid) => resolveRemoteSession(sid),
          ...(pairOverride !== undefined ? { principalOverride: pairOverride } : {}),
        };
        const result = admit(admitInput, routeDecl);
        if (!result.ok) {
          if (route.kind === 'pair-redeem' && pairForm && result.status === 401) {
            writePairPage(res, pairExpired ? 'That code has expired. Create a new one on the computer.' : 'That code did not work. Check it, or create a new one on the computer.');
          } else if (route.kind === 'pair-redeem' && pairExpired && result.status === 401) {
            writeAdmitRefusal(res, 401, 'pairing-expired', redactor);
          } else {
            writeAdmitRefusal(res, result.status, result.code, redactor);
          }
          return;
        }
        const { principal, scopes } = result;

        // ADR-046: a remote session must re-confirm with its passkey before a merge into the target branch or a project removal.
        const reconfirm = reconfirmRouteFor(req.method ?? 'GET', `/${segments.join('/')}`); // routing ignores empty segments, so the gate must too
        if (reconfirm !== null && principal.kind === 'remote') {
          const header = req.headers['x-devweft-reconfirm'];
          if (!internals.phone.consumeReconfirm(principal, reconfirm, typeof header === 'string' ? header : undefined)) {
            writeEnvelope(res, 403, 'reconfirm-required', 'Confirm this on your phone with your passkey first.', redactor);
            return;
          }
        }

        switch (route.kind) {
          case 'version': {
            writeJson(res, 200, { api: internals.apiVersion, devweft: internals.devweftVersion }, redactor);
            return;
          }
          case 'update': {
            if (!internals.update) {
              writeEnvelope(res, 501, 'not-implemented', 'Update check service not available', redactor);
              return;
            }
            const result = await internals.update();
            writeJson(res, 200, result ?? { updateAvailable: false }, redactor);
            return;
          }
          case 'task-list': {
            const projectId = url.searchParams.get('project');
            if (projectId === null || projectId === '') {
              writeEnvelope(res, 400, 'bad-request', 'project query parameter is required', redactor);
              return;
            }
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            // R-N01: latest blocked reason per task (same derivation as the
            // controller's `blockedReasonsFor`), computed once per request.
            const blockedReasons: Record<string, string> = {};
            const projectEvents = internals.store.listEvents({ projectId });
            const conflicts = integrationConflicts(projectEvents);
            for (const e of projectEvents) {
              if (e.kind !== 'transition' || !e.taskId) continue;
              const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
              if (p.to === 'blocked' && typeof p.reason === 'string' && p.reason !== '') blockedReasons[e.taskId] = p.reason;
              else if (p.to !== 'blocked') delete blockedReasons[e.taskId];
            }
            const tasks = internals.store.listTasks(projectId).map((t) => ({
              ...t,
              retryOf: t.retryOf ?? null,
              dependencies: Array.isArray(t.dependencies) ? (t.dependencies as string[]) : [],
              blockedReason: t.status === 'blocked' ? (blockedReasons[t.id] ?? null) : null,
              lastIntegrationConflict: conflicts.get(t.id) ?? null,
              owner: t.status === 'leased' || t.status === 'running' ? (internals.store.currentLease(t.id)?.owner ?? null) : null,
            }));
            // web-ui-consistency (web-ui spec "Filter change resets"):
            // existing task filters compose before slicing — `status`
            // matches the task status exactly; `q` is the same
            // case-insensitive substring the Web UI used client-side
            // (id, title, objective, status, owner, and since R-U03b the
            // OpenSpec changeName; the task routes carry no model/role,
            // which the Web model reads as unknown). `total` therefore
            // counts the filtered set, not the slice.
            const statusFilter = url.searchParams.get('status');
            const queryFilter = (url.searchParams.get('q') ?? '').trim().toLowerCase();
            const filtered = tasks.filter((t) => {
              if (statusFilter !== null && statusFilter !== '' && t.status !== statusFilter) return false;
              if (queryFilter === '') return true;
              const row = t as { changeName?: unknown };
              const haystacks = [t.id, t.title ?? '', t.objective ?? '', t.status, t.owner ?? '', typeof row.changeName === 'string' ? row.changeName : ''];
              return haystacks.some((h) => String(h).toLowerCase().includes(queryFilter));
            });
            writeJson(res, 200, paginate(filtered, page.limit, page.offset), redactor);
            return;
          }
          case 'history': {
            // R-H11: read-only view of stored 'transition' events (oldest first).
            // web-ui-consistency 1.1: the shared page contract composes with
            // `since` — total counts the since-filtered set; history keeps its
            // newest-N default when no explicit page is requested, but an
            // explicit `limit`/`offset` pages oldest-first deterministically.
            const projectId = url.searchParams.get('project');
            if (projectId === null || projectId === '') {
              writeEnvelope(res, 400, 'bad-request', 'project query parameter is required', redactor);
              return;
            }
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const generatedAt = Date.now();
            const sinceRaw = Number(url.searchParams.get('since'));
            const since = url.searchParams.get('since') !== null && Number.isFinite(sinceRaw) ? sinceRaw : generatedAt - 24 * 3600_000;
            // shortcut: scans the project's events (no kind/time index filter in the store); add one if histories grow large.
            const transitions: Array<Record<string, unknown>> = [];
            for (const e of internals.store.listEvents({ projectId })) {
              if (e.kind !== 'transition' || e.taskId === null || e.createdAt < since) continue;
              const p = (e.payload ?? {}) as Record<string, unknown>;
              transitions.push({
                id: e.id, taskId: e.taskId, from: typeof p.from === 'string' ? p.from : null, to: typeof p.to === 'string' ? p.to : null,
                at: e.createdAt, attempt: typeof p.attempt === 'number' ? p.attempt : null, reason: typeof p.reason === 'string' ? p.reason : null,
              });
            }
            const explicitOffset = url.searchParams.has('offset');
            const explicitLimit = url.searchParams.has('limit');
            let rows: Array<Record<string, unknown>>;
            if (explicitOffset) {
              rows = paginate<Record<string, unknown>>(transitions, page.limit, page.offset).rows;
            } else if (explicitLimit) {
              // Legacy limit-only callers keep the newest-N window.
              rows = transitions.slice(-page.limit);
            } else {
              rows = transitions.slice(-2000);
            }
            writeJson(res, 200, { generatedAt, rows, total: transitions.length }, redactor);
            return;
          }
          case 'task-get': {
            const id = params.id as string;
            const task = internals.store.getTask(id);
            if (task === null) {
              writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
              return;
            }
            const lease = internals.store.currentLease(id);
            // M10-02 (ADR-042): the task's latest finished EGM review,
            // derived from the durable event stream (read-only; counts
            // stay null when the report did not yield them). Absent
            // until a review has finished.
            let egmReview: {
              outcome: string;
              reviewerAgent: string | null;
              blockers: number | null;
              majors: number | null;
              nits: number | null;
              reviewDir: string | null;
              reports: string[];
              reason?: string;
            } | undefined;
            for (const e of internals.store.listEvents({ projectId: task.projectId, limit: 100000 })) {
              if (e.taskId !== id || e.kind !== 'egm-review-finished') continue;
              const p = (e.payload ?? {}) as Record<string, unknown>;
              const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
              egmReview = {
                outcome: typeof p.outcome === 'string' ? p.outcome : 'failed',
                reviewerAgent: typeof p.reviewerAgent === 'string' ? p.reviewerAgent : null,
                blockers: n(p.blockers),
                majors: n(p.majors),
                nits: n(p.nits),
                reviewDir: typeof p.reviewDir === 'string' ? p.reviewDir : null,
                reports: Array.isArray(p.reports) ? p.reports.filter((r): r is string => typeof r === 'string') : [],
                ...(typeof p.reason === 'string' && p.reason !== '' ? { reason: p.reason } : {}),
              };
            }
            writeJson(res, 200, {
              id: task.id,
              projectId: task.projectId,
              status: task.status,
              leaseToken: lease?.token ?? null,
              expiry: lease?.expiry ?? null,
              attempt: task.attempt ?? 0,
              // R-H10: the task contract (null when absent).
              title: task.title ?? null,
              objective: task.objective ?? null,
              scopeIn: task.scopeIn ?? null,
              scopeOut: task.scopeOut ?? null,
              acceptanceCriteria: task.acceptanceCriteria ?? null,
              expectedTests: task.expectedTests ?? null,
              branch: task.branch ?? null,
              changeName: task.changeName ?? null,
              specItemId: task.specItemId ?? null,
              role: task.role ?? null,
              // live-agent-sessions: the task's chosen agent CLI and model (null = default).
              agentId: task.agentId ?? null,
              model: task.model ?? null,
              // R-N01: retry link, dependencies, latest blocked reason.
              retryOf: task.retryOf ?? null,
              dependencies: Array.isArray(task.dependencies) ? (task.dependencies as string[]) : [],
              blockedReason: (() => {
                let reason: string | null = null;
                for (const e of internals.store.listEvents({ projectId: task.projectId })) {
                  if (e.kind !== 'transition' || e.taskId !== id) continue;
                  const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
                  if (p.to === 'blocked') reason = typeof p.reason === 'string' ? p.reason : null;
                  else if (p.to !== undefined) reason = null;
                }
                return task.status === 'blocked' ? reason : null;
              })(),
              lastIntegrationConflict: integrationConflicts(internals.store.listEvents({ taskId: id })).get(id) ?? null,
              ...(egmReview ? { egmReview } : {}),
            }, redactor);
            return;
          }
          case 'task-note': {
            const id = decodeURIComponent(params.id as string);
            const task = internals.store.getTask(id);
            if (task === null) {
              writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
              return;
            }
            // Only a worker attempt reads notes: refuse when none can run again (R-K16 F4: awaiting-review accepted, never delivered).
            if (!['draft', 'ready', 'leased', 'running', 'checkpointed', 'blocked', 'retryable'].includes(task.status)) {
              writeEnvelope(res, 409, 'task-terminal', `task is ${task.status}; no further worker attempt will read a note`, redactor);
              return;
            }
            let parsed: unknown = null;
            try { parsed = JSON.parse(await readBody(req)) as unknown; } catch { parsed = null; }
            const rawText = parsed !== null && typeof parsed === 'object' ? (parsed as { text?: unknown }).text : undefined;
            const text = cleanNoteText(rawText);
            if (text === '' || text.length > NOTE_MAX_CHARS) {
              writeEnvelope(res, 400, 'bad-request', `note text must be 1-${NOTE_MAX_CHARS} characters`, redactor);
              return;
            }
            const noteId = randomBytes(8).toString('hex');
            internals.store.appendEvent({ projectId: task.projectId, taskId: id, kind: 'operator-note', actor: principal.id, payload: { text, noteId } });
            writeJson(res, 201, { noteId }, redactor);
            return;
          }
          case 'task-conversation': {
            const id = decodeURIComponent(params.id as string);
            const task = internals.store.getTask(id);
            if (task === null) {
              writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
              return;
            }
            const entries: TaskConversationEntry[] = [];
            const notes = new Map(listTaskNotes(internals.store, id).map((n) => [n.noteId, n]));
            for (const e of internals.store.listEvents({ taskId: id })) {
              const p = (e.payload ?? {}) as Record<string, unknown>;
              if (e.kind === 'operator-note' && typeof p.noteId === 'string') {
                const n = notes.get(p.noteId);
                if (n) entries.push({ at: e.createdAt, kind: 'note', actor: e.actor, text: n.text, delivered: n.delivered });
              } else if (e.kind === 'transition') {
                const reason = typeof p.reason === 'string' && p.reason !== '' ? ` (${p.reason})` : '';
                entries.push({ at: e.createdAt, kind: 'transition', actor: e.actor, text: `${String(p.from)} -> ${String(p.to)}${reason}` });
              }
            }
            // The checkpoint tool records progress in the checkpoints table (no event): only the latest is readable.
            const cp = internals.store.latestCheckpoint(id);
            if (cp !== null && cp.progress !== null && cp.progress !== '') {
              entries.push({ at: cp.createdAt, kind: 'checkpoint', actor: 'worker', text: cp.progress });
            }
            entries.sort((a, b) => a.at - b.at);
            const convPage = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!convPage.ok) { writePageRefusal(res, convPage, redactor); return; }
            const convRows = url.searchParams.has('offset') || url.searchParams.has('limit')
              ? paginate<TaskConversationEntry>(entries, convPage.limit, convPage.offset).rows
              : entries.slice(-500);
            const convBody: TaskConversationBody = { rows: convRows, total: entries.length };
            writeJson(res, 200, convBody, redactor);
            return;
          }
          case 'task-diff': {
            // Recorded diff text (M5-02): the latest checkpoint's
            // state.diff (or state.patch) when it is a string; '' when
            // the task has none recorded — an explicit empty state, not
            // an error. Unknown task → 404 envelope. Read-only.
            const id = decodeURIComponent(params.id as string);
            const task = internals.store.getTask(id);
            if (task === null) {
              writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
              return;
            }
            if (url.searchParams.get('pinned') === '1') {
              const pinned = await internals.taskDiff?.pinned?.(id).catch(() => null) ?? null;
              writeJson(res, 200, pinned ? { taskId: id, diff: pinned.diff, source: 'git', headSha: pinned.headSha } : { taskId: id, diff: '', source: 'none' }, redactor);
              return;
            }
            const checkpoint = internals.store.latestCheckpoint(id);
            const state = (checkpoint?.state ?? null) as { diff?: unknown; patch?: unknown } | null;
            const diff = typeof state?.diff === 'string' ? state.diff : typeof state?.patch === 'string' ? state.patch : '';
            if (diff !== '') {
              writeJson(res, 200, { taskId: id, diff, source: 'checkpoint' }, redactor);
              return;
            }
            // R-H10: no checkpoint diff — ask the git seam (task branch vs target).
            let gitDiff = '';
            const project = internals.store.getProject(task.projectId);
            if (internals.taskDiff && project) {
              try {
                gitDiff = await internals.taskDiff.diff({ projectId: task.projectId, taskId: id, targetBranch: project.targetBranch });
              } catch { gitDiff = ''; }
            }
            writeJson(res, 200, { taskId: id, diff: gitDiff, source: gitDiff === '' ? 'none' : 'git' }, redactor);
            return;
          }
          case 'task-runs': {
            const id = decodeURIComponent(params.id as string);
            const task = internals.store.getTask(id);
            if (task === null) {
              writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
              return;
            }
            const runs = internals.store.listTaskRuns(id).map((r) => ({
              id: r.id,
              taskId: r.taskId,
              passed: r.passed,
              level: r.level,
              failures: r.failures,
              results: r.results,
              createdAt: r.createdAt,
              review: r.review,
              agent: r.agent,
              model: r.model,
            }));
            writeJson(res, 200, { runs }, redactor);
            return;
          }
          case 'model-report': {
            writeJson(res, 200, { rows: internals.store.modelReport() }, redactor);
            return;
          }
          case 'licences': {
            // Notices entries (M5-02, DW-001): from the injected seam
            // (the CLI's parser over the shipped file). Absent seam or
            // missing notices file ⇒ 501 with a missing-data code — never
            // a fabricated list, and never the write-handler wording.
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const entries = internals.licences?.licences() ?? null;
            if (entries === null) {
              writeEnvelope(res, 501, 'licences-unavailable', errorMessageFor('licences-unavailable'), redactor);
              return;
            }
            writeJson(res, 200, paginate(entries, page.limit, page.offset), redactor);
            return;
          }
          case 'account-list': {
            const provider = url.searchParams.get('provider');
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const accounts = internals.store
              .listAccounts(provider === null || provider === '' ? undefined : provider)
              .map((row) => serializeAccount(internals.store, row));
            writeJson(res, 200, paginate(accounts, page.limit, page.offset), redactor);
            return;
          }
          case 'account-get': {
            const id = decodeURIComponent(params.id as string);
            const row = internals.store.getAccount(id);
            if (row === null) {
              writeEnvelope(res, 404, 'not-found', `unknown account "${id}"`, redactor);
              return;
            }
            writeJson(res, 200, { account: serializeAccount(internals.store, row) }, redactor);
            return;
          }
          case 'quota': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller-owned quota view (ADR-017/021); the api module
            // opens nothing beyond its own store. The view is read-only:
            // no account, pause or event changes. Unknown quota stays
            // unknown — the seam never estimates a number. Unwired → 501,
            // failing seam → 503.
            if (!internals.quota) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
              if (!page.ok) { writePageRefusal(res, page, redactor); return; }
              const quota = await internals.quota.quota();
              writeJson(res, 200, paginate(quota, page.limit, page.offset), redactor);
            } catch {
              writeEnvelope(res, 503, 'quota-unavailable', 'quota view unavailable', redactor);
            }
            return;
          }
          case 'skill-list': {
            const status = url.searchParams.get('status');
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            // Kind isolation (M7-02): plugin intakes share the table but are
            // not skills; the skill listing skips them.
            const intakes = internals.store
              .listSkillIntakes(status === null || status === '' ? undefined : status)
              .filter((row) => row.kind === 'skill')
              .map((row) => serializeSkillIntake(row));
            writeJson(res, 200, paginate(intakes, page.limit, page.offset), redactor);
            return;
          }
          case 'skill-get': {
            const id = decodeURIComponent(params.id as string);
            const row = internals.store.getSkillIntake(id);
            if (row === null || row.kind !== 'skill') {
              writeEnvelope(res, 404, 'not-found', `unknown skill intake "${id}"`, redactor);
              return;
            }
            writeJson(res, 200, { skill: serializeSkillDetail(internals.store, row) }, redactor);
            return;
          }
          // --- M7-02b plugin intake reads (ADR-034): read-scope, store-backed. ---
          case 'plugin-list': {
            const status = url.searchParams.get('status');
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            // Kind isolation (M7-02): skill intakes share the table but are
            // not plugins; the plugin listing skips them.
            const intakes = internals.store
              .listSkillIntakes(status === null || status === '' ? undefined : status)
              .filter((row) => row.kind === 'plugin')
              .map((row) => serializeSkillIntake(row));
            writeJson(res, 200, paginate(intakes, page.limit, page.offset), redactor);
            return;
          }
          case 'plugin-get': {
            const id = decodeURIComponent(params.id as string);
            const row = internals.store.getSkillIntake(id);
            if (row === null || row.kind !== 'plugin') {
              writeEnvelope(res, 404, 'not-found', `unknown plugin intake "${id}"`, redactor);
              return;
            }
            try {
              writeJson(res, 200, { plugin: serializePluginDetail(internals.store, row, describeForApproval(internals.store, id)) }, redactor);
            } catch {
              writeEnvelope(res, 404, 'not-found', `unknown plugin intake "${id}"`, redactor);
            }
            return;
          }
          // --- M3-05 skill registry reads (ADR-024): read-scope, store-backed. ---
          case 'skill-registry-list': {
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            // Kind isolation (M7-02): plugin registry rows are not skills.
            const entries = internals.store
              .listAllSkillRegistryEntries()
              .filter((row) => {
                const intake = internals.store.getSkillIntake(row.intakeId);
                return intake !== null && intake.kind === 'skill';
              })
              .map((row) => serializeSkillRegistryEntry(row));
            writeJson(res, 200, paginate(entries, page.limit, page.offset), redactor);
            return;
          }
          case 'skill-registry-get': {
            const name = decodeURIComponent(params.name as string);
            const digest = url.searchParams.get('digest');
            const rawEntry = digest !== null && digest !== ''
              ? internals.store.getSkillRegistryEntry(name, digest)
              : internals.store.getActiveSkillRegistryEntry(name);
            const entry = rawEntry !== null && ((): boolean => {
              const intake = internals.store.getSkillIntake(rawEntry.intakeId);
              return intake !== null && intake.kind === 'skill';
            })()
              ? rawEntry
              : null;
            if (entry === null) {
              writeEnvelope(res, 404, 'not-found', `no approved registry entry for skill "${name}"`, redactor);
              return;
            }
            writeJson(res, 200, { skill: serializeSkillRegistryEntry(entry) }, redactor);
            return;
          }
          case 'skill-paths': {
            const agent = url.searchParams.get('agent') ?? 'opencode';
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            writeJson(res, 200, paginate(skillPathsFor(agent, skillsPathPlatform(url.searchParams.get('platform')), internals.store), page.limit, page.offset), redactor);
            return;
          }
          case 'leadership-get': {
            // Stored config plus the current lease, flattened. No row means
            // automatic mode with the store defaults and a vacant lease.
            // R-N02 additive fields: acquiredAt/renewedAt from the lease row
            // and a bounded newest-first handover history from stored events.
            const projectId = decodeURIComponent(params.id as string);
            const config = internals.store.getLeadershipConfig(projectId);
            const lease = internals.store.currentLeadershipLease(projectId);
            // Optional ?limit (default 20, hard cap 50); invalid values
            // fall back to the default. Newest first, kept from the tail.
            // web-ui-consistency 3.15: `historyTotal` is the filtered
            // count before slicing and `offset` pages newest-first when
            // explicitly requested, so the Web UI can page handovers
            // past the default window. No `offset` ⇒ the legacy
            // newest-N default. Unlike `limit`, a malformed `offset` is
            // refused (R-U01d review): non-numeric, negative and
            // fractional values answer 400 bad-request, matching
            // parsePageParams and the knowledge route.
            const explicitOffset = url.searchParams.has('offset');
            const limitRaw = Number(url.searchParams.get('limit'));
            const historyLimit = Number.isFinite(limitRaw) && limitRaw >= 1
              ? Math.min(Math.floor(limitRaw), LEADERSHIP_HISTORY_MAX_LIMIT)
              : LEADERSHIP_HISTORY_DEFAULT_LIMIT;
            const offsetParam = url.searchParams.get('offset');
            let historyOffset = 0;
            if (offsetParam !== null && offsetParam !== '') {
              const parsed = Number(offsetParam);
              if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
                writeEnvelope(res, 400, 'bad-request', `invalid offset "${offsetParam}"`, redactor);
                return;
              }
              historyOffset = parsed;
            }
            const allHistory = internals.store.listEvents({ projectId })
              .filter((e) => LEADERSHIP_HISTORY_KINDS.has(e.kind))
              .map(leadershipHistoryRow)
              .reverse();
            const history = explicitOffset
              ? allHistory.slice(historyOffset, historyOffset + historyLimit)
              : allHistory.slice(0, historyLimit);
            const historyTotal = allHistory.length;
            writeJson(res, 200, {
              projectId,
              candidateIds: config?.candidateIds ?? null,
              minHoldMs: config?.minHoldMs ?? DEFAULT_LEADERSHIP_MIN_HOLD_MS,
              leaseTtlMs: config?.leaseTtlMs ?? DEFAULT_LEADERSHIP_TTL_MS,
              holder: lease?.holder ?? null,
              token: lease?.token ?? null,
              expiry: lease?.expiry ?? null,
              acquiredAt: lease?.acquiredAt ?? null,
              renewedAt: lease?.renewedAt ?? null,
              history,
              historyTotal,
            }, redactor);
            return;
          }
          case 'remote-list': {
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            writeJson(res, 200, paginate(internals.store.listRemotes().map(serializeRemote), page.limit, page.offset), redactor);
            return;
          }
          case 'remote-get': {
            const projectId = decodeURIComponent(params.projectId as string);
            const row = internals.store.getRemote(projectId);
            if (row === null) {
              writeEnvelope(res, 404, 'not-found', `no remote connected for project "${projectId}"`, redactor);
              return;
            }
            const branches = [...new Set(internals.store.listTasks(projectId)
              .sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0))
              .flatMap((t) => (t.branch && ((t.attempt ?? 0) > 0 || !['draft', 'ready', 'blocked', 'cancelled'].includes(t.status)) ? [t.branch] : [])))];
            writeJson(res, 200, { remote: serializeRemote(row), branches }, redactor);
            return;
          }
          case 'global-search': {
            // Global search (web-ui-consistency 1.2, UF-09; ADR-018/025):
            // read-scope admission already ran. Grouped, project-scoped,
            // case-insensitive; snippets stay plain strings (inert in every
            // client). Unwired kind ⇒ that group carries status 501 with
            // detail, never fabricated rows. Empty/missing `q` ⇒ 400.
            const qRaw = url.searchParams.get('q');
            const q = qRaw === null ? '' : qRaw.trim();
            if (q === '') {
              writeEnvelope(res, 400, 'bad-request', 'q query parameter is required', redactor);
              return;
            }
            if (q.length > 200) {
              writeEnvelope(res, 400, 'bad-request', 'q query parameter exceeds 200 characters', redactor);
              return;
            }
            const projectId = url.searchParams.get('project');
            if (projectId === null || projectId === '') {
              writeEnvelope(res, 400, 'bad-request', 'project query parameter is required', redactor);
              return;
            }
            const searchPage = parsePageParams(url, { limit: SEARCH_DEFAULT_LIMIT, max: SEARCH_MAX_LIMIT });
            if (!searchPage.ok) { writePageRefusal(res, searchPage, redactor); return; }
            const limit = searchPage.limit;
            const needle = q.toLowerCase();

            type Group<T> = { rows: T[]; total: number; status: 200; detail?: string; truncated?: boolean } | { rows: never[]; total: number; status: 501; detail: string; unavailable?: 'local-only' };
            const { scopes: principalScopes } = result;
            const canViewLocalFiles = principalScopes.includes('local');
            const unavailable = (kind: string): Group<never> => ({
              rows: [], total: 0, status: 501,
              detail: `${kind} search is not available on this controller`,
            });

            // tasks — store seam, project-scoped by construction.
            let taskGroup: Group<{ id: string; projectId: string; title: string | null; status: string }>;
            try {
              const all = internals.store.listTasks(projectId).filter((t) => {
                const row = t as { changeName?: unknown };
                return String(t.id).toLowerCase().includes(needle)
                  || String(t.title ?? '').toLowerCase().includes(needle)
                  || String(t.objective ?? '').toLowerCase().includes(needle)
                  || (typeof row.changeName === 'string' && row.changeName.toLowerCase().includes(needle));
              });
              taskGroup = {
                rows: all.slice(0, limit).map((t) => ({ id: t.id, projectId: t.projectId, title: t.title ?? null, status: t.status })),
                total: all.length, status: 200,
              };
            } catch {
              taskGroup = { rows: [], total: 0, status: 501, detail: 'task search is unavailable' };
            }

            // specs/changes — read-only walk bounded to the registered
            // project path; never outside it (D8). Unknown project ⇒ 404
            // at the route level below is avoided: an unregistered id
            // yields an empty group, not another project's tree.
            let specGroup: Group<{ path: string; kind: string }>;
            try {
              const project = internals.store.getProject(projectId);
              const specRows: Array<{ path: string; kind: string }> = [];
              let specMatchTotal = 0;
              const visit = (dir: string, depth: number, repositoryPath: string): void => {
                if (depth > 3) return;
                let entries: Array<{ name: string; isDirectory(): boolean }> = [];
                try {
                  entries = readdirSync(dir, { withFileTypes: true }) as unknown as Array<{ name: string; isDirectory(): boolean }>;
                } catch { return; }
                for (const e of entries) {
                  if (e.name.startsWith('.')) continue;
                  const full = join(dir, e.name);
                  const rel = full.startsWith(repositoryPath)
                    ? full.slice(repositoryPath.length + 1) : e.name;
                  if (e.isDirectory()) {
                    visit(full, depth + 1, repositoryPath);
                  } else if (rel.toLowerCase().includes(needle) && /\.(md|yaml|yml)$/i.test(e.name)) {
                    specMatchTotal += 1;
                    if (specRows.length < limit) specRows.push({ path: rel.split(sep).join('/'), kind: 'spec' });
                  }
                }
              };
              if (project !== null) {
                const root = join(project.repositoryPath, 'openspec', 'changes');
                visit(root, 0, project.repositoryPath);
              }
              specGroup = specMatchTotal > specRows.length
                ? { rows: specRows, total: specMatchTotal, status: 200, truncated: true }
                : { rows: specRows, total: specMatchTotal, status: 200 };
            } catch {
              specGroup = { rows: [], total: 0, status: 501, detail: 'spec search is unavailable' };
            }

            // files — R-U04b's real project-files list first (the
            // `git ls-files` membership set behind
            // `GET /v1/projects/:id/files`, a LOCAL-only route): page
            // through its cursors, bounded, keeping case-insensitive
            // path-substring matches and counting every match in the
            // scanned pages before slicing to `limit` — `total` is the
            // true match count within those pages, `truncated: true`
            // marks a scan that stopped early. The knowledge index is
            // only a fallback when no project-files seam is wired (unit
            // servers); serve wires both, files first.
            //
            // Security (opus review fix 1): this route is read scope and
            // admission strips `local` from remote principals, so a remote
            // paired session must never reach the local-only file
            // enumeration. Principals without `local` get an honest
            // local-only group — no rows, no paths. Specs/agents/providers
            // stay read-scope (their source routes are read scope).
            let fileGroup: Group<{ path: string; kind: string; snippet: string; score: number }>;
            if (!canViewLocalFiles) {
              fileGroup = {
                rows: [], total: 0, status: 501,
                detail: 'file search is available only on the local device',
                unavailable: 'local-only',
              };
            } else if (internals.projectFiles) {
              try {
                const rows: Array<{ path: string; kind: string; snippet: string; score: number }> = [];
                let matchTotal = 0;
                let scanTruncated = false;
                let after: string | null = null;
                for (let page = 0; page < 5; page++) {
                  const body = await internals.projectFiles.list({ projectId, after }) as {
                    entries?: Array<{ path?: unknown; kind?: unknown; gitStatus?: unknown }>;
                    nextCursor?: unknown;
                  } | null;
                  const entries = Array.isArray(body?.entries) ? body.entries : [];
                  for (const e of entries) {
                    const path = typeof e?.path === 'string' ? e.path : '';
                    if (path === '' || !path.toLowerCase().includes(needle)) continue;
                    // Secret-name refusal at the search seam: never a row
                    // (and never a snippet) for a secret-named or refused
                    // path — its preview is refused by the port (D4), so
                    // the hit would dead-end on a secret refusal. Only the
                    // path of an allowed file is ever returned.
                    if (isSecretName(path)) continue;
                    matchTotal += 1;
                    if (rows.length < limit) {
                      const gs = typeof e?.gitStatus === 'string' && e.gitStatus !== '' ? e.gitStatus : null;
                      rows.push({
                        path,
                        kind: typeof e?.kind === 'string' && e.kind !== '' ? e.kind : 'file',
                        snippet: gs !== null ? `file · ${gs}` : 'file',
                        score: 0,
                      });
                    }
                  }
                  const cursor = typeof body?.nextCursor === 'string' && body.nextCursor !== '' ? body.nextCursor : null;
                  if (cursor === null || entries.length === 0) break;
                  if (page === 4) { scanTruncated = true; break; }
                  after = cursor;
                }
                fileGroup = scanTruncated || matchTotal > rows.length
                  ? { rows, total: matchTotal, status: 200, truncated: true }
                  : { rows, total: matchTotal, status: 200 };
              } catch {
                fileGroup = { rows: [], total: 0, status: 501, detail: 'file search is unavailable' };
              }
            } else if (!internals.knowledge) {
              fileGroup = unavailable('file');
            } else {
              try {
                const rows = internals.knowledge.search({ projectId, query: q, limit });
                // Same refusal on the fallback path: path-only rows, never
                // a snippet from any file body (opus review fix 6) — only
                // the path of an allowed file is ever returned.
                const allowed = rows.filter((r) => !isSecretName(r.path));
                fileGroup = {
                  rows: allowed.slice(0, limit).map((r) => ({ path: r.path, kind: r.kind, snippet: 'file', score: r.score })),
                  total: allowed.length, status: 200,
                  ...(allowed.length > limit ? { truncated: true } : {}),
                };
              } catch {
                fileGroup = { rows: [], total: 0, status: 501, detail: 'file search is unavailable' };
              }
            }

            // agents / providers — serve-owned views via the seam; the
            // api module imports nothing for these kinds.
            let agentGroup: Group<{ id: string; name: string; detail?: string }>;
            const agentsFn = internals.globalSearch?.agents;
            if (typeof agentsFn !== 'function') {
              agentGroup = unavailable('agent');
            } else {
              try {
                const rows = agentsFn({ projectId, query: q, limit });
                agentGroup = { rows: rows.slice(0, limit), total: rows.length, status: 200 };
              } catch {
                agentGroup = { rows: [], total: 0, status: 501, detail: 'agent search is unavailable' };
              }
            }

            let providerGroup: Group<{ id: string; name: string; detail?: string }>;
            const providersFn = internals.globalSearch?.providers;
            if (typeof providersFn !== 'function') {
              providerGroup = unavailable('provider');
            } else {
              try {
                const rows = providersFn({ query: q, limit });
                providerGroup = { rows: rows.slice(0, limit), total: rows.length, status: 200 };
              } catch {
                providerGroup = { rows: [], total: 0, status: 501, detail: 'provider search is unavailable' };
              }
            }

            const groups = {
              tasks: taskGroup,
              specs: specGroup,
              files: fileGroup,
              agents: agentGroup,
              providers: providerGroup,
            };
            const counts: Record<string, number> = {};
            for (const [kind, g] of Object.entries(groups)) counts[kind] = g.total;
            writeJson(res, 200, {
              q,
              projectId,
              limit,
              counts,
              groups,
              // Flat aliases keep older/simple consumers trivial to read;
              // `groups` is the canonical shape.
              tasks: taskGroup.rows,
              specs: specGroup.rows,
              files: fileGroup.rows,
              agents: agentGroup.rows,
              providers: providerGroup.rows,
            }, redactor);
            return;
          }
          case 'knowledge-search': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller-owned KnowledgeIndex (ADR-017/025); the api module
            // opens no index file. Results are labelled data (DW-023) and
            // fail safe: unwired → 501, failing seam → 503, no match → [].
            if (!internals.knowledge) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const q = url.searchParams.get('q');
            if (q === null) {
              writeEnvelope(res, 400, 'bad-request', 'q query parameter is required', redactor);
              return;
            }
            const kind = url.searchParams.get('kind');
            if (kind !== null && !KNOWLEDGE_KINDS.has(kind)) {
              writeEnvelope(res, 400, 'bad-request', `invalid kind "${kind}" (one of doc, spec, adr, task, code)`, redactor);
              return;
            }
            const limitRaw = url.searchParams.get('limit');
            let limit: number | undefined;
            if (limitRaw !== null && limitRaw !== '') {
              const parsed = Number(limitRaw);
              if (!Number.isFinite(parsed)) {
                writeEnvelope(res, 400, 'bad-request', `invalid limit "${limitRaw}"`, redactor);
                return;
              }
              limit = parsed;
            }
            // web-ui-consistency 3.15: `offset` + `{rows, total}` join the
            // shared contract (UF-05). `total` counts the kind-filtered
            // set before slicing; `results` stays for older clients.
            const offsetRaw = url.searchParams.get('offset');
            let offset = 0;
            if (offsetRaw !== null && offsetRaw !== '') {
              const parsed = Number(offsetRaw);
              if (!Number.isFinite(parsed) || parsed < 0 || !Number.isInteger(parsed)) {
                writeEnvelope(res, 400, 'bad-request', `invalid offset "${offsetRaw}"`, redactor);
                return;
              }
              offset = parsed;
            }
            const projectId = decodeURIComponent(params.id as string);
            try {
              // The port has no kind parameter: fetch its maximum, filter,
              // then slice to the normalised bound (design.md). The
              // port's bound is 100, so the total can only count the
              // top-100 matches — the contract's best bound. Fetching
              // anything smaller would undercount `total` on later pages.
              const wanted = KNOWLEDGE_PORT_MAX;
              const rows = internals.knowledge.search({ projectId, query: q, limit: wanted });
              const filtered = kind === null ? rows : rows.filter((r) => r.kind === kind);
              const pageSize = limit === undefined
                ? 10
                : Math.min(Math.max(Math.floor(limit), 0), KNOWLEDGE_PORT_MAX);
              const view = filtered
                .slice(offset, offset + pageSize)
                .map((r) => ({ path: r.path, kind: r.kind, snippet: r.snippet, score: r.score }));
              writeJson(res, 200, {
                projectId,
                source: 'data',
                // R-K20 F5: additive honesty fields — a never-synced project
                // reports synced:false so surfaces never claim "No matches"
                // for an index that was never built.
                synced: internals.knowledge.synced?.(projectId) ?? true,
                documents: internals.knowledge.documentCount?.(projectId) ?? view.length,
                results: view,
                rows: view,
                total: filtered.length,
              }, redactor);
            } catch {
              writeEnvelope(res, 503, 'knowledge-unavailable', 'knowledge index unavailable; a rebuild may be needed', redactor);
            }
            return;
          }
          case 'supervision': {
            // Read-only (M3-09, DW-005; ADR-018): read-scope admission has
            // run. The seam builds the view from the store + activity map;
            // this route writes nothing. Absent ⇒ 501 like other seams.
            if (!internals.supervision) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.supervision(), redactor);
            } catch {
              writeEnvelope(res, 503, 'supervision-unavailable', 'supervision view unavailable', redactor);
            }
            return;
          }
          case 'recovery': {
            // Read-only store health and snapshot inventory. Restoring is a
            // CLI action with the controller stopped, so this route never
            // mutates the store (local-first safety, ADR-017).
            if (!internals.recovery) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.recovery.report(), redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'recovery-unavailable', err instanceof Error ? err.message : String(err), redactor);
            }
            return;
          }
          case 'architecture': {
            // Read-only architect plan (architect-tiers). The seam owns the
            // config, candidate and pause reads; this route writes nothing.
            // An optional `weight` query param selects the task weight to
            // plan for (defaults to `standard`); an unknown weight is refused.
            if (!internals.architecture) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const weightParam = url.searchParams.get('weight');
            if (weightParam !== null && !['trivial', 'small', 'standard', 'heavy', 'critical'].includes(weightParam)) {
              writeEnvelope(res, 400, 'bad-request', 'unknown task weight', redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.architecture.view(weightParam ?? undefined), redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'architecture-unavailable', err instanceof Error ? err.message : String(err), redactor);
            }
            return;
          }
          case 'fs-browse': {
            if (!internals.fsBrowse) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const target = url.searchParams.get('path');
              writeJson(res, 200, internals.fsBrowse.browse(target), redactor);
            } catch (err) {
              writeEnvelope(res, 400, 'bad-request', err instanceof Error ? err.message : String(err), redactor);
            }
            return;
          }
          case 'device': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller's live device probe (ADR-017/023); the api module
            // probes nothing itself. Unwired -> 501, like knowledge-search.
            if (!internals.device) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const snap = await internals.device.snapshot();
              writeJson(res, 200, {
                profile: snap.profile,
                maxWorkers: snap.maxWorkers,
                recommendation: snap.recommendation,
                sandbox: snap.sandbox,
                running: snap.running,
                ...(snap.memory ? { memory: snap.memory } : {}),
              }, redactor);
            } catch {
              writeEnvelope(res, 503, 'device-unavailable', 'device profile unavailable', redactor);
            }
            return;
          }
          case 'local-models': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller's catalogue+probe+config reader (DW-018); the api
            // module imports neither localmodels nor config. Unwired ->
            // 501, failing seam -> 503; read-only either way.
            if (!internals.localModels) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const result = await internals.localModels.recommendations();
              writeJson(res, 200, {
                recommendations: result.recommendations,
                policy: result.policy,
              }, redactor);
            } catch {
              writeEnvelope(res, 503, 'local-models-unavailable', 'local model recommendations unavailable', redactor);
            }
            return;
          }
          case 'discovery': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller-owned discovery service (ADR-017/041); the api
            // module probes nothing itself. Unwired -> 501, failing -> 503.
            if (!internals.discovery) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const report = await internals.discovery.scan(false);
              writeJson(res, 200, report, redactor);
            } catch {
              writeEnvelope(res, 503, 'discovery-unavailable', 'discovery report unavailable', redactor);
            }
            return;
          }
          case 'discovery-refresh': {
            // Local-scope admission already ran. The seam rescans and
            // replaces the cache. Unwired -> 501, failing -> 503.
            if (!internals.discovery) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const report = await internals.discovery.scan(true);
              writeJson(res, 200, report, redactor);
            } catch {
              writeEnvelope(res, 503, 'discovery-unavailable', 'discovery report unavailable', redactor);
            }
            return;
          }
          case 'doctor': {
            // Doctor report (m12-tui-setup-web-settings-doctor,
            // DW-002/DW-023/DW-024; ADR-018/032/035): read scope, served
            // from the injected DoctorSeam (serve binds Platform.doctor
            // over its roots). Unwired ⇒ 501; a throwing seam ⇒ 503.
            if (!internals.doctor) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const report = internals.doctor.report();
              writeJson(res, 200, report, redactor);
            } catch {
              writeEnvelope(res, 503, 'doctor-unavailable', 'doctor report unavailable', redactor);
            }
            return;
          }

          case 'project-files': {
            // LOCAL-scope admission already ran (D3): remote principles
            // never reach here. Delegated to the injected port.
            if (!internals.projectFiles) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = decodeURIComponent(params.id as string);
            try {
              const result = await internals.projectFiles.list({ projectId, after: url.searchParams.get('after') });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writeProjectFilesError(res, err, redactor);
            }
            return;
          }
          case 'project-files-preview': {
            if (!internals.projectFiles) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = decodeURIComponent(params.id as string);
            const relPath = url.searchParams.get('path') ?? '';
            if (relPath === '') {
              writeEnvelope(res, 400, 'bad-request', 'path query parameter is required', redactor);
              return;
            }
            try {
              const result = await internals.projectFiles.preview({ projectId, path: relPath });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writeProjectFilesError(res, err, redactor);
            }
            return;
          }
          case 'project-files-open': {
            if (!internals.projectFiles) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = decodeURIComponent(params.id as string);
            let parsed: unknown = null;
            try { parsed = JSON.parse(await readBody(req)) as unknown; } catch { parsed = null; }
            const relPath = parsed !== null && typeof parsed === 'object' ? (parsed as { path?: unknown }).path : undefined;
            if (typeof relPath !== 'string' || relPath === '') {
              writeEnvelope(res, 400, 'bad-request', 'path is required', redactor);
              return;
            }
            try {
              const outcome = await internals.projectFiles.open({ projectId, path: relPath, actor: principal.id });
              if (!outcome.ok) {
                writeEnvelope(res, 422, 'editor-unavailable', outcome.reason ?? 'editor unavailable', redactor);
                return;
              }
              writeJson(res, 200, { ok: true }, redactor);
            } catch (err) {
              writeProjectFilesError(res, err, redactor);
            }
            return;
          }
          case 'dashboard': {
            // Read-scope admission already ran (ADR-018). The seam builds
            // the summary read-only from the store, supervision view and
            // quota view. Unwired -> 501, failing -> 503.
            if (!internals.dashboard) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = url.searchParams.get('projectId') ?? undefined;
            if (projectId !== undefined) {
              // The project id rule of serve.ts registration (single segment).
              if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(projectId) || projectId.includes('..') || projectId.endsWith('.')) {
                writeEnvelope(res, 400, 'bad-request', 'invalid projectId', redactor);
                return;
              }
              if (internals.store.getProject(projectId) === null) {
                writeEnvelope(res, 404, 'not-found', errorMessageFor('not-found'), redactor);
                return;
              }
            }
            try {
              const dashboard = await internals.dashboard.dashboard(projectId);
              writeJson(res, 200, dashboard, redactor);
            } catch {
              writeEnvelope(res, 503, 'dashboard-unavailable', 'dashboard unavailable', redactor);
            }
            return;
          }
          case 'agent-plugins': {
            // Read-scope admission already ran (ADR-018). The catalogue
            // is served from the injected agentplugins seam (ADR-042);
            // the api module probes nothing and runs nothing itself.
            // Unwired -> 501, failing -> 503.
            if (!internals.agentPlugins) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
              if (!page.ok) { writePageRefusal(res, page, redactor); return; }
              const offers = await internals.agentPlugins.catalogue();
              writeJson(res, 200, paginate(offers, page.limit, page.offset), redactor);
            } catch {
              writeEnvelope(res, 503, 'agent-plugins-unavailable', 'agent plugin catalogue unavailable', redactor);
            }
            return;
          }
          case 'agent-plugin-install': {
            // Local-scope admission already ran (ADR-018). Human-
            // principal gate (ADR-017/042), mirroring the vault gate:
            // scope admission alone never authorises an install; a
            // remote or under-scoped principal is refused before the
            // body is read and before the seam runs anything.
            if (!internals.agentPlugins) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            if (principal.kind === 'remote' || !scopes.includes('local')) {
              writeEnvelope(res, 403, 'insufficient-scope', 'a human principal at the local CLI/TUI/UI is required to install agent plugins', redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const obj = body !== null && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : null;
            if (obj !== null) {
              if (obj.agent !== undefined && typeof obj.agent !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'agent must be a string', redactor);
                return;
              }
              if (obj.confirm !== undefined && typeof obj.confirm !== 'boolean') {
                writeEnvelope(res, 400, 'bad-request', 'confirm must be a boolean', redactor);
                return;
              }
            }
            const pluginId = decodeURIComponent(params.id as string);
            try {
              const result = await internals.agentPlugins.install({
                pluginId,
                agent: typeof obj?.agent === 'string' ? obj.agent : '',
                confirm: obj?.confirm === true,
                principalKind: principal.kind,
                principalScopes: scopes,
              });
              writeJson(res, 200, result, redactor);
            } catch {
              writeEnvelope(res, 503, 'agent-plugin-install-unavailable', 'agent plugin install unavailable', redactor);
            }
            return;
          }
          case 'provider-test': {
            // Local-scope admission already ran (ADR-018). The tester seam
            // makes exactly one minimal list-models call; response content
            // is never stored by the seam. Absent -> 501, failing -> 503,
            // malformed body -> 400 before any network call.
            if (!internals.connectionTest) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const obj = body !== null && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : null;
            if (obj !== null) {
              if (obj.model !== undefined && typeof obj.model !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'model must be a string', redactor);
                return;
              }
              if (obj.keyId !== undefined && typeof obj.keyId !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'keyId must be a string', redactor);
                return;
              }
            }
            const providerId = decodeURIComponent(params.id as string);
            try {
              const result = await internals.connectionTest.test({
                providerId,
                ...(obj?.model !== undefined ? { model: obj.model as string } : {}),
                ...(obj?.keyId !== undefined ? { keyId: obj.keyId as string } : {}),
              });
              writeJson(res, 200, result, redactor);
            } catch {
              writeEnvelope(res, 503, 'provider-test-unavailable', 'provider connection test unavailable', redactor);
            }
            return;
          }
          case 'provider-registry':
          case 'agent-registry': {
            // R-U02b registry (ADR-017/018/041): admission (Host → Origin
            // → credential → scope) already ran — a foreign Origin is
            // refused there, before the human gate here. Reads are
            // store-backed metadata only; writes delegate to the registry
            // handler, which applies the privileged-direction human gate
            // and appends one audit event per successful mutation.
            if (!internals.providerAgents) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            let body: Record<string, unknown> | null = null;
            if (method !== 'GET') {
              const raw = await readBody(req);
              if (raw.trim() !== '') {
                try {
                  const parsed = JSON.parse(raw) as unknown;
                  if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    body = parsed as Record<string, unknown>;
                  } else {
                    writeEnvelope(res, 400, 'bad-request', 'request body must be a JSON object', redactor);
                    return;
                  }
                } catch {
                  writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                  return;
                }
              }
            }
            const outcome = handleProviderAgentsRequest({
              store: internals.store,
              seam: internals.providerAgents,
              method,
              path: url.pathname,
              query: url.searchParams.toString(),
              principal,
              scopes,
              body,
            });
            if ('code' in outcome) {
              writeEnvelope(res, outcome.status, outcome.code, outcome.message, redactor);
            } else {
              writeJson(res, outcome.status, outcome.body, redactor);
            }
            return;
          }
          case 'pairing-issue': {
            // M7-03 (ADR-027): local-scope admission already ran; issuance
            // is loopback-only by scope. The plaintext code exists only in
            // this response; the store keeps its SHA-256 hash, and the
            // event carries expiry only — never the code or its hash.
            const code = randomBytes(12).toString('base64url');
            const codeHash = hashId(code);
            const createdAt = now();
            const expiresAt = createdAt + PAIRING_TTL_MS;
            internals.store.addPairingCode(codeHash, expiresAt, createdAt);
            internals.store.appendEvent({
              kind: 'remote.pairing-issued',
              actor: principal.kind,
              payload: { expiresAt },
            });
            writeJson(res, 201, { code, expiresAt }, redactor);
            redactor.registerSecret(code);
            return;
          }
          case 'pair-redeem': {
            // Admission passed via the pairing override (allowed remote
            // Host, https Origin, read scope). Consume atomically now:
            // single-use is a schema fact. Mint a 32-byte session id;
            // store only its hash; set the __Host- cookie. The event
            // carries the session hash prefix only — never plaintext.
            const presentedCode = pairBody !== null && typeof pairBody === 'object' && !Array.isArray(pairBody)
              ? (pairBody as { code?: unknown }).code
              : undefined;
            if (typeof presentedCode !== 'string' || presentedCode === '') {
              if (pairForm) writePairPage(res, 'Enter the pairing code.', 400);
              else writeEnvelope(res, 400, 'bad-request', 'code is required', redactor);
              return;
            }
            const codeHash = hashId(presentedCode);
            const row = internals.store.consumePairingCode(codeHash);
            if (row === null || !secretEqual(codeHash, row.codeHash)) {
              if (pairForm) writePairPage(res, 'That code did not work. Check it, or create a new one on the computer.');
              else writeAdmitRefusal(res, 401, 'unauthenticated', redactor);
              return;
            }
            const createdAt = now();
            if (row.expiresAt <= createdAt) {
              if (pairForm) writePairPage(res, 'That code has expired. Create a new one on the computer.');
              else writeAdmitRefusal(res, 401, 'pairing-expired', redactor);
              return;
            }
            const sid = randomId();
            const idHash = hashId(sid);
            const expiresAt = createdAt + REMOTE_SESSION_TTL_MS;
            internals.store.addRemoteSession(idHash, {
              expiresAt,
              // ADR-046: phones paired from now on may operate; secrets, pairing and isolation stay local.
              scopes: ['read', 'approve', 'operate'],
              createdAt,
            });
            internals.store.appendEvent({
              kind: 'remote.session-created',
              actor: 'remote',
              payload: { sessionId: idHash.slice(0, 12), expiresAt },
            });
            const body = JSON.stringify({ session: { expiresAt } });
            // Lax, not Strict: Android launches an installed app as a cross-site navigation, so Strict would drop it. Writes are still Origin-checked.
            const cookie = `${REMOTE_COOKIE_NAME}=${sid}; Secure; HttpOnly; SameSite=Lax; Max-Age=${REMOTE_SESSION_TTL_MS / 1000}; Path=/`;
            if (pairForm) {
              res.writeHead(303, { location: '/', 'cache-control': 'no-store', 'set-cookie': cookie });
              res.end();
            } else {
              res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'set-cookie': cookie });
              res.end(redactor.redact(body));
            }
            redactor.registerSecret(presentedCode);
            redactor.registerSecret(sid);
            return;
          }
          case 'remote-revoke': {
            // M7-03 (ADR-027): local scope only. Deleting the row refuses
            // the cookie everywhere; tracked SSE streams end at once.
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const obj = body !== null && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : null;
            if (obj !== null && obj.all === true) {
              const hashes = internals.store.listRemoteSessions().map((r) => r.idHash);
              const count = internals.store.deleteAllRemoteSessions();
              for (const idHash of hashes) closeRemoteStreams(idHash);
              internals.store.appendEvent({
                kind: 'remote.sessions-revoked',
                actor: principal.kind,
                payload: { count },
              });
              writeJson(res, 200, { revoked: count }, redactor);
              return;
            }
            const idHash = obj !== null && typeof obj.idHash === 'string' ? obj.idHash : null;
            if (idHash === null) {
              writeEnvelope(res, 400, 'bad-request', 'idHash or all is required', redactor);
              return;
            }
            const revoked = internals.store.deleteRemoteSession(idHash);
            closeRemoteStreams(idHash);
            internals.store.appendEvent({
              kind: 'remote.session-revoked',
              actor: principal.kind,
              payload: { sessionId: idHash.slice(0, 12), revoked },
            });
            writeJson(res, 200, { revoked: revoked ? 1 : 0 }, redactor);
            return;
          }
          case 'phone': {
            let body: Record<string, unknown> = {};
            if (req.method === 'POST') {
              const parsed = await readJsonObjectBody(req);
              if (!parsed.ok) {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
              body = parsed.value;
            }
            const host = req.headers.host ?? '';
            const p = internals.phone;
            const action = url.pathname.slice('/v1/remote/'.length);
            const out = action === 'me' ? p.me(principal)
              : action === 'passkey/options' ? p.passkeyOptions(principal, host)
              : action === 'passkey/register' ? p.passkeyRegister(principal, host, body)
              : action === 'passkey/challenge' ? p.passkeyChallenge(principal, host, body)
              : action === 'passkey/assert' ? p.passkeyAssert(principal, host, body)
              : action === 'push/key' ? p.pushKey()
              : action === 'push/subscribe' ? p.pushSubscribe(principal, body)
              : p.pushUnsubscribe(principal);
            writeJson(res, out.status, out.body, redactor);
            return;
          }
          case 'remote-access': {
            // M7-03 (ADR-027): local scope only; hashes only, active
            // sessions only. Expired rows are pruned lazily by the
            // resolver on use; listing filters them out here.
            const t = now();
            const sessions = internals.store.listRemoteSessions()
              .filter((r) => r.expiresAt > t)
              .map((r) => ({ idHash: r.idHash, createdAt: r.createdAt, expiresAt: r.expiresAt }));
            writeJson(res, 200, {
              enabled: internals.remoteHosts.size > 0,
              allowedHosts: [...internals.remoteHosts],
              sessions,
            }, redactor);
            return;
          }
          case 'learning-paths': {
            // Read-only built-in learning-path catalogue (learning-path-catalogue
            // task 1.2): read-scope admission already ran; the seam derives
            // availability from local pack facts only and never downloads.
            if (!internals.learningPaths) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.learningPaths.list(), redactor);
            } catch {
              writeEnvelope(res, 503, 'learning-paths-unavailable', 'learning paths unavailable', redactor);
            }
            return;
          }
          case 'learning-install': {
            if (internals.learningPaths?.install === undefined) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            const pathId = typeof body.value.pathId === 'string' ? body.value.pathId : '';
            const packId = typeof body.value.packId === 'string' ? body.value.packId : '';
            if ((pathId === '') === (packId === '')) {
              writeEnvelope(res, 400, 'bad-request', 'exactly one of pathId or packId is required', redactor);
              return;
            }
            try {
              const outcome = internals.learningPaths.install(pathId !== '' ? { pathId } : { packId });
              if (!outcome.ok) {
                const status = outcome.reason === 'no-path' || outcome.reason === 'no-pack' ? 404 : 409;
                writeEnvelope(res, status, outcome.reason, outcome.detail, redactor);
                return;
              }
              writeJson(res, 200, { installed: outcome.installed }, redactor);
            } catch {
              writeEnvelope(res, 503, 'learning-paths-unavailable', 'pack install failed', redactor);
            }
            return;
          }
          case 'learning-goal': {
            // Goal-only learner selection record (learning-path-catalogue):
            // read-scope GET returns { goal } (null when unset); local-scope
            // POST { pathId } writes only the career-paths goal record.
            if (!internals.learningPaths || internals.learningPaths.goal === undefined || internals.learningPaths.setGoal === undefined) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            if (method === 'GET') {
              try {
                writeJson(res, 200, { goal: internals.learningPaths.goal() }, redactor);
              } catch {
                writeEnvelope(res, 503, 'learning-paths-unavailable', 'learning paths unavailable', redactor);
              }
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            const pathId = typeof body.value.pathId === 'string' ? body.value.pathId : '';
            if (pathId.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'pathId is required', redactor);
              return;
            }
            try {
              const outcome = internals.learningPaths.setGoal({ pathId });
              if (!outcome.ok) {
                const status = outcome.reason === 'no-path' ? 404 : 400;
                writeEnvelope(res, status, outcome.reason, outcome.detail, redactor);
                return;
              }
              writeJson(res, 200, { goal: outcome.goal }, redactor);
            } catch {
              writeEnvelope(res, 503, 'learning-paths-unavailable', 'learning paths unavailable', redactor);
            }
            return;
          }
          case 'learning-aids': {
            // Read-scope admission already ran (ADR-018). The seam is the
            // controller-owned learning module (ADR-017/025); the api module
            // opens no index file. Unwired -> 501, failing seam -> 503.
            if (!internals.learning) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = decodeURIComponent(params.projectId as string);
            try {
              writeJson(res, 200, internals.learning.aids(projectId), redactor);
            } catch {
              writeEnvelope(res, 503, 'learning-unavailable', 'learning aids unavailable', redactor);
            }
            return;
          }
          case 'learning-explanations': {
            // Read-scope admission already ran (ADR-018). Stored explanation
            // records are labelled events in the store (M6-04); reads never
            // change task state and never call a model.
            const taskId = url.searchParams.get('taskId');
            if (taskId === null || taskId === '') {
              writeEnvelope(res, 400, 'bad-request', 'taskId query parameter is required', redactor);
              return;
            }
            const rows = internals.store.listEvents({ limit: 10000 })
              .filter((e) => e.kind === 'learning.explanation' && e.payload !== null && typeof e.payload === 'object' && (e.payload as Record<string, unknown>).taskId === taskId)
              .map((e) => e.payload as Record<string, unknown>);
            const explPage = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!explPage.ok) { writePageRefusal(res, explPage, redactor); return; }
            writeJson(res, 200, { taskId, label: 'generated', source: 'data', ...paginate(rows, explPage.limit, explPage.offset) }, redactor);
            return;
          }
          case 'mission-progress': {
            // Mission progress (learning-paths task 1.4, DW-026, QA-24;
            // ADR-017/018/028): admission (Host/Origin/credential/scope)
            // already ran; reads are read-scope, mutations local-scope.
            // Delegated to the injected seam — project authorisation and
            // progress refusals live there (fail-closed 404). Unwired ⇒
            // 501; a throwing seam ⇒ 503. No command runs from the body:
            // verify params are validated data for the registered checks.
            if (!internals.missionProgress) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = decodeURIComponent(params.projectId ?? '');
            const missionId = decodeURIComponent(params.missionId ?? '');
            const actionSegment = segments[segments.length - 1] as string;
            const action = actionSegment === 'missions' ? 'list' : actionSegment === 'progress' ? 'read' : actionSegment === 'notes' && method !== 'GET' ? 'add-note' : actionSegment;
            let body: unknown = null;
            if (method !== 'GET') {
              const raw = await readBody(req);
              if (raw.trim() !== '') {
                try {
                  body = JSON.parse(raw) as unknown;
                } catch {
                  writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                  return;
                }
              }
            }
            try {
              const result = await internals.missionProgress.handle({
                action: action as MissionProgressRequest['action'],
                projectId,
                missionId,
                ...(params.chapterId !== undefined ? { chapterId: decodeURIComponent(params.chapterId) } : {}),
                ...(url.searchParams.get('optional') === '1' ? { optional: true } : {}),
                body,
              });
              const status = Number.isInteger(result.status) && result.status >= 100 && result.status <= 599 ? result.status : 200;
              writeJson(res, status, result.body ?? {}, redactor);
            } catch {
              writeEnvelope(res, 503, 'mission-progress-unavailable', 'mission progress view unavailable', redactor);
            }
            return;
          }
          case 'events': {
            handleEvents(req, res, principal);
            return;
          }
          case 'catalogue': {
            const status = catalogueStatus(internals.store);
            if (status.status === 'catalogue_missing') {
              writeEnvelope(res, 404, 'catalogue_missing', errorMessageFor('catalogue_missing'), redactor);
              return;
            }
            writeJson(res, 200, {
              status: status.status,
              snapshotAt: status.snapshotAt,
              providers: status.providers,
              models: status.models,
            }, redactor);
            return;
          }
          case 'overlay': {
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            writeJson(res, 200, paginate(internals.store.listOverlayRows(), page.limit, page.offset), redactor);
            return;
          }
          case 'models': {
            const provider = url.searchParams.get('provider');
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const rows = internals.store.listCatalogueSnapshot()
              .filter((r) => provider === null || r.provider === provider)
              .map((r) => ({ provider: r.provider, model: r.model, entry: r.entry }));
            writeJson(res, 200, paginate(rows, page.limit, page.offset), redactor);
            return;
          }
          case 'model-verdicts': {
            if (!internals.modelVerdicts) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            writeJson(res, 200, paginate(internals.modelVerdicts(), page.limit, page.offset), redactor);
            return;
          }
          case 'catalogue-refresh': {
            await handleCommand(req, res, url.pathname, principal, scopes);
            return;
          }
          case 'resources': {
            const status = resourceCatalogueStatus(internals.store);
            if (status.status === 'catalogue_missing') {
              writeEnvelope(res, 404, 'catalogue_missing', errorMessageFor('catalogue_missing'), redactor);
              return;
            }
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            writeJson(res, 200, paginate(listResourceCatalogue(internals.store), page.limit, page.offset), redactor);
            return;
          }
          case 'resources-refresh': {
            await handleCommand(req, res, url.pathname, principal, scopes);
            return;
          }
          case 'ui-bootstrap': {
            // M8-04 (DW-003): authenticated local-only mint of a fresh
            // one-time token. The route is local-scope by declaration; the
            // handler additionally gates on the human principal. The minted
            // token is single-use (mintUiBootstrapToken replaces it).
            if (boundPort === null) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            if (!internals.handlers) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const minted = mintBootstrapToken();
            const command: TaskCommandRequest = { method: 'POST', path: url.pathname, principal, scopes, body: null };
            let result: TaskCommandResult;
            try {
              result = await internals.handlers.handleCommand(command);
            } catch (err) {
              const e = err as { status?: unknown; code?: unknown; message?: unknown };
              const status = typeof e.status === 'number' && Number.isInteger(e.status) && e.status >= 100 && e.status <= 599 ? e.status : 500;
              const code = typeof e.code === 'string' && e.code !== '' ? e.code : (status === 500 ? 'internal' : 'bad-request');
              const message = typeof e.message === 'string' && e.message !== '' ? e.message : errorMessageFor(code);
              writeEnvelope(res, status, code, message, redactor);
              return;
            }
            if (result.status >= 400) {
              const status = Number.isInteger(result.status) && result.status >= 100 && result.status <= 599 ? result.status : 500;
              writeJson(res, status, result.body ?? {}, redactor);
              return;
            }
            writeJson(res, 200, { url: `http://127.0.0.1:${boundPort}/ui?t=${minted}` }, redactor);
            return;
          }
          case 'project-list': {
            // M8-04 (ADR-017; DW-009): the stored project registry, read-scope.
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const projects = internals.store.listProjects().map((p) => ({
              id: p.id,
              repositoryPath: p.repositoryPath,
              targetBranch: p.targetBranch,
              createdAt: p.createdAt,
            }));
            writeJson(res, 200, paginate(projects, page.limit, page.offset), redactor);
            return;
          }
          case 'vault-status': {
            // M9-02 (ADR-041 decision 2): detection from the injected vault
            // seam; metadata never carries a secret. Absent seam ⇒ 501.
            if (!internals.vault) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            writeJson(res, 200, internals.vault.status(), redactor);
            return;
          }
          case 'vault-keys': {
            // M9-02: metadata rows only (fingerprint = last 4 chars). The
            // secret value is not in the store and never returned.
            if (!internals.vault) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
            if (!page.ok) { writePageRefusal(res, page, redactor); return; }
            const keys = internals.store.listVaultKeys().map((row: StoredVaultKey) => serializeVaultKey(row));
            writeJson(res, 200, paginate(keys, page.limit, page.offset), redactor);
            return;
          }
          case 'vault-command': {
            // M9-02: secret-bearing mutations. Admission (`local` scope)
            // already ran; the serve handler re-gates with the
            // human-principal check before any write. Every accepted
            // secret is registered with the redactor first, so no error,
            // event or response can echo it (ADR-033).
            await handleVaultCommand(req, res, url.pathname, principal, scopes, method === 'DELETE' ? 'DELETE' : 'POST');
            return;
          }
          case 'roles-get': {
            // Roles configuration (M9-04; ADR-017/018): read scope,
            // served from the injected roles seam (serve's resolved
            // config). Unwired ⇒ 501, never a fabricated configuration.
            if (!internals.roles) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, { roles: internals.roles.roles() }, redactor);
            } catch {
              writeEnvelope(res, 503, 'roles-unavailable', 'roles view unavailable', redactor);
            }
            return;
          }
          case 'recipes-list': {
            // Recipe summaries (M9-05; ADR-017/018): read scope, served
            // from the injected recipes seam (bundled + imported).
            // Unwired ⇒ 501, never a fabricated list.
            if (!internals.recipes) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
              if (!page.ok) { writePageRefusal(res, page, redactor); return; }
              writeJson(res, 200, paginate(internals.recipes.list(), page.limit, page.offset), redactor);
            } catch {
              writeEnvelope(res, 503, 'recipes-unavailable', 'recipes view unavailable', redactor);
            }
            return;
          }
          case 'recipes-get': {
            // One recipe by id (M9-05): read scope. Unknown id ⇒ the
            // standard not-found envelope.
            if (!internals.recipes) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const recipeId = decodeURIComponent(params.id as string);
            try {
              const recipe = internals.recipes.get(recipeId);
              if (recipe === null || recipe === undefined) {
                writeEnvelope(res, 404, 'not-found', `unknown recipe "${recipeId}"`, redactor);
                return;
              }
              writeJson(res, 200, { recipe }, redactor);
            } catch {
              writeEnvelope(res, 503, 'recipes-unavailable', 'recipe view unavailable', redactor);
            }
            return;
          }
          case 'packs-list': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.packs.list(), redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-install': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            const sourceDir = body.value.sourceDir;
            if (typeof sourceDir !== 'string' || sourceDir.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'sourceDir is required', redactor);
              return;
            }
            try {
              const result = await internals.packs.install({ sourceDir, apply: body.value.apply === true });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-remove': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            const id = body.value.id;
            if (typeof id !== 'string' || id.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'id is required', redactor);
              return;
            }
            const version = typeof body.value.version === 'string' ? body.value.version : undefined;
            const digest = typeof body.value.digest === 'string' ? body.value.digest : undefined;
            try {
              const result = await internals.packs.remove({ id, ...(version !== undefined ? { version } : {}), ...(digest !== undefined ? { digest } : {}), apply: body.value.apply === true });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-clean': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            try {
              const result = await internals.packs.clean({ apply: body.value.apply === true });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-state': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readJsonObjectBody(req);
            if (!body.ok) {
              writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
              return;
            }
            const id = body.value.id;
            const action = body.value.action;
            if (typeof id !== 'string' || id.trim() === '' || (action !== 'enable' && action !== 'disable')) {
              writeEnvelope(res, 400, 'bad-request', 'id and action (enable|disable) are required', redactor);
              return;
            }
            const version = typeof body.value.version === 'string' ? body.value.version : undefined;
            const digest = typeof body.value.digest === 'string' ? body.value.digest : undefined;
            try {
              const result = await internals.packs.setState({ id, ...(version !== undefined ? { version } : {}), ...(digest !== undefined ? { digest } : {}), action });
              writeJson(res, 200, result, redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-profiles': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.packs.profiles(), redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-profile-get': {
            if (!internals.packs) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.packs.profileShow(decodeURIComponent(params.id as string)), redactor);
            } catch (err) {
              writePackSeamError(res, err, redactor);
            }
            return;
          }
          case 'packs-profile-plan': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string') throw Object.assign(new Error('id is required'), { code: 'invalid-profile' });
              const opts: { id: string; sourceDirs?: Record<string, string>; freeBytes?: number; policy?: 'free-only' | 'standard' } = { id: b.id };
              if (typeof b.sourceDirs === 'object' && b.sourceDirs !== null && !Array.isArray(b.sourceDirs)) opts.sourceDirs = b.sourceDirs as Record<string, string>;
              if (typeof b.freeBytes === 'number') opts.freeBytes = b.freeBytes;
              if (b.policy === 'free-only' || b.policy === 'standard') opts.policy = b.policy;
              return seam.profilePlan(opts);
            });
            return;
          }
          case 'packs-profile-apply': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string') throw Object.assign(new Error('id is required'), { code: 'invalid-profile' });
              const opts: { id: string; approved: boolean; sourceDirs?: Record<string, string>; freeBytes?: number; policy?: 'free-only' | 'standard' } = { id: b.id, approved: b.approved === true };
              if (typeof b.sourceDirs === 'object' && b.sourceDirs !== null && !Array.isArray(b.sourceDirs)) opts.sourceDirs = b.sourceDirs as Record<string, string>;
              if (typeof b.freeBytes === 'number') opts.freeBytes = b.freeBytes;
              if (b.policy === 'free-only' || b.policy === 'standard') opts.policy = b.policy;
              return seam.profileApply(opts);
            });
            return;
          }
          case 'packs-profile-edit': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string') throw Object.assign(new Error('id is required'), { code: 'invalid-profile' });
              return seam.profileEdit({ id: b.id, draft: b.draft });
            });
            return;
          }
          case 'packs-profile-preview': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (!Array.isArray(b.packIds) || b.packIds.some((v) => typeof v !== 'string')) {
                throw Object.assign(new Error('packIds must be an array of strings'), { code: 'invalid-profile' });
              }
              return seam.profilePreview({ packIds: b.packIds as string[] });
            });
            return;
          }
          case 'packs-grant': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string' || typeof b.version !== 'string' || typeof b.digest !== 'string' || typeof b.capability !== 'string' || (b.decision !== 'granted' && b.decision !== 'denied')) {
                throw Object.assign(new Error('id, version, digest, capability and decision (granted|denied) are required'), { code: 'refused' });
              }
              return seam.grant({
                id: b.id, version: b.version, digest: b.digest, capability: b.capability, decision: b.decision,
                ...(typeof b.decidedVia === 'string' ? { decidedVia: b.decidedVia } : {}),
              });
            });
            return;
          }
          case 'packs-tier': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string' || typeof b.version !== 'string' || typeof b.digest !== 'string' || (b.tier !== 'built-in' && b.tier !== 'local' && b.tier !== 'revoked')) {
                throw Object.assign(new Error('id, version, digest and tier (built-in|local|revoked) are required'), { code: 'refused' });
              }
              return seam.setTier({ id: b.id, version: b.version, digest: b.digest, tier: b.tier });
            });
            return;
          }
          case 'packs-quarantine': {
            await packPost(req, res, internals, redactor, (seam, b) => {
              if (typeof b.id !== 'string' || typeof b.version !== 'string' || typeof b.digest !== 'string') {
                throw Object.assign(new Error('id, version and digest are required'), { code: 'refused' });
              }
              if (b.action === 'clear') return seam.clearQuarantine({ id: b.id, version: b.version, digest: b.digest });
              if (typeof b.reason !== 'string' || b.reason === '') throw Object.assign(new Error('reason is required to quarantine'), { code: 'refused' });
              return seam.quarantine({ id: b.id, version: b.version, digest: b.digest, reason: b.reason });
            });
            return;
          }
          case 'task-templates-list': {
            // Bundled task templates (M11-04; ADR-018): read scope,
            // served from the injected task-templates seam. Unwired ⇒
            // 501, never a fabricated list. `?project=` is reserved for
            // future filtering; V1 returns the bundled catalogue.
            if (!internals.taskTemplates) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
              if (!page.ok) { writePageRefusal(res, page, redactor); return; }
              writeJson(res, 200, paginate(internals.taskTemplates.list(), page.limit, page.offset), redactor);
            } catch {
              writeEnvelope(res, 503, 'task-templates-unavailable', 'task templates view unavailable', redactor);
            }
            return;
          }
          case 'task-templates-write': {
            // User templates (custom-task-templates; DW-009, DW-021): local
            // scope, admission already ran. One audit event per change. A
            // bundled id is read-only. Nothing here makes or readies a task.
            const seam = internals.taskTemplates;
            const op = method === 'POST' ? seam?.create : method === 'PUT' ? seam?.update : seam?.remove;
            if (!seam || !op) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const templateId = method === 'POST' ? '' : decodeURIComponent(params.id as string);
            let tplBody: unknown;
            if (method !== 'DELETE') {
              const parsedBody = await readJsonObjectBody(req);
              if (!parsedBody.ok) {
                writeEnvelope(res, 400, 'bad-request', 'request body must be a JSON object', redactor);
                return;
              }
              tplBody = parsedBody.value;
            }
            try {
              let result: unknown;
              if (method === 'POST') result = seam.create?.(tplBody);
              else if (method === 'PUT') result = seam.update?.(templateId, tplBody);
              else seam.remove?.(templateId);
              const savedId = method === 'DELETE' ? templateId : String((result as { id?: unknown } | undefined)?.id ?? templateId);
              internals.store.appendEvent({
                kind: method === 'POST' ? 'task-template-created' : method === 'PUT' ? 'task-template-updated' : 'task-template-removed',
                actor: principal.id,
                payload: { id: savedId },
              });
              if (method === 'DELETE') writeJson(res, 200, { removed: savedId }, redactor);
              else writeJson(res, method === 'POST' ? 201 : 200, { template: result }, redactor);
            } catch (err) {
              const code = (err as { code?: unknown } | null)?.code;
              const message = err instanceof Error ? err.message : 'task template change failed';
              if (code === 'invalid') writeEnvelope(res, 400, 'bad-request', message, redactor);
              else if (code === 'not-found') writeEnvelope(res, 404, 'not-found', message, redactor);
              else if (code === 'conflict' || code === 'read-only') writeEnvelope(res, 409, code === 'conflict' ? 'template-conflict' : 'template-read-only', message, redactor);
              else writeEnvelope(res, 503, 'task-templates-unavailable', 'task templates unavailable', redactor);
            }
            return;
          }
          case 'task-templates-get': {
            // One bundled template by id (M11-04): read scope. Unknown
            // id ⇒ the standard not-found envelope, no task written.
            if (!internals.taskTemplates) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const templateId = decodeURIComponent(params.id as string);
            try {
              const template = internals.taskTemplates.get(templateId);
              if (template === null || template === undefined) {
                writeEnvelope(res, 404, 'not-found', `unknown task template "${templateId}"`, redactor);
                return;
              }
              writeJson(res, 200, { template }, redactor);
            } catch {
              writeEnvelope(res, 503, 'task-templates-unavailable', 'task template view unavailable', redactor);
            }
            return;
          }
          case 'companions-list': {
            // Design companions catalogue (R-P01d, DW-025; ADR-017/018/028):
            // read scope, served from the injected companions seam (serve
            // binds the companions port). Unwired ⇒ 501, never a fabricated
            // list; failing seam ⇒ 503. Read-only: nothing is probed,
            // downloaded, installed or written here.
            if (!internals.companions) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const page = parsePageParams(url, { limit: PAGE_DEFAULT_LIMIT, max: PAGE_MAX_LIMIT });
              if (!page.ok) { writePageRefusal(res, page, redactor); return; }
              writeJson(res, 200, paginate(internals.companions.catalogue(), page.limit, page.offset), redactor);
            } catch {
              writeEnvelope(res, 503, 'companions-unavailable', 'design companions view unavailable', redactor);
            }
            return;
          }
          case 'companions-detect': {
            // One companion's probe verdict + evidence (R-P01d): read scope
            // over the injected probe port. Unknown id ⇒ the standard
            // not-found envelope (fail closed); failing seam ⇒ 503. Probe
            // failures inside the port read `unknown`, never `not-found`.
            if (!internals.companions) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const companionId = decodeURIComponent(params.id as string);
            try {
              const detection = await internals.companions.detect(companionId);
              if (isUnknownCompanion(detection)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeJson(res, 200, detection, redactor);
            } catch (err) {
              // The port refuses unknown ids by throwing (fail closed);
              // that refusal is a 404, a genuine seam failure a 503.
              if (isUnknownCompanionError(err)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion probe unavailable', redactor);
            }
            return;
          }
          case 'companions-guidance': {
            // Owner-run install guidance (R-P01d): read scope, served
            // unchanged from the injected seam (the port's own text,
            // licence line included). Unknown id ⇒ 404 (fail closed);
            // failing seam ⇒ 503. Nothing is ever executed or downloaded.
            if (!internals.companions) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const companionId = decodeURIComponent(params.id as string);
            try {
              const guidance = internals.companions.guidance(companionId);
              if (isUnknownCompanion(guidance)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeJson(res, 200, guidance, redactor);
            } catch (err) {
              // The port refuses unknown ids by throwing (fail closed);
              // that refusal is a 404, a genuine seam failure a 503.
              if (isUnknownCompanionError(err)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion guidance unavailable', redactor);
            }
            return;
          }
          case 'companions-route-check': {
            // Pre-dispatch model-route gate (R-P01e, DW-025; ADR-021; QA-07):
            // local-scope admission already ran (ADR-018). The api layer
            // forwards only the companion id and the optional provider/model
            // hints to the seam — an explicit paid allowance in the body is
            // ignored (it is bound by serve from config, per the R-P04b
            // free-only precedent). A refused dispatch answers 403 with the
            // reason and the eligible alternatives; the gate launches and
            // writes nothing. Unknown id => 404, unwired gate => 501,
            // failing seam => 503 (fail closed throughout).
            if (!internals.companions?.checkDispatch) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const obj = body !== null && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : null;
            if (obj !== null) {
              if (obj.provider !== undefined && typeof obj.provider !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'provider must be a string', redactor);
                return;
              }
              if (obj.model !== undefined && typeof obj.model !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'model must be a string', redactor);
                return;
              }
            }
            const companionId = decodeURIComponent(params.id as string);
            try {
              const verdict = await internals.companions.checkDispatch({
                companionId,
                ...(obj?.provider !== undefined ? { provider: obj.provider as string } : {}),
                ...(obj?.model !== undefined ? { model: obj.model as string } : {}),
              });
              if (isUnknownCompanionVerdict(verdict)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              const record = verdict as Record<string, unknown>;
              if (record.allowed === true) {
                writeJson(res, 200, verdict, redactor);
                return;
              }
              if (record.allowed === false) {
                const detail = typeof record.detail === 'string' ? record.detail : 'dispatch refused';
                const alternatives = Array.isArray(record.alternatives)
                  ? record.alternatives.filter((a): a is string => typeof a === 'string')
                  : [];
                writeEnvelope(res, 403, 'dispatch-refused', detail, redactor, { alternatives });
                return;
              }
              // A verdict without an explicit boolean is not an allow.
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion route check unavailable', redactor);
            } catch (err) {
              if (isUnknownCompanionError(err)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion route check unavailable', redactor);
            }
            return;
          }
          case 'companions-launch': {
            // Explicit-action launch (R-P01h, DW-025; ADR-017/018/021;
            // design D3): local-scope admission already ran (ADR-018) and
            // this POST *is* the explicit user action. The api layer
            // forwards only the companion id and optional provider/model
            // hints — any explicitAction/allowPaidRoute in the body is
            // ignored (bound by serve from config, per the R-P04b
            // free-only precedent). The seam runs the R-P01e gate BEFORE
            // any opener: launched => 200 with the opened target; refused
            // => 403 with the reason and eligible alternatives. Unknown id
            // => 404, unwired launch => 501, failing seam => 503 (fail
            // closed throughout). Detect/list/import never reach here.
            if (!internals.companions?.launch) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const obj = body !== null && typeof body === 'object' && !Array.isArray(body)
              ? (body as Record<string, unknown>)
              : null;
            if (obj !== null) {
              if (obj.provider !== undefined && typeof obj.provider !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'provider must be a string', redactor);
                return;
              }
              if (obj.model !== undefined && typeof obj.model !== 'string') {
                writeEnvelope(res, 400, 'bad-request', 'model must be a string', redactor);
                return;
              }
            }
            const companionId = decodeURIComponent(params.id as string);
            try {
              const result = await internals.companions.launch({
                companionId,
                ...(obj?.provider !== undefined ? { provider: obj.provider as string } : {}),
                ...(obj?.model !== undefined ? { model: obj.model as string } : {}),
              });
              if (result === null || result === undefined || typeof result !== 'object') {
                writeEnvelope(res, 503, 'companions-unavailable', 'design companion launch unavailable', redactor);
                return;
              }
              const record = result as Record<string, unknown>;
              const msg = record.message;
              if (typeof msg === 'string' && msg.includes('unknown design companion')) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              if (record.launched === true) {
                writeJson(res, 200, result, redactor);
                return;
              }
              if (record.launched === false) {
                const detail = typeof record.detail === 'string' ? record.detail : 'launch refused';
                const alternatives = Array.isArray(record.alternatives)
                  ? record.alternatives.filter((a): a is string => typeof a === 'string')
                  : [];
                const extra: Record<string, unknown> = { alternatives };
                if (typeof record.reason === 'string') extra.reason = record.reason;
                writeEnvelope(res, 403, 'dispatch-refused', detail, redactor, extra);
                return;
              }
              // No explicit launched boolean is not a launch.
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion launch unavailable', redactor);
            } catch (err) {
              if (isUnknownCompanionError(err)) {
                writeEnvelope(res, 404, 'not-found', `unknown design companion "${companionId}"`, redactor);
                return;
              }
              writeEnvelope(res, 503, 'companions-unavailable', 'design companion launch unavailable', redactor);
            }
            return;
          }
          case 'spec-changes-list': {
            // Change metadata from the project tree (R-U03b; DW-003/
            // DW-024; ADR-018/036): read scope, served from the injected
            // spec-sync seam. `?project=` is required (metadata is
            // per-project). Unwired ⇒ 501, never a fabricated list.
            if (!internals.specSync) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const projectId = url.searchParams.get('project') ?? '';
            if (projectId.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'project query parameter is required', redactor);
              return;
            }
            try {
              writeJson(res, 200, { changes: internals.specSync.listChanges(projectId) }, redactor);
            } catch {
              writeEnvelope(res, 503, 'spec-changes-unavailable', 'change list unavailable', redactor);
            }
            return;
          }
          case 'spec-sync': {
            // Explicit spec sync (R-U03b; DW-003/DW-004; ADR-018/036):
            // local scope, behind the same admission. Reconciles
            // checkboxes from the store and reports per-change counts;
            // refuses dirty trees / merge conflicts (nothing written).
            // No watcher is started. Body: `{ projectId, changeName? }`.
            if (!internals.specSync) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const b = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
            const projectId = typeof b.projectId === 'string' ? b.projectId : '';
            const changeName = typeof b.changeName === 'string' && b.changeName.trim() !== '' ? b.changeName.trim() : undefined;
            if (projectId.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'projectId is required', redactor);
              return;
            }
            if (changeName !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(changeName)) {
              writeEnvelope(res, 400, 'bad-request', 'changeName must match ^[a-z0-9][a-z0-9-]*$', redactor);
              return;
            }
            try {
              const result = internals.specSync.sync(projectId, changeName, principal.id);
              writeJson(res, result.status === 'refused' ? 409 : 200, { sync: result }, redactor);
            } catch (err) {
              const message = err instanceof Error ? err.message : 'spec sync unavailable';
              writeEnvelope(res, 503, 'spec-sync-unavailable', message, redactor);
            }
            return;
          }
          case 'spec-link': {
            // One-time legacy link migration (R-U03b; DW-003; ADR-036):
            // local scope, behind the same admission. Assigns every
            // standalone task the owner's change — or the generated
            // `legacy-tasks` change when no change is named — with one
            // tasks.md line per task. Body: `{ projectId, changeName? }`.
            if (!internals.specSync) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const raw = await readBody(req);
            let body: unknown = null;
            if (raw.trim() !== '') {
              try {
                body = JSON.parse(raw) as unknown;
              } catch {
                writeEnvelope(res, 400, 'bad-request', 'malformed JSON body', redactor);
                return;
              }
            }
            const b = body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
            const projectId = typeof b.projectId === 'string' ? b.projectId : '';
            const changeName = typeof b.changeName === 'string' ? b.changeName : '';
            if (projectId.trim() === '') {
              writeEnvelope(res, 400, 'bad-request', 'projectId is required', redactor);
              return;
            }
            if (changeName.trim() !== '' && !/^[a-z0-9][a-z0-9-]*$/.test(changeName.trim())) {
              writeEnvelope(res, 400, 'bad-request', 'changeName must match ^[a-z0-9][a-z0-9-]*$', redactor);
              return;
            }
            try {
              const result = internals.specSync.linkStandaloneTasks(projectId, changeName);
              writeJson(res, 200, { linked: result.linked, legacy: result.legacy }, redactor);
            } catch (err) {
              const message = err instanceof Error ? err.message : 'spec link unavailable';
              writeEnvelope(res, 503, 'spec-link-unavailable', message, redactor);
            }
            return;
          }
          case 'roles-preview': {
            // Roles preview (M9-04): who would run now, computed
            // controller-side over the live candidate list. Read-only.
            if (!internals.roles) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, { preview: internals.roles.preview() }, redactor);
            } catch {
              writeEnvelope(res, 503, 'roles-unavailable', 'roles preview unavailable', redactor);
            }
            return;
          }
          case 'sessions-list':
          case 'session-create':
          case 'session-get':
          case 'session-screen':
          case 'session-input':
          case 'session-resize':
          case 'session-kill':
          case 'session-revive':
          case 'session-merge':
          case 'session-stream':
          case 'agent-clis':
          case 'task-transcript': {
            if (!internals.sessions) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            await handleSessionRoute(route.kind, req, res, url, params.id === undefined ? undefined : decodeURIComponent(params.id), internals.sessions);
            return;
          }
          case 'router': {
            if (!internals.router) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = method === 'GET' ? null : await readOptionalJsonObject(req, res, redactor);
            if (method !== 'GET' && body === null) return;
            const segments = url.pathname.split('/').slice(3).map((part) => decodeURIComponent(part));
            const callbackUrl = `http://localhost:${localPort(req)}/v1/router/oauth/callback`;
            const out = await internals.router.handle({ method, segments, body, principal, callbackUrl });
            writeJson(res, out.status, out.body, redactor);
            return;
          }
          case 'ideation-sessions-list': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              writeJson(res, 200, internals.ideation.listSessions(), redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-session-create': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            try {
              const out = internals.ideation.createSession(body);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-session-get': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const out = internals.ideation.getSession(decodeURIComponent(params.id as string));
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-session-route': {
            if (!internals.ideation?.updateRoute) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            try {
              const out = internals.ideation.updateRoute(decodeURIComponent(params.id as string), body);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-session-title': {
            if (!internals.ideation?.renameSession) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            try {
              const out = internals.ideation.renameSession(decodeURIComponent(params.id as string), body);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-session-delete': {
            if (!internals.ideation?.deleteSession) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const out = internals.ideation.deleteSession(decodeURIComponent(params.id as string));
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-message': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            const content = typeof body.content === 'string' ? body.content.trim() : '';
            if (content === '') {
              writeEnvelope(res, 400, 'bad-request', 'content is required', redactor);
              return;
            }
            const sessionId = decodeURIComponent(params.id as string);
            if (url.searchParams.get('stream') === '1' && internals.ideation.sendMessageStream) {
              await streamIdeationMessage(internals.ideation, sessionId, content, res);
              return;
            }
            try {
              const out = await internals.ideation.sendMessage(sessionId, content);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-export': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            try {
              const out = internals.ideation.exportBrs(decodeURIComponent(params.id as string), typeof body.slug === 'string' ? body.slug : '', body.overwrite === true);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'ideation-draft-openspec': {
            if (!internals.ideation) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            const body = await readOptionalJsonObject(req, res, redactor);
            if (body === null) return;
            try {
              const out = await internals.ideation.draftOpenSpec(decodeURIComponent(params.id as string), typeof body.slug === 'string' ? body.slug : '', body.sync !== false, body.overwrite === true);
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'ideation-unavailable', err instanceof Error ? err.message : 'ideation unavailable', redactor);
            }
            return;
          }
          case 'readiness': {
            if (!internals.readiness) {
              writeEnvelope(res, 501, 'not-implemented', errorMessageFor('not-implemented'), redactor);
              return;
            }
            try {
              const out = internals.readiness.get(decodeURIComponent(params.id as string));
              writeJson(res, out.status, out.body, redactor);
            } catch (err) {
              writeEnvelope(res, 503, 'readiness-unavailable', err instanceof Error ? err.message : 'readiness unavailable', redactor);
            }
            return;
          }
          case 'command': {
            // DELETE /v1/projects/:id is the one non-POST route that
            // delegates to the handler (M8-04); its route kind is `command`.
            // PUT /v1/roles (M9-04) delegates the same way.
            await handleCommand(req, res, url.pathname, principal, scopes, method === 'DELETE' ? 'DELETE' : method === 'PUT' ? 'PUT' : method === 'GET' ? 'GET' : 'POST');
            return;
          }
        }
      } catch (err) {
        if (res.headersSent) {
          res.end();
          return;
        }
        const message = err instanceof Error ? err.message : 'internal error';
        writeEnvelope(res, 500, 'internal', message, redactor);
      }
    })();
  });

  /** Mint a fresh single-use bootstrap token (M8-04): replaces any unused one. */
  function mintBootstrapToken(): string {
    const t = randomId();
    internals.unusedBootstrap = t;
    internals.bootstrapCreatedAt = now();
    return t;
  }

  function address(): { address: string; port: number } {
    if (boundPort === null) throw new ApiError('server is not listening', 'not-listening', 500);
    return { address: host, port: boundPort };
  }

  return {
    listen(): Promise<{ address: string; port: number }> {
      return new Promise((resolve, reject) => {
        const onError = (err: Error): void => reject(err);
        server.once('error', onError);
        server.listen(options.port ?? 0, host, () => {
          server.removeListener('error', onError);
          const addr = server.address();
          if (addr === null || typeof addr === 'string') {
            reject(new ApiError('failed to determine bound address', 'bind-failed', 500));
            return;
          }
          boundPort = addr.port;
          resolve({ address: host, port: addr.port });
        });
      });
    },
    async close(): Promise<void> {
      internals.subscribers.clear();
      await new Promise<void>((resolve, reject) => {
        if (!server.listening) {
          resolve();
          return;
        }
        server.close((err) => (err ? reject(err) : resolve()));
        server.closeAllConnections?.();
      });
    },
    address,
    mintUiBootstrapToken(): string {
      return mintBootstrapToken();
    },
  };
}
