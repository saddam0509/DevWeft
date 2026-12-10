# Proposal

## Why

Worker UI checks need a browser selected honestly: capability-declared engines, the cheapest qualifying one, full engines for visual/full-fidelity work, `unsupported` never disguised as a pass, per-task isolation, a declared-origin allowlist and loopback-only binding (DW-016, DW-017, DW-023, DW-024; ADR-022, ADR-023, ADR-026). The living `browser-manager` spec is already approved; M3-07 implements its engine-independent core over a `BrowserEngine` port with no engine adapter and no new dependency, so capability routing, evidence handoff and failure honesty are testable before OA-14 picks an engine.

## What Changes

- **New `browser` module** (`packages/devweft/src/browser/`, port per ADR-029): a caller-supplied registry of engines behind the `BrowserEngine` port. Each engine declares capabilities (DOM, JavaScript, forms, request routing, cookies, faithful screenshot, PDF, layout, cross-browser), a cost class, a fidelity class and its binding; routing claims only declared capabilities.
- **Selection**: cheapest qualifying engine wins (cost class, then registry order); visual, faithful-screenshot, layout, PDF, E2E and cross-browser needs only ever select a full engine. Nothing qualifying yields an `unsupported` check result naming the missing capability — never a pass, never a silent skip.
- **Failure honesty**: fallback after an error or crash is DOM-only and records an event; a crash mid-check ends the attempt `failed` with the reason and discards its context; both engines failing yields `failed`, not passed.
- **Isolation and network bounds**: every task attempt gets a fresh context (no shared cookies or storage, deleted on release); requests to origins not declared for the task are aborted at the routing layer; production origins need recorded explicit approval; any non-loopback binding is refused and workers receive only the `127.0.0.1` endpoint.
- **Detection without install**: an empty registry reports "no engine installed" and offers installation; nothing is ever bundled or installed silently — install runs only after user agreement, and only the agreed engine.
- **Evidence handoff**: check outcomes are handed to the M3-06 `evidence` module only through its public `index.ts` (`EvidenceStore.checkResult`), so `passed` | `failed` | `unsupported` validation and reason rules stay in one place.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This change implements the approved living `browser-manager` spec as written (`skip_specs: true`); the port shape, result shapes and mechanics are implementation detail settled in `design.md`.

## Impact

- Code: new `packages/devweft/src/browser/` (`browser.ts`, `index.ts`, `browser.test.ts`); read-only use of `evidence/index.ts` types. No store schema change (Store: none).
- No engine adapter: no Playwright, Lightpanda or any other dependency, no network calls, no child processes (OA-14 pending); tests use in-memory fake engines that implement the port.
- No CLI or API route in this task: only the running controller (`devweft serve`) may open the store (ADR-017), and this module never calls `openStore`; engine registration is caller-supplied, so no mutation path exists here.
- Node built-ins only; no credentials read or stored.

## Traceability

- PRD: DW-016, DW-017, DW-023, DW-024 (as cited per requirement in `openspec/specs/browser-manager/spec.md`).
- ADRs: ADR-026 (browser manager), ADR-022 (worker isolation), ADR-023 (platform matrix). Also ADR-017 (single writer), ADR-029 (module port shape).
- GitHub issue: #46.
- EXECUTION.md scenario 7 (browser fallback is capability-aware; unsupported tests explicitly marked).
- Living specs implemented: `browser-manager` (all 25 scenarios — named tests, except the three adapter-deferred ones noted in `design.md`); consumed: `test-evidence` (check results through `evidence/index.ts`).
- OWNER-ACTIONS: OA-14 (approve a browser engine dependency) — pending; adapters are a later task after OA-14.
- Depends on: M3-06 evidence module. Parallel: M3-02, M4-02 (no shared files).

## Out of scope

- Engine adapters (Playwright/Chromium/Firefox/WebKit, Lightpanda or other) and the "Chromium through Playwright" outcome itself — a later task after OA-14 approval (design D10 defers the named-product scenario).
- Real network routing, real browser processes, screenshots/PDF bytes: the port's `route`/`runCheck` operations are the boundary adapters implement.
- Serving the manager over the loopback API or CLI; engine install execution (only the offer/agree/decline decision logic is core logic here).
- Editing ADRs, `openspec/specs/`, status or handover files (architect at integration).

## Owner approval required

None for this core: no new dependency, ADR change, spend, install or GitHub setting. The engine dependency itself stays behind OA-14.
