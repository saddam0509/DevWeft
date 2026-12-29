// Provider accounts (ADR-021, ADR-015 as amended by ADR-038; DW-006,
// DW-011): identity reference and sign-in state only — never credentials,
// tokens or keys. Pause state lives solely in `limit_pauses` through the
// Store port. DevWeft records state reported by the runner's native
// sign-in and by official stores/documented endpoints; it never signs in,
// never probes a provider, and never holds credential material. Other
// modules import only `index.ts`; Node built-ins only; no network calls.
import type { Store, StoredAccount } from '../store/index.ts';
import type { Principal } from '../api/index.ts';

/** Error for account validation, unknown accounts and principal refusals. */
export class AccountsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountsError';
  }
}

/** Account identity + sign-in state + current pause (from `limit_pauses`). */
export interface AccountStatus {
  id: string;
  provider: string;
  signedIn: boolean;
  signedInAt: number | null;
  /** Epoch-ms pause end from `limit_pauses`, or `null` when not paused. */
  pausedUntil: number | null;
  /** Source recorded with the pause, or `null` when not paused. */
  resetSource: string | null;
}

/** The eligibility join shape (`provider-eligibility` Account). */
export interface AccountState {
  id: string;
  signedIn: boolean;
  pausedUntil?: number;
}

function requireText(value: string, field: string): string {
  const trimmed = value.trim();
  if (trimmed === '') throw new AccountsError(`${field} is required`);
  return trimmed;
}

function statusOf(store: Store, row: StoredAccount): AccountStatus {
  const pause = store.getLimitPause(row.id);
  return {
    id: row.id,
    provider: row.provider,
    signedIn: row.signedIn,
    signedInAt: row.signedInAt,
    pausedUntil: pause ? pause.pausedUntil : null,
    resetSource: pause ? pause.resetSource : null,
  };
}

function requireAccount(store: Store, id: string): StoredAccount {
  const row = store.getAccount(id);
  if (row === null) throw new AccountsError(`unknown account "${id}"`);
  return row;
}

/**
 * Add an account by identity reference (id + provider), signed out.
 * Refuses duplicates: use the store's `upsertAccount` for imports.
 */
export function addAccount(store: Store, input: { id: string; provider: string }): AccountStatus {
  const id = requireText(input.id, 'account id');
  const provider = requireText(input.provider, 'provider');
  if (store.getAccount(id) !== null) throw new AccountsError(`account "${id}" already exists`);
  store.upsertAccount({ id, provider });
  return statusOf(store, requireAccount(store, id));
}

/** Record the runner's native sign-in. DevWeft never performs it. */
export function recordSignIn(store: Store, id: string, at: number): AccountStatus {
  requireAccount(store, id);
  if (!Number.isFinite(at)) throw new AccountsError('sign-in time must be a finite epoch-ms number');
  store.setSignedIn(id, true, at);
  return statusOf(store, requireAccount(store, id));
}

/** Record a sign-out reported by the runner. */
export function recordSignOut(store: Store, id: string): AccountStatus {
  requireAccount(store, id);
  store.setSignedIn(id, false);
  return statusOf(store, requireAccount(store, id));
}

/**
 * Record a limit pause sourced from an official store or documented
 * endpoint. `resetSource` states where it came from; DevWeft makes no
 * probing model calls to discover limits (ADR-021).
 */
export function recordLimitPause(store: Store, id: string, pausedUntil: number, resetSource: string): AccountStatus {
  const row = requireAccount(store, id);
  const source = requireText(resetSource, 'reset source');
  if (!Number.isFinite(pausedUntil)) throw new AccountsError('pausedUntil must be a finite epoch-ms number');
  store.setLimitPause({ accountId: row.id, pausedUntil, resetSource: source });
  return statusOf(store, row);
}

/** Clear the account's stored pause; `true` when one existed. */
export function clearLimitPause(store: Store, id: string): boolean {
  requireAccount(store, id);
  return store.clearLimitPause(id);
}

/** Full status for one account; throws `AccountsError` when unknown. */
export function accountStatus(store: Store, id: string): AccountStatus {
  return statusOf(store, requireAccount(store, id));
}

/**
 * Eligibility join: `{ id, signedIn, pausedUntil? }` with `pausedUntil`
 * read only from `limit_pauses`, or `null` when no account exists (an
 * absent account produces no account reason, per `provider-eligibility`).
 */
export function accountStateFor(store: Store, id: string): AccountState | null {
  const row = store.getAccount(id);
  if (row === null) return null;
  const pause = store.getLimitPause(row.id);
  return {
    id: row.id,
    signedIn: row.signedIn,
    ...(pause ? { pausedUntil: pause.pausedUntil } : {}),
  };
}

/**
 * Human-principal gate for account mutations (ADR-018 admission
 * `Principal`): a local human (`cli`/`ui`) carrying `local` scope.
 * Remote principals never receive `local` at admission; the explicit
 * kind check is defence in depth. Policy changes (spend, consent,
 * lists, approvals) are human-only at this same boundary (ADR-021).
 */
/** ADR-046: a person at this computer, or a paired phone holding the `operate` scope. */
export function requireOperator(principal: Principal | undefined): void {
  if (principal !== undefined && principal.kind === 'remote' && principal.scopes.includes('operate')) return;
  requireHumanPrincipal(principal);
}

export function requireHumanPrincipal(principal: Principal | undefined): void {
  if (principal === undefined) {
    throw new AccountsError('a human principal is required');
  }
  if (principal.kind === 'remote' || !principal.scopes.includes('local')) {
    throw new AccountsError(`principal "${principal.id}" (${principal.kind}) may not change account or policy state; a human at the local CLI/TUI/UI is required`);
  }
}
