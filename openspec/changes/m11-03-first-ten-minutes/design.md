# Design

## Context

See proposal.md — Why. Existing artefacts: `docs/operations/MANUAL-TEST-GUIDE.md` (full walkthrough), `docs/operations/RELEASE-0.1-RUNBOOK.md` (gate), setup wizard and dashboard already shipped in Wave 9/10 (`packages/web`), screenshot evidence pattern under `docs/research/evidence/ui-m10-03/` (390/1440, light/dark, `manifest.txt`).

## Goals / Non-Goals

**Goals:**
- One short path a student can finish in about ten minutes without reading the full manual guide.
- README shows the product visually with redacted, reproducible screenshots.
- Commands stay copy-pasteable on Linux (primary owner machine); note macOS/Windows differences only where paths differ.

**Non-Goals:**
- Changing wizard or dashboard code.
- Automating screenshots in CI (manual or existing local capture scripts are enough).
- Replacing the manual test guide.

## Decisions

1. **Guide location:** `docs/operations/FIRST-10-MINUTES.md`, linked from README near the existing MANUAL-TEST-GUIDE link. Keeps ops docs together and avoids bloating README beyond a short summary + screenshots.
2. **Task path:** Prefer the documented `local/fake-runner` / scratch-repo flow from MANUAL-TEST-GUIDE §3 so the first task needs no paid model. Mention where a real OpenCode worker would appear after discovery without requiring it for the ten-minute path.
3. **Screenshots:** Reuse naming `*-390-*.png` / `*-1440-*.png` and `manifest.txt` as in `ui-m10-03`. Capture wizard (detect + done or first step) and dashboard. Redact: no API keys, vault values, absolute home usernames beyond `~`, private project names. Prefer fixture/demo project names (`demo`).
4. **Capture method:** Playwright or existing local web capture if available in-repo; otherwise document the viewport sizes and that the worker used a local `devweft serve` + browser. No new dependency.

## Risks / Trade-offs

- [Stale screenshots after UI polish] → Manifest records commit SHA and date; Wave 11 a11y may refresh later.
- [Secrets in screenshots] → Checklist in tasks; reject any image with key-looking strings before commit.
- [Guide drifts from MANUAL-TEST-GUIDE] → First-10 points to the long guide for deeper steps; keep commands aligned with §0–§3.

## Migration Plan

Docs-only merge into `docs/foundation`. No runtime migration. Rollback = revert the commit.

## Open Questions

None.
