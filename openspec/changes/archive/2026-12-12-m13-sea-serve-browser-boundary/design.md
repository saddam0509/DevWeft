# Design: packaged `serve` starts without the optional browser engine

## Context

See proposal.md for motivation and the verified reproduction. The load
chain is: `scripts/sea.ts:103` externalises `playwright`/`playwright-core`
from the SEA bundle; the only dynamic import lives in
`packages/devweft/src/browser/playwright/driver.ts:79-82`
(`defaultPlaywrightImporter`); inside SEA that import rejects with
`No such built-in module: playwright`. `loadPlaywrightEngine`
(`browser/playwright/playwright.ts:367-391`) currently maps only
`ERR_MODULE_NOT_FOUND`/`MODULE_NOT_FOUND` and
`Cannot find package 'playwright'`-style messages to `not-installed`
(`isModuleNotFound`, lines 101-106) and rethrows everything else.
`createServeBrowser` (`cli/serve.ts:350-369`) awaits the loader at
`serve.ts:4415`, before the listener and before `livedata.json` /
`ui-url.txt` are written (`serve.ts:4558-4560`), so the rethrow kills
startup.

Constraints (ADR-016/020/023/026/028/029, DW-017/022/024): no static
`playwright` import anywhere (erasable TypeScript on Node 24, optional
dependency); the adapter is the only place the package is named
(`driver.ts`); every external dependency sits behind a DevWeft-owned port;
browser isolation, declared-origin gating and capability routing must not
change; no new dependency or licence review (ADR-028); no bundling of
browser engines; Linux, macOS and Windows are all considered (ADR-023),
with SEA supported on Linux, Windows and macOS arm64 only.

## Goals / Non-Goals

**Goals:**
- Packaged `serve` starts, binds loopback, writes discovery/bootstrap,
  and serves the UI and project setup with the optional package absent —
  the exact outcome source-mode already produces for `not-installed`.
- The `not-installed` classification stays proof-based: only failures that
  demonstrate the package is not loadable in this process map to it;
  every other failure still fails closed and visible.
- CI's `sea` job proves a real packaged start (version route + UI
  handoff) in a disposable home and stops only its own child.

**Non-Goals:**
- Making browser checks `ready` in packaged mode (they stay
  `unsupported` + offer; a loadable-by-design packaged browser path is a
  separate, explicitly approved decision).
- Bundling Playwright or browser binaries into the artefact.
- Fixing unrelated verification findings (`status --project` hang,
  non-TTY TUI hang) or changing any routing/gate/isolation behaviour.
- Windows/macOS SEA CI gating, signing, upgrade/rollback.

## Decisions

### D1: Extend the absence classifier with the exact SEA shape (chosen)

Add the SEA absence shape — the `No such built-in module: playwright`
message (tolerating the documented `playwright`/`playwright-core` package
names) — to the existing `isModuleNotFound` proof set in
`playwright.ts`, alongside the current `ERR_MODULE_NOT_FOUND` codes and
`Cannot find package` messages. Rationale: the failure *is* proven absence
in this process (the bundle deliberately externalises the package and SEA
has no `node_modules` resolution for it); the message names only the
DevWeft-declared optional package, and the mapping reuses the existing
`not-installed` + offer outcome with zero new surface. This is the
smallest safe behaviour: one predicate, one existing outcome.

### D2: Rejected — swallow all importer errors as `not-installed`

Mapping every loader failure to `not-installed` would hide real defects
(corrupt install, broken transitive dependency, import-time crash in
user code) behind an empty registry and violate the fail-closed honesty
ADR-026/DW-024 require. Explicitly rejected.

### D3: Rejected — packaging-mode flag adapter that skips the import

A build-time or runtime "packaged" flag that never attempts the import
would need a reliable in-process SEA detector and a second code path
through `loadPlaywrightEngine`/`createServeBrowser`, and it would silently
report absence even if a future artefact legitimately ships the package.
The classifier approach keeps one path, keeps the detector unnecessary,
and stays honest if packaging ever changes. Revisit only if SEA gains a
supported way to bundle the adapter (it cannot: Playwright ships browser
binaries and is externalised by ADR-016 design).

### D4: Rejected — lazy browser load (defer import past listener bind)

Deferring `createServeBrowser`'s await until first browser use would let
`serve` start, but changes startup ordering for source mode too, risks
`browser.check` racing an uninitialised manager, and leaves the loader's
classification wrong for every other caller. The bug is classification,
not timing; fix classification.

### D5: Startup diagnostic names availability (chosen, minimal)

`createServeBrowser` already knows the load outcome; `serve` startup
diagnostics gain one honest line for the absent case (browser checks
unavailable + install offer) mirroring the ready case. No new API, no
telemetry (ADR-035), no token/secret material in logs. If the existing
startup output already carries this via the manager, reuse it rather than
adding a second line.

### D6: CI `sea` smoke starts the real executable (chosen)

Extend `.github/workflows/ci.yml` `sea` job: after the existing
`--version` / `doctor --json` steps, start `./dist/devweft serve` with a
fresh temporary `--home` on an ephemeral loopback port, wait for
`livedata.json`, assert the version route answers and the UI handoff
(bootstrap URL → 303 → session → `GET /` 200) works, then stop only the
child PID the job started and assert the port is free. The job must fail
if the executable exits before listening. Deterministic, no network, no
paid calls, no artefact upload (ADR-028).

## Risks / Trade-offs

- [Classifier regex matches a future Node message for a *different*
  missing builtin] → Mitigation: anchor on the exact declared package
  names (`playwright`, `playwright-core`) and keep Node's own
  `ERR_MODULE_NOT_FOUND` codes first; unit-test the SEA shape and a
  non-matching error side by side.
- [A genuinely broken installed package is misread as absent] →
  Mitigation: only the proven-absence shapes map to `not-installed`;
  initialisation/syntax errors in an installed package keep propagating
  (D2 rejection is the guard).
- [CI smoke flake from port/timing races] → Mitigation: ephemeral port
  (`--port 0` via livedata discovery), poll with a bounded deadline, kill
  only the recorded child PID, and never reuse a fixed port.
- [Startup diagnostic line drifts from the manager's real state] →
  Mitigation: derive it from the same `loadPlaywrightEngine` result that
  builds the registry; test both ready and absent branches.

## Migration Plan

No data migration. Source-mode npm behaviour is unchanged; packaged
`serve` changes from exit-1 to start-with-unsupported-browser. Rollback is
reverting the classifier line and the CI smoke step; no stored state,
schema, or API changes are involved. Docs (`SEA-PACKAGING.md`) gain one
sentence recording that packaged `serve` starts with browser checks
unsupported until a packaged browser path is separately approved.

## Platform notes (ADR-023)

- Linux x64/arm64 and Windows x64 SEA: same externalisation, same
  classifier; CI proves Linux now, Windows/macOS-arm64 remain the
  documented path (unchanged).
- macOS x64 / Alpine / s390x: SEA unsupported, npm package is the path —
  unaffected.

## Open Questions

None blocking. GitHub issue numbers (#29/#68 per dispatch) are confirmed
at apply time; the traceability section already records them as
to-confirm.
