# Design: M3-10 Playwright engine adapter

Implements the three scenarios the M3-07 core deferred in its design D10, plus the adapter mechanics the living `browser-manager` spec requires of a real engine: "Visual check uses Chromium, not the light engine", "Engine listens on loopback only", "User agrees to installation". All other scenarios keep their M3-07 fake-engine tests; this change adds named tests for the deferred three against the concrete Playwright Chromium adapter (opt-in real-browser tests plus always-on fake-driver tests).

## Decisions

### D1. Adapter shape: a `BrowserEngine` over a lazy Playwright driver

`packages/devweft/src/browser/playwright/playwright.ts` implements the M3-07 `BrowserEngine` port:

```ts
export interface BrowserEngine {
  readonly id: string;                                  // 'playwright-chromium'
  readonly capabilities: ReadonlySet<BrowserCapability>; // D2
  readonly costClass: EngineCostClass;                   // 'full'
  readonly fidelity: EngineFidelity;                     // 'full'
  readonly binding: string;                              // '127.0.0.1' (loopback; D6)
  newContext(taskId: string): BrowserContext;
}
```

`BrowserContext` is the M3-07 port: per-context cookie jar (`setCookie`/`getCookies` backed by the real Playwright context), `route(url, method)` allowlist verdict, `runDomCheck()` / `runVisualCheck()`, `close()` (deletes the Playwright `BrowserContext`; idempotent). The adapter never widens the port: no new capability, no credential field, no install operation.

### D2. Capability declaration: full Chromium, no cross-browser claim

The adapter declares exactly: `dom`, `js`, `forms`, `routing`, `cookies`, `screenshot`, `pdf`, `layout`. It does **not** declare `crossBrowser`: that capability requires Firefox or WebKit through Playwright, which are not installed by this task, so claiming it would violate "Capability claimed only where verified". A task needing `crossBrowser` stays `unsupported` with the offer naming the missing capability, exactly as the core already behaves.

Verified platforms: the adapter claims its capabilities on `linux`, `darwin` and `win32` (Playwright ships Chromium for all three and releases are pinned). Per ADR-026's evidence note, Windows/macOS runtime verification is pending real-hardware runs; the declaration records the expectation and the opt-in test runs wherever Playwright is installed (D12).

### D3. Optional dependency, dynamic import, honest absence

