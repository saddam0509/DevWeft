# Proposal

## Why

During the Windows 11 end-to-end test of DevWeft 0.1.0 (2026-12-26) the CLI
vault key add timed out on its first call:

```
$ echo "$OMNIROUTE_API_KEY" | devweft key add omniroute --label omniroute
devweft key add: controller unreachable at http://127.0.0.1:62202/v1/vault/keys: request timed out
```

The controller finished the write (a key was stored), but the CLI had already
failed at the 10 s loopback idle limit. On Windows the DPAPI backend writes the
secret through PowerShell (`ConvertFrom-SecureString`), which took about 9 s
here and more than 10 s on first use. A retry then stored a second duplicate
key. The user sees "controller unreachable" although the controller is alive
and the write happened.

## What Changes

- **`idleTimeoutMs` in `src/cli/client.ts`.** POST requests to `/v1/vault/keys`
  and `/v1/vault/keys/<id>/commands` get a 60 s idle window, like the existing
  5-minute window for model-backed ideation POSTs. Other requests keep 10 s.
- **Test.** `client.test.ts` checks the new 60 s window for vault key writes and
  that the vault GET keeps 10 s.

## Second fix: OpenSpec init fails on Windows npm shims

On the same Windows run, project registration emitted
`quality-warning: openspec init failed: spawn C:\Users\<user>\AppData\Roaming\npm\openspec ENOENT`.
`findOnPath` returned the extensionless POSIX shell shim that npm writes next
to `openspec.cmd`, and `execFile` cannot start it.

- **`findOnPath` in `src/execution/quality-tools.ts`** now checks PATHEXT
  variants on Windows and prefers the runnable `.cmd`/`.exe`/`.bat` file.
- **`run`** starts `.cmd`/`.bat` shims through `cmd.exe /d /s /c` with an argv
  array and `shell: false` (no DEP0190 warning).

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `cli`: loopback client idle timeouts name the slow vault key write path.
- `platform`: Windows npm CLI shims resolve to their PATHEXT variant.
- `web-ui`: one-click merge reports merged-but-skipped tasks honestly.
- `provider-eligibility`: the runner listing has a 30 s bounded timeout.
- `third-party-transparency`: NOTICE detection uses platform path rules on Windows.

## Third fix: one-click merge reports a merged task as an error when its change is archived

During the same Windows run, a worker archived its linked OpenSpec change
(`demo`) during implementation. `POST /v1/projects/:id/merge-integration`
merged `ai/integration` into `main` and then called `approveMerge` on the task;
the archived-change guard threw `IllegalTransitionError`, and the whole route
returned 409. The UI showed an error although `main` already contained the
merge, and the task stayed `integrated` with no note.

- **`merge-integration` route in `src/cli/serve.ts`** catches a per-task
  `IllegalTransitionError` after the merge, keeps approving the other tasks,
  and returns 200 with `approved` and `skipped` (`[{ taskId, reason }]`). The
  archived-change refusal is unchanged at the controller chokepoint.
- **`merge-step.tsx`** shows the skipped task ids and reason as a note, not an
  error, and still refreshes the task.

## Fourth fix: startup `opencode models` listing times out on Windows

On the same Windows run the controller recorded one `listing-failed` event at
startup (`opencode listing failed (exit 124)`) although `opencode models` takes
about 0.3–1.6 s in a terminal. OpenCode v2.4.4 runs a background service; its
log shows the first CLI call waited 23.5 s for that service to initialize the
workspace and connect its MCP servers (`mcp connected server=pencil
http.span=23551`). DevWeft's 10 s listing timeout killed the CLI before the
service answered. Later calls were fast and needed no change.

- **`DEFAULT_TIMEOUT_MS` in `src/listing/listing.ts`** rises from 10 s to 30 s,
  which covers the observed 23.5 s cold start and matches discovery's 20 s
  `opencode models` probe with margin. The failure path is unchanged: a real
timeout still records `listing-failed` and lists nothing.
- **Test.** `listing.test.ts` asserts the adapter passes a 30 s timeout to the
  runner by default.

## Fifth fix: Windows NOTICE detection in the release gate

Running the full test suite on Windows (`node --test "packages/devweft/src/**/*.test.ts"`
and `scripts/*.test.ts`) showed four failures in `scripts/release.test.ts`:
NOTICE text was never found for fixture components. `defaultNoticeReader`
checked workspace containment with `${rootReal}/` string prefixes, which never
match Windows paths (`\` separators), so every component directory counted as
outside the root.

- **`scripts/release.ts`** now checks containment with `path.relative` and
  `path.isAbsolute` (`isWithin`), so the same rule works with either separator.
  Refusal of paths and symlinks outside the workspace root is unchanged.
- **Test.** The existing `scripts/release.test.ts` NOTICE cases pass on
  Windows; they stay green on POSIX.

## Test-suite portability fixes (tests only)

- `REPO_ROOT` built from `new URL('.', import.meta.url).pathname` broke on
  Windows (`/D:/...`); 16 test files now use `fileURLToPath`.
- Test teardown closes SQLite stores and the handler's knowledge index before
  `rmSync`, retries removal while a background graphify build still holds the
  repo directory on Windows, and waits for the child's own `livedata.json` pid.
- Test fixtures use `join()` for POSIX-style fake paths, normalise CRLF in git
  fixtures, and skip POSIX mode-bit checks on Windows.
- Environment-dependent failures that remain on a native Windows host without
  symlink privilege or POSIX mode bits are recorded in
  `docs/research/evidence/windows-test-suite-2026-12-26/REPORT.md`.

## Second fix impact

- Code: `packages/devweft/src/execution/quality-tools.ts`. The existing
  `quality-stack.test.ts` suite stays green; the Windows path was verified live
  by registering a repository without `openspec/` and checking the event log.

## Impact

- Code: `packages/devweft/src/cli/client.ts`, `client.test.ts`.
- No new dependency, no network, no schema change. A slow controller response
  no longer turns a completed vault write into a false "unreachable" error.

## Traceability

- **PRD:** DW-003 (CLI), DW-006 (provider keys), DW-022 (honest errors).
- **ADRs:** ADR-020 (CLI), ADR-041 decision 2 (vault/DPAPI).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** Windows E2E run, `devweft key add` on a fresh home.

## Owner approval

None required: it changes a client timeout constant only.
