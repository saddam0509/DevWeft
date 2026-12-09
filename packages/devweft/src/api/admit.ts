// The single admission function (ADR-018): Host → Origin → credential →
// scope, before every route handler. Pure: credentials are resolved by the
// caller (`bearerToken`, `hasUiSession`), so every outcome is unit-testable.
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
  if (!cookieHeader) return null;
  const m = /(?:^|;\s*)dw_session=([A-Za-z0-9_-]+)/.exec(cookieHeader);
  return m ? (m[1] as string) : null;
}

/**
 * Run admission for one request against one route declaration.
 * Order (archived client-api-admission design): Host (421) → Origin (403) →
 * credential (401) → scope (403, and refusal when the route declares none).
 * A remote principal (M7 seam) never receives `local` scope.
 */
export function admit(input: AdmitInput, route: RouteDecl): AdmitResult {
  const method = input.method.toUpperCase();

  // 1. Host must be DevWeft's own loopback authority (DNS-rebinding guard).
  const host = input.headers.host ?? '';
  if (!input.authorities.has(host)) {
    return { ok: false, status: 421, code: 'bad-host' };
  }

  // 2. Origin, when present, must be DevWeft's own origin.
  const origin = input.headers.origin;
  if (origin !== undefined && !input.origins.has(origin)) {
    return { ok: false, status: 403, code: 'bad-origin' };
  }

  // Route declaring no scope is refused before its handler runs. This check
  // is placed after Host/Origin so a foreign request still gets the
  // transport-level refusal; the handler never runs either way.
  const required = route.scope;
  if (required === undefined) {
    return { ok: false, status: 403, code: 'no-scope-declared' };
  }

  // 3. Credential: injected principal (remote seam), bearer token (cli), or
  //    hashed UI session cookie (ui). Remote principals never get `local`.
  let principal: Principal | null = null;

  if (input.principalOverride !== undefined) {
    const override = input.principalOverride;
    const scopes: Scope[] = override.kind === 'remote'
      ? override.scopes.filter((s) => s !== 'local')
      : [...override.scopes];
    principal = { kind: override.kind, id: override.id, scopes };
  } else {
    const auth = input.headers.authorization ?? '';
    const bearerMatch = /^Bearer (.+)$/.exec(auth);
    const presented = bearerMatch ? (bearerMatch[1] as string) : undefined;
    if (presented !== undefined && tokenEqual(presented, input.bearerToken)) {
      principal = { kind: 'cli', id: 'cli', scopes: ['local'] };
    } else {
      const sid = sessionCookieId(input.headers.cookie);
      if (sid !== null && input.hasUiSession(sid)) {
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
