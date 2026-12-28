# Design

## D1: secretEnv on overlay entries

The reviewed-overlay schema gains an optional `secretEnv` field:

```json
{
  "provider": "omniroute",
  "model": "auto/pro-coding",
  "secretEnv": { "OMNIROUTE_API_KEY": "key-wcflJeXU4MJb" }
}
```

Keys are environment variable names (`[A-Z_][A-Z0-9_]*`). Values are vault key
IDs (the same IDs returned by `dw vault add`). The owner must have already
stored the secret in the vault before referencing it.

**Validation.** Three locations in `overlay.ts` check entry keys:
1. `OVERLAY_ENTRY_KEYS` set (used by `validateOverlayEntry`)
2. `allowedEntryKeys` local set inside `loadReviewedOverlay`
3. `validatedEntry` construction inside `loadReviewedOverlay`

All three must include `secretEnv`. The value is validated: must be a plain
object with uppercase env-var-name keys and non-empty string values.

**Decision: duplicate allowlist.** The two key sets (`OVERLAY_ENTRY_KEYS` and
`allowedEntryKeys`) are intentionally separate in the existing code. The exported
set serves external callers; the local set inside `loadReviewedOverlay` is a
defence-in-depth check on the file load path. Both are updated.

## D2: Synthetic account for overlay candidates

Three code paths build candidates from overlay entries; all three attach a
synthetic account when `secretEnv` is non-empty:

1. `overlayCandidates()` in `overlay.ts` — standalone utility (not used by serve)
2. `mergeOverlayCandidates()` in `serve.ts` — fallback when `buildCandidates` returns empty
3. `buildCandidates()` in `candidates.ts` — **primary path** used by serve

The candidate gets:

```typescript
account: { id: `overlay:${provider}/${model}`, signedIn: true }
```

This synthetic account ID feeds into `buildWorkerEnv`'s `secretEnv[accountId]`
lookup (execution/index.ts lines 1216-1224), which merges the resolved secrets
into the worker environment.

**Platform differences:** None. The env merge is cross-platform.

## D3: Serve-time vault resolution

In `serve.ts`, before the dispatcher is created, the serve handler iterates
overlay entries with `secretEnv`, resolves each vault key ID via
`getVaultService().getSecret(keyId)`, and builds a
`Record<string, Record<string, string>>` keyed by synthetic account ID. This
map is passed as the `secretEnv` option to `createProcessExecutionBackend`.

A missing vault key (null from `getSecret`) is silently skipped — the variable
simply won't appear in the worker env. This matches the existing behaviour for
regular account secrets.

## D4: overlayProviderBlock — provider config injection

When an overlay entry carries `secretEnv`, the serve handler also builds a
provider configuration block from the registered provider row
(`store.listProviders().find(p => p.id === entry.provider)`). This block is
passed as `overlayProviderBlock` through to the execution backend, which merges
it into `OPENCODE_CONFIG_CONTENT` at spawn time. The worker's per-process
OpenCode instance can then reach the custom provider without relying on the
shared daemon or global config.

## D5: Worker stdin EOF

Agent CLI workers receive their prompt as a command-line argument. The sandbox
spawns them with `stdio: ['pipe', 'pipe', 'pipe']` but the execution backend
never writes to or closes the stdin pipe. On Windows, OpenCode blocks on the
open stdin fd during bootstrap, preventing any API calls.

**Fix:** `sandboxHandle.stdin?.end()` immediately after `sandbox.run()`, before
attaching stdout/stderr listeners. This sends EOF so the child proceeds.

## D6: Windows ENV_ALLOWLIST

`buildWorkerEnv` copies only `ENV_ALLOWLIST` variables from the parent. The
original list (`PATH`, `PATHEXT`, `LANG`, `LC_ALL`, `TERM`, `TZ`) omits
`SystemRoot` and `SystemDrive`, which Windows needs for TLS/crypto DLL loading.
Without `SystemRoot`, spawned workers cannot resolve DNS or open HTTPS
connections.

**Fix:** Add `SystemRoot` and `SystemDrive` to `ENV_ALLOWLIST`. These are
system directory paths (e.g. `C:\WINDOWS`), not secrets.

## ADR references

- ADR-021: No unexpected paid call. The overlay is owner-reviewed, so the
  owner explicitly authorises the credential.
- ADR-022: Sandbox. Worker env is still built from scratch; only the
  declared variables are injected.
- ADR-041: Overlay. The `secretEnv` field extends the overlay schema within
  the existing review workflow.
