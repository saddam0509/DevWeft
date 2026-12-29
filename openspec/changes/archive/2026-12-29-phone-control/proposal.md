# Proposal — phone-control

## Why

The owner wants to control DevWeft fully from a phone (2026-12-29): watch, approve, create tasks, chat about specs and steer workers. One-time Tailscale setup and browser install are accepted; no app store. Today remote sessions may only read and approve (ADR-027), the web UI is not installable, and nothing alerts the owner when a task needs them.

## What changes

- New `operate` scope for remote sessions: everything except a short local-only list (secrets, pairing and remote settings, isolation-weakening settings, skill and plugin approval).
- Passkey (WebAuthn) re-confirm on the phone before merge into a target branch and project removal.
- Installable web app: manifest, icons, a service worker that caches only the app shell.
- Opt-in Web Push for: task awaiting review, worker failed or stalled, merge ready, worker question.
- Phone views for steering workers: live session screen with a key bar, and chat.
- Tailscale setup guide and a real-phone acceptance run.

## Out of scope

Native or store apps; hosted relays or public tunnels; listening on the LAN; bundling Tailscale; widening scopes for sessions paired before this change; offline use of project data.

## Owner approval

- ADR change: ADR-046 amends ADR-027, approved by the owner 2026-12-29.
- No new dependency planned (WebAuthn and Web Push on `node:crypto`). If one turns out necessary it becomes an OWNER-ACTIONS item first.
- No spend: Tailscale free plan; push services are free.

## Traceability

- PRD: DW-019 (remote access), DW-003 (web UI), DW-022 (security).
- ADRs: ADR-046 (new), ADR-027 (amended), ADR-018 (admission), ADR-019 (web UI, CSP), ADR-044 (live sessions), ADR-035 (no telemetry: push is opt-in, user-initiated alerts only), ADR-023 (platforms).
- GitHub issue: none yet.
- EXECUTION.md: remote-access scenarios; web UI phone layout.
