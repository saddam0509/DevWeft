// Phone control (phone-control, ADR-046): passkey registration and
// re-confirm, and the Web Push opt-in, for a remote session.
import { getJsonShared, postJson, type sendJson } from './api.ts';

export function toBase64url(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let text = '';
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64url(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export interface PhoneEnv {
  secure: boolean;
  passkeyApi: boolean;
  pushApi: boolean;
  ios: boolean;
  standalone: boolean;
}

export function phoneEnv(): PhoneEnv {
  return {
    secure: window.isSecureContext,
    passkeyApi: 'PublicKeyCredential' in window,
    pushApi: 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    // iPadOS reports itself as a Mac, with touch.
    ios: /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1),
    standalone: window.matchMedia('(display-mode: standalone)').matches,
  };
}

const INSECURE = 'This needs a secure (https) address.';

/** Null = supported; otherwise the reason to show. */
export function passkeyProblem(env: PhoneEnv): string | null {
  if (!env.secure) return INSECURE;
  return env.passkeyApi ? null : 'This browser does not support passkeys.';
}

export function pushProblem(env: PhoneEnv): string | null {
  if (!env.secure) return INSECURE;
  // iOS offers push to the home-screen app only.
  if (env.ios && !env.standalone) return 'Add DevWeft to your home screen first, then turn on notifications.';
  return env.pushApi ? null : 'This browser does not support notifications.';
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await postJson(path, body);
  if (!r.ok) throw new Error(r.serverMessage ?? r.failure.message);
  return r.value as T;
}

export interface RemoteMe {
  remote: boolean;
  scopes: string[];
  passkey: boolean;
  push: boolean;
}

export async function getRemoteMe(): Promise<RemoteMe | null> {
  const r = await getJsonShared('/v1/remote/me');
  return r.ok ? (r.value as RemoteMe) : null;
}

export async function registerPasskey(): Promise<void> {
  const o = await post<{ challenge: string; rpId: string; rpName: string; user: { id: string; name: string } }>('/v1/remote/passkey/options', {});
  const credential = await navigator.credentials.create({
    publicKey: {
      timeout: 300_000,
      rp: { id: o.rpId, name: o.rpName },
      user: { id: fromBase64url(o.user.id), name: o.user.name, displayName: o.user.name },
      challenge: fromBase64url(o.challenge),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      attestation: 'none',
    },
  }) as PublicKeyCredential | null;
  if (!credential) throw new Error('No passkey was created.');
  const response = credential.response as AuthenticatorAttestationResponse;
  await post('/v1/remote/passkey/register', {
    attestationObject: toBase64url(response.attestationObject),
    clientDataJSON: toBase64url(response.clientDataJSON),
  });
}

export type ReconfirmRoute = 'merge-integration' | 'approve-merge' | 'project-remove' | 'auto-integrate-enable' | 'undo-integration';

/** Ask for the passkey and return the server's assertion id. */
export async function reconfirm(route: ReconfirmRoute): Promise<string> {
  const c = await post<{ challenge: string; rpId: string; credentialIds: string[] }>('/v1/remote/passkey/challenge', { route });
  if (c.credentialIds.length === 0) throw new Error('No passkey yet. Register one in Settings.');
  const credential = await navigator.credentials.get({
    publicKey: {
      timeout: 300_000,
      challenge: fromBase64url(c.challenge),
      rpId: c.rpId,
      allowCredentials: c.credentialIds.map((id) => ({ type: 'public-key' as const, id: fromBase64url(id) })),
      userVerification: 'required',
    },
  }) as PublicKeyCredential | null;
  if (!credential) throw new Error('No passkey was used.');
  const response = credential.response as AuthenticatorAssertionResponse;
  const { assertionId } = await post<{ assertionId: string }>('/v1/remote/passkey/assert', {
    credentialId: toBase64url(credential.rawId),
    authenticatorData: toBase64url(response.authenticatorData),
    clientDataJSON: toBase64url(response.clientDataJSON),
    signature: toBase64url(response.signature),
  });
  return assertionId;
}

type SendResult = Awaited<ReturnType<typeof sendJson>>;

/** Run a gated call; on 403 reconfirm-required, confirm with the passkey and retry once. */
export async function withReconfirm(route: ReconfirmRoute, call: (headers?: Record<string, string>) => Promise<SendResult>): Promise<SendResult> {
  const first = await call();
  if (first.ok || first.status !== 403 || first.code !== 'reconfirm-required') return first;
  let assertionId: string;
  try {
    assertionId = await reconfirm(route);
  } catch (error) {
    // NotAllowedError = the person cancelled or the prompt timed out.
    const why = error instanceof Error && error.name !== 'NotAllowedError' ? error.message : 'Passkey check cancelled.';
    const message = `Nothing changed. ${why}`;
    return { ...first, serverMessage: message, failure: { kind: 'error', message, retryable: false } };
  }
  return call({ 'X-DevWeft-Reconfirm': assertionId });
}

async function registration(): Promise<ServiceWorkerRegistration> {
  // `ready` never settles when no worker registered.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The app is not ready yet. Reload and try again.')), 10_000); });
  try {
    return await Promise.race([navigator.serviceWorker.ready, late]);
  } finally {
    clearTimeout(timer);
  }
}

export async function pushSubscribed(): Promise<boolean> {
  const current = await navigator.serviceWorker.getRegistration();
  return (await current?.pushManager.getSubscription()) != null;
}

export async function enablePush(): Promise<void> {
  // First await: the permission prompt needs the tap that started this.
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked. Allow them in the browser settings.');
  const key = await getJsonShared('/v1/remote/push/key');
  if (!key.ok) throw new Error(key.failure.message);
  const subscription = await (await registration()).pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: fromBase64url((key.value as { publicKey: string }).publicKey),
  });
  const { endpoint, keys } = subscription.toJSON();
  try {
    await post('/v1/remote/push/subscribe', { endpoint, keys: { p256dh: keys?.p256dh, auth: keys?.auth } });
  } catch (error) {
    // The server does not know it: do not show notifications as on.
    await subscription.unsubscribe();
    throw error;
  }
}

export async function disablePush(): Promise<void> {
  const subscription = await (await registration()).pushManager.getSubscription();
  if (!subscription) return;
  await post('/v1/remote/push/unsubscribe', { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}
