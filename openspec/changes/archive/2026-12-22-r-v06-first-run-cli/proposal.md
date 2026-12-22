# Proposal

## Why

First-run CLI defects:

1. **A01** — a packaged `dist/devweft` cannot report which commit it was built from.
2. **A11** — there is no CLI way to stop a running controller.
3. **B01** — a `grok` binary on PATH is not reported by `setup detect`.
4. **B02** — `providers add` accepts an unknown `--kind` without a CLI-side hint.

## What Changes

- **scripts/sea.ts**: read `git rev-parse --short=7 HEAD`, write `devweft.commit.json` into the build output directory and embed it as a SEA asset.
- **packages/devweft/src/index.ts**: export `COMMIT`, read from the SEA asset; empty in a source run or unstamped build.
- **packages/devweft/src/cli/index.ts**: `version` prints the commit when stamped (`--json` adds `commit`); new `stop` command and help text.
- **packages/devweft/src/cli/stop.ts** (new): `devweft stop` signals the controller named by `livedata.json`/`controller.lock`.
- **packages/devweft/src/cli/client.ts**: export `readLiveData` for `stop`.
- **packages/devweft/src/discovery/detect.ts**, **types.ts**: add the `grok` agent; `cursor-agent` is unchanged.
- **packages/devweft/src/cli/providers.ts**: refuse an unknown `--kind` (exit 2, hint); the default is unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cli`: `version` commit stamp, `stop` command, grok detection, `providers add` kind validation.

## Impact

- **Code:** `scripts/sea.ts`, `packages/devweft/src/index.ts`, `packages/devweft/src/cli/{index,stop,client,providers}.ts`, `packages/devweft/src/discovery/{detect,types}.ts`.
- **Tests:** `packages/devweft/src/version.test.ts`, `packages/devweft/src/cli/{stop,providers}.test.ts`, `packages/devweft/src/discovery/detect.test.ts`.
- **Docs:** `docs/operations/SEA-PACKAGING.md`.
- No new dependency, no network, no ADR change.

## Traceability

- **PRD:** DW-003, DW-005, DW-022.
- **ADRs:** ADR-016, ADR-017, ADR-020, ADR-036, ADR-041.
- **GitHub issue:** none yet.

## Owner approval

None required.

## Out of scope

- Recipes, roles and scheduling (R-V05).
- Changing `VERSION`.
