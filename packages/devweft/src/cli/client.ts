// Loopback client (ADR-018): discovery via `<data>/livedata.json`, bearer
// token from `<config>/api-token`, version check on connect, the shared
// error envelope mapped to CLI exit codes, and an SSE reader resumed by
// Last-Event-ID. The client never touches the store directly.

import http from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DataRoots } from '../platform/index.ts';

export const EXPECTED_API_MAJOR = '1';

export const EXIT_OK = 0;
export const EXIT_FAILURE = 1;
export const EXIT_USAGE = 2;
export const EXIT_NOT_ADMITTED = 3;
export const EXIT_UNREACHABLE = 4;

/** Bounded page-through for review fix 2: full lists need every row, never
 *  a silent first page. 20 pages × 100 rows caps runaway registries. */
export const PAGE_THROUGH_MAX_PAGES = 20;

export interface PagedRequestClient {
  request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>>;
}

export interface PagedBody<Row> {
  rows: readonly Row[];
  total: number;
}

/** Fetches every page of a `{rows,total}` list until `total` is reached.
 *  `pathFor(offset, limit)` builds each page URL. Returns the accumulated
 *  rows and true total, or the first failure outcome (never partial rows
 *  presented as complete). */
export async function requestAllPages<Row>(
  client: PagedRequestClient,
  pathFor: (offset: number, limit: number) => string,
  pageSize = 100,
): Promise<ClientOutcome<{ rows: Row[]; total: number }>> {
  const all: Row[] = [];
  let total = Number.POSITIVE_INFINITY;
  for (let page = 0; page < PAGE_THROUGH_MAX_PAGES && all.length < total; page += 1) {
    const res = await client.request<PagedBody<Row>>('GET', pathFor(all.length, pageSize));
    if (!res.ok) return res;
    if (typeof res.value.total !== 'number' || !Number.isFinite(res.value.total) || res.value.total < 0) {
      return { ok: false, exitCode: EXIT_FAILURE, message: 'server response malformed (list total)' };
    }
    total = res.value.total;
    all.push(...res.value.rows);
    if (res.value.rows.length === 0) break;
  }
  return { ok: true, value: { rows: all, total } };
}

/** Parses optional `--limit`/`--offset` values (review fix 2). Returns the
 *  parsed pair, or an error string for the usage exit. */
export function parsePageArgs(
  values: Record<string, string | boolean>,
): { limit?: number; offset?: number } | { error: string } {
  const out: { limit?: number; offset?: number } = {};
  for (const key of ['limit', 'offset'] as const) {
    const raw = values[key];
    if (raw === undefined) continue;
    if (typeof raw !== 'string' || !/^(0|[1-9]\d*)$/.test(raw)) return { error: `--${key} must be a non-negative integer` };
    const n = Number(raw);
    if (key === 'limit' && (n < 1 || n > 100)) return { error: '--limit must be between 1 and 100' };
    out[key] = n;
  }
  return out;
}

/** Appends `limit`/`offset` query params when the user supplied them. */
export function pageQuery(present: { limit?: number; offset?: number }): string {
  const params = new URLSearchParams();
  if (present.limit !== undefined) params.set('limit', String(present.limit));
  if (present.offset !== undefined) params.set('offset', String(present.offset));
  const qs = params.toString();
  return qs === '' ? '' : `&${qs}`;
}

/** "Showing n of total" footer for paged/paged-through list output. */
export function showingLine(shown: number, total: number): string {
  return `Showing ${shown} of ${total}.`;
}

export interface EnvelopeError {
  code: string;
  message: string;
}

export type ClientOutcome<T> =
  | { ok: true; value: T }
  | { ok: false; exitCode: number; message: string };

export interface ClientConfig {
  roots: DataRoots;
  host?: string | undefined;
  port?: number | undefined;
}

export interface LiveData {
  port: number;
  pid: number;
}

export function readLiveData(roots: DataRoots): LiveData | null {
  const path = join(roots.data, 'livedata.json');
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<LiveData>;
    if (typeof parsed.port === 'number' && parsed.port > 0) {
      return { port: parsed.port, pid: typeof parsed.pid === 'number' ? parsed.pid : 0 };
    }
  } catch { /* unreadable live data: unreachable, named below */ }
  return null;
}

