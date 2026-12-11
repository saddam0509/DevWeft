# Proposal: M9-05 Starter recipes and UI-confirmed overlay writes (GitHub #88)

## Why

ADR-041 decision 3 lets DevWeft write a reviewed overlay entry only when
the user explicitly confirms it in the UI or CLI, recording `reviewedBy`,
`reviewedAt` and the accepted evidence; decision 4 ships five starter
recipes as versioned JSON with dated evidence, applied only after a shown
plan, never marking a model free by itself. Today the overlay file is
read-only to DevWeft (the owner hand-edits JSON), there are no recipes,
and UX-API-CONTRACTS.md fixes the `POST /v1/overlay/entries` route and
the `GET/POST /v1/recipes` routes with `Recipe`/`RecipePlan` shapes that
have no backend. New users must hand-write both files before any model
can run. This change implements the confirmed overlay write, the recipe
schema/loader/plan/apply/import/export core, the five bundled recipes,
and the CLI surface behind the fixed contracts.

## What Changes

- **Confirmed overlay writes** (provider-eligibility, client-api):
  `POST /v1/overlay/entries` (local scope, human-principal gated
  server-side) stores an entry only when
  `confirmation.acknowledged === true` and confirmation and entry agree,
  storing `reviewedBy`/`reviewedAt`/`evidence` from the confirmation;
  the entry validates with the existing loader rules, gateway routes and
  malformed entries are refused, and the write is atomic
  (temp+rename) at mode 0600 with the platform owner-only ACL kept;
  the running controller reloads the file for its next scheduling pass.
- **Recipes module** (`packages/devweft/src/recipes/`): a strict JSON
  schema validator (unknown keys refused), a bundled loader, a pure
  dry-run planner (config, roles and overlay changes; each missing
  requirement with a fix; `unverifiedFree` list), and apply/import/export
  logic whose writes go only through the validated config setters and
  the confirmed overlay writer. A recipe apply requires a live `planId`
  (10-minute expiry), writes overlay entries only when
  `confirmOverlay === true`, and writes unverifiable free claims as
  unknown cost, never zero.
- **Bundled recipes** (`packages/devweft/recipes/`, shipped in the npm
  `files` whitelist and embedded in the SEA bundle): `free-student`,
  `offline-private`, `omniroute-gateway`, `magpie-gateway`,
  `subscription-power-user`; each with `evidenceDate` and per-entry
  `evidence`/`evidenceUrl`; `claimedFree: true` only where a public
  primary source states the model or tier is free (URL and date
  recorded), otherwise `false`; roles use the M9-04 `RolesConfig`.
- **API routes** (client-api): `GET /v1/recipes`, `GET /v1/recipes/:id`
  (read), `POST /v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply`,
  `POST /v1/recipes/import` (local) behind an injected recipes seam,
  wired in `devweft serve`.
- **CLI** (cli): `devweft overlay add <provider/model> --access <a>
  --cost-input <n> --cost-output <n> --context <n> [--tools]
  --evidence "<text>"` asks `I reviewed this evidence (y/N)` and refuses
  without an affirmative answer unless `--yes`; and
  `devweft recipe list|show <id>|plan <id>|apply <id> [--confirm-overlay]
  |import <file>|export --out <file>`, loopback-API only, export
  carrying no secrets. `recipe apply` runs plan then apply with the
  returned `planId`.

## Traceability

- PRD: DW-005 (guided setup), DW-021 (free-first/student), DW-011
  (roles), DW-003/DW-024 (CLI), DW-023 (no unexpected paid calls).
- ADRs: ADR-041 decisions 3 and 4; ADR-021 (eligibility, overlay);
  ADR-031 (config validation); ADR-017/018 (single writer, loopback
  API); ADR-016 (Node built-ins, packaging).
- GitHub: #88.
- EXECUTION.md scenarios affected: guided setup before first task;
  no paid model without explicit confirmation.

## Out of Scope

- The web UI/TUI recipe and overlay surfaces (separate tasks; they code
  against the same API contracts).
- Discovery (`/v1/setup/discovery`) and provider connection tests.
- Any change to overlay loader rules, eligibility reasons, or the fixed
  UX-API-CONTRACTS shapes.
- Writing overlay entries from a recipe without the apply-time
  `confirmOverlay` flag (ADR-041: a recipe cannot confirm on the user's
  behalf).

## Owner approval required

None. No new dependency, no ADR change, no network behaviour; the five
bundled recipe JSON files are product data shipped with DevWeft.
