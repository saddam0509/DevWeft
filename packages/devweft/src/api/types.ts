// API port types (ADR-018): the loopback HTTP/JSON + SSE contract other
// modules use. Other modules import only `index.ts`; this file holds shapes.

import type { Store } from '../store/index.ts';
import type { Redactor } from '../log/index.ts';

/** Route scopes (ADR-018, ADR-046). `local` covers every scope; `operate` is what a phone paired after ADR-046 may do beyond read and approve. */
export type Scope = 'read' | 'approve' | 'operate' | 'local';

/** An admitted principal (ADR-018). `remote` is granted by M7 only. */
export interface Principal {
  kind: 'cli' | 'ui' | 'remote';
  id: string;
  scopes: readonly Scope[];
}

/** A route's declared scope. A route declaring none is refused (client-api). */
export interface RouteDecl {
  scope?: Scope;
}

/** Admission outcome: ok carries principal + scopes; refusal carries status + code. */
export type AdmitResult =
  | { ok: true; principal: Principal; scopes: readonly Scope[] }
  | { ok: false; status: 400 | 401 | 403 | 421; code: string };

/** Header view `admit()` reads. Header names are lower-case (Node convention). */
export interface AdmitHeaders {
  host?: string | undefined;
  origin?: string | undefined;
  authorization?: string | undefined;
  cookie?: string | undefined;
}

/** Inputs for the pure `admit()` gate (credentials resolved by the caller). */
export interface AdmitInput {
  method: string;
  headers: AdmitHeaders;
  /** DevWeft's own loopback authorities (`127.0.0.1:<port>` etc.). */
  authorities: ReadonlySet<string>;
  /** DevWeft's own origins (`http://<authority>`). */
  origins: ReadonlySet<string>;
  /** Token-file bearer token (constant-time compared inside `admit()`). */
  bearerToken: string;
  /** True when the session id maps to a stored hashed UI session. */
  hasUiSession(sessionId: string): boolean;
  /**
   * Exact remote Host values allowed while remote mode is on (M7-03,
   * ADR-027); empty/absent ⇒ remote mode off. Supplied at `serve`
   * invocation only — never from a config file (ADR-031).
   */
  remoteHosts?: ReadonlySet<string>;
  /**
   * Resolve a plaintext remote session id to a live hashed session
   * (`{ id: <hash>, scopes }`) or `null` when unknown/expired/revoked
   * (M7-03). Hashing and storage stay with the caller, as for UI sessions.
   */
  resolveRemoteSession?: (sessionId: string) => { id: string; scopes: readonly Scope[] } | null;
  /** Test seam: an already-authenticated principal (e.g. a remote one). */
  principalOverride?: Principal;
}

/** A command delegated to the controller (injected; M1-11 wiring). */
export interface TaskCommandRequest {
  method: 'POST' | 'DELETE' | 'PUT' | 'GET';
  path: string;
  principal: Principal;
  scopes: readonly Scope[];
  /** Parsed JSON body, or `null` when the body was empty/malformed-absent. */
  body: unknown;
}

/** A handler reply: status + JSON body, written verbatim by the api module. */
export interface TaskCommandResult {
  status: number;
  body: unknown;
}

/**
 * Injected controller command handler. Write routes delegate here so the api
 * module never imports the controller (M1-06/M1-11). Throwing an error with
 * `status`/`code` fields maps to the envelope; any other throw is 500.
 */
export interface TaskCommandHandler {
  handleCommand(request: TaskCommandRequest): TaskCommandResult | Promise<TaskCommandResult>;
}

/**
 * Injected supervision view builder (M3-09, ADR-018): serve passes the
 * controller's `buildSupervisionView` bound to the dispatcher's activity
 * map. Absent ⇒ the route answers 501 like other unwired seams. Declared
 * structurally here so the api module never imports the controller.
 */
export interface SupervisionSeam {
  (): import('../controller/index.ts').SupervisionView;
}