function readToken(roots: DataRoots): string | null {
  const path = join(roots.config, 'api-token');
  try {
    const raw = readFileSync(path, 'utf8').trim();
    return raw === '' ? null : raw;
  } catch {
    return null;
  }
}

export interface ApiResponse<T> {
  status: number;
  body: T;
}

interface RawResult<T> {
  status: number;
  text: string;
  value?: T | undefined;
}

/**
 * Socket idle limit. Chat calls (reply, BRS, Draft OpenSpec) wait on a model and stay silent for a minute or
 * more, so ideation POSTs get 5 minutes; everything else keeps the short loopback limit.
 */
export function idleTimeoutMs(method: string, path: string): number {
  if (method === 'POST' && path.startsWith('/v1/ideation/')) return 300_000;
  // Windows DPAPI writes a key file through PowerShell and can take longer
  // than the 10 s loopback limit; vault key writes get a 60 s idle window.
  if (method === 'POST' && (path === '/v1/vault/keys' || path.startsWith('/v1/vault/keys/'))) return 60_000;
  // Remote calls wait on git or gh over the network (git-remote-fixes D7).
  if (method === 'POST' && /^\/v1\/(remotes(\/|$)|projects\/[^/]+\/(push|github|onboarding)$)/.test(path)) return 150_000;
  return 10_000;
}

