# Proposal

## Why

Overlay entries provide model eligibility evidence (cost, access, tool support)
but have no way to inject credentials into the worker environment. The existing
`accountEnv`/`secretEnv` merge in `buildWorkerEnv` only fires for candidates
with a linked account, and overlay candidates have no account. This means
gateway-authenticated models (OmniRoute, OpenRouter, etc.) listed only via the
overlay cannot function: workers launch, sit idle waiting for the agent CLI to
authenticate, and stall at the 900s timeout.

Found during the Windows E2E test of DevWeft 0.1.0 (2026-12-26).

## What Changes

- **`secretEnv` field on overlay entries.** An optional `secretEnv` map on each
  reviewed-overlay entry, where keys are environment variable names and values
  are vault key IDs. The owner places the credential in the vault, references it
  in the overlay, and reviews the entry as usual.
- **Synthetic account on overlay candidates.** When an overlay entry carries
  `secretEnv`, `overlayCandidates()` attaches a synthetic `account.id`
  (`overlay:<provider>/<model>`) so the existing `buildWorkerEnv` merge path
  picks up the resolved secrets.
- **Serve wiring.** `serve.ts` reads the overlay entries' `secretEnv` maps,
  resolves each vault key ID via `getSecret()`, and passes the resolved
  variables through the `secretEnv` option of the execution backend.
- **Validation.** `loadReviewedOverlay` and `validateOverlayEntry` both accept
  `secretEnv` as an allowed key with strict validation: keys must be
  `[A-Z_][A-Z0-9_]*`, values must be non-empty strings.
- **Provider config injection (`overlayProviderBlock`).** Serve builds a
  provider block from each overlay entry's registered provider row and injects
  it into `OPENCODE_CONFIG_CONTENT` so per-worker OpenCode processes can reach
  custom providers without relying on the shared daemon.
- **Worker stdin EOF.** The execution backend now closes (`stdin.end()`) the
  worker's stdin pipe immediately after spawn. Without this, OpenCode blocks on
  the open fd during bootstrap, preventing all API calls.
- **Windows `ENV_ALLOWLIST`.** `SystemRoot` and `SystemDrive` added to the
  worker environment allowlist so Windows workers can resolve DNS and open TLS
  connections.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `worker-execution`: overlay entries may now carry `secretEnv` that flows
  through the account variable merge path in `buildWorkerEnv`.

## Impact

- **Code:** `src/models/overlay.ts` (validation, candidate builder),
  `src/cli/candidates.ts` (synthetic account in primary pipeline),
  `src/cli/serve.ts` (vault resolution wiring, overlayProviderBlock, fallback
  candidate builder), `src/execution/index.ts` (stdin EOF, ENV_ALLOWLIST,
  overlayProviderBlock merge into OPENCODE_CONFIG_CONTENT).
- **Tests:** Existing overlay validation and execution tests pass.
  `buildWorkerEnv` test updated to verify `SystemRoot`/`SystemDrive`. Manual
  E2E verification on Windows confirms workers receive the API key,
  authenticate with OmniRoute, and complete tasks.
- **No new dependency**, no network, no new paid service (ADR-028, ADR-035).
- **No schema break.** `secretEnv` is optional; existing overlay files without
  it are unaffected.

## Traceability

- **PRD:** DW-023 (worker isolation), DW-006 (model execution).
- **ADRs:** ADR-021 (no unexpected paid call), ADR-022 (sandbox), ADR-023
  (cross-platform), ADR-041 (overlay).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** overlay model task stalls because the API key is
  absent from the worker environment.

## Owner approval

None required. The change adds an optional field; existing overlay files and
configurations are unaffected.

## Out of scope

- Adding API keys directly to `ENV_ALLOWLIST` (insecure; leaks host credentials
  to every worker regardless of account).
- Supporting `--kind local` providers with vault keys (separate provider
  registration path).
- Automatic vault key rotation or expiry.