/**
 * Embedded web UI asset source (sea-embed-web-ui-assets; ADR-019/020):
 * the DevWeft-owned port behind which the packaged single executable's
 * embedded web assets are served. Keys are dist-relative POSIX paths
 * (`index.html`, `assets/index-<hash>.js`, …) — never filesystem paths.
 * `read` returns a fresh copy per call (the packaged built-in hands out
 * copies; the live raw buffer is never exposed), or `null` when the key
 * is absent from the embedded set.
 */
export interface UiAssetSource {
  /** True when `key` is in the embedded set. */
  has(key: string): boolean;
  /** Every embedded key (the adapter captures the set once at construction). */
  assetKeys(): readonly string[];
  /** Bytes for `key`, or `null` when absent. */
  read(key: string): Buffer | null;
}

/** Options for `createApiServer`. */
export interface ApiServerOptions {
  /** Durable store (task reads, events, UI session hashes). */
  store: Store;
  /** Owner-only bearer-token file path (created 0600 when absent). */
  tokenFile: string;
  /** Shared redactor; defaults to a fresh one from the log port. */
  redactor?: Redactor | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: (() => number) | undefined;
  /** Product version returned by `GET /v1/version`. Default from the package. */
  devweftVersion?: string | undefined;
  /** Contract version returned by `GET /v1/version`. Default `"1.0.0"`. */
  apiVersion?: string | undefined;
  /** Bind address. Always loopback; default `127.0.0.1`. */
  host?: string | undefined;
  /** Port to bind; default `0` (ephemeral). */
  port?: number | undefined;
  /** One-time UI bootstrap token accepted at `GET /ui?t=…` (M1-11 mints it). */
  uiBootstrapToken?: string | undefined;
  /** Injected controller handler for write routes; absent ⇒ 501. */
  handlers?: TaskCommandHandler | undefined;
  /** Injected supervision view builder (M3-09); absent ⇒ route answers 501. */
  supervision?: SupervisionSeam | undefined;
  /** SSE tail poll interval in ms; default 50. */
  ssePollMs?: number | undefined;
  /** Built web UI directory (M5-01, ADR-019). Absent ⇒ no static serving. */
  uiDistDir?: string | undefined;
  /**
   * Embedded web UI asset set (sea-embed-web-ui-assets; ADR-019/020):
   * served only when no on-disk dist is configured — an explicit
   * `uiDistDir` keeps its precedence — and only when the set carries
   * `index.html`; absent ⇒ static serving disabled.
   */
  uiAssets?: UiAssetSource | undefined;
  /**
   * Remote access (M7-03, ADR-027): exact Host values allowed while remote
   * mode is on, supplied at `serve` invocation (flag/env), never a config
   * file (ADR-031). Absent/empty ⇒ remote mode off (the default); the
   * listener still binds loopback only either way.
   */
  remoteAccess?: { allowedHosts?: readonly string[] | undefined } | undefined;
  /** ADR-046: shared passkey/push service (serve passes one so it can send alerts); created internally when absent. */
  phone?: import('./phone.ts').Phone | undefined;
}

/** A running api server. */
export interface ApiServer {
  /** Bind and listen; resolves with the bound address. */
  listen(): Promise<{ address: string; port: number }>;
  /** Stop listening and end open streams. */
  close(): Promise<void>;
  /** The bound address, or throws before `listen()` has resolved. */
  address(): { address: string; port: number };
  /** Mint a fresh one-time UI bootstrap token (single-use; M1-11 prints it). */
  mintUiBootstrapToken(): string;
}

/** Base error for api failures (token file, server lifecycle). */
export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  constructor(message: string, code = 'api-error', status = 500) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Wire contract of `GET /v1/tasks/:id/conversation` (R-I05), shared by the
 * API route and the TUI parser so a field rename fails the contract test
 * (TUI-01: the TUI read `entries` while the route sent `rows`).
 */
export interface TaskConversationEntry {
  at: number;
  kind: 'note' | 'progress' | 'transition' | 'checkpoint';
  actor: string;
  text: string;
  delivered?: boolean;
}
export interface TaskConversationBody {
  rows: TaskConversationEntry[];
  total: number;
}
