# ADR-026 — Browser manager: capability-routed engines, per-task contexts, origin allowlist

Date: 2026-12-08 | Status: **Proposed — awaiting owner ratification** (recorded under the owner's instruction to keep developing while away; resolves the browser-manager part of DW-ADR-011) | Decision owner: DevWeft product owner.

## Context

DW-017 requires a lightweight browser for supported DOM tasks, full Chromium/Playwright for visual and E2E checks, fallback and reproducible artefacts. EXECUTION.md: browser fallback is capability-aware and unsupported tests are marked, not skipped. SKILLS-AND-SECURITY: isolated browser profiles and test credentials, no production mutations by default. DW-016: no installs without asking.

## Evidence

- Candidates (GitHub API, read 2026-12-08): Lightpanda (AGPL-3.0, Zig; CDP server, MCP server, fetch); Playwright (Apache-2.0); Playwright CLI (Apache-2.0; CLI plus skills, which its README says costs fewer tokens than MCP for coding agents); Vercel Agent Browser (Apache-2.0, Rust).
- [Browser gate](../research/evidence/browser_gate.mjs), 2026-12-08, already-installed Lightpanda 1.0.2 and Playwright 1.65.1 with its headless Chromium, loopback only, no model calls: 8/8 checks, 3/3 mutants killed (capability routing, origin allowlist, shared context).
  - Lightpanda served CDP on 127.0.0.1 in ~80 ms; Playwright drove it unmodified: click, JavaScript DOM update, form fill and POST to a loopback API.
  - Resident memory: Lightpanda ~30 MB vs Chromium headless ~270 MB.
  - **Finding:** Lightpanda's screenshot call succeeds (1920×1080 PNG) but ignores CSS — a red page background came out white; Chromium's was red. A successful call is not visual evidence.
  - Visual task routed to Chromium produced PNG evidence.
  - Separate Chromium contexts did not share cookies.
  - **Finding:** without request routing, a page's cross-origin POST reached the "production" server even though the browser blocked reading the reply (CORS does not prevent the write); with route-level allowlisting it never arrived.

## Alternatives

A. **Manager with engines behind a `BrowserEngine` port, routed by declared capability: Lightpanda for DOM tasks, Playwright Chromium for visual/E2E; per-task contexts; route-level origin allowlist. Chosen.**
B. Chromium only. Rejected as the only engine: ~9× memory per instance on low-end machines; kept as the full engine.
C. Lightpanda only. Rejected: no faithful rendering, so no visual evidence.
D. Try light engine, fall back on error. Rejected for evidence tasks: the light engine returned a wrong screenshot without an error.

## Decision

- **Engines:** each declares a capability set (DOM, JavaScript, forms, request routing, cookies, faithful screenshot, PDF, layout, cross-browser), verified by the gate per release and per OS (ADR-023).
  - Light: Lightpanda, as a separate unmodified executable over CDP on loopback; never bundled in DevWeft's binary (AGPL-3.0; licence position to be confirmed by the owner).
  - Full: Chromium managed by Playwright; Firefox/WebKit optional for cross-browser checks.
- **Routing:** a task declares needed capabilities; the manager picks the cheapest engine that has them all. Visual, layout, PDF and E2E evidence always use a full engine. Falling back after an error is allowed only for DOM tasks and is logged with its reason. If no engine qualifies, the check is marked unsupported.
- **Per-task isolation:** a fresh context (or temporary profile) per task, deleted afterwards; no shared cookies; test credentials only from the task's approved scope.
- **Origin allowlist:** every request outside the task's declared origins is aborted at the routing layer (default: the app under test on loopback). Production origins need explicit approval.
- **Agent access:** workers drive the browser through Playwright CLI by default (fewer tokens) or MCP where an agent needs persistent page state; DevWeft starts the engine, binds it to 127.0.0.1 and hands the worker only that endpoint.
- **Evidence:** screenshots, traces and HAR files are stored with content hashes and linked to the task in the store (ADR-017).
- **Installs:** no engine is bundled; DevWeft offers `playwright install chromium` or the Lightpanda release download only after the user agrees.

## Consequences

- Cheap DOM checks run on low-end hardware; visual proof stays faithful.
- Two engines to keep compatible with Playwright's CDP use; Lightpanda coverage of complex sites is narrower.
- Not verified: Windows and macOS, Lightpanda on real-world sites, Playwright CLI and MCP driven by real agents, Firefox/WebKit, the AGPL position (parked for the owner), browsers inside the L1 sandbox (ADR-022).

## Reversal

Engines sit behind the `BrowserEngine` port with declared capabilities; adding Agent Browser, Firefox or dropping Lightpanda changes the capability table, not the scheduler or evidence model.
