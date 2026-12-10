// Provider quota view (M2-09, DW-006/DW-008; ADR-021, ADR-015, ADR-017):
// the read-only per-account quota assembly and the `QuotaReader` port for
// official remaining-quota sources. Design decisions 1–4:
//   1. `QuotaReader` is a port; readers run in the controller only, each
//      with a 5 s timeout; a failure yields unknown plus a reason.
//   2. `buildQuotaView(store, readers, now)` joins accounts, the latest
//      limit pause and attempt counts per account in the last 24 hours
//      (from attempt events, which the store already records), then
//      reader results.
//   3. No default readers: real figures need an official source per
//      provider, and the OmniRoute gateway reader waits until its quota
//      endpoint is confirmed — so nothing contacts the network by default
//      and no reader is constructed anywhere in this module.
//   4. Served read-only via `GET /v1/quota` and `devweft quota`.
// Unknown is a structured state, never a number: remaining quota appears
// only when a configured reader reports it, with source and time.
// This module only reads through the Store port; it never writes.
import type { Store } from '../store/index.ts';

/** One reader figure, exactly as reported by an official source. */
export interface QuotaReaderFigure {
  remaining: number;
  unit: string;
  window?: string;
  /** Epoch-ms instant the figure was read at the source. */
  at: number;
}

/**
 * Official remaining-quota source for one provider (design decision 1).
 * A reader returns `null` when it has no figure for the account; throwing
 * or timing out yields `unknown` with a reason — never a guessed number.
 * Readers are configured by the running controller only; none ships
 * enabled by default (decision 3).
 */
export interface QuotaReader {
  /** Provider this reader reports for (matched against `accounts.provider`). */
  provider: string;
  /** Human-readable source name shown with any figure it reports. */
  name: string;
  read(accountId: string): Promise<QuotaReaderFigure | null>;
}

/** Availability of one account: available, or limit-paused with its reset. */
export type QuotaAvailability =
  | { state: 'available' }
  | { state: 'limit-paused'; pausedUntil: number; resetSource: string };

/**
 * Remaining quota for one account. `reported` carries the figure with its
 * source and read time; `unknown` carries only a reason (and an optional
 * sanitised detail) — the value is never estimated, never a number.
 */
export type QuotaRemaining =
  | { state: 'reported'; remaining: number; unit: string; window?: string; at: number; source: string }
  | { state: 'unknown'; reason: 'no-reader' | 'reader-null' | 'reader-timeout' | 'reader-error' | 'reader-malformed'; detail?: string };

/** One account's quota row as the view returns it. */
export interface QuotaViewRow {
  id: string;
  provider: string;
  signedIn: boolean;
  signedInAt: number | null;
  availability: QuotaAvailability;
  /** DevWeft attempt launches against the provider in the last 24 hours. */
  attemptsLast24h: number;
  remaining: QuotaRemaining;
}

