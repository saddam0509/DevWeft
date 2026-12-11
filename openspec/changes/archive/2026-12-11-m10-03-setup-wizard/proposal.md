# Proposal: M10-03 Guided setup wizard and providers hub (web) (#94)

## Why

ADR-041 decision 1 puts first-run setup in the web UI, and ADR-042 adds
agent-plugin offers to it. The backend wave has landed every route this
needs (`GET /v1/setup/discovery` + refresh, `GET /v1/recipes` with
plan/apply, `POST /v1/vault/keys`, `POST /v1/providers/:id/test`,
`GET /v1/setup/plugins` + install, `GET /v1/roles/preview`,
`GET /v1/overlay`), but the web shell still renders Providers as a
"coming next" placeholder and has no Setup section at all. A new user
today must hand-edit JSON config and master CLI commands before any
model can run — the exact first-ten-minutes problem ADR-041 exists to
solve. This change gives the web UI a guided wizard that walks a new
user from nothing to a working model setup without the CLI, plus a
Providers hub that shows discovered providers and overlay entries with
a per-provider connection test.

## What Changes

- **Setup wizard section** (new sidebar section `setup`, between
  Providers and Roles): a five-step guided flow over existing routes —
  1. **Detect**: `GET /v1/setup/discovery` cards for agents, gateways
     (reachable / needs-key badges) and local servers, with a Rescan
     button (`POST /v1/setup/discovery/refresh`).
  2. **Recipe**: `GET /v1/recipes` list (plus `GET /v1/recipes/:id`
     detail), `POST /v1/recipes/:id/plan` rendered as a diff-style plan
     (changes with from → to values, missing items with fixes,
     unverified-free models, hints); Apply only after an explicit
     confirmation (`POST /v1/recipes/:id/apply` with
     `{ planId, confirmOverlay }`); a confirmed overlay write is named
     in the confirmation text before it is ticked.
  3. **Key** (shown only when a discovered gateway reports
     `authRequired`): a labelled password field posts to
     `POST /v1/vault/keys` once; the full secret is never stored,
     logged or rendered — only the server's last-4 fingerprint is
     shown. A Test button then runs `POST /v1/providers/:id/test` with
     ok / rejected / unreachable outcomes from the server detail text.
  4. **Plugins** (ADR-042): `GET /v1/setup/plugins` offers with their
     disclosed changes; Install per agent only after a confirm dialog
     (`POST /v1/setup/plugins/:id/install` with `{ agent, confirm: true }`),
     showing the argv commands that ran.
  5. **Done**: `GET /v1/roles/preview` — the model each role will use,
     and why any role is blocked.
  Steps can be skipped and resumed; progress (step, served recipes,
  selected recipe, tested gateways, collapsed sections, last-4
  fingerprint) persists in `localStorage` under one key and never
  contains a secret.
- **First-run banner**: the Dashboard shows a "Finish setup" banner
  (linking to the wizard) when discovery reports no usable provider —
  i.e. no reachable gateway or local server with models (an
  auth-required gateway counts as not usable). The banner itself is
  additive registration in `shell.tsx`/`main.tsx`-adjacent wiring; the
  detection logic is pure and test-pinned.
- **Providers hub section** (`providers`, currently the placeholder):
  every discovered gateway and local server (from
  `GET /v1/setup/discovery`) with health and needs-key badges, the
  reviewed-overlay entries from `GET /v1/overlay`, a per-provider Test
  button (`POST /v1/providers/:id/test`), and a link to the Vault
  section. Rows that cannot be told are honest unknowns, never guesses.
- **API client additions** in `api.ts`: typed functions for discovery,
  recipes (list/get/plan/apply), vault key add, provider test, agent
  plugins + install, roles preview and overlay list — all through the
  existing envelope classification and same-origin session cookie.
- **Explicit states everywhere**: each fetch shows loading (skeleton),
  empty (contextual copy with a CLI hint, e.g. `devweft serve`,
  `devweft setup detect --refresh`), error (the server message via
  `classifyFailure`) and success views. Inert text only (React text
  children), strict CSP unchanged, no new dependency.
- **Accessibility/responsive**: labelled controls, focus trap on the
  plugin confirm dialog and the wizard sticky nav, visible focus,
  keyboard-operable steppers/accordions, works at 390/1024/1440 in both
  themes, `prefers-reduced-motion` honoured (no new animation beyond
  token transitions ≤400 ms).

## Out of Scope

- Backend routes and shapes (already landed in M9-02…M9-05, M10-01):
  no `packages/devweft` change. CLI equivalents already exist and are
  named in empty-state hints only.
- A Roles designer UI, a Vault page UI, a Recipes standalone page or a
  Settings page: the wizard embeds the recipe picker and the roles
  preview; the hub links to Vault. Those sections keep their
  placeholders.
- Editing recipes, importing/exporting them, editing the overlay, or
  managing vault keys beyond adding one key in the wizard.
- Any ADR, `AGENTS.md`, status, handover or `openspec/specs/` edit by
  the worker; any new dependency (ADR-041's three families already ship).

## Traceability

- PRD: DW-003 (web UI control surface), DW-006 (guided setup to a
  working free-model setup).
- ADRs: ADR-041 decisions 1–6 (wizard, vault, confirmed overlay,
  recipes, discovery, roles preview), ADR-042 (agent plugins offered
  in setup), ADR-019 (web framework), ADR-018 (same-origin admission),
  ADR-036 (OpenSpec).
- GitHub: #94 (M10-03).
- EXECUTION.md: scenario 3 (live progress visibility — dashboard
  preserved) and scenario 8 (scoped approval through the UI — wizard
  writes require `local` scope, server-authoritative, refusal shown).
