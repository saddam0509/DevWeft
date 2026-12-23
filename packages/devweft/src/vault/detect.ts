// Vault backend detection (ADR-041 decision 2; DW-006): pick the operating
// system's own keychain tool when it is usable, else the warned
// encrypted-file fallback, else `unavailable` (nothing is stored weakly).
// Detection state is reported by `GET /v1/vault/status` (UX-API-CONTRACTS).
// The fallback passphrase comes from the serve environment
// (`DEVWEFT_VAULT_PASSPHRASE`), never argv.
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  createDpapiStore,
  createEncryptedFileStore,
  createKeychainStore,
  createSecretServiceStore,
  createUnavailableStore,
  defaultVaultRunner,
  pathExecutable,
  resolveSecretTool,
  secretServiceReachable,
} from './backends.ts';
import type { DetectVaultOptions, SecretStore } from './types.ts';

/** Absolute System32 PowerShell path (Windows DPAPI, ADR-041 decision 2). */
export const POWERSHELL_SYSTEM32 = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';

/** The environment variable carrying the fallback passphrase at serve start. */
export const VAULT_PASSPHRASE_ENV = 'DEVWEFT_VAULT_PASSPHRASE';

/**
 * Detect the vault backend for this host. Linux prefers `secret-tool` when
 * the Secret Service answers; macOS uses `/usr/bin/security`; Windows uses
 * DPAPI through the absolute System32 `powershell.exe`. All platforms fall
 * back to the encrypted file (with a passphrase) or `unavailable`.
 */
export function detectVaultBackend(options: DetectVaultOptions = {}): SecretStore {
  const platform = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const runner = options.runner ?? defaultVaultRunner;
  const dataDir = options.dataDir ?? join(homedir(), '.local', 'share', 'devweft');

  if (platform === 'linux') {
    const toolPath = resolveSecretTool(env, options.secretToolPath);
    if (toolPath !== null && secretServiceReachable(toolPath, runner)) {
      return createSecretServiceStore(toolPath, runner);
    }
  }
  if (platform === 'darwin') {
    const securityPath = options.securityPath ?? '/usr/bin/security';
    if (pathExecutable(securityPath)) return createKeychainStore(securityPath, runner);
  }
  if (platform === 'win32') {
    const powershellPath = options.powershellPath ?? POWERSHELL_SYSTEM32;
    if (pathExecutable(powershellPath)) return createDpapiStore(powershellPath, dataDir, runner);
  }

  const passphrase = options.passphrase ?? env[VAULT_PASSPHRASE_ENV];
  if (passphrase !== undefined && passphrase !== '') {
    return createEncryptedFileStore(dataDir, passphrase);
  }
  return createUnavailableStore(
    'no OS keychain tool is available and the vault is locked: no vault passphrase is set (unlock the encrypted-file fallback with a passphrase: POST /v1/vault/unlock, or set DEVWEFT_VAULT_PASSPHRASE where serve runs); refusing to store secrets',
  );
}