async function rawRequest<T>(
  host: string,
  port: number,
  method: string,
  path: string,
  token: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {},
): Promise<RawResult<T>> {
  // Hard boundary (ADR-018): never dial a non-loopback host. connect() and
  // followEvents() refuse earlier with the user-facing message; this is the
  // last line of defence at the dial site itself.
  const refusal = loopbackRefusal(host);
  if (refusal !== null) return Promise.reject(new Error(refusal));
  return new Promise((resolvePromise, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = http.request(
      {
        host,
        port,
        method,
        path,
        headers: {
          host: `${host}:${port}`,
          authorization: `Bearer ${token}`,
          ...(payload !== undefined ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(payload) } : {}),
          ...extraHeaders,
        },
        timeout: idleTimeoutMs(method, path),
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => { data += c.toString('utf8'); });
        res.on('end', () => {
          let value: T | undefined;
          if (data !== '') {
            try { value = JSON.parse(data) as T; } catch { value = undefined; }
          }
          resolvePromise({ status: res.statusCode ?? 0, text: data, value });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

function envelopeMessage<T>(result: RawResult<T>): EnvelopeError | null {
  if (result.status >= 200 && result.status < 300) return null;
  const body = result.value as { error?: { code?: string; message?: string } } | undefined;
  const code = body?.error?.code ?? 'error';
  const message = body?.error?.message ?? `request failed with status ${result.status}`;
  return { code, message };
}

const ADMISSION_CODES = new Set(['unauthenticated', 'insufficient-scope', 'bad-host', 'bad-origin', 'ui-origin-required', 'no-scope-declared', 'bootstrap-token-reused']);

const APPROVAL_REFUSALS = new Set(['protected-approval-unavailable', 'not-integrated', 'merge-not-in-target', 'human-approval-required']);

function exitCodeForStatus(status: number, envelope: EnvelopeError | null): number {
  if (status === 401 || status === 403 || status === 421) return EXIT_NOT_ADMITTED;
  if (envelope && ADMISSION_CODES.has(envelope.code)) return EXIT_NOT_ADMITTED;
  // Approve-merge refusals (ADR-028, ORC-16): the CLI reports the envelope
  // and exits 3, like a refusal, with no state change.
  if (envelope && APPROVAL_REFUSALS.has(envelope.code)) return EXIT_NOT_ADMITTED;
  return EXIT_FAILURE;
}

/** The connected client: version-checked once, then per-request helpers. */
export class LoopbackClient {
  readonly host: string;
  readonly port: number;
  readonly token: string;
  readonly apiVersion: string;
  readonly devweftVersion: string;

  private constructor(init: { host: string; port: number; token: string; apiVersion: string; devweftVersion: string }) {
    this.host = init.host;
    this.port = init.port;
    this.token = init.token;
    this.apiVersion = init.apiVersion;
    this.devweftVersion = init.devweftVersion;
  }

  /**
   * Discover the endpoint, read the token, and check the contract version.
   * Exit-code mapping: missing token ⇒ 3; unreachable ⇒ 4; version
   * mismatch or other envelope failure ⇒ 1; admission refusal ⇒ 3.
   */
  static async connect(config: ClientConfig): Promise<ClientOutcome<LoopbackClient>> {
    // Loopback boundary first (ADR-018): a non-loopback endpoint override is
    // refused before discovery, token read, or dialling — credentials must
    // never be read for, let alone sent to, a non-loopback destination.
    const requestedHost = config.host ?? '127.0.0.1';
    const refusal = loopbackRefusal(requestedHost);
    if (refusal !== null) {
      return { ok: false, exitCode: EXIT_NOT_ADMITTED, message: refusal };
    }
    // Discovery next: with no liveserver there is nothing to be admitted
    // to, so the outcome is controller-unreachable (exit 4), not a
    // credential refusal (exit 3).
    let host = requestedHost;
    let port = config.port;
    if (port === undefined) {
      const live = readLiveData(config.roots);
      if (live === null) {
        return {
          ok: false,
          exitCode: EXIT_UNREACHABLE,
          message: `controller unreachable: no live controller at ${join(config.roots.data, 'livedata.json')} (start one with: devweft serve)`,
        };
      }
      port = live.port;
    }
    const token = readToken(config.roots);
    if (token === null) {
      return {
        ok: false,
        exitCode: EXIT_NOT_ADMITTED,
        message: `not admitted: no bearer token readable at ${join(config.roots.config, 'api-token')} (is the controller running? start it with: devweft serve)`,
      };
    }
    let version: RawResult<{ api?: string; devweft?: string }>;
    try {
      version = await rawRequest<{ api?: string; devweft?: string }>(host, port, 'GET', '/v1/version', token);
    } catch (err) {
      return {
        ok: false,
        exitCode: EXIT_UNREACHABLE,
        message: `controller unreachable at http://${host}:${port}/v1/version: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    const env = envelopeMessage(version);
    if (env) {
      return { ok: false, exitCode: exitCodeForStatus(version.status, env), message: env.message };
    }
    const api = version.value?.api ?? '';
    const major = api.split('.')[0] ?? '';
    if (major !== EXPECTED_API_MAJOR) {
      return {
        ok: false,
        exitCode: EXIT_FAILURE,
        message: `version mismatch: CLI expects contract ${EXPECTED_API_MAJOR}.x but controller reports ${api || '(none)'} (devweft ${version.value?.devweft ?? '(unknown)'}); refusing to proceed`,
      };
    }
    void host;
    return {
      ok: true,
      value: new LoopbackClient({ host, port, token, apiVersion: api, devweftVersion: version.value?.devweft ?? '' }),
    };
  }

  async request<T>(method: string, path: string, body?: unknown): Promise<ClientOutcome<T>> {
    let result: RawResult<T>;
    try {
      result = await rawRequest<T>(this.host, this.port, method, path, this.token, body);
    } catch (err) {
      return {
        ok: false,
        exitCode: EXIT_UNREACHABLE,
        message: `controller unreachable at http://${this.host}:${this.port}${path}: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    const env = envelopeMessage(result);
    if (env) return { ok: false, exitCode: exitCodeForStatus(result.status, env), message: env.message };
    return { ok: true, value: result.value as T };
  }

  /**
   * Follow `/v1/events` from `lastId`, invoking `onEvent` per stored event.
   * The endpoint is re-discovered (`livedata.json`) on every (re)connect, so
   * a restarted controller on a new ephemeral port is picked up; `Last-
   * Event-ID` resumes exactly after the last received event. After
   * `retryWindowMs` continuously without a successful stream it reports the
   * interruption via the outcome. Resolves when `signal` aborts or the
   * retry window is exhausted.
   */
  async followEvents(opts: {
    lastId: number;
    onEvent: (event: Record<string, unknown>) => void;
    /** CORRECTION 3 item 1: invoked when a stream opens (HTTP 200), before any event. */
    onOpen?: (() => void) | undefined;
    signal: AbortSignal;
    retryWindowMs?: number;
    roots?: DataRoots;
    /** ORC-17: with lastId 0, replay only the newest N events instead of the full history. */
    tail?: number | undefined;
  }): Promise<{ lastId: number; interrupted: boolean; message?: string }> {
    const windowMs = opts.retryWindowMs ?? 5000;
    let lastId = opts.lastId;
    let deadline = Date.now() + windowMs;
    let lastMessage = 'event stream interrupted and could not be resumed within the retry window';
    while (!opts.signal.aborted) {
      // Re-discover the endpoint each round: the controller may have
      // restarted on a new ephemeral port (resume-after-restart scenario).
      let host = this.host;
      let port = this.port;
      if (opts.roots) {
        const live = readLiveData(opts.roots);
        if (live !== null) port = live.port;
      }
      // Loopback boundary on every reconnect round (ADR-018): the stored
      // host is re-checked before each dial, so a non-loopback endpoint can
      // never be dialled from the SSE path either.
      const roundRefusal = loopbackRefusal(host);
      if (roundRefusal !== null) {
        return { lastId, interrupted: true, message: roundRefusal };
      }
      const outcome = await this.streamOnce(host, port, lastId, opts.onEvent, opts.signal, undefined, opts.onOpen, lastId === 0 ? opts.tail : undefined);
      if (outcome.lastId > lastId) lastId = outcome.lastId;
      if (outcome.message) lastMessage = outcome.message;
      if (opts.signal.aborted) return { lastId, interrupted: false };
      if (outcome.endedCleanly) return { lastId, interrupted: false };
      if (outcome.connected) {
        // A live stream was established (even if it then ended): the
        // resume succeeded, so the retry window restarts from now.
        deadline = Date.now() + windowMs;
      }
      if (Date.now() >= deadline) {
        return { lastId, interrupted: true, message: lastMessage };
      }
      await sleep(150);
    }
    return { lastId, interrupted: false };
  }

  /**
   * One-shot events read (M8-05 correction, #79): replay the stored events
   * after `afterId` once and return them — for `logs --events` without
   * `-f`, which prints what exists and exits instead of following forever.
   * The server ends every replay with an id-less named `replay-complete`
   * marker; this read resolves successfully only when that marker arrives
   * (deterministic end-of-replay, however slowly the replay is delivered).
   * If the stream ends, errors or is refused before the marker, the
   * outcome is `interrupted` — a partial snapshot is never a success.
   * A caller `signal` abort is a clean stop, not an interruption.
   */
  async readEventsOnce(opts: {
    afterId: number;
    onEvent: (event: Record<string, unknown>) => void;
    signal?: AbortSignal | undefined;
    roots?: DataRoots | undefined;
  }): Promise<{ lastId: number; interrupted: boolean; message?: string }> {
    let lastId = opts.afterId;
    let host = this.host;
    let port = this.port;
    if (opts.roots) {
      const live = readLiveData(opts.roots);
      if (live !== null) port = live.port;
    }
    const refusal = loopbackRefusal(host);
    if (refusal !== null) return { lastId, interrupted: true, message: refusal };
    if (opts.signal?.aborted) return { lastId, interrupted: false };

    return new Promise((resolvePromise) => {
      let settled = false;
      const done = (r: { lastId: number; interrupted: boolean; message?: string }): void => {
        if (settled) return;
        settled = true;
        resolvePromise(r);
      };
      const ctrl = new AbortController();
      const onAbort = (): void => {
        ctrl.abort();
        done({ lastId, interrupted: false });
      };
      if (opts.signal) opts.signal.addEventListener('abort', onAbort, { once: true });
      void this.streamOnce(host, port, opts.afterId, (event) => {
        const id = typeof event.id === 'number' ? event.id : lastId;
        if (id > lastId) lastId = id;
        opts.onEvent(event);
      }, ctrl.signal, (markerLastId) => {
        // The marker is the deterministic end of the replay: every stored
        // event after `afterId` has been delivered. Stop the stream and
        // report success (the marker itself is never delivered as data).
        if (markerLastId > lastId) lastId = markerLastId;
        ctrl.abort();
        done({ lastId, interrupted: false });
      }).then((outcome) => {
        if (settled) return;
        if (outcome.lastId > lastId) lastId = outcome.lastId;
        if (ctrl.signal.aborted) {
          // Caller abort (or the marker handler above, already settled).
          done({ lastId, interrupted: false });
        } else {
          done({
            lastId,
            interrupted: true,
            message: `event stream interrupted before replay completed: ${outcome.message ?? 'stream ended'}`,
          });
        }
      });
    });
  }

  private async streamOnce(
    host: string,
    port: number,
    afterId: number,
    onEvent: (event: Record<string, unknown>) => void,
    signal: AbortSignal,
    onReplayComplete?: ((lastId: number) => void) | undefined,
    /** CORRECTION 3 item 1: notified once the 200 response headers arrive (stream open), before any frame. */
    onOpen?: (() => void) | undefined,
    /** ORC-17: no resume id; ask for the newest N events only. */
    tail?: number | undefined,
  ): Promise<{ lastId: number; endedCleanly: boolean; connected: boolean; message?: string }> {
    // Hard boundary (ADR-018): never dial a non-loopback host from the SSE
    // path either (followEvents() refuses earlier with the user report).
    const refusal = loopbackRefusal(host);
    if (refusal !== null) {
      return Promise.resolve({ lastId: afterId, endedCleanly: false, connected: false, message: refusal });
    }
    return new Promise((resolvePromise) => {
      let settled = false;
      let lastSeenId = afterId;
      const done = (r: { lastId: number; endedCleanly: boolean; connected: boolean; message?: string }): void => {
        if (settled) return;
        settled = true;
        resolvePromise(r);
      };
      const req = http.get(
        {
          host,
          port,
          path: tail !== undefined ? `/v1/events?tail=${Math.max(0, Math.floor(tail))}` : '/v1/events',
          headers: {
            host: `${host}:${port}`,
            authorization: `Bearer ${this.token}`,
            ...(tail !== undefined ? {} : { 'last-event-id': String(afterId) }),
          },
        },
        (res) => {
          if (res.statusCode !== 200) {
            res.resume();
            res.on('end', () => done({ lastId: afterId, endedCleanly: false, connected: false, message: `event stream refused with status ${res.statusCode ?? 0}` }));
            return;
          }
          // CORRECTION 3 item 1: the stream is open (HTTP 200) — prove the
          // connection now, before the first frame (an idle controller may
          // emit no event for a long while).
          onOpen?.();
          let buf = '';
          res.on('data', (chunk: Buffer) => {
            buf += chunk.toString('utf8');
            let idx = buf.indexOf('\n\n');
            while (idx !== -1) {
              const block = buf.slice(0, idx);
              buf = buf.slice(idx + 2);
              const idMatch = /^id: (\d+)/m.exec(block);
              const dataMatch = /^data: (.*)$/m.exec(block);
              // M8-05 correction (#79): the id-less named `replay-complete`
              // marker ends the server's synchronous replay. Report it to
              // the opt-in callback only — it never reaches `onEvent`, so
              // follow mode ignores it exactly as before.
              if (!idMatch && onReplayComplete && /^event: replay-complete$/m.test(block) && dataMatch) {
                try {
                  const parsed = JSON.parse(dataMatch[1] as string) as { lastId?: unknown };
                  if (typeof parsed.lastId === 'number') onReplayComplete(parsed.lastId);
                } catch { /* malformed marker: ignore */ }
              }
              if (idMatch && dataMatch) {
                lastSeenId = Number(idMatch[1]);
                try {
                  onEvent(JSON.parse(dataMatch[1] as string) as Record<string, unknown>);
                } catch { /* malformed frame: skip, id still advances */ }
              }
              idx = buf.indexOf('\n\n');
            }
          });
          res.on('end', () => done({ lastId: lastSeenId, endedCleanly: false, connected: true, message: 'event stream ended' }));
          res.on('error', (err) => done({ lastId: lastSeenId, endedCleanly: false, connected: true, message: err instanceof Error ? err.message : String(err) }));
        },
      );
      req.on('error', (err) => done({ lastId: lastSeenId, endedCleanly: false, connected: false, message: err instanceof Error ? err.message : String(err) }));
      const onAbort = (): void => {
        req.destroy();
        done({ lastId: lastSeenId, endedCleanly: true, connected: true });
      };
      if (signal.aborted) onAbort();
      else signal.addEventListener('abort', onAbort, { once: true });
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Loopback boundary (ADR-018, the m1-11-cli client-api delta: HTTP/JSON on
 * `127.0.0.1` only). The controller endpoint must be exactly `127.0.0.1` —
 * any other host (a `--host` override, a name, `localhost`, another
 * interface address) is refused client-side *before* the token file is read
 * or any connection is dialled, so credentials can never leave the loopback
 * interface. Returns the refusal message, or null when the host is allowed.
 */
export function loopbackRefusal(host: string): string | null {
  if (host !== '127.0.0.1') {
    return `not admitted: controller endpoint ${host} is not loopback (127.0.0.1 only, ADR-018); refusing to read the API token or dial`;
  }
  return null;
}
