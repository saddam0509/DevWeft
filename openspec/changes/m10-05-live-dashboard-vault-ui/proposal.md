# Proposal: M10-05 Live dashboard, TokenEconomizer panel and vault page (web) (#96)

## Why

The M9-01 web shell shipped a dashboard that feature-detects `GET /v1/dashboard` and falls back to contract fixtures while the route is absent, and a Vault section that renders the coming-next placeholder. The backend routes now exist: the dashboard seam (M9-03) serves live agents, task counts, provider health and quota, recent escalations and free/paid runs — optionally including TokenEconomizer measurements (M10-01, ADR-042) — and the key-vault routes (M9-02, ADR-041) serve status, metadata-only key lists and consent-gated mutations. M10-05 makes the web UI use them: remove the fixture fallback once the route answers, keep the board honest for count-only states, surface the TokenEconomizer panel without ever estimating savings, and replace the Vault placeholder with a real page that never echoes a secret.

## What Changes

- **Live dashboard refresh**: `loadDashboard()` treats only 404/501 as "route absent" (fixture + banner); a network failure with no data is the classified unreachable failure. The dashboard view refreshes on task events over the existing `/v1/events` SSE stream and every 10 s. Unknown values render `—`.
- **TokenEconomizer panel**: a new panel reads `dashboard.tokenEconomizer` rows (project, host, sessions, effective tokens, overhead tokens, facts injected, nudges, tool-prune proposal count) and always shows "proposals are never applied automatically". When the field is absent/empty it shows a calm empty state linking to Setup > Agent plugins. No savings figure is ever estimated or derived.
- **Count-only board fix**: a state column with a count but no agent cards (e.g. `draft 2`) shows the count and a "view in Tasks" link filtered to that state instead of "No tasks in this state."; the empty text remains only for a genuine zero.
- **Vault page**: `GET /v1/vault/status` shows the backend kind and locked state; `GET /v1/vault/keys` lists provider, label, last-4 fingerprint and added time. Add a key via a password field (`POST /v1/vault/keys`), verify via the key command (`POST /v1/vault/keys/:id/commands`), remove behind a confirm dialog (`DELETE`). Export/import (`POST /v1/vault/export|import`) require a passphrase field and show the returned file path only. Secrets are never echoed, logged or stored by the page.
- **Registration**: `vault` becomes a live section (`sections.ts`); the vault fixture entry is removed from `fixtures.ts`. The view switch in `main.tsx` gains additive wiring only (mount the vault container) — see design D1 for why this one additive hunk is unavoidable.
- Every state (loading, empty with CLI hint, error with the server message, success) is rendered, labelled and keyboard-reachable, works at 390/1024/1440 in both themes, and respects reduced motion. No new dependency; M9-01 tokens/components only.

## Out of Scope

- Any backend change: the routes, seams and redaction already exist (M9-02/M9-03/M10-01). No `packages/devweft` edit.
- Providers, Roles, Recipes and Settings pages (later tasks); the Setup > Agent plugins catalogue page itself — the TokenEconomizer empty state links to it by name and the CLI (`devweft setup plugins`).
- Top-level navigation from the dashboard to a Tasks view pre-filtered by state: `main.tsx`/`tasks-view.ts` are not editable in this task, so the board link navigates to Tasks and carries the state filter in the URL (`?state=`); applying it on load is recorded as a follow-up for the architect (design D5).
- Rotating a key from the web page (the CLI owns rotate); only add/verify/remove/export/import.

## Traceability

- PRD: DW-006 (secure credential handling — vault page, last-4 only), DW-003 (web UI control surface), DW-024 (review/escalation visibility), DW-021 (accessibility), DW-022 (failure states explicit).
- ADRs: ADR-041 (key vault decision 2, premium UX decision 1), ADR-042 (TokenEconomizer panel, propose-only pruning, never estimate), ADR-019 (React 19 + Vite web UI), ADR-018 (same-origin admission, error envelope), ADR-036 (OpenSpec), ADR-017 (single writer: mutations go through the controller only).
- GitHub: #96 (M10-05).
- EXECUTION.md: no scenario id exists in this repo for the dashboard/vault views; the web-ui spec scenarios for the dashboard fixture/live detection are the traced behaviours updated here.
- Owner approval required: none (no new dependency, no ADR change, no spend, no install, no GitHub settings change). The single additive `main.tsx` hunk is outside the task's allowed-files list and is flagged for the lead architect in design D1.
