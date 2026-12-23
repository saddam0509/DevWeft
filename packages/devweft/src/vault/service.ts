// Vault service (ADR-041 decision 2; ADR-017/018): the controller-side
// logic behind the vault routes. Metadata lives in the store (migration
// 14); secret values live only in the SecretStore backend and are never
// returned, logged or echoed. Verification goes through the injected
// `testConnection` seam — until M9-03 the stub records unknown, never a
// false failure. Node built-ins only; no network calls.
import { randomBytes } from 'node:crypto';
import type { Store } from '../store/index.ts';
import type { StoredVaultKey } from '../store/index.ts';
import { decryptWithPassphrase, encryptWithPassphrase, fingerprintOf } from './crypto.ts';
import { VaultError } from './types.ts';
import type {
  ConnectionTestResult,
  SecretStore,
  TestConnection,
  VaultKey,
  VaultStatus,
} from './types.ts';

export interface VaultServiceOptions {
  store: Store;
  secrets: SecretStore;
  /** Injected connection test; default stub records unknown (M9-03 seam). */
  testConnection?: TestConnection | undefined;
  /** Injectable clock (epoch ms); default `Date.now`. */
  now?: (() => number) | undefined;
  /**
   * WFN-10 (ADR-041 decision 2 fallback): build the passphrase-encrypted
   * file store when no OS keychain answers, so the owner can unlock it from
   * the UI instead of restarting serve with DEVWEFT_VAULT_PASSPHRASE. The
   * passphrase lives only in controller memory.
   */
  unlock?: ((passphrase: string) => SecretStore) | undefined;
}

/** Input for `addKey`. */
export interface AddVaultKeyInput {
  provider: string;
  label: string;
  account?: string | undefined;
  secret: string;
  expiresAt?: number | undefined;
}

/** Input for `applyCommand`. */
export interface VaultKeyCommandInput {
  command: 'verify' | 'rotate' | 'set-reminder';
  secret?: string | undefined;
  remindAt?: number | undefined;
}

/** Outcome of `verify`/`rotate`: the key plus the connection-test result. */
export interface VaultCommandOutcome {
  key: VaultKey;
  result?: ConnectionTestResult | undefined;
}

/** The default connection-test stub (M9-03 seam): unknown, never failure. */
export const stubTestConnection: TestConnection = (_provider: string) => ({
  ok: null,
  latencyMs: null,
  detail: 'connection test not available yet',
  checkedAt: new Date().toISOString(),
});

function toIso(ms: number | null): string | null {
  return ms === null ? null : new Date(ms).toISOString();
}

function serializeKey(row: StoredVaultKey): VaultKey {
  return {
    id: row.id,
    provider: row.provider,
    label: row.label,
    account: row.account,
    fingerprint: row.fingerprint,
    createdAt: new Date(row.createdAt).toISOString(),
    lastUsedAt: toIso(row.lastUsedAt),
    lastVerifiedAt: toIso(row.lastVerifiedAt),
    lastVerifiedOk: row.lastVerifiedOk,
    expiresAt: toIso(row.expiresAt),
    remindAt: toIso(row.remindAt),
    usedBy: [...row.usedBy],
  };
}

export function serializeVaultKey(row: StoredVaultKey): VaultKey {
  return serializeKey(row);
}

function requireText(value: string, field: string): string {
  const trimmed = value.trim();
  if (trimmed === '') throw new VaultError(`${field} is required`);
  return trimmed;
}

function requireSecret(value: string | undefined): string {
  if (value === undefined || value.trim() === '') {
    throw new VaultError('secret is required');
  }
  return value;
}

function newKeyId(): string {
  return `key-${randomBytes(9).toString('base64url')}`;
}

interface ExportBundleEntry {
  key: VaultKey;
  secret: string;
}

