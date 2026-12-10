# Tasks: M3-10 Playwright engine adapter

Implement the engine-adapter parts of the living `browser-manager` spec deferred by M3-07 (design D10): a Playwright Chromium `BrowserEngine` adapter in `packages/devweft/src/browser/playwright/`, optional exact-pinned dependency, loopback-only, one isolated context per task, `page.route` allowlist enforcement, screenshots stored as evidence, registered in `serve` only when it loads. Tests first (`node:test`, next to the code); default suite uses fakes and skips the real browser unless `DEVWEFT_BROWSER_TESTS=1`. Store: none (evidence through the controller-owned store port only).

## 1. Adapter module: declaration, lazy load, not-installed offer

- [x] 1.1 Create `packages/devweft/src/browser/playwright/playwright.ts` + `index.ts`: `createPlaywrightEngine(driver?, options?)` implementing the `BrowserEngine` port with capabilities `dom, js, forms, routing, cookies, screenshot, pdf, layout` (no `crossBrowser`), cost `full`, fidelity `full`, binding `127.0.0.1`; plus `loadPlaywrightEngine(importer?)` performing the dynamic import and returning `{ status: 'ready', engine }` or `{ status: 'not-installed', offer }` with offer facts (package `playwright@1.65.2`, source, licence Apache-2.0, approximate size, install command) — nothing installed. Verify with `playwright.test.ts` red first, then green: "Adapter declares full Chromium capabilities and no crossBrowser claim" and "Absent Playwright reports not installed with install offer and installs nothing" (scenario: Engine missing offers installation), "After install the task can acquire the engine" (scenario: User agrees to installation, via injected importer/fake driver; no real install in tests).
- [x] 1.2 Export the adapter from `packages/devweft/src/browser/index.ts` (export-only block) so `cli/serve.ts` imports it through the port.

## 2. Contexts: isolation, allowlist, screenshot evidence

- [x] 2.1 Per-task contexts over the Playwright driver: one fresh `BrowserContext` per `newContext(taskId)`, cookies/storage never shared, `close()` deletes the context (idempotent); `route(url, method)` verdicts delegated to the manager wrapper's allowlist, plus `page.route('**/*')` enforcement aborting undeclared origins at the engine — verify with "Real contexts do not share cookies between tasks" (scenario: Cookies do not carry over between tasks; fake-driver twin in the default suite, real-browser twin opt-in) and "Undeclared origin aborted at the routing layer by the engine" (scenario: Undeclared origin request is aborted).
- [x] 2.2 Visual check navigates and captures a PNG screenshot recorded through the injected evidence sink (`kind: 'screenshot'`), exposing the recorded hash for the manager's evidence handoff; DOM check navigates and loads without recording — verify with "Visual check stores a screenshot as evidence" (scenarios: Visual check uses Chromium, not the light engine — adapter half; evidence handoff) using a fake driver in the default suite and the opt-in loopback fixture test when `DEVWEFT_BROWSER_TESTS=1`.
- [x] 2.3 Loopback honesty: declared binding is loopback (registry refuses anything else) and the engine opens no non-loopback listener — verify with "Adapter binding is loopback and endpoint is loopback-only" (scenario: Engine listens on loopback only; opt-in test asserts the fixture/endpoint reachability, default suite asserts the declaration + registry refusal).

## 3. Dependency and registration

- [x] 3.1 Install in this worktree only: `npm install --save-optional --save-exact playwright@1.65.2` in `packages/devweft` (creates the root `package-lock.json`), then `npx playwright install chromium`; record version and licence (Apache-2.0) in `design.md`. Verify `npm run check` stays green with the package present, and green with it absent (opt-in tests skip with a clear message).
- [x] 3.2 `serve.ts` registration block (marked, separate): `createServeBrowser` loads the adapter via `loadPlaywrightEngine()` and registers it only when ready (empty registry otherwise, today's behaviour); `cli/serve-release-wiring.test.ts` expectations updated only if the loaded-engine case requires it. Verify with the existing serve wiring tests plus a focused registration test with the fake importer seam. (Also required a one-line `scripts/check-boundaries.ts` fix to count `optionalDependencies` — see Deviations in the worker report.)

## 4. Gates

- [x] 4.1 `npm run check` green (boundary check + full `node:test` suite) and `openspec validate m3-10-playwright-adapter --strict` green; paste both summary lines in the worker report.
- [x] Lead architect reviews, archives and updates status
