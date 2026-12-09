# Design

## Context

Workers need a browser for UI checks and reviewers need evidence they can trust; see `proposal.md` (Why, What Changes). ADR-026 decided capability-routed engines, per-task isolation, a route-level origin allowlist and loopback-only access. The browser gate (`docs/research/evidence/browser_gate.mjs`, 2026-12-08) verified on Linux: Lightpanda 1.0.2 served CDP on `127.0.0.1` and Playwright drove it unmodified (~30 MB resident vs ~270 MB Chromium); its screenshot call succeeded but ignored CSS (red page rendered white), so a successful light-engine screenshot is not visual evidence; separate Chromium contexts shared no cookies; and without route-level allowlisting a page's cross-origin POST reached the target, with allowlisting it never arrived. Walking the gate's mutants (`nofallback`, `noroute`, `sharedctx`) is the reference for the routing, allowlist and isolation scenarios in the specs. This module sits behind the `BrowserEngine` port (ADR-026 reversal note); scheduling and the evidence model do not change when engines change.

Consumed contracts (reference by name, not restated): `SandboxBackend.run` (capability `worker-sandbox`, ADR-022), `redact()` / `log()` (capability `logging`, ADR-033), `Config.get()`, `Platform.paths()`, `registerDoctorCheck()`, and the `events` table (capability `task-lifecycle`, ADR-017).

## Goals / Non-Goals

**Goals:**

- Make ADR-026's routing, isolation, allowlist and evidence rules testable as deterministic scenarios with no model calls.
- Keep the light engine for cheap DOM checks while guaranteeing visual, layout, PDF and E2E evidence only ever comes from a full engine.
- Make unsupported an explicit, reasoned outcome — never a silent skip.

**Non-Goals:**

- Choosing the test framework for user projects, cloud browsers, or bundling any engine (proposal: Out of scope).
- Implementing the `BrowserManager` / `Evidence` modules (M0 is documentation only).
- Resolving the owner-parked Lightpanda licence position (see Open questions).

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

## Decisions

### Engine-capability matrix

Each engine declares its capability set (ADR-026); routing considers only declared, per-release and per-OS verified capabilities (ADR-023). Lightpanda is the light engine, run as an external unmodified binary over CDP on loopback; Chromium through Playwright is the full engine; Firefox/WebKit through Playwright are optional cross-browser engines. "Cheapest" means the light engine before the full engine, and among full engines the one already installed that qualifies.

| Capability | Lightpanda (light) | Chromium via Playwright (full) | Firefox / WebKit via Playwright (optional full) |
|---|---|---|---|
| DOM | Yes (gate-verified) | Yes | Yes |
| JavaScript | Yes (gate-verified) | Yes | Yes |
| Forms | Yes (gate-verified) | Yes | Yes |
| Request routing | Yes — CDP route abort used by the gate | Yes | Yes |
| Cookies | Yes — per-context | Yes | Yes |
| Faithful screenshot | **No** — call succeeds, CSS ignored (gate finding) | Yes | Yes |
| PDF | No (not declared) | Yes | Yes |
| Layout | No (not faithful) | Yes | Yes |
| Cross-browser | No | No (Chromium only) | Yes |

### Routing rule (decision table)

A task declares the capabilities it needs; the manager picks the cheapest installed engine covering all of them (ADR-026). Visual, layout, PDF and E2E needs always force a full engine.

| # | Task needs | Cheapest qualifying engine | On engine error / crash | If none installed |
|---|---|---|---|---|
| 1 | DOM / JavaScript / forms only | Lightpanda if installed, else Chromium | Fall back once to Chromium, logged with reason; if that fails, `failed` | `unsupported` (+ offer install, consent only) |
| 2 | Visual / faithful screenshot | Chromium via Playwright | `failed` with reason — never the light engine | `unsupported` (+ offer install) |
| 3 | Layout | Full engine (Chromium) | `failed` — never the light engine | `unsupported` (+ offer install) |
| 4 | PDF | Full engine (Chromium) | `failed` — never the light engine | `unsupported` (+ offer install) |
| 5 | E2E | Full engine (Chromium) | `failed` — never the light engine | `unsupported` (+ offer install) |
| 6 | Cross-browser | Firefox/WebKit via Playwright if installed | `failed` with reason | `unsupported` (+ offer install) |
| 7 | Any need no installed engine covers | — | — | `unsupported` with reason; never skipped silently |

### Per-task isolation and origin allowlist

