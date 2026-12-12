# Design

## Context

See proposal.md — Why. Living specs already require a web doctor view and `devweft tui --setup`; implementation lags. `Platform.doctor()` and `packages/devweft/src/tui/setup.ts` are the reuse points. Settings is the last non-live shell section (`LIVE_SECTION_IDS` omits it). No `/v1/doctor` route exists today.

## Goals / Non-Goals

**Goals:**
- Thin read API over `Platform.doctor()` for web and any future clients
- Live Settings view that hosts doctor + device/project context
- TUI `--setup` and palette Setup walk using existing wizard helpers

**Non-Goals:**
- New doctor checks or outbound destinations
- Writable trust / repository settings
- Separate sidebar "Doctor" nav item (Settings hosts it)
- Grok cutover or OA-20 work

## Decisions

1. **`GET /v1/doctor` (read scope)** — Call `platform.doctor()` inside serve/API with the same roots the CLI doctor uses. Return JSON shaped like `DoctorReport`. Prefer serve-held Platform instance over opening the store. Alternative rejected: scraping CLI stdout (brittle, not admission-scoped).

2. **Doctor lives under Settings** — Avoid a fourteenth sidebar entry; map the living "doctor view" scenario to Settings. Palette `settings` opens the same view. Alternative rejected: dedicated Doctor section (duplicate of Settings fixture intent).

3. **Device summary from discovery** — Reuse `GET /v1/setup/discovery` `device` field when present; on 404/unreachable show explicit unavailable. Do not invent a second device endpoint.

4. **TUI setup walk** — Add `--setup` to `parseArgs` in `cli/tui.ts`. Non-interactive/`--setup`: fetch four routes, `wizardStepsToTuiState`, print `wizardLine` (or per-step lines) to stdout, exit 0 even if some steps are unavailable. Interactive palette Setup: same fetch + show results in a bounded overlay or status lines without secrets. Reuse `LoopbackClient` already used by TUI.

5. **Platform differences** — Doctor report already encodes OS-specific checks (WSL mounts, Windows ACL, macOS version). API and UI only display; no OS branching in the SPA.

6. **Contract note** — Append `GET /v1/doctor` to `UX-API-CONTRACTS.md` so web/TUI stay aligned (architect-owned doc; include in allowed files).

## Risks / Trade-offs

- [Risk] Serving doctor from a cold Platform without registered module checks → Mitigation: use the same Platform wiring `serve` already builds for CLI doctor parity; assert at least paths/outbound in tests.
- [Risk] Settings grows into a dump → Mitigation: device + project context + doctor only; no mutation forms for refused settings.
- [Risk] Interactive Ink overlay for setup competes with mission-control focus → Mitigation: prefer printed/status walk for `--setup`; palette path may reuse the same non-fullscreen walk then return to MC.

## Migration Plan

Ship behind normal `docs/foundation` merge. No schema migration. Rollback = revert the change; clients treat missing `/v1/doctor` as doctor-unavailable (scenario covered).

## Open Questions

None that block specs or tasks.
