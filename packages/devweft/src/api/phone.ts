// ADR-046 (phone-control): passkey registration and re-confirm, Web Push
// subscriptions and delivery for paired remote sessions. State that must
// survive a restart lives on the session row (store); challenges and
// verified assertions are short-lived and kept in memory.

import { randomBytes } from 'node:crypto';
import type { Store, StoredEvent } from '../store/index.ts';
import type { Principal } from './types.ts';
import { newChallenge, verifyAssertion, verifyRegistration } from './webauthn.ts';
import type { PasskeyCredential } from './webauthn.ts';
import { generateVapidKeys, isAllowedPushEndpoint, sendPush } from './webpush.ts';
import type { PushSubscriptionKeys, VapidKeys } from './webpush.ts';

export type ReconfirmRoute = 'merge-integration' | 'approve-merge' | 'project-remove' | 'session-merge' | 'auto-integrate-enable' | 'undo-integration';
export const RECONFIRM_ROUTES: readonly ReconfirmRoute[] = ['merge-integration', 'approve-merge', 'project-remove', 'session-merge', 'auto-integrate-enable', 'undo-integration'];
export type PushKind = 'awaiting-review' | 'failed' | 'stalled' | 'merge-ready' | 'worker-question';

const PASSKEY_ENROL_WINDOW_MS = 10 * 60_000;
// A person needs time to reach the fingerprint prompt (WebAuthn's own default is 5 minutes); the proof they get is short-lived.
const CHALLENGE_TTL_MS = 5 * 60_000;
const ASSERTION_TTL_MS = 2 * 60_000;
const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;

export interface PhoneResponse { status: number; body: unknown }
export interface PhoneDeps {
  store: Store;
  now(): number;
  fetchImpl?: typeof fetch;
  /** VAPID `sub` claim; a contact URI is required by RFC 8292. */
  subject?: string;
}

const fail = (status: number, code: string, message: string): PhoneResponse => ({ status, body: { error: { code, message } } });
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 16_384 ? v : null);

/** The remote Host without port: the WebAuthn rpId. */
function rpIdOf(host: string): string {
  return host.toLowerCase().replace(/:\d+$/, '');
}

