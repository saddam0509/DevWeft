// Key vault port types (ADR-041 decision 2; ADR-017/018/021; DW-006):
// OS-backed secret storage. Secrets travel only on stdin to backend tools
// (never argv, never another process's environment, never logged) and are
// never returned by the API after being saved. Other modules import only
// `index.ts`; this file holds the shared shapes. Node built-ins only.

/** The detected vault backend (UX-API-CONTRACTS vault status shape). */
export type VaultBackendKind =
  | 'secret-service'
  | 'keychain'
  | 'dpapi'
  | 'encrypted-file'
  | 'unavailable';

/** `GET /v1/vault/status` body (UX-API-CONTRACTS). */
export interface VaultStatus {
  backend: VaultBackendKind;
  detail: string;
  locked: boolean;
}

/**
 * An injected command run for a backend tool: absolute binary path, argv
 * array (no shell), and the secret-bearing stdin payload. Returns the
 * process outcome. The default runner is `spawnSync` with `input`.
 */
export type VaultCommandRunner = (
  file: string,
  args: readonly string[],
  input?: string | undefined,
  env?: Readonly<Record<string, string | undefined>> | undefined,
) => { status: number; stdout: string; stderr: string };

/**
 * The secret-storage port (ADR-041 decision 2). Implementations store one
 * secret per key id and never log or echo values. `put`/`get`/`remove` are
 * synchronous (the OS tools are one-shot processes); a backend that cannot
 * operate throws `VaultError` and stores nothing.
 */
export interface SecretStore {
  kind: VaultBackendKind;
  /** Human-readable detection detail (never contains a secret). */
  detail(): string;
  /** True only for an encrypted-file fallback without a usable passphrase. */
  locked(): boolean;
  /** Store (or replace) the secret for `id`. */
  put(id: string, secret: string): void;
  /** The secret for `id`, or `null` when absent. */
  get(id: string): string | null;
  /** Remove the secret for `id`; a no-op when absent. */
  remove(id: string): void;
}

/** Inputs for `detectVaultBackend`. Every field is injectable for tests. */
export interface DetectVaultOptions {
  /** Node platform string; default `process.platform`. */
  platform?: string | undefined;
  /** Environment map for PATH lookup; default `process.env`. */
  env?: Readonly<Record<string, string | undefined>> | undefined;
  /** Injected command runner (tests); default spawns the real tools. */
  runner?: VaultCommandRunner | undefined;
  /** Absolute `secret-tool` path override (Linux detection seam). */
  secretToolPath?: string | undefined;
  /** Absolute `security` path override; default `/usr/bin/security`. */
  securityPath?: string | undefined;
  /** Absolute `powershell.exe` path override; default System32 path. */
  powershellPath?: string | undefined;
  /** Directory holding DPAPI per-key files and the fallback file. */
  dataDir?: string | undefined;
  /** Encrypted-file fallback passphrase (from the serve environment). */
  passphrase?: string | undefined;
}

/** The wire shape of one vault key (UX-API-CONTRACTS `VaultKey`). */
export interface VaultKey {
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

/** One connection-test outcome (UX-API-CONTRACTS `ConnectionTestResult`). */
export interface ConnectionTestResult {
  ok: boolean | null;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

/**
 * The injected provider connection test (M9-03 seam). Until a live test
 * exists the default stub returns `{ ok: null, detail: 'connection test
 * not available yet' }` and makes no network call.
 */
export type TestConnection = (
  provider: string,
  secret: string,
) => ConnectionTestResult | Promise<ConnectionTestResult>;

/** Vault service failures. Messages never contain a secret value. */
export class VaultError extends Error {
  readonly code: 'bad-request' | 'not-found' | 'unavailable' | 'internal';
  constructor(message: string, code: VaultError['code'] = 'bad-request') {
    super(message);
    this.name = 'VaultError';
    this.code = code;
  }
}
