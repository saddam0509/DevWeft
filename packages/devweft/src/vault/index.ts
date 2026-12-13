// Key vault port (ADR-041 decision 2; ADR-017/018/021; DW-006): OS-backed
// secret storage with metadata in the durable store, vault routes behind
// the loopback API, and the pre-review leak guard. Other modules import
// only this file. Node built-ins only (`node:crypto`); no network calls.
export {
  VAULT_SERVICE,
  createDpapiStore,
  createEncryptedFileStore,
  createKeychainStore,
  createSecretServiceStore,
  createUnavailableStore,
  defaultVaultRunner,
  pathExecutable,
  quoteSecurityValue,
  resolveSecretTool,
  secretServiceReachable,
} from './backends.ts';
export { decryptWithPassphrase, deriveKey, encryptWithPassphrase, fingerprintOf } from './crypto.ts';
export { POWERSHELL_SYSTEM32, VAULT_PASSPHRASE_ENV, detectVaultBackend } from './detect.ts';
export { SECRET_PATTERNS, scanBranchDiff, scanDiffText } from './leak-guard.ts';
export type { LeakFinding, LeakScanResult, LeakScanUnavailableReason } from './leak-guard.ts';
export { createVaultService, serializeVaultKey, stubTestConnection } from './service.ts';
export type {
  AddVaultKeyInput,
  VaultCommandOutcome,
  VaultKeyCommandInput,
  VaultService,
  VaultServiceOptions,
} from './service.ts';
export { VaultError } from './types.ts';
export type {
  ConnectionTestResult,
  DetectVaultOptions,
  SecretStore,
  TestConnection,
  VaultBackendKind,
  VaultCommandRunner,
  VaultKey,
  VaultStatus,
} from './types.ts';