export function createPhone(deps: PhoneDeps) {
  const challenges = new Map<string, { challenge: string; purpose: 'register' | ReconfirmRoute; expiresAt: number }>();
  const assertions = new Map<string, { sessionHash: string; route: ReconfirmRoute; expiresAt: number }>();

  const session = (principal: Principal) => (principal.kind === 'remote' ? deps.store.getRemoteSession(principal.id) : null);
  const notRemote = (): PhoneResponse => fail(409, 'remote-session-required', 'Open DevWeft on your paired phone to set this up.');
  const credentialOf = (json: string | null): PasskeyCredential | null => {
    if (json === null) return null;
    try { return JSON.parse(json) as PasskeyCredential; } catch { return null; }
  };
  const takeChallenge = (sessionHash: string, purpose: 'register' | ReconfirmRoute): string | null => {
    const c = challenges.get(sessionHash);
    challenges.delete(sessionHash); // single use, whatever the outcome
    return c !== undefined && c.purpose === purpose && c.expiresAt > deps.now() ? c.challenge : null;
  };
  const vapid = (): VapidKeys => {
    const k = deps.store.webPushKeys(() => {
      const made = generateVapidKeys();
      return { publicKey: made.publicKey, privateJwk: JSON.stringify(made.privateKeyJwk) };
    });
    return { publicKey: k.publicKey, privateKeyJwk: JSON.parse(k.privateJwk) as JsonWebKey };
  };

  return {
    me(principal: Principal): PhoneResponse {
      const row = session(principal);
      return { status: 200, body: { remote: row !== null, scopes: principal.scopes, passkey: row?.passkeyJson != null, push: row?.pushJson != null } };
    },

    passkeyOptions(principal: Principal, host: string): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      // One passkey per paired device: replacing it would let a stolen cookie bypass re-confirm.
      if (row.passkeyJson !== null) return fail(409, 'passkey-exists', 'This phone already has a passkey. Revoke and pair again to change it.');
      // Enrolment only right after pairing, so a cookie stolen later cannot enrol its own passkey.
      if (deps.now() - row.createdAt > PASSKEY_ENROL_WINDOW_MS) return fail(409, 'passkey-window-closed', 'Set up the passkey within 10 minutes of pairing. Revoke and pair again.');
      const challenge = newChallenge();
      challenges.set(row.idHash, { challenge, purpose: 'register', expiresAt: deps.now() + CHALLENGE_TTL_MS });
      return { status: 200, body: { challenge, rpId: rpIdOf(host), rpName: 'DevWeft', user: { id: Buffer.from(row.idHash.slice(0, 32)).toString('base64url'), name: 'DevWeft phone' } } };
    },

    passkeyRegister(principal: Principal, host: string, body: Record<string, unknown>): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      if (row.passkeyJson !== null) return fail(409, 'passkey-exists', 'This phone already has a passkey.');
      if (deps.now() - row.createdAt > PASSKEY_ENROL_WINDOW_MS) return fail(409, 'passkey-window-closed', 'Set up the passkey within 10 minutes of pairing.');
      const expected = takeChallenge(row.idHash, 'register');
      const attestationObject = str(body.attestationObject);
      const clientDataJSON = str(body.clientDataJSON);
      if (expected === null) return fail(400, 'challenge-expired', 'Start passkey setup again.');
      if (attestationObject === null || clientDataJSON === null) return fail(400, 'bad-request', 'attestationObject and clientDataJSON are required');
      const rpId = rpIdOf(host);
      const r = verifyRegistration({ attestationObject, clientDataJSON, expectedChallenge: expected, expectedOrigin: `https://${rpId}`, rpId });
      if (!r.ok) return fail(400, 'passkey-invalid', r.reason);
      deps.store.setRemoteSessionPasskey(row.idHash, JSON.stringify(r.credential));
      deps.store.appendEvent({ kind: 'remote.passkey-registered', actor: 'remote', payload: { sessionId: row.idHash.slice(0, 12) } });
      return { status: 200, body: { ok: true } };
    },

    passkeyChallenge(principal: Principal, host: string, body: Record<string, unknown>): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      const route = body.route as ReconfirmRoute;
      if (!RECONFIRM_ROUTES.includes(route)) return fail(400, 'bad-request', `route must be one of ${RECONFIRM_ROUTES.join(', ')}`);
      const cred = credentialOf(row.passkeyJson);
      const challenge = newChallenge();
      challenges.set(row.idHash, { challenge, purpose: route, expiresAt: deps.now() + CHALLENGE_TTL_MS });
      return { status: 200, body: { challenge, rpId: rpIdOf(host), credentialIds: cred === null ? [] : [cred.id] } };
    },

    passkeyAssert(principal: Principal, host: string, body: Record<string, unknown>): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      const cred = credentialOf(row.passkeyJson);
      if (cred === null) return fail(409, 'passkey-missing', 'Register a passkey on this phone first.');
      const purpose = challenges.get(row.idHash)?.purpose;
      if (purpose === undefined || purpose === 'register') {
        challenges.delete(row.idHash);
        return fail(400, 'challenge-expired', 'Ask for a new confirmation.');
      }
      const expected = takeChallenge(row.idHash, purpose);
      const authenticatorData = str(body.authenticatorData);
      const clientDataJSON = str(body.clientDataJSON);
      const signature = str(body.signature);
      if (expected === null) return fail(400, 'challenge-expired', 'Ask for a new confirmation.');
      if (authenticatorData === null || clientDataJSON === null || signature === null || body.credentialId !== cred.id) {
        return fail(400, 'bad-request', 'credentialId, authenticatorData, clientDataJSON and signature are required');
      }
      const rpId = rpIdOf(host);
      const r = verifyAssertion({ credential: cred, authenticatorData, clientDataJSON, signature, expectedChallenge: expected, expectedOrigin: `https://${rpId}`, rpId });
      if (!r.ok) return fail(403, 'reconfirm-failed', r.reason);
      deps.store.setRemoteSessionPasskey(row.idHash, JSON.stringify({ ...cred, signCount: r.signCount }));
      const assertionId = randomBytes(24).toString('base64url');
      assertions.set(assertionId, { sessionHash: row.idHash, route: purpose, expiresAt: deps.now() + ASSERTION_TTL_MS });
      return { status: 200, body: { assertionId } };
    },

    /** True only for a fresh, unused assertion of this session for this route; consumes it. */
    consumeReconfirm(principal: Principal, route: ReconfirmRoute, assertionId: string | undefined): boolean {
      if (principal.kind !== 'remote' || assertionId === undefined || !B64URL.test(assertionId)) return false;
      const a = assertions.get(assertionId);
      assertions.delete(assertionId);
      return a !== undefined && a.sessionHash === principal.id && a.route === route && a.expiresAt > deps.now();
    },

    pushKey(): PhoneResponse {
      return { status: 200, body: { publicKey: vapid().publicKey } };
    },

    pushSubscribe(principal: Principal, body: Record<string, unknown>): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      const keys = (body.keys ?? {}) as Record<string, unknown>;
      const endpoint = str(body.endpoint);
      const p256dh = str(keys.p256dh);
      const auth = str(keys.auth);
      if (endpoint === null || !isAllowedPushEndpoint(endpoint)) return fail(400, 'push-endpoint-refused', 'That push service is not on the reviewed list.');
      if (p256dh === null || auth === null || !B64URL.test(p256dh) || !B64URL.test(auth)) return fail(400, 'bad-request', 'keys.p256dh and keys.auth are required');
      const sub: PushSubscriptionKeys = { endpoint, p256dh, auth };
      deps.store.setRemoteSessionPush(row.idHash, JSON.stringify(sub));
      return { status: 200, body: { ok: true } };
    },

    pushUnsubscribe(principal: Principal): PhoneResponse {
      const row = session(principal);
      if (row === null) return notRemote();
      deps.store.setRemoteSessionPush(row.idHash, null);
      return { status: 200, body: { ok: true } };
    },

    /** Send one alert to every live subscribed session. Never throws; a 404/410 drops the subscription. */
    async notify(alert: { kind: PushKind; projectId: string; taskId?: string | undefined }): Promise<number> {
      const t = deps.now();
      const live = deps.store.listRemoteSessions().filter((r) => r.expiresAt > t && r.pushJson !== null);
      if (live.length === 0) return 0;
      const keys = vapid();
      const payload = { kind: alert.kind, projectId: alert.projectId, ...(alert.taskId !== undefined ? { taskId: alert.taskId } : {}) };
      let sent = 0;
      for (const r of live) {
        let sub: PushSubscriptionKeys;
        try { sub = JSON.parse(r.pushJson as string) as PushSubscriptionKeys; } catch { deps.store.setRemoteSessionPush(r.idHash, null); continue; }
        try {
          const res = await sendPush(sub, payload, keys, { subject: deps.subject ?? 'mailto:devweft@localhost.invalid', ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}) });
          if (res.gone) deps.store.setRemoteSessionPush(r.idHash, null);
          else if (res.status < 300) sent += 1;
        } catch { /* network error or refused endpoint: no retry loop (ADR-046) */ }
      }
      return sent;
    },
  };
}

export type Phone = ReturnType<typeof createPhone>;

/** The phone alert for one store event, or null (ADR-046 triggers). */
export function pushAlertFor(e: StoredEvent): { kind: PushKind; projectId: string; taskId?: string } | null {
  if (e.projectId === null) return null;
  const taskId = e.taskId ?? undefined;
  const to = e.kind === 'transition' ? (e.payload as { to?: unknown } | null)?.to : undefined;
  const kind: PushKind | null = to === 'awaiting-review' ? 'awaiting-review'
    : to === 'failed' ? 'failed'
    : to === 'integrated' ? 'merge-ready'
    : e.kind === 'attempt-stalled' ? 'stalled'
    : e.kind === 'worker-needs-input' ? 'worker-question'
    : null;
  if (kind === null) return null;
  return { kind, projectId: e.projectId, ...(taskId !== undefined ? { taskId } : {}) };
}
