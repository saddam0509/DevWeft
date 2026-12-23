// Vault page model (M10-05, DW-006; ADR-041 decision 2, ADR-018/033):
// wire types, request-body builders, response parsers and copy for
// `GET /v1/vault/status` + `/v1/vault/keys` and the mutations. Pure —
// no fetch, and no helper retains a secret: builders return the body
// once, parsers keep metadata only (fingerprint = last 4 chars).

export type VaultBackendKind =
  | 'secret-service'
  | 'keychain'
  | 'dpapi'
  | 'encrypted-file'
  | 'unavailable';

export interface VaultStatusView {
  backend: VaultBackendKind;
  detail: string;
  locked: boolean;
}

export interface VaultKeyView {
  id: string;
  provider: string;
  label: string;
  account: string | null;
  /** Last 4 characters of the secret only, e.g. `…a9F2`. */
  fingerprint: string;
  createdAt: string;
  lastUsedAt: string | null;
  lastVerifiedAt: string | null;
  lastVerifiedOk: boolean | null;
  expiresAt: string | null;
  remindAt: string | null;
  usedBy: string[];
}

export interface ConnectionTestResultView {
  ok: boolean | null;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

const BACKEND_KINDS: ReadonlySet<string> = new Set([
  'secret-service', 'keychain', 'dpapi', 'encrypted-file', 'unavailable',
]);

/** Parse `GET /v1/vault/status`; anything malformed is `unavailable`. */
export function parseVaultStatus(value: unknown): VaultStatusView {
  const v = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const backend = typeof v.backend === 'string' && BACKEND_KINDS.has(v.backend)
    ? (v.backend as VaultBackendKind)
    : 'unavailable';
  return {
    backend,
    detail: typeof v.detail === 'string' && v.detail !== '' ? v.detail : 'vault status unavailable',
    locked: v.locked === true,
  };
}

function asKey(value: unknown): VaultKeyView | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || v.id === '') return null;
  if (typeof v.provider !== 'string' || typeof v.label !== 'string') return null;
  const str = (x: unknown): string | null => (typeof x === 'string' ? x : null);
  return {
    id: v.id,
    provider: v.provider,
    label: v.label,
    account: str(v.account),
    fingerprint: typeof v.fingerprint === 'string' ? v.fingerprint : '—',
    createdAt: typeof v.createdAt === 'string' ? v.createdAt : '',
    lastUsedAt: str(v.lastUsedAt),
    lastVerifiedAt: str(v.lastVerifiedAt),
    lastVerifiedOk: v.lastVerifiedOk === true || v.lastVerifiedOk === false ? v.lastVerifiedOk : null,
    expiresAt: str(v.expiresAt),
    remindAt: str(v.remindAt),
    usedBy: Array.isArray(v.usedBy) ? v.usedBy.filter((x): x is string => typeof x === 'string') : [],
  };
}

/** Parse `GET /v1/vault/keys`; malformed entries are dropped, never guessed. */
export function parseVaultKeys(value: unknown): VaultKeyView[] {
  const v = (typeof value === 'object' && value !== null ? value : {}) as { keys?: unknown };
  if (!Array.isArray(v.keys)) return [];
  const out: VaultKeyView[] = [];
  for (const raw of v.keys) {
    const key = asKey(raw);
    if (key) out.push(key);
  }
  return out;
}

/** Parse one `ConnectionTestResult` (the verify outcome), tolerantly. */
export function parseConnectionTest(value: unknown): ConnectionTestResultView | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  return {
    ok: v.ok === true || v.ok === false ? v.ok : null,
    latencyMs: typeof v.latencyMs === 'number' && Number.isFinite(v.latencyMs) ? v.latencyMs : null,
    detail: typeof v.detail === 'string' ? v.detail : '',
    checkedAt: typeof v.checkedAt === 'string' ? v.checkedAt : '',
  };
}

export interface AddKeyForm {
  provider: string;
  label: string;
  account: string;
  secret: string;
  expiresAtIso: string;
}

/** Body for `POST /v1/vault/keys`; blank optionals are omitted, never sent empty. */
export function addKeyBody(form: AddKeyForm): Record<string, string> {
  const body: Record<string, string> = {
    provider: form.provider.trim(),
    label: form.label.trim(),
    secret: form.secret,
  };
  if (form.account.trim() !== '') body.account = form.account.trim();
  if (form.expiresAtIso.trim() !== '') body.expiresAt = form.expiresAtIso.trim();
  return body;
}

/** Body for a verify command — exactly `{command:'verify'}`, no secret. */
export const verifyKeyBody: { command: 'verify' } = { command: 'verify' };

/** Body for `POST /v1/vault/export`. */
export function exportBody(passphrase: string): { passphrase: string } {
  return { passphrase };
}

/** Body for `POST /v1/vault/import`. */
export function importBody(file: string, passphrase: string): { file: string; passphrase: string } {
  return { file, passphrase };
}

/** Plain-language backend names (the kind is never shown raw alone). */
export function backendLabel(backend: VaultBackendKind): string {
  switch (backend) {
    case 'secret-service': return 'Secret Service (OS keychain)';
    case 'keychain': return 'macOS Keychain';
    case 'dpapi': return 'Windows DPAPI';
    case 'encrypted-file': return 'Encrypted file';
    default: return 'Unavailable';
  }
}

/** Guidance shown while the encrypted-file fallback is locked. */
export function lockedCopy(): string {
  return 'Locked — set DEVWEFT_VAULT_PASSPHRASE where `devweft serve` runs to unlock the encrypted-file vault.';
}

/** Contextual empty-state copy for a vault with no keys yet. */
export function vaultEmptyCopy(): { message: string; hint: string } {
  return {
    message: 'No keys in the vault yet',
    hint: 'Use Add a key to store a provider key; it is kept in the vault and never shown again.',
  };
}