Each acquire creates a fresh context (Chromium) or temporary profile (light engine), deleted on `release` and discarded on crash, so no cookie or storage carries between tasks (ADR-026, ADR-022). A route handler on that context aborts every request whose origin is not in the task's declared `origins` before it reaches its target — CORS does not prevent writes, so blocking must happen at the routing layer (gate finding). Production origins require explicit approval recorded before they are allowlisted. Test credentials come only from the task's approved scope.

### Loopback binding and install consent

DevWeft starts the engine bound to `127.0.0.1` and hands the worker only that endpoint (ADR-026); on all platforms the engine is never bound to `0.0.0.0`. No engine is bundled; when none qualifies the system offers the engine install (`playwright install chromium` or the Lightpanda release download) and installs only after the user agrees (DW-016).

### Evidence storage and verification

Screenshots, traces, HAR files and logs are stored by SHA-256 content hash and linked to task and attempt as `events`-table rows (ADR-026, ADR-017, capability `task-lifecycle`). Textual evidence passes through `redact()` before hashing and storage, so the recorded SHA-256 is of the stored, redacted bytes (ADR-033, capability `logging`). Verification recomputes the hash: unchanged matches, altered or missing content fails and is reported, never silently accepted.

### Platform differences (ADR-023)

- **Linux (Tier 1):** the only platform the browser gate actually ran on. Engines run inside the L1 whole-process `SandboxBackend` where available (bubblewrap); where L1 cannot start, DevWeft says so and offers labelled L0 — it never silently runs unsandboxed under an L1 label (ADR-022).
- **macOS arm64 (Tier 1):** L1 via Seatbelt; engines still loopback-only. Capability claims stay unverified per release/OS until CI per ADR-023.
- **Windows x64 (Tier 2, reduced isolation):** L0 only (labelled); loopback binding and consent rules are identical, but the worker-process sandbox layer is absent — the browser gate has not run there, so engine capability claims are unverified until CI proves them.
- Windows/macOS Lightpanda availability and Playwright behaviour are unverified; claims are recorded per release and per OS, not assumed.

### Alternatives considered

- **Chromium only** — rejected as the only engine: ~9× memory per instance on low-end hardware (270 MB vs ~30 MB in the gate); kept as the full engine (ADR-026 alternative B).
- **Lightpanda only** — rejected: no faithful rendering, so no visual evidence (ADR-026 alternative C).
- **Try light engine, fall back on any error** — rejected for evidence tasks: the light engine returned a wrong screenshot without an error (ADR-026 alternative D). Fallback survives only for DOM tasks, logged.

## Risks / Trade-offs

- [Light engine silently produces unfaithful output] → It declares no faithful-screenshot, PDF or layout capability, so routing cannot select it for those checks; the gate's pixel probe is the regression check.
- [A crashed engine leaves a half-written or stale context] → Contexts are per-task and discarded on crash/release; the next task always gets a fresh one.
- [Evidence tampered or lost after recording] → Content-hash verification fails loudly on mismatch or missing file; evidence is never accepted on trust.
- [Screenshots and traces can show secrets on screen and cannot be redacted] → Textual evidence is redacted before hashing (so the recorded SHA-256 covers the stored, redacted bytes), but pixels cannot; mitigated by limiting test credentials to the task's approved scope (ADR-026), keeping evidence local-only on the machine, and having the support bundle list evidence before including it (capability `logging`, ADR-033).
- [Origin allowlist bypass via redirects or non-HTTP schemes] → Aborts happen at the routing layer for every request; redirects to undeclared origins fall under the same check. Scheme handling for `ws`/`wss` is an Open question.
- [Two engines to keep compatible with Playwright's CDP use] → Accepted by ADR-026; capabilities are per-release verified, and a capability change alters the table, not the scheduler.

## Open questions

- **Lightpanda AGPL position (parked for the owner):** ADR-026 records Lightpanda as an external unmodified binary over CDP, never bundled, with the licence (AGPL-3.0) position still to be confirmed by the owner. This change proceeds on that basis; production use of the light engine waits on the owner's confirmation.
- **ADR conflicts:** none found. ADR-026, ADR-022, ADR-023 and ADR-033 are consistent with this design; where ADR-022's sandbox is unavailable on a platform, the behaviour is the labelled fallback ADR-022 itself prescribes, not a divergence.
- **WebSocket origins:** whether the allowlist must also match `ws`/`wss` upgrade requests, and how subresource redirects are classified, is left to implementation against the same abort-first rule — it does not change the specs above.
- **Cost metric for "cheapest":** the design orders light before full and installed before not-installed; a measured cost model (e.g. memory/start time per release) belongs to implementation, gated by the same routing scenarios.
