# Tasks: M3-07 browser manager core

Implement the living `browser-manager` spec (25 scenarios: 22 named tests in `browser.test.ts`, 3 deferred to the post-OA-14 adapter task per design D10) in the new `browser` module. Tests first (`node:test`, next to the code); in-memory fake engines only. Store: none.

## 1. Browser module: port, registry, selection

- [x] 1.1 Create `packages/devweft/src/browser/browser.ts` + `index.ts`: `BrowserEngine` port (`id`, capabilities, cost class, fidelity, binding, `newContext`), `BrowserContext` port (isolated cookie/storage jar, `route`, `runDomCheck`, `runVisualCheck`, `close`), `createBrowserRegistry` (validates engines, refuses non-loopback bindings, keeps a per-OS verification matrix), cheapest-qualifying `select` — verify with `browser.test.ts` red first, then green: "Undeclared capability is not routed", "Capability claimed only where verified", "DOM-only task uses the light engine", "Only full engine installed for a DOM task", "Layout, PDF and E2E checks use a full engine", "Cross-browser check uses an optional full engine", "Refuses any non-loopback binding", "Worker receives only the loopback endpoint".
- [x] 1.2 Visual/full-fidelity guard (design D3): `screenshot`/`pdf`/`layout`/`crossBrowser` needs and `kind: 'visual' | 'e2e'` only ever select a `full`-fidelity engine — covered by "Visual check uses a full engine, never the light engine" in 1.1's suite.

## 2. Runner: outcomes, fallback, crash honesty, evidence handoff

- [x] 2.1 `runCheck`: fresh context per attempt; nothing qualifying → `unsupported` naming the missing capability; engine error on a DOM task → logged DOM-only fallback to the next qualifying engine; crash → `failed`, context discarded, DOM fallback only; both engines failing → `failed`. `toEvidenceCheckResult` maps outcomes through `EvidenceStore.checkResult` (public `evidence/index.ts` only) — verify with "PDF needed but only the light engine is installed", "Cross-browser needed but no cross-browser engine installed", "DOM task falls back after light-engine failure", "Visual check never falls back to the light engine", "DOM fallback exhausted", "Crash during a visual check", "Crash during a DOM check with no fallback available", plus evidence-mapping tests (pass carries no reason; unsupported/failed always carry one).

## 3. Isolation, allowlist, detection

- [x] 3.1 Per-task contexts: `acquire(taskId)`/`release(taskId)`; cookies set by task A invisible to task B; release deletes the context; crashed task's context discarded — "Cookies do not carry over between tasks", "Release deletes the task context", "Crashed task context is not reused".
- [x] 3.2 Origin allowlist: `decideRoute`/`routeRequest` abort undeclared origins before the engine sees them; declared origins proceed; production origin without recorded explicit approval is not allowlisted — "Undeclared origin request is aborted", "Declared origin is allowed", "Production origin without approval is not allowlisted".
- [x] 3.3 Detection without install: empty registry reports "no engine installed"; `unsupported` outcomes carry the install offer; decline leaves the check `unsupported` and installs nothing; agree records only the agreed engine (design D9; the acquire-after-install half is deferred per D10) — "Engine missing offers installation", "User declines installation".

## 4. Gates

- [x] 4.1 `npm run check` green (boundary check + full `node:test` suite) and `openspec validate m3-07-browser-manager --strict` green; paste both summary lines in the worker report.
- [x] Lead architect reviews, archives and updates status
