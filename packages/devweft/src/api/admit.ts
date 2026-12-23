// The single admission function (ADR-018): Host → Origin → credential →
// scope, before every route handler. Pure: credentials are resolved by the
// caller (`bearerToken`, `hasUiSession`, `resolveRemoteSession`), so every
// outcome is unit-testable. Remote mode (ADR-027, M7-03) extends the same
// gate: an exact host allowlist supplied at `serve` invocation, bearer
// never accepted on a remote Host, `https://` Origin required for remote
// mutations, and the `__Host-dw_remote` cookie as the only remote
// credential. One `admit()`, never a second one.
// Ported techniques from docs/research/evidence/ipc_gate.mjs `admit()`.
import { timingSafeEqual } from 'node:crypto';
import type { AdmitInput, AdmitResult, Principal, RouteDecl, Scope } from './types.ts';

/** Coverage: `local` covers everything; otherwise the scope must be granted. */
function covers(granted: readonly Scope[], required: Scope): boolean {
  return granted.includes('local') || granted.includes(required);
}

/** Constant-time string equality (length check first; gate-proven shape). */
function tokenEqual(presented: string | undefined, expected: string): boolean {
  if (typeof presented !== 'string') return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Extract the `dw_session` cookie value, if present. */
export function sessionCookieId(cookieHeader: string | undefined): string | null {
  return sessionCookieIds(cookieHeader)[0] ?? null;
}

/**
 * Every `dw_session` / `dw_session_<port>` value. Cookies ignore the port, so each
 * controller sets its own port-suffixed name and admits whichever value its store knows.
 */
export function sessionCookieIds(cookieHeader: string | undefined): string[] {
  if (!cookieHeader) return [];
  return [...cookieHeader.matchAll(/(?:^|;\s*)dw_session(?:_\d+)?=([A-Za-z0-9_-]+)/g)].map((m) => m[1] as string);
}

/** Extract the `__Host-dw_remote` cookie value, if present (M7-03, ADR-027). */
export function remoteCookieId(cookieHeader: string | undefined): string | null {
  if (!cookieHeader) return null;
  const m = /(?:^|;\s*)__Host-dw_remote=([A-Za-z0-9_-]+)/.exec(cookieHeader);
  return m ? (m[1] as string) : null;
}

/** Strip `local` from a remote principal's scopes (defence in depth). */
function remoteScopes(scopes: readonly Scope[]): Scope[] {
  return scopes.filter((s) => s !== 'local');
}

/**
 * Run admission for one request against one route declaration.
 * Order (archived client-api-admission design): Host (421, or 403
 * `remote-host` for an unlisted host while remote mode is on) → Origin
 * (403) → credential (401; bearer-on-remote-Host 403) → scope (403, and
 * refusal when the route declares none). A remote principal (M7 seam)
 * never receives `local` scope.
 */
export function admit(input: AdmitInput, route: RouteDecl): AdmitResult {
  const method = input.method.toUpperCase();

  // 1. Host classification (DNS-rebinding guard, ADR-018/027). Loopback
  //    authorities keep the existing path. A Host in the exact remote
  //    allowlist (remote mode on only) takes the remote path; any other
  //    non-loopback Host is 403 `remote-host` while mode is on, else the
  //    existing 421 `bad-host`.
  const host = input.headers.host ?? '';
  const isLoopbackHost = input.authorities.has(host);
  const remoteHosts = input.remoteHosts ?? new Set<string>();
  const remoteModeOn = remoteHosts.size > 0;
  const isRemoteHost = !isLoopbackHost && remoteModeOn && remoteHosts.has(host.toLowerCase());
  if (!isLoopbackHost && !isRemoteHost) {
    if (remoteModeOn) {
      return { ok: false, status: 403, code: 'remote-host' };
    }
    return { ok: false, status: 421, code: 'bad-host' };
  }
  const remoteOrigin = `https://${host.toLowerCase()}`;

  // 2. Origin, when present, must be DevWeft's own origin — or, on a
  //    remote Host, the `https://` origin of that exact host.
  const origin = input.headers.origin;
  if (origin !== undefined && !input.origins.has(origin) && !(isRemoteHost && origin === remoteOrigin)) {
    return { ok: false, status: 403, code: 'bad-origin' };
  }

  // Route declaring no scope is refused before its handler runs. This check
  // is placed after Host/Origin so a foreign request still gets the
  // transport-level refusal; the handler never runs either way.
  const required = route.scope;
  if (required === undefined) {
    return { ok: false, status: 403, code: 'no-scope-declared' };
  }

  // 3. Credential. On the remote path the checks run before any principal
  //    is granted (override included): the bearer token is never accepted
  //    through a remote Host, and remote mutations must carry the exact
  //    `https://` Origin. The remote cookie is then the only credential;
  //    it is never evaluated on the loopback path.
  let principal: Principal | null = null;

  if (isRemoteHost) {
    const auth = input.headers.authorization ?? '';
    const bearerMatch = /^Bearer (.+)$/.exec(auth);
    const presented = bearerMatch ? (bearerMatch[1] as string) : undefined;
    if (presented !== undefined && tokenEqual(presented, input.bearerToken)) {
      return { ok: false, status: 403, code: 'bearer-remote-refused' };
    }
    if (method !== 'GET' && origin !== remoteOrigin) {
      return { ok: false, status: 403, code: 'remote-origin-required' };
    }
    if (input.principalOverride !== undefined) {
      const override = input.principalOverride;
      principal = { kind: override.kind, id: override.id, scopes: remoteScopes(override.scopes) };
    } else {
      const sid = remoteCookieId(input.headers.cookie);
      const resolved = sid !== null && input.resolveRemoteSession !== undefined
        ? input.resolveRemoteSession(sid)
        : null;
      if (resolved !== null) {
        principal = { kind: 'remote', id: resolved.id, scopes: remoteScopes(resolved.scopes) };
      }
    }
  } else if (input.principalOverride !== undefined) {
    const override = input.principalOverride;
    const scopes: Scope[] = override.kind === 'remote'
      ? remoteScopes(override.scopes)
      : [...override.scopes];
    principal = { kind: override.kind, id: override.id, scopes };
  } else {
    const auth = input.headers.authorization ?? '';
    const bearerMatch = /^Bearer (.+)$/.exec(auth);
    const presented = bearerMatch ? (bearerMatch[1] as string) : undefined;
    if (presented !== undefined && tokenEqual(presented, input.bearerToken)) {
      principal = { kind: 'cli', id: 'cli', scopes: ['local'] };
    } else {
      const sid = sessionCookieIds(input.headers.cookie).find((id) => input.hasUiSession(id)) ?? null;
      if (sid !== null) {
        // Cookie-authenticated mutations must prove same-origin (CSRF).
        if (method !== 'GET' && !(origin !== undefined && input.origins.has(origin))) {
          return { ok: false, status: 403, code: 'ui-origin-required' };
        }
        principal = { kind: 'ui', id: 'ui', scopes: ['local'] };
      }
    }
  }

  if (principal === null) {
    return { ok: false, status: 401, code: 'unauthenticated' };
  }

  // 4. Scope for the route.
  if (!covers(principal.scopes, required)) {
    return { ok: false, status: 403, code: 'insufficient-scope' };
  }

  return { ok: true, principal, scopes: principal.scopes };
}
