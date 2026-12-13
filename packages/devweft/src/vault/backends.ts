// SecretStore backends (ADR-041 decision 2; DW-006): Linux `secret-tool`,
// macOS `/usr/bin/security`, Windows DPAPI via `powershell.exe`, and the
// AES-256-GCM encrypted-file fallback. Every backend tool runs at an
// absolute path with an argv array (no shell) and receives the secret only
// on stdin — never argv, never another process's environment, never
// logged. Errors name the operation, never the secret.
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Platform } from '../platform/index.ts';
import { decryptWithPassphrase, encryptWithPassphrase } from './crypto.ts';
import { VaultError } from './types.ts';
import type { SecretStore, VaultCommandRunner } from './types.ts';

/** The libsecret service attribute every Linux entry carries. */
export const VAULT_SERVICE = 'devweft';

const FALLBACK_DETAIL =
  'encrypted-file fallback: secrets are stored AES-256-GCM encrypted with a key derived from your passphrase (weaker than the OS keychain; losing the passphrase loses these keys)';

/** Default runner: spawn the tool with `input` on stdin; no shell. */
export const defaultVaultRunner: VaultCommandRunner = (file, args, input, env) => {
  const res = spawnSync(file, [...args], { input: input ?? '', encoding: 'utf8', env: env ?? process.env });
  if (res.error) throw res.error;
  return { status: res.status ?? 1, stdout: res.stdout ?? '', stderr: res.stderr ?? '' };
};

/** Whether `file` (an absolute path) exists and is executable-ish. */
export function pathExecutable(file: string): boolean {
  try {
    return existsSync(file);
  } catch {
    return false;
  }
}

/**
 * Resolve `secret-tool` to an absolute path: the injected override, then
 * `/usr/bin/secret-tool`, then a PATH scan. Returns `null` when absent —
 * detection then falls through to the encrypted-file fallback.
 */
export function resolveSecretTool(
  env: Readonly<Record<string, string | undefined>>,
  override?: string | undefined,
): string | null {
  if (override !== undefined && override !== '') return override;
  if (pathExecutable('/usr/bin/secret-tool')) return '/usr/bin/secret-tool';
  const pathVar = env.PATH ?? '';
  for (const dir of pathVar.split(':')) {
    if (dir === '') continue;
    const candidate = join(dir, 'secret-tool');
    if (pathExecutable(candidate)) return candidate;
  }
  return null;
}

/**
 * Does the Secret Service answer? `secret-tool lookup` for a certainly
 * absent key exits 1 with "no such secret" when the service is reachable;
 * a missing service/session bus exits non-zero differently or errors.
 * Any status-1 answer counts as reachable; anything else (or a throw)
 * does not. Never prints the probe secret (there is none).
 */
export function secretServiceReachable(toolPath: string, runner: VaultCommandRunner): boolean {
  try {
    const res = runner(toolPath, [
      'lookup',
      `service=${VAULT_SERVICE}`,
      'key=devweft-vault-probe-absent',
    ]);
    return res.status === 1;
  } catch {
    return false;
  }
}

/** Linux Secret Service backend (`secret-tool`, libsecret). */
export function createSecretServiceStore(toolPath: string, runner: VaultCommandRunner = defaultVaultRunner): SecretStore {
  const run = (args: readonly string[], input?: string | undefined): { status: number; stdout: string } => {
    try {
      const res = runner(toolPath, args, input);
      return { status: res.status, stdout: res.stdout };
    } catch {
      throw new VaultError('secret-tool failed to run (is the Secret Service available?)', 'unavailable');
    }
  };
  return {
    kind: 'secret-service',
    detail: () => `Linux Secret Service via ${toolPath} (libsecret)`,
    locked: () => false,
    put(id, secret) {
      const res = run(['store', `--label=devweft:${id}`, `service=${VAULT_SERVICE}`, `key=${id}`], secret);
      if (res.status !== 0) throw new VaultError('secret-tool store failed', 'unavailable');
    },
    get(id) {
      const res = run(['lookup', `service=${VAULT_SERVICE}`, `key=${id}`]);
      if (res.status === 0) return res.stdout.replace(/\n$/, '');
      if (res.status === 1) return null;
      throw new VaultError('secret-tool lookup failed', 'unavailable');
    },
    remove(id) {
      const res = run(['clear', `service=${VAULT_SERVICE}`, `key=${id}`]);
      if (res.status !== 0 && res.status !== 1) {
        throw new VaultError('secret-tool clear failed', 'unavailable');
      }
    },
  };
}

