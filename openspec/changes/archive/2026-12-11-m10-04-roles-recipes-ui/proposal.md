# Proposal: M10-04 Roles designer and recipes gallery (web UI) (#95)

## Why

Wave 9 landed the backend contracts (M9-04 roles, M9-05 recipes, M9-03 discovery) but the web UI still renders Roles and Recipes as coming-next placeholders bound to contract fixtures (M9-01). The only way to assign models to roles is hand-editing `roles` config JSON or the CLI, and starter recipes are CLI-only. ADR-041 decisions 3, 4 and 6 require these surfaces in the premium web UI: a roles designer with a live preview, and a recipes gallery with plan → confirm → apply and file import, every write confirmed through the existing `/v1` routes.

## What Changes

- **Roles designer page** (`roles-*`): loads `GET /v1/roles` and shows all six roles (architect, planner, coder, reviewer, tester, docs) with their ordered model chains and rules. Chains are edited in place: reorder (HTML5 drag plus keyboard up/down buttons), add/remove models picked from discovered models (`GET /v1/setup/discovery`) and overlay models (`GET /v1/overlay`), toggle `enabled`, and change rules (`freeOnly`, `budgetCeiling`, `requireToolCalls`). A debounced live preview (`GET /v1/roles/preview`) shows the resolved active model per role and blocked reasons. Save sends `PUT /v1/roles { roles }`; the route is human-only server-side, so a refusal is shown verbatim as the server message with the draft preserved. Unsaved-change guard blocks section navigation; reset restores the saved config.
- **Recipes gallery page** (`recipes-*`): `GET /v1/recipes` rendered as cards (name, tagline, audience, cost class, evidence date, required items). A detail view (`GET /v1/recipes/:id`) shows the full recipe; plan → confirm → apply (`POST /v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply`) displays the change diff (changes, missing items, unverified free models) before anything is written, with a separate overlay confirmation. Import from a file (`POST /v1/recipes/import`) parses and previews the recipe client-side before importing.
- **Registration**: additive only — `roles` and `recipes` join `LIVE_SECTION_IDS` in `sections.ts`; `main.tsx` routes the two sections to the new containers (see design D1 for the file-scope note). Icons already exist (`section-icons.ts`); no change needed there.
- **API client**: additive functions in `api.ts` reusing the existing envelope classification; no new dependency, no new CSS framework. New styles reuse M9-01 tokens/classes only. Every state (loading, empty with CLI hint, error with the server message, success) is rendered; keyboard-reachable, labelled, visible focus, reduced-motion respected; inert text everywhere (recipes/roles are server-supplied text).

## Out of Scope

- Backend changes: all routes exist (M9-03/04/05). Any route gap found (e.g. previewing an unsaved draft roles config) is handled client-side and recorded in `design.md`, not by editing `packages/devweft`.
- Providers, Vault and Settings sections (wave neighbours M10-03/M10-05); the TUI roles/recipes surfaces.
- Any ADR, `AGENTS.md`, status, handover or living-spec edit by the worker; the lead architect archives and updates status.

## Traceability

- PRD: DW-003 (web UI control surface), DW-006 (multiple authorised accounts — credential isolation: no secret is ever shown, logged or stored by these views), DW-021 (accessibility), DW-024 (review flow visibility). Backend ids: DW-011 (roles/OpenCode fallback), DW-005 (guided setup/recipes).
- ADRs: ADR-041 decisions 3 (confirmed overlay writes), 4 (starter recipes), 6 (roles designer); ADR-042 (EGM review offered to the reviewer role — display only here); ADR-019 (web framework), ADR-018 (same-origin admission), ADR-017 (single writer — the running controller is the only writer).
- GitHub: #95 (M10-04).
- EXECUTION.md scenarios: none directly; the change follows DW-003/DW-006/DW-021.

## Owner approval required

None. No new dependency, no ADR change, no spend, no install beyond the workspace's existing pinned dev tooling already in `package.json`, no GitHub settings change.