export interface BuildQuotaViewOptions {
  /** Per-reader timeout in ms. Default 5000 (design decision 1). */
  readerTimeoutMs?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_READER_TIMEOUT_MS = 5_000;

/** Reader names and error details are shown to the user: bound their size. */
const MAX_DETAIL_LENGTH = 200;

function shortDetail(text: string): string {
  return text.length > MAX_DETAIL_LENGTH ? `${text.slice(0, MAX_DETAIL_LENGTH)}…` : text;
}

/**
 * Validate a reader's return value at the boundary (external data is
 * untrusted): a figure is reported only when every field is well-formed.
 */
function validFigure(value: unknown): QuotaReaderFigure | null {
  if (value === null || typeof value !== 'object') return null;
  const figure = value as Record<string, unknown>;
  if (typeof figure.remaining !== 'number' || !Number.isFinite(figure.remaining)) return null;
  if (typeof figure.unit !== 'string' || figure.unit.trim() === '') return null;
  if (figure.window !== undefined && (typeof figure.window !== 'string' || figure.window.trim() === '')) return null;
  if (typeof figure.at !== 'number' || !Number.isFinite(figure.at)) return null;
  return {
    remaining: figure.remaining,
    unit: figure.unit,
    ...(typeof figure.window === 'string' ? { window: figure.window } : {}),
    at: figure.at,
  };
}

/** Run one reader under its timeout; every failure shape maps to unknown. */
async function readRemaining(reader: QuotaReader, accountId: string, timeoutMs: number): Promise<QuotaRemaining> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error('__quota_reader_timeout__')), timeoutMs);
    timer.unref?.();
  });
  let outcome: unknown;
  try {
    outcome = await Promise.race([reader.read(accountId), timeout]);
  } catch (err) {
    if (err instanceof Error && err.message === '__quota_reader_timeout__') {
      return {
        state: 'unknown',
        reason: 'reader-timeout',
        detail: `reader "${shortDetail(reader.name)}" did not respond within ${timeoutMs} ms`,
      };
    }
    return {
      state: 'unknown',
      reason: 'reader-error',
      detail: shortDetail(err instanceof Error ? err.message : String(err)),
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
  if (outcome === null) return { state: 'unknown', reason: 'reader-null' };
  const figure = validFigure(outcome);
  if (figure === null) return { state: 'unknown', reason: 'reader-malformed' };
  return {
    state: 'reported',
    remaining: figure.remaining,
    unit: figure.unit,
    ...(figure.window !== undefined ? { window: figure.window } : {}),
    at: figure.at,
    source: reader.name,
  };
}

/**
 * Provider of an `attempt-launched` event payload. The event is recorded
 * controller-side upstream of the accounts table, so it names the leased
 * candidate as `owner: "<provider>/<model>"` (or carries an explicit
 * `provider`); anything else is unattributable and not counted.
 */
function attemptProvider(payload: unknown): string | null {
  if (payload === null || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  if (typeof record.provider === 'string' && record.provider.trim() !== '') return record.provider;
  if (typeof record.owner === 'string') {
    const slash = record.owner.indexOf('/');
    if (slash > 0) return record.owner.slice(0, slash);
  }
  return null;
}

/** Launch counts per provider over `[now - 24h, now]` from attempt events. */
function attemptCountsLast24h(store: Store, now: number): Map<string, number> {
  const counts = new Map<string, number>();
  const since = now - DAY_MS;
  for (const event of store.listEvents()) {
    if (event.kind !== 'attempt-launched') continue;
    if (event.createdAt < since || event.createdAt > now) continue;
    const provider = attemptProvider(event.payload);
    if (provider === null) continue;
    counts.set(provider, (counts.get(provider) ?? 0) + 1);
  }
  return counts;
}

/**
 * Assemble the quota view (design decision 2): accounts in id order, each
 * joined with its latest limit pause (from `limit_pauses` only) and its
 * provider's DevWeft attempt count in the last 24 hours, then the first
 * configured reader for the provider (if any) under the timeout. Reads
 * only — no account, pause or event changes (settled scenario: Quota
 * view is read-only). A pause at or before `now` has expired and the
 * account reads available.
 */
export async function buildQuotaView(
  store: Store,
  readers: readonly QuotaReader[],
  now: number,
  options?: BuildQuotaViewOptions,
): Promise<QuotaViewRow[]> {
  const timeoutMs = options?.readerTimeoutMs ?? DEFAULT_READER_TIMEOUT_MS;
  const readerByProvider = new Map<string, QuotaReader>();
  for (const reader of readers) {
    if (!readerByProvider.has(reader.provider)) readerByProvider.set(reader.provider, reader);
  }
  const attempts = attemptCountsLast24h(store, now);
  const rows: QuotaViewRow[] = [];
  for (const account of store.listAccounts()) {
    const pause = store.getLimitPause(account.id);
    const availability: QuotaAvailability = pause !== null && pause.pausedUntil > now
      ? { state: 'limit-paused', pausedUntil: pause.pausedUntil, resetSource: pause.resetSource }
      : { state: 'available' };
    const reader = readerByProvider.get(account.provider);
    rows.push({
      id: account.id,
      provider: account.provider,
      signedIn: account.signedIn,
      signedInAt: account.signedInAt,
      availability,
      attemptsLast24h: attempts.get(account.provider) ?? 0,
      remaining: reader === undefined
        ? { state: 'unknown', reason: 'no-reader' }
        : await readRemaining(reader, account.id, timeoutMs),
    });
  }
  return rows;
}