/**
 * Quote one value for `security -i`'s own command parser: double-quoted,
 * with `"` and `\` backslash-escaped, so the secret value survives as a
 * single token. The secret therefore travels only on stdin, never argv.
 */
export function quoteSecurityValue(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * macOS Keychain backend (`/usr/bin/security`). Storing uses interactive
 * mode (`security -i`, which reads commands from stdin): `-w` with no
 * value as a plain argv command would prompt twice on the terminal, so
 * instead one command line is written to stdin with the secret quoted for
 * security's own parser. Reading uses `find-generic-password -w`
 * (stdout). The optional `keychainPath` targets a specific keychain (the
 * real-OS tests use a throwaway keychain, never the login one).
 */
export function createKeychainStore(
  securityPath: string,
  runner: VaultCommandRunner = defaultVaultRunner,
  keychainPath?: string | undefined,
): SecretStore {
  const run = (args: readonly string[], input?: string | undefined): { status: number; stdout: string } => {
    try {
      const res = runner(securityPath, args, input);
      return { status: res.status, stdout: res.stdout };
    } catch {
      throw new VaultError('security tool failed to run', 'unavailable');
    }
  };
  const keychainArgs = keychainPath !== undefined && keychainPath !== '' ? [keychainPath] : [];
  return {
    kind: 'keychain',
    detail: () => `macOS Keychain via ${securityPath}${keychainPath ? ` (keychain ${keychainPath})` : ''}`,
    locked: () => false,
    put(id, secret) {
      const command = [
        'add-generic-password',
        '-U',
        '-s', quoteSecurityValue(VAULT_SERVICE),
        '-a', quoteSecurityValue(id),
        '-w', quoteSecurityValue(secret),
        ...keychainArgs.map(quoteSecurityValue),
      ].join(' ');
      const res = run(['-i'], `${command}\n`);
      if (res.status !== 0) throw new VaultError('security add-generic-password failed', 'unavailable');
    },
    get(id) {
      const res = run(['find-generic-password', '-s', VAULT_SERVICE, '-a', id, '-w', ...keychainArgs]);
      if (res.status === 0) return res.stdout.replace(/\n$/, '');
      return null;
    },
    remove(id) {
      run(['delete-generic-password', '-s', VAULT_SERVICE, '-a', id, ...keychainArgs]);
    },
  };
}

/** One DPAPI file per key, under `<dataDir>/vault/dpapi/`. */
function dpapiFile(dataDir: string, id: string): string {
  return join(dataDir, 'vault', 'dpapi', `${id}.dpapi`);
}

/**
 * Windows DPAPI backend: `powershell.exe` at an absolute System32 path
 * protects the stdin secret with .NET `ProtectedData` (CurrentUser) into an
 * owner-only per-key file; reads unprotect it back. The secret value only ever travels on stdin.
 */
export function createDpapiStore(
  powershellPath: string,
  dataDir: string,
  runner: VaultCommandRunner = defaultVaultRunner,
): SecretStore {
  const dir = join(dataDir, 'vault', 'dpapi');
  const runPs = (script: string, input?: string | undefined): { status: number; stdout: string; reason: string } => {
    try {
      const res = runner(powershellPath, ['-NoProfile', '-NonInteractive', '-Command', script], input);
      // First stderr line for diagnosis; the secret is redacted in case PowerShell echoes input.
      let reason = (res.stderr ?? '').split(/\r?\n/).find((l) => l.trim() !== '')?.trim() ?? '';
      if (input) reason = reason.split(input).join('[redacted]');
      return { status: res.status, stdout: res.stdout, reason: reason.slice(0, 200) };
    } catch {
      throw new VaultError('powershell.exe failed to run', 'unavailable');
    }
  };
  return {
    kind: 'dpapi',
    detail: () => `Windows DPAPI via ${powershellPath} (owner-only per-key files)`,
    locked: () => false,
    put(id, secret) {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      // Owner-only ACLs via the platform module (M8-02): the directory
      // first (recursive `(OI)(CI)F` covers children), then the file's
      // inherited ACL is verified after writing. A failed ACL application is reported,
      // never silently downgraded to chmod.
      const dirAcl = Platform.applyOwnerOnlyAcl(dir, { runner });
      if (!dirAcl.ok) throw new VaultError(`DPAPI directory ACL not applied: ${dirAcl.detail}`, 'unavailable');
      const file = dpapiFile(dataDir, id);
      // The file path is not a secret and rides in the script argv; the
      // secret value itself only ever travels on stdin.
      // .NET ProtectedData (CurrentUser) instead of the SecureString cmdlets: an
      // inherited PowerShell 7 PSModulePath breaks cmdlet autoload in Windows
      // PowerShell 5.1, but assemblies still load. Base64 on stdin/stdout keeps
      // the secret independent of the console code page.
      const script = [
        'Add-Type -AssemblyName System.Security',
        '$plain = [Convert]::FromBase64String([Console]::In.ReadToEnd().Trim())',
        "$enc = [System.Security.Cryptography.ProtectedData]::Protect($plain, $null, 'CurrentUser')",
        `[System.IO.File]::WriteAllText('${file.replace(/'/g, "''")}', [Convert]::ToBase64String($enc))`,
      ].join('; ');
      const res = runPs(script, Buffer.from(secret, 'utf8').toString('base64'));
      if (res.status !== 0) throw new VaultError(`DPAPI store failed${res.reason ? `: ${res.reason}` : ''}`, 'unavailable');
      // The file inherits the directory's owner-only ACE. Re-applying the directory
      // recipe to a file drops the (OI)(CI) grant and leaves it with no ACEs at all.
      const fileAcl = Platform.checkOwnerOnlyFile(file, dir, { runner });
      if (!fileAcl.ok) {
        rmSync(file, { force: true });
        throw new VaultError(`DPAPI file ACL not verified: ${fileAcl.problems.join('; ')}`, 'unavailable');
      }
    },
    get(id) {
      const file = dpapiFile(dataDir, id);
      if (!existsSync(file)) return null;
      const script = [
        'Add-Type -AssemblyName System.Security',
        `$enc = [Convert]::FromBase64String([System.IO.File]::ReadAllText('${file.replace(/'/g, "''")}').Trim())`,
        "$plain = [System.Security.Cryptography.ProtectedData]::Unprotect($enc, $null, 'CurrentUser')",
        '[Console]::Out.Write([Convert]::ToBase64String($plain))',
      ].join('; ');
      const res = runPs(script);
      if (res.status !== 0) throw new VaultError(`DPAPI read failed${res.reason ? `: ${res.reason}` : ''}`, 'unavailable');
      return Buffer.from(res.stdout.trim(), 'base64').toString('utf8');
    },
    remove(id) {
      const file = dpapiFile(dataDir, id);
      try { rmSync(file, { force: true }); } catch { /* absent is fine */ }
    },
  };
}

/**
 * Encrypted-file fallback: one AES-256-GCM file per key under
 * `<dataDir>/vault/fallback/<id>.enc`, owner-only, key scrypt-derived from
 * the user passphrase. Without a passphrase the store is `locked` and
 * refuses every operation — nothing weak is ever written.
 */
export function createEncryptedFileStore(dataDir: string, passphrase: string | undefined): SecretStore {
  const dir = join(dataDir, 'vault', 'fallback');
  const fileFor = (id: string): string => join(dir, `${id}.enc`);
  const requirePassphrase = (): string => {
    if (passphrase === undefined || passphrase === '') {
      throw new VaultError('encrypted-file vault is locked: set DEVWEFT_VAULT_PASSPHRASE to store secrets', 'unavailable');
    }
    return passphrase;
  };
  return {
    kind: 'encrypted-file',
    detail: () => (passphrase ? FALLBACK_DETAIL : 'encrypted-file fallback unavailable: no vault passphrase is set (set DEVWEFT_VAULT_PASSPHRASE)'),
    locked: () => passphrase === undefined || passphrase === '',
    put(id, secret) {
      const pass = requirePassphrase();
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const file = fileFor(id);
      writeFileSync(file, encryptWithPassphrase(secret, pass), { mode: 0o600 });
      try { chmodSync(file, 0o600); } catch { /* best effort */ }
    },
    get(id) {
      const pass = requirePassphrase();
      const file = fileFor(id);
      if (!existsSync(file)) return null;
      try {
        return decryptWithPassphrase(readFileSync(file), pass);
      } catch {
        throw new VaultError('encrypted vault file could not be decrypted (wrong passphrase or corrupt file)', 'unavailable');
      }
    },
    remove(id) {
      try { rmSync(fileFor(id), { force: true }); } catch { /* absent is fine */ }
    },
  };
}

/** The unavailable store: every operation is refused, nothing is stored. */
export function createUnavailableStore(detail: string): SecretStore {
  const refuse = (): never => {
    throw new VaultError(detail, 'unavailable');
  };
  return {
    kind: 'unavailable',
    detail: () => detail,
    locked: () => true,
    put: refuse,
    get: refuse,
    remove: refuse,
  };
}
