# Proposal

## Why

The browser-manager core (M3-07) proved capability routing, per-task isolation and honest `unsupported` outcomes against fake engines, deferring the three scenarios that assert properties of a real installed engine to this task (archived M3-07 design D10). OA-14 now approves Playwright (Apache-2.0) under the owner's 2026-12-10 core rule. This change adds the Playwright Chromium engine adapter behind the existing `BrowserEngine` port so visual checks run on a real engine, screenshots become evidence, and `browser.check` stops reporting every check unsupported when the engine is installed (DW-016, DW-017, DW-023, DW-024; ADR-022, ADR-023, ADR-026).

## What Changes

- **New Playwright adapter** (`packages/devweft/src/browser/playwright/`): a `BrowserEngine` implementation over Playwright Chromium declaring capabilities `dom`, `js`, `forms`, `routing`, `cookies`, `screenshot`, `pdf`, `layout` (not `crossBrowser` — that needs Firefox/WebKit and stays deferred), cost class `full`, fidelity `full`, loopback binding. One isolated `BrowserContext` per task with no shared cookies or storage; the manager's origin allowlist stays the gate and the adapter additionally installs `page.route` enforcement so undeclared origins are aborted at the routing layer by the real engine too.
- **Optional dependency, loaded lazily**: Playwright is an optional, exact-pinned dependency (`playwright@1.65.2`, Apache-2.0) imported dynamically only when needed. When it is not installed the adapter reports `not installed` and offers the install (size, source, licence) without installing anything; the check stays `unsupported`. `npm run check` stays green with no packages installed: everything needing Playwright is skipped with a clear message.
- **Screenshots as evidence**: a visual check captures a PNG screenshot and records it through the evidence store (content-hashed, linked to task and attempt); the check result references the recorded hash. DOM checks record no screenshot.
- **Controller registration only when it loads**: `devweft serve` registers the adapter in the browser manager only when Playwright loads successfully, so a machine without the optional package behaves exactly as today (empty registry, honest `unsupported`).

## Capabilities

### New Capabilities

None. The living `browser-manager` spec already states the behaviour this implements (11 requirements, 25 scenarios); M3-10 closes the three D10-deferred scenarios against the concrete engine.

### Modified Capabilities

None (`skip_specs: true`). No requirement text changes; the adapter mechanics are settled in `design.md`.

## Impact

- Code: new `packages/devweft/src/browser/playwright/` (`playwright.ts`, `index.ts`, tests); export-only change to `packages/devweft/src/browser/index.ts`; one registration block in `packages/devweft/src/cli/serve.ts`.
- Dependency: `playwright@1.65.2` as an optional dependency of `packages/devweft`, exact-pinned (`npm install --save-optional --save-exact`), installed only into this worktree, plus the official `npx playwright install chromium` browser download for the opt-in tests. Licence Apache-2.0 recorded in `design.md`. No other dependency.
- No store schema change (Store: none). Only the running controller opens the store (ADR-017); the adapter records evidence through the controller-owned evidence store and never calls `openStore`.
- Real-browser tests run only when `DEVWEFT_BROWSER_TESTS=1` and serve a local fixture page from `127.0.0.1`; the default suite uses in-memory fakes and skips with a clear message when Playwright is absent.

## Traceability

- PRD: DW-016, DW-017, DW-023, DW-024 (as cited per requirement in `openspec/specs/browser-manager/spec.md`).
- ADRs: ADR-026 (browser manager), ADR-022 (worker isolation), ADR-023 (OS support matrix), ADR-017 (single writer), ADR-029 (module port shape).
- GitHub issue: #56.
- EXECUTION.md scenario 7 (capability-aware browser fallback; unsupported tests explicitly marked).
- Living specs implemented: `browser-manager` (including the three D10-deferred scenarios: "Visual check uses Chromium, not the light engine", "Engine listens on loopback only", "User agrees to installation"); consumed: `test-evidence` (screenshot artefacts and check results through `evidence/index.ts`).
- OWNER-ACTIONS: OA-14 — approved 2026-12-10 under the owner's core rule for Playwright (Apache-2.0) only; Lightpanda stays with OA-9.
- Depends on: M3-07 browser-manager core, M3-06 evidence module, M3-08 serve wiring.

## Out of scope

- Lightpanda adapter (AGPL position open, OA-9) and Firefox/WebKit engines (`crossBrowser` capability stays undeclared).
- Serving the browser check over new API/CLI surfaces; `browser.check` MCP already exists (M3-08) and gains a real engine without a contract change.
- Executing an install from the offer: the adapter reports and offers only; installation stays an explicit owner/operator action (`playwright install chromium`).
- Editing ADRs, `openspec/specs/`, status or handover files (architect at integration).

## Owner approval required

Granted: OA-14 approval (2026-12-10 core rule) covers the Playwright dependency and the browser download, both exact-pinned and worktree-local. No ADR change, spend, GitHub setting or paid service.
