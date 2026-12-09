# Proposal

## Why

Workers need a browser for UI checks and tests, and reviewers need evidence they can trust. ADR-026 decided the engines, capability routing, isolation and origin allowlist. This change makes them testable, including the honest "unsupported" outcome required by EXECUTION.md scenario 7.

## What Changes

- **browser-manager:**
  - Engines declare their capabilities: DOM, JavaScript, forms, request routing, cookies, faithful screenshot, PDF, layout, cross-browser.
    - Light engine: Lightpanda, as an external unmodified binary on loopback.
    - Full engine: Chromium through Playwright.
  - A task declares the capabilities it needs, and the manager picks the cheapest engine that has all of them.
  - Visual, layout, PDF and E2E checks always use a full engine.
  - Fallback after an error is allowed only for DOM tasks, and the reason is logged. When no engine qualifies, the check is marked unsupported, never skipped silently.
  - Each task gets a fresh context or profile, deleted afterwards.
  - An origin allowlist aborts every request to an undeclared origin. Production origins need approval.
  - The engine is bound to `127.0.0.1`; the worker gets only that endpoint.
  - No engine is bundled. Installation happens only after the user agrees.
- **test-evidence:**
  - Screenshots, traces and HAR files are stored by content hash and linked to the task and attempt as events.
  - Evidence passes through the redactor where it is text.
  - Each check result is `passed`, `failed` or `unsupported`, with the reason.

## Capabilities

### New Capabilities

- `browser-manager`: engine capabilities, routing, fallback, per-task isolation, origin allowlist, loopback binding, install consent.
- `test-evidence`: evidence storage, hashing, linking, check results.

### Modified Capabilities

- (none)

## Shared contracts

Owned here:

- `BrowserManager.acquire({ taskId, needs: Capability[], origins: string[] }) -> { engine, endpoint } | { unsupported: reason }`.
- `BrowserManager.release(taskId)`.
- `Evidence.record({ taskId, attempt, kind: screenshot|trace|har|log, path }) -> { sha256 }`.
- Check result: `{ check, status: passed|failed|unsupported, reason?, evidence: sha256[] }`.

Consumed:

- `SandboxBackend.run` (change `worker-execution-sandbox`).
- `redact()`, `log()`, `Config.get()`, `Platform.paths()` and `registerDoctorCheck()`.
- The `events` table (capability `task-lifecycle`).

## Impact

- Future `BrowserManager` and `Evidence` modules. Playwright and Lightpanda are optional and installed only with consent. The Lightpanda AGPL position is still for the owner to confirm (parked).
- M0: documentation only.

## Traceability

- PRD: DW-017 (browser testing), DW-022, DW-023, DW-024.
- ADRs: ADR-026, ADR-022, ADR-023, ADR-017, ADR-033.
- GitHub issue: #8.
- EXECUTION.md scenarios: 7 (capability-aware fallback, evidence, unsupported marked).

## Out of scope

Choosing the test framework for user projects. Cloud browsers. Bundling engines.

## Owner approval required

None for this documentation change. Lightpanda's licence position remains parked.

## Acceptance criteria

1. Routing scenarios: the cheapest qualifying engine is chosen; visual, layout and PDF checks use a full engine; DOM fallback is logged; with no qualifying engine, the check is `unsupported`.
2. Isolation scenarios: no cookie carries over between tasks, and a request to an undeclared origin is aborted.
3. Evidence is hashed, linked to task and attempt, and verifiable. A changed file no longer matches its hash.
4. With no engine installed, DevWeft offers the install and never installs silently.
5. The contracts appear verbatim in design.md.
6. `openspec validate browser-evidence --strict` passes.