/** Create the vault service over an open store + secret backend. */
export function createVaultService(options: VaultServiceOptions): {
  status(): VaultStatus;
  listKeys(): VaultKey[];
  addKey(input: AddVaultKeyInput): VaultKey;
  applyCommand(id: string, input: VaultKeyCommandInput): Promise<VaultCommandOutcome>;
  removeKey(id: string): boolean;
  /** Exact stored secrets, for the leak guard (controller-side only). */
  vaultSecrets(): string[];
  /** Secret by key id (controller-side only; never leaves the process). */
  getSecret(keyId: string): string | null;
  exportBundle(passphrase: string): string;
  importBundle(file: string, passphrase: string): { imported: number; skipped: number };
  /** WFN-10: unlock the encrypted-file fallback with the owner's passphrase. */
  unlock(passphrase: string): VaultStatus;
} {
  const { store } = options;
  let secrets = options.secrets;
  const now = options.now ?? Date.now;
  const testConnection = options.testConnection ?? stubTestConnection;

  const requireRow = (id: string): StoredVaultKey => {
    const row = store.getVaultKey(id);
    if (row === null) throw new VaultError(`unknown vault key "${id}"`, 'not-found');
    return row;
  };

  return {
    status(): VaultStatus {
      return { backend: secrets.kind, detail: secrets.detail(), locked: secrets.locked() };
    },

    unlock(passphrase: string): VaultStatus {
      // An OS keychain is never replaced by the weaker file fallback.
      if (secrets.kind !== 'unavailable' && secrets.kind !== 'encrypted-file') {
        throw new VaultError(`the vault uses the OS keychain (${secrets.kind}); nothing to unlock`, 'bad-request');
      }
      if (!secrets.locked()) return this.status();
      if (options.unlock === undefined) throw new VaultError('vault unlock is not wired on this controller', 'unavailable');
      if (typeof passphrase !== 'string' || passphrase.length < 8) {
        throw new VaultError('the vault passphrase must be at least 8 characters', 'bad-request');
      }
      const candidate = options.unlock(passphrase);
      // Wrong passphrase for an existing fallback file: refuse, stay locked.
      for (const row of store.listVaultKeys()) candidate.get(row.id);
      secrets = candidate;
      return this.status();
    },

    listKeys(): VaultKey[] {
      return store.listVaultKeys().map(serializeKey);
    },

    addKey(input: AddVaultKeyInput): VaultKey {
      const provider = requireText(input.provider, 'provider');
      const label = requireText(input.label, 'label');
      const secret = requireSecret(input.secret);
      const id = newKeyId();
      // Backend first: if the store refuses, no metadata row is created.
      secrets.put(id, secret);
      try {
        const row = store.insertVaultKey({
          id,
          provider,
          label,
          account: input.account ?? null,
          fingerprint: fingerprintOf(secret),
          expiresAt: input.expiresAt ?? null,
        });
        return serializeKey(row);
      } catch (err) {
        // Roll the backend entry back so metadata and backend agree.
        try { secrets.remove(id); } catch { /* best effort */ }
        throw err;
      }
    },

    async applyCommand(id: string, input: VaultKeyCommandInput): Promise<VaultCommandOutcome> {
      const row = requireRow(id);
      if (input.command === 'rotate') {
        const secret = requireSecret(input.secret);
        secrets.put(id, secret);
        const updated = store.updateVaultKey(id, {
          fingerprint: fingerprintOf(secret),
          lastVerifiedAt: row.lastVerifiedAt,
          lastVerifiedOk: row.lastVerifiedOk,
        });
        return { key: serializeKey(updated) };
      }
      if (input.command === 'set-reminder') {
        if (input.remindAt === undefined || !Number.isFinite(input.remindAt)) {
          throw new VaultError('remindAt (epoch-ms) is required for set-reminder');
        }
        const updated = store.updateVaultKey(id, { remindAt: input.remindAt });
        return { key: serializeKey(updated) };
      }
      if (input.command === 'verify') {
        const secret = secrets.get(id);
        if (secret === null) {
          throw new VaultError(`vault key "${id}" has no stored secret (backend mismatch); re-add the key`, 'unavailable');
        }
        const raw = await testConnection(row.provider, secret);
        const result: ConnectionTestResult = {
          ok: raw.ok,
          latencyMs: raw.latencyMs ?? null,
          detail: raw.detail,
          checkedAt: raw.checkedAt ?? new Date(now()).toISOString(),
        };
        const at = now();
        const updated = store.updateVaultKey(id, {
          lastVerifiedAt: at,
          // Unknown (null) stays unknown — never recorded as failure.
          lastVerifiedOk: result.ok,
          lastUsedAt: at,
        });
        return { key: serializeKey(updated), result };
      }
      throw new VaultError(`unknown vault command "${String(input.command)}"`);
    },

    removeKey(id: string): boolean {
      const existed = store.getVaultKey(id) !== null;
      if (!existed) return false;
      store.deleteVaultKey(id);
      secrets.remove(id);
      return true;
    },

    vaultSecrets(): string[] {
      const out: string[] = [];
      for (const row of store.listVaultKeys()) {
        const secret = secrets.get(row.id);
        if (secret !== null && secret.trim() !== '') out.push(secret);
      }
      return out;
    },

    /**
     * Controller-side secret lookup by key id for the provider-test path
     * (R-U02b, ADR-041 decision 5): resolved in-memory only, never
     * serialized, logged or returned over the wire. `null` when absent.
     */
    getSecret(keyId: string): string | null {
      if (store.getVaultKey(keyId) === null) return null;
      const secret = secrets.get(keyId);
      return secret !== null && secret.trim() !== '' ? secret : null;
    },

    exportBundle(passphrase: string): string {
      if (passphrase.trim() === '') throw new VaultError('passphrase is required');
      const entries: ExportBundleEntry[] = [];
      for (const row of store.listVaultKeys()) {
        const secret = secrets.get(row.id);
        if (secret === null) continue;
        entries.push({ key: serializeKey(row), secret });
      }
      const plaintext = JSON.stringify({ version: 1, entries });
      return encryptWithPassphrase(plaintext, passphrase).toString('base64');
    },

    importBundle(file: string, passphrase: string): { imported: number; skipped: number } {
      if (passphrase.trim() === '') throw new VaultError('passphrase is required');
      let plaintext: string;
      try {
        plaintext = decryptWithPassphrase(Buffer.from(file, 'base64'), passphrase);
      } catch {
        throw new VaultError('import failed: wrong passphrase or corrupt bundle', 'bad-request');
      }
      let parsed: { version?: unknown; entries?: unknown };
      try {
        parsed = JSON.parse(plaintext) as { version?: unknown; entries?: unknown };
      } catch {
        throw new VaultError('import failed: malformed bundle', 'bad-request');
      }
      if (!Array.isArray(parsed.entries)) {
        throw new VaultError('import failed: malformed bundle', 'bad-request');
      }
      let imported = 0;
      let skipped = 0;
      for (const raw of parsed.entries as ExportBundleEntry[]) {
        const key = raw?.key;
        const secret = typeof raw?.secret === 'string' ? raw.secret : '';
        if (!key || typeof key.id !== 'string' || key.id.trim() === '' || secret.trim() === '') {
          skipped += 1;
          continue;
        }
        if (store.getVaultKey(key.id) !== null) {
          skipped += 1;
          continue;
        }
        const provider = typeof key.provider === 'string' && key.provider.trim() !== '' ? key.provider : 'unknown';
        const label = typeof key.label === 'string' && key.label.trim() !== '' ? key.label : key.id;
        const expiresAt = typeof key.expiresAt === 'string' ? Date.parse(key.expiresAt) : NaN;
        secrets.put(key.id, secret);
        try {
          store.insertVaultKey({
            id: key.id,
            provider,
            label,
            account: typeof key.account === 'string' ? key.account : null,
            fingerprint: fingerprintOf(secret),
            expiresAt: Number.isFinite(expiresAt) ? expiresAt : null,
          });
          imported += 1;
        } catch {
          try { secrets.remove(key.id); } catch { /* best effort */ }
          skipped += 1;
        }
      }
      return { imported, skipped };
    },
  };
}

export type VaultService = ReturnType<typeof createVaultService>;
