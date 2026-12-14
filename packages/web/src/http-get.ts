// Shared same-origin GET (R-N07, WD-19): identical in-flight GETs share
// one fetch; each waiter may carry an AbortSignal — aborting one waiter
// never cancels the others, and the underlying fetch aborts only when
// its last waiter aborts. Rapid tab switching therefore never sends
// duplicate or racing malformed queries, and stale results are dropped
// by the aborted callers. Aborted waits surface as a network failure.
import { classifyFailure, type FailureState } from './failure.ts';

export type GetResult = { ok: true; value: unknown } | { ok: false; failure: FailureState };

interface SharedGet {
  controller: AbortController;
  promise: Promise<GetResult>;
  waiters: Set<AbortSignal | null>;
}

const inFlightGets = new Map<string, SharedGet>();

async function fetchAndClassify(path: string, signal: AbortSignal): Promise<GetResult> {
  let res: Response;
  try {
    res = await fetch(path, { headers: { accept: 'application/json' }, signal });
  } catch {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  const envelope = body as { error?: { code?: string; message?: string } } | null;
  if (!res.ok || envelope?.error) {
    const code = envelope?.error?.code ?? 'unknown';
    const message = envelope?.error?.message ?? `request failed (${res.status})`;
    return { ok: false, failure: classifyFailure({ kind: 'envelope', status: res.status, code, message }) };
  }
  return { ok: true, value: body };
}

export async function getJsonShared(path: string, signal?: AbortSignal): Promise<GetResult> {
  if (signal?.aborted) {
    return { ok: false, failure: classifyFailure({ kind: 'network' }) };
  }
  let shared = inFlightGets.get(path);
  if (!shared) {
    const controller = new AbortController();
    const promise = fetchAndClassify(path, controller.signal);
    shared = { controller, promise, waiters: new Set() };
    inFlightGets.set(path, shared);
    const entry = shared;
    void promise.then(() => {
      if (inFlightGets.get(path) === entry) inFlightGets.delete(path);
    });
  }
  const entry = shared;
  const waiter: AbortSignal | null = signal ?? null;
  entry.waiters.add(waiter);
  try {
    if (waiter) {
      return await new Promise<GetResult>((resolve) => {
        const onAbort = (): void => {
          entry.waiters.delete(waiter);
          if (entry.waiters.size === 0) entry.controller.abort();
          resolve({ ok: false, failure: classifyFailure({ kind: 'network' }) });
        };
        waiter.addEventListener('abort', onAbort, { once: true });
        void entry.promise.then((result) => {
          waiter.removeEventListener('abort', onAbort);
          entry.waiters.delete(waiter);
          resolve(result);
        });
      });
    }
    return await entry.promise;
  } finally {
    entry.waiters.delete(waiter);
  }
}
