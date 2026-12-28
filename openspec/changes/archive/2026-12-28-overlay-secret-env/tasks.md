# Tasks

## 1. Overlay validation and storage

- [x] 1.1 Add `secretEnv` to `OVERLAY_ENTRY_KEYS` set in `overlay.ts`; proof: `validateOverlayEntry` accepts an entry with `secretEnv`
- [x] 1.2 Add `secretEnv` to `allowedEntryKeys` local set in `loadReviewedOverlay`; proof: `loadReviewedOverlay` no longer returns `unknown-key:secretEnv`
- [x] 1.3 Add `secretEnv` to `validatedEntry` construction in `loadReviewedOverlay`; proof: loaded entry includes `secretEnv` in output
- [x] 1.4 Add `secretEnv` to `toStoredEntry`; proof: round-trip preserves the field
- [x] 1.5 Add `secretEnv` validation in `validateOverlayEntry`: object type, uppercase keys, non-empty string values; proof: direct validation call returns no issues

## 2. Overlay candidate builder

- [x] 2.1 `overlayCandidates()` attaches synthetic `account: { id: 'overlay:<provider>/<model>', signedIn: true }` when `secretEnv` is non-empty; proof: candidate output includes account field
- [x] 2.2 `mergeOverlayCandidates()` in `serve.ts` attaches synthetic account (fallback path)
- [x] 2.3 `buildCandidates()` in `candidates.ts` attaches synthetic account when no stored account and overlay has `secretEnv` (primary path); proof: eligibility reason includes `overlay:omniroute/auto/pro-coding`, worker connects to OmniRoute

## 3. Serve wiring

- [x] 3.1 Add `secretEnv` to `ServeDispatcherOptions` interface in `serve.ts`
- [x] 3.2 Build `overlaySecretEnv` map from overlay entries' `secretEnv` fields, resolving vault key IDs via `getVaultService().getSecret()`
- [x] 3.3 Pass `overlaySecretEnv` to `createProcessExecutionBackend` options
- [x] 3.4 Wire through to dispatcher creation
- [x] 3.5 Build `overlayProviderBlock` from registered provider rows alongside `overlaySecretEnv`; inject into `OPENCODE_CONFIG_CONTENT` so per-worker OpenCode processes can reach custom providers
- [x] 3.6 Add `overlayProviderBlock` to `ServeDispatcherOptions` and `ProcessBackendOptions` interfaces

## 4. Interface update

- [x] 4.1 Add `secretEnv` to `ReviewedOverlayEntry` TypeScript interface

## 5. Verification

- [x] 5.1 Direct import test: `loadReviewedOverlay` loads an overlay file with `secretEnv` and returns the field intact
- [x] 5.2 Controller restart: overlay accepted, tasks transition to `running`, workers launched with correct model
- [x] 5.3 E2E: workers authenticate with OmniRoute and complete tasks; task t14 completed full lifecycle (draft → ready → running → awaiting-review → reviewed → integrated)
- [x] 5.4 OpenSpec validate; proposal, design and tasks updated with all fixes

## 6. Worker spawn fixes (found during E2E)

- [x] 6.1 Close worker stdin after spawn (`sandboxHandle.stdin?.end()`) — OpenCode blocks on open stdin pipe, preventing all API calls
- [x] 6.2 Add `SystemRoot`, `SystemDrive` to `ENV_ALLOWLIST` — Windows needs these for TLS/DNS in spawned workers
- [x] 6.3 Update `buildWorkerEnv` test to verify `SystemRoot`/`SystemDrive` pass through

## 7. Spec update

- [x] 7.1 Update `openspec/specs/worker-execution/spec.md` to document that overlay entries may carry `secretEnv`

## 8. Delta spec (2026-12-26 Windows E2E recheck)

- [x] 8.1 Add `specs/worker-execution/spec.md` delta so `openspec validate --all --strict` passes (was failing with "Change must have at least one delta")