Playwright is an **optional** dependency of `packages/devweft`: `playwright@1.65.2` (exact pin), installed with `npm install --save-optional --save-exact playwright@1.65.2` in this worktree only, followed by the official `npx playwright install chromium` download (needed only for the opt-in tests). Licence: **Apache-2.0** (Playwright's own licence; recorded here per the task body and ADR-028's licence-review rule; OA-14 approved Playwright under the owner's 2026-12-10 core rule).

Loading rules:

- `loadPlaywrightEngine()` dynamically imports `playwright` and returns the adapter, or `{ status: 'not-installed', offer }` when the import fails with module-not-found. Other import failures are honest errors, not absence.
- The adapter module itself is importable with Playwright absent (no top-level `playwright` import), so `npm run check` passes on Node 24 with no installed packages: the boundary check counts only declared dependencies, and `playwright` is declared in `optionalDependencies`.
- Nothing ever installs on the adapter's behalf. The not-installed report offers: package `playwright@1.65.2`, source `https://playwright.dev` (npm registry), licence Apache-2.0, install command `npm install --save-optional --save-exact playwright@1.65.2 && npx playwright install chromium`, and an approximate download size (~170 MB for the Chromium build). Size/source/licence are the recorded offer facts; the user agrees before any install (living spec: "No engine installed, no silent install").

### D4. Per-task isolation: one fresh `BrowserContext` per task

Each `newContext(taskId)` creates a fresh Playwright `BrowserContext` from the shared Chromium `Browser` (launched once per adapter, headless). Playwright contexts never share cookies or storage, so task A's cookies are invisible to task B by construction — the same isolation the M3-07 fakes model, now against the real engine. `close()` closes the context; the manager already deletes it on release and discards it after a crash. Test credentials, when a task has them, come only from the task's approved scope (out of band); the port accepts no credential fields.

The port's `newContext` is synchronous while Playwright is async, so the adapter resolves the context lazily: `newContext` returns a context whose checks await the pending `browser.newContext()` promise, and `close()` before resolution is a no-op that still releases the pending context when it lands. Route/cookie operations that need the real context await the same promise inside the check.

### D5. Origin allowlist: manager gate plus `page.route` enforcement

The manager remains the allowlist authority (M3-07 D8): its `route()` wrapper aborts undeclared origins before the engine sees them, and production origins need recorded explicit approval. The adapter adds the second, engine-level enforcement the task requires: on every page it installs `page.route('**/*', handler)` which aborts any request whose origin is not in the task's effective allowlist and continues declared ones. This closes the ADR-026 gate finding (a cross-origin POST reaching its target despite CORS) against the real engine even if a future caller bypasses the manager wrapper. The adapter receives the allowlist through the context's `route()` verdict function supplied by the manager-wrapped context; with no wrapper it defaults to loopback-only.

### D6. Loopback-only binding

The adapter declares `binding: '127.0.0.1'` and the registry refuses anything non-loopback at construction (M3-07 D6), so the adapter can never be registered with a wider binding. Chromium is driven in-process over Playwright's local pipe — it opens no listening socket of its own — so "reachable at its 127.0.0.1 endpoint and not on a non-loopback interface" holds trivially for the engine process; the worker surface remains exactly the `http://127.0.0.1` endpoint string from `endpointFor` (M3-07). Where the underlying fixture server binds loopback in tests, only `127.0.0.1` is reachable.

### D7. Checks and screenshot evidence

- **DOM check** (`runDomCheck`): navigate the page to the task's declared origin URL (the first effective allowlisted origin), wait for load, and succeed when the page loads. JS evaluation for richer assertions is the worker's Playwright-CLI/MCP surface (ADR-026), not this port's check.
- **Visual check** (`runVisualCheck`): navigate, then capture a PNG screenshot (`page.screenshot()`), faithful because it is Chromium's own rendering (the ADR-026 gate finding: Lightpanda's screenshot ignores CSS; Chromium's does not). The bytes are recorded through the controller-owned `EvidenceStore.record({ kind: 'screenshot', ... })` — content-hashed under `<data>/evidence/`, linked to task and attempt — and the resulting hash is handed back so the manager's `checkResult` evidence references cite it. Recording needs task attempt and fencing-free controller identity; the adapter receives an optional evidence sink (`{ recordScreenshot(taskId, attempt, bytes) }`) injected by `serve`, defaulting to no recording (the check still passes/fails honestly without a sink, and the design note says why: evidence storage is the controller's, ADR-017).
- A navigation or screenshot failure throws; the manager maps it to `failed` (visual checks never fall back, M3-07 D5), and an engine crash discards the context. A screenshot that cannot be recorded fails the check rather than passing without evidence, since visual evidence is the check's purpose.

### D8. Registration in `serve`: only when it loads

`createServeBrowser` (cli/serve.ts) attempts the dynamic load; on success it registers `[playwrightAdapter]` in the registry, on absence it keeps today's empty registry. The load is attempted once per `serve` start, never retries in a loop, and a failed load is logged without secrets. The MCP `browser.check` tool contract is unchanged; with the engine present, visual and DOM checks run for real, and with it absent every check stays `unsupported` with the offer (M3-08 behaviour preserved).

### D9. The three D10-deferred scenarios, closed

| Scenario | Where it lands |
|---|---|
| Visual check uses Chromium, not the light engine | Opt-in test (`DEVWEFT_BROWSER_TESTS=1`): registry with the real adapter plus a fake light engine; a screenshot task selects the Playwright engine and the light engine never opens a context. Default-suite fake-driver twin proves the selection/guard without a browser. |
| Engine listens on loopback only | Opt-in test: fixture served on `127.0.0.1`; the adapter's endpoint is `127.0.0.1`, the fixture is unreachable on a non-loopback address, and the adapter opens no interface beyond loopback. Default-suite twin: non-loopback bindings are refused at registry construction (existing M3-07 test) and the adapter's declared binding is loopback. |
| User agrees to installation (then task can acquire it) | Default-suite test with a fake driver: absent Playwright reports `not installed` with the offer (size, source, licence); after a simulated install the loader returns the adapter and `manager.acquire` succeeds for a visual task. No real install runs in tests. |

### D10. Threat model (security-and-hardening)

Trust boundaries: the optional Playwright package and its downloaded Chromium (supply chain), task declarations (origins, needs — untrusted input), pages under test (hostile content: scripts, redirects, exfiltration attempts), and evidence bytes (untrusted until hashed).

- **Supply chain**: exact pin `playwright@1.65.2`; only the named install commands run (`npm install --save-optional --save-exact` and the official `playwright install chromium`); no other install script is executed by this task. The adapter never installs silently (D3).
- **SSRF / egress**: two-layer allowlist (manager wrapper + `page.route`, D5); Chromium runs headless with no profile persistence; fixture tests bind loopback only.
- **Isolation breach**: fresh context per task, deleted on close (D4); no shared storage or cookies between tasks by Playwright construction.
- **False pass**: navigation/screenshot/record failures throw → `failed`; absence → `unsupported` with reason; the evidence `checkResult` reason rules still refuse a reasonless non-pass.
- **Untrusted page content**: screenshots and DOM results are data, never instructions; no `page.evaluate` of page-supplied code beyond navigation/screenshot in the check path.

### D11. Platform differences (ADR-023)

- **Linux**: Chromium headless shell runs under the sandbox/home-hidden worker model (ADR-022); the adapter itself spawns no user-visible process beyond Playwright's.
- **macOS**: same adapter; Chromium download is the macOS build; `page.route` enforcement is identical. Not yet runtime-verified (owner-run acceptance).
- **Windows**: same adapter over the named-pipe transport Playwright uses locally; the per-attempt Unix socket path remains unavailable on Windows (M1-era limit, unchanged here) — `browser.check` over MCP still runs controller-side because the adapter lives in the controller process.

### D12. Test strategy

- **Default suite (no Playwright needed)**: fake-driver tests inject a structural fake of the Playwright surface (browser/context/page/route/screenshot) so capability declaration, isolation, allowlist abort, screenshot-to-evidence handoff, not-installed reporting and registration gating are proven without a browser or network. `loadPlaywrightEngine` with an absent module is exercised through the injectable importer seam.
- **Opt-in real-browser tests** (`DEVWEFT_BROWSER_TESTS=1`, skipped with a clear message otherwise, and skipped when the package or browser download is absent): serve a fixture page from `127.0.0.1` via `node:http`, run a visual check through the manager, and assert a PNG screenshot is recorded as evidence; assert cookies do not carry over between two real contexts; assert an undeclared-origin request is aborted at `page.route`.
- **No-network rule**: tests never touch the public internet; the only servers are loopback fixtures.

## Open questions settled

- **Capture the URL for `runDomCheck` / `runVisualCheck`**: the M3-07 port's checks take no URL, so the adapter navigates to the task's first effective allowlisted origin, passed to `newContext` via an adapter-level `open(taskId, origins)` preload used by `serve`/the MCP seam path; direct port callers without a preload navigate to `about:blank` and the screenshot captures the blank page. (Mechanics in D7; the port shape itself is unchanged.)
- **Does the adapter declare `crossBrowser`?** No (D2): Firefox/WebKit are not installed by this task, and an undeclared-but-needed capability is the honest `unsupported`, per the living spec.
- **Where does the screenshot hash reach the check result?** The injected evidence sink returns the recorded hash; the adapter surfaces it on the context for the manager's evidence handoff (M3-07 D4 shape). Without a sink the check passes with no evidence reference — recorded here as an accepted developer/degraded mode, never used by `serve`.
- **Boundary check and `optionalDependencies`**: `check-boundaries.ts` counted only `dependencies` + `devDependencies`, so the declared optional `playwright` import failed the boundary check. One line was added to count `optionalDependencies` too (the otherwise-correct behaviour; `check-boundaries.test.ts` still passes). Recorded as a deviation in the worker report.

## Architect review (2026-12-10)

Accepted with a fix. The allowlist route was installed per page (`page.route`), which misses popups and later pages, and service-worker requests bypass routing. The route now lives on the BrowserContext, and contexts are created with `serviceWorkers: block` and `acceptDownloads: false` (test asserts both; fails without the fix). Playwright 1.65.2 is an exact-pinned optional dependency (Apache-2.0, approved under the 2026-12-10 core rule, OA-14); nothing installs browsers automatically, and absence reports `not installed` with an offer. THIRD-PARTY-NOTICES regenerated with the release renderer.
