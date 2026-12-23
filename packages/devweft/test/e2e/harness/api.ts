// Bearer-token API client for one controller. The token stays inside closures: it is never a
// property, never logged, never part of an error message.
export interface ApiResponse<T = Record<string, any>> { status: number; body: T }

export interface ApiClient {
  request<T = Record<string, any>>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>>;
  /** request() that throws unless the status is 2xx; returns the body. */
  ok<T = Record<string, any>>(method: string, path: string, body?: unknown): Promise<T>;
  /**
   * Point the global fetch used by packages/web client functions (relative `/v1/...` URLs) at this
   * controller. Returns the restore function.
   */
  installWebFetch(): () => void;
  /** Subscribe to GET /v1/events; resolves with the first matching event, rejects on timeout. Await the call BEFORE the write, then await `.seen` after it. */
  waitForEvent(match: (e: { kind: string; [k: string]: unknown }) => boolean, timeoutMs?: number): Promise<{ seen: Promise<{ kind: string }> }>;
}

export function apiClient(base: string, token: string): ApiClient {
  const auth = { authorization: `Bearer ${token}` };
  const realFetch = globalThis.fetch;
  const request = async <T>(method: string, path: string, body?: unknown): Promise<ApiResponse<T>> => {
    const res = await realFetch(`${base}${path}`, {
      method,
      headers: { ...auth, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let parsed: unknown = text;
    try { parsed = text === '' ? {} : JSON.parse(text); } catch { /* keep text */ }
    return { status: res.status, body: parsed as T };
  };
  return {
    request,
    async ok<T>(method: string, path: string, body?: unknown): Promise<T> {
      const r = await request<T>(method, path, body);
      if (r.status < 200 || r.status > 299) throw new Error(`${method} ${path} -> ${r.status} ${JSON.stringify(r.body)}`);
      return r.body;
    },
    installWebFetch() {
      const before = globalThis.fetch;
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        if (typeof input !== 'string' || !input.startsWith('/')) return before(input, init);
        const headers = new Headers(init?.headers);
        headers.set('authorization', auth.authorization);
        return realFetch(`${base}${input}`, { ...init, headers });
      }) as typeof fetch;
      return () => { globalThis.fetch = before; };
    },
    async waitForEvent(match, timeoutMs = 2000) {
      const ac = new AbortController();
      const res = await realFetch(`${base}/v1/events`, { headers: { ...auth, accept: 'text/event-stream' }, signal: ac.signal });
      if (!res.ok || !res.body) { ac.abort(); throw new Error(`GET /v1/events -> ${res.status}`); }
      const body = res.body;
      // The stream replays stored history, so only events newer than the subscription count.
      const since = Date.now();
      const found = (async () => {
        const timer = setTimeout(() => ac.abort(), timeoutMs);
        const decoder = new TextDecoder();
        let buf = '';
        try {
          for await (const chunk of body) {
            buf += decoder.decode(chunk as Uint8Array, { stream: true });
            let i: number;
            while ((i = buf.indexOf('\n\n')) >= 0) {
              const data = buf.slice(0, i).split('\n').find((l) => l.startsWith('data:'))?.slice(5).trim();
              buf = buf.slice(i + 2);
              if (!data) continue;
              let e: { kind: string; createdAt?: number };
              try { e = JSON.parse(data); } catch { continue; }
              if (e.kind && (e.createdAt === undefined || e.createdAt >= since) && match(e)) return e;
            }
          }
        } catch { /* aborted by the timer */ } finally {
          clearTimeout(timer);
          ac.abort();
        }
        throw new Error(`no matching event within ${timeoutMs}ms`);
      })();
      found.catch(() => {});
      // Wrapped: a bare promise would be flattened by the caller's await and block before the write.
      return { seen: found };
    },
  };
}
