# Proposal: M13 packaged `serve` starts without the optional browser engine

## Why

The packaged SEA executable cannot start its controller: `devweft serve`
exits 1 on the externalised optional Playwright import before it binds the
loopback listener, so the packaged artefact supports `version`/`doctor`
and loopback-client commands but not `serve`, the loopback UI, or project
setup (Ubuntu verification, task `038b6574`, at base `57f1886`). The
reproduction is deterministic on Linux with Node 26: stdout
`devweft serve: sandbox L1`, stderr
`devweft: No such built-in module: playwright`, exit 1, no `livedata.json`,
no `ui-url.txt`, no listener — from both a neutral cwd and the scratch
source cwd.

Root cause (verified in source): `scripts/sea.ts:103` externalises
`/^playwright(?:-core)?(?:\/.*)?$/` from the SEA bundle by design, and the
sole dynamic import in `browser/playwright/driver.ts:79-82`
(`defaultPlaywrightImporter`) therefore fails inside SEA with
`No such built-in module: playwright`. `loadPlaywrightEngine`
(`browser/playwright/playwright.ts:367-391`) maps only
`ERR_MODULE_NOT_FOUND`/`MODULE_NOT_FOUND`/`Cannot find package 'playwright'`
style errors to the honest `not-installed` outcome via `isModuleNotFound()`
(lines 101-106); the SEA error text matches none of them, so it rethrows.
`createServeBrowser()` (`cli/serve.ts:350-369`) is awaited at `serve.ts:4415`
before the API/UI listener and discovery files (`serve.ts:4558-4560`), so
the rethrow kills `serve` before anything is written.

## What Changes

- Classify the SEA `No such built-in module: playwright` failure — the
  exact verified shape, anchored to the declared package name — as the
  existing honest `not-installed` outcome, so packaged `serve` starts
  with an empty engine registry exactly as source-mode `serve` does when
  the package is absent (ADR-026, DW-017). The classification stays an
  explicit, narrow branch separate from the source-mode absence matcher;
  unrelated import-time errors still fail closed rather than being
  swallowed, and no arbitrary importer error is claimed handled.
- Record the browser-availability diagnostic at `serve` startup in both
  modes with the same honesty as the absent-package path (no engine
  registered; checks report `unsupported` with the install offer); in
  packaged mode it states that browser checks require the supported
  source/npm mode. Nothing is installed and nothing is imported from
  untrusted paths.
- Extend the CI `sea` job smoke from `version`/`doctor` to actually start
  the built executable against a disposable home, verify the version
  route and the UI handoff (discovery + bootstrap), and stop only its own
  child process.
- Unit coverage for the loader boundary: the SEA error shape via an
  injected importer, plus proof that unrelated importer errors still
  propagate (fail-closed), and that `createServeBrowser` yields an empty
  registry for the SEA shape. No behaviour change to the install offer,
  capability routing, isolation, or gates.

**BREAKING**: none. Source-mode behaviour is unchanged; packaged `serve`
moves from "exits 1" to "starts with browser checks unsupported".

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `repository-build`: the SEA smoke contract grows from `version`/`doctor`
  to a real packaged `serve` start in a disposable home (version route,
  UI handoff, stop-only-its-child), and the packaged executable must start
  its controller without the optional browser package present.
- `browser-manager`: the optional-engine load boundary gains an explicit,
  narrow `not-installed` classification for the packaged (SEA) absence
  shape, preserving the fail-closed propagation of every other error and
  every existing routing/gate/isolation rule (DW-017, ADR-026).

## Impact

- Affected code (implementation, later): `packages/devweft/src/browser/playwright/playwright.ts`
  (`isModuleNotFound` classification), possibly its `index.ts` surface;
  `packages/devweft/src/cli/serve.ts` only if a startup diagnostic line is
  needed; `.github/workflows/ci.yml` (`sea` job); `docs/operations/SEA-PACKAGING.md`;
  tests in `packages/devweft/src/browser/playwright/playwright.test.ts` and
  `packages/devweft/src/cli/serve-release-wiring.test.ts`.
- No new dependencies, no bundled browser engines, no paid providers, no
  external imports from untrusted paths, and no changes to browser
  isolation, origin gating, or capability routing.
- The existing packaging contract (`docs/operations/SEA-PACKAGING.md`: the
  adapter "reports honestly" when absent, and "can never live inside the
  executable") is preserved — this change makes startup honour it instead
  of contradicting it. No ADR amendment is required; ADR-026 already
  mandates honest `unsupported` outcomes when no engine qualifies.

## Traceability

- PRD: DW-001 (one management experience), DW-003 (terminal-first with
  local web UI), DW-017 (browser and test evidence), DW-022 (repository
  build/gates), DW-024 (observability and control).
- ADRs: ADR-016 (Node SEA distribution), ADR-020 (CLI/TUI surface),
  ADR-023 (OS support matrix), ADR-026 (browser manager), ADR-028
  (releases/gates/branch policy), ADR-036 (OpenSpec workflow).
- GitHub issues: release-verification follow-up #29/#68 (per dispatch);
  confirm exact numbers at apply time.
- EXECUTION.md scenarios: packaged-startup and CI-smoke scenarios in the
  `repository-build` and `browser-manager` specs affected above.

## Out of scope

- Bundling Playwright or any browser engine into the SEA artefact.
- Packaged-mode browser checks becoming `ready` (they remain
  `unsupported` with the offer until a separately approved path exists).
- Real provider use, `status --project` hang, non-TTY TUI hang (separate
  verification findings, not this change).
- Windows/macOS SEA CI gating, signing/notarisation, upgrade/rollback.

## Owner approval required

None for this proposal: no new dependency, spend, install, ADR change, or
GitHub setting. CI `sea`-job extension uses existing runners and tools
only. Implementation still requires the normal OpenSpec apply approval.
