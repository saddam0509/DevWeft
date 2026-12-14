# Proposal

## Why

The Web UI Settings area currently shows only a one-line device summary and the doctor report. The remote-access pairing flow (DW-019), the device profile (DW-016) and local-model recommendations (DW-018) all exist server-side — pairing issuance/revocation/status routes, `GET /v1/device`, and the pure `localmodels/` recommendation module with its download offer — but the web UI exposes none of them. A user who wants to pair a phone, see what this machine can run, or pick a local model must drop to the CLI. This change adds the three surfaces in the Settings area, keeping every read honest: unknown readings render `--`, a pairing code lives only until its expiry, and a local model is recommended only when it fits this device and is eligible.

## What Changes

- **Settings › Security**: remote-access state over the existing `GET /v1/remote/access` — off by default and never public; "Create pairing code" (`POST /v1/remote/pairing`, local scope) shows the one-time code with an expiry countdown, removed from the DOM after expiry or close, never logged and never put in storage; paired devices listed by session hash prefix and expiry, each with a confirm-gated Revoke (`POST /v1/remote/revoke`); a read-only policy summary (spend policy DW-023, sandbox level, approval default) from existing config/doctor data.
- **Settings › Device**: CPU, RAM, GPU/VRAM and disk from `GET /v1/device` with sample ages and the recommended worker count + reasons; unknown values show `--`.
- **Settings › Local models**: a recommendations table (model, fit, quantisation, context, tool support, why) from a new read-only `GET /v1/local-models` route through the existing seam pattern, plus text-only "how to install" guidance. Nothing auto-installs; installing a model requires owner approval.
- Tabs inside the existing Settings section (General, Security, Device, Local models); no new SectionId, no new navigation area.

Out of scope: enabling remote mode from the UI (serve-time flag/hosts stay the only switch), redeeming a pairing code in the browser, persisting any pairing code, installing or downloading models, editing config values from these views, a CPU/GPU live sample stream (ages come from per-fetch timestamps), and any change to the TUI or CLI surfaces.

## Capabilities

### New Capabilities

- None. The change extends the living `web-ui` capability.

### Modified Capabilities

- `web-ui`: adds the Settings › Security (remote pairing + policy summary), Settings › Device, and Settings › Local models requirements.

## Impact

- `packages/web/src/`: new `security-model.ts`, `device-view-model.ts`/`local-models-model.ts` parsers and `security-view.tsx`, `device-view.tsx`, `local-models-view.tsx`; `settings-view.tsx` gains the tabs; `api.ts` gains same-origin calls; one `.sec-` CSS block appended at the end of `styles.css`.
- `packages/web/test/`: new `security-model.test.ts`, `device-view.test.ts`, `local-models.test.ts`, plus settings-tab coverage.
- `packages/devweft/src/api/api.ts`, `cli/serve.ts`: one new read-scope `GET /v1/local-models` route and its injected seam, mirroring the device seam; one new route test.
- No new npm dependency, no paid service, no telemetry, no credential handling change. Pairing issuance is local-scope server-side; the browser never stores the code.

## Traceability

- **PRD**: DW-016 (device profile and concurrency), DW-018 (local models), DW-019 (remote access pairing), DW-023 (free-only/no-spend policy).
- **ADR**: ADR-018 (loopback API + admission), ADR-019 (web UI), ADR-027 (remote access: pairing, hashes only, local revocation), ADR-021 (eligibility: fit never bypasses `eligible()`), ADR-023 (cross-platform device/local behaviour), ADR-035 (no telemetry).
- **EXECUTION.md**: no scenario text changes; the new views exercise the existing unadmitted/authority scenarios through the consumed routes.
- **GitHub issue**: none yet (worker task R-N05; issue opened by the lead architect at integrate time).

## Owner approval

None required. No new dependency, no ADR change, no spend, no install, no protected GitHub setting. Pairing codes issued during verification stay on the copied test home and are revoked/expired locally only; no real external device is paired.
