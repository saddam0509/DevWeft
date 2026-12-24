// OpenRouter sign-in with OAuth PKCE (free-model-router 6.3; ADR-045, ADR-018).
// start() makes a fresh S256 verifier and a one-time state; complete() checks
// the state (single use, 10 minutes, like OpenRouter's code), exchanges the code
// and hands the key to the caller to store in the vault. The key is never
// logged or returned. fetch, clock and randomness are injected.
import { createHash, randomBytes as nodeRandomBytes } from 'node:crypto';

export const OPENROUTER_AUTH_URL = 'https://openrouter.ai/auth';
export const OPENROUTER_KEY_EXCHANGE_URL = 'https://openrouter.ai/api/v1/auth/keys';
/** OpenRouter codes expire 10 minutes after issue; a pending sign-in lives as long. */
export const OAUTH_PENDING_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING = 8;

export interface OAuthDeps {
  fetch: typeof globalThis.fetch;
  now: () => number;
  randomBytes?: (n: number) => Buffer;
  /** Store the key (human action: the user signed in) and connect the source. */
  saveKey: (key: string) => void;
}

export type OAuthResult = { ok: true } | { ok: false; reason: string };

export interface OpenRouterOAuth {
  start(callbackUrl: string): { authUrl: string };
  complete(state: string, code: string): Promise<OAuthResult>;
}

const b64url = (buf: Buffer): string => buf.toString('base64url');

export function codeChallenge(verifier: string): string {
  return b64url(createHash('sha256').update(verifier).digest());
}

export function createOpenRouterOAuth(deps: OAuthDeps): OpenRouterOAuth {
  const random = deps.randomBytes ?? nodeRandomBytes;
  const pending = new Map<string, { verifier: string; createdAt: number }>();

  function prune(): void {
    const t = deps.now();
    for (const [state, p] of pending) if (t - p.createdAt > OAUTH_PENDING_TTL_MS) pending.delete(state);
    // Oldest first (Map keeps insertion order).
    while (pending.size >= MAX_PENDING) pending.delete(pending.keys().next().value as string);
  }

  return {
    start(callbackUrl) {
      const url = new URL(callbackUrl);
      if (url.protocol !== 'http:' || url.hostname !== 'localhost') throw new Error('OAuth callback must be http://localhost');
      prune();
      const verifier = b64url(random(32));
      const state = b64url(random(32));
      pending.set(state, { verifier, createdAt: deps.now() });
      const auth = new URL(OPENROUTER_AUTH_URL);
      auth.searchParams.set('callback_url', callbackUrl);
      auth.searchParams.set('code_challenge', codeChallenge(verifier));
      auth.searchParams.set('code_challenge_method', 'S256');
      auth.searchParams.set('key_label', 'DevWeft free router');
      auth.searchParams.set('state', state);
      return { authUrl: auth.toString() };
    },

    async complete(state, code) {
      const p = pending.get(state);
      pending.delete(state); // single use, also on failure
      if (p === undefined) return { ok: false, reason: 'This sign-in link is unknown or was already used. Start again from Free router.' };
      if (deps.now() - p.createdAt > OAUTH_PENDING_TTL_MS) return { ok: false, reason: 'This sign-in took longer than 10 minutes. Start again from Free router.' };
      if (!/^[A-Za-z0-9._~-]{1,512}$/.test(code)) return { ok: false, reason: 'OpenRouter sent back an unexpected code. Start again.' };
      let res: Response;
      try {
        res = await deps.fetch(OPENROUTER_KEY_EXCHANGE_URL, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code, code_verifier: p.verifier, code_challenge_method: 'S256' }),
          signal: AbortSignal.timeout(15_000),
        });
      } catch {
        return { ok: false, reason: 'Could not reach OpenRouter to finish sign-in. Check your connection and try again.' };
      }
      if (!res.ok) return { ok: false, reason: `OpenRouter refused the sign-in (HTTP ${res.status}). Start again.` };
      let key: unknown;
      try {
        key = ((await res.json()) as { key?: unknown }).key;
      } catch {
        key = undefined;
      }
      if (typeof key !== 'string' || key.length < 8 || key.length > 512 || /\s/.test(key)) return { ok: false, reason: 'OpenRouter did not return a usable key. Start again.' };
      try {
        deps.saveKey(key);
      } catch {
        return { ok: false, reason: 'Signed in, but DevWeft could not save the key in your vault. Unlock the vault in Settings and sign in again.' };
      }
      return { ok: true };
    },
  };
}
