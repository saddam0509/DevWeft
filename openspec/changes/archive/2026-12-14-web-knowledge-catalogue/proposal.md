# Proposal

## Why

The Web UI never calls several existing controller APIs: knowledge search
(`GET /v1/projects/:id/knowledge/search`), the skill registry
(`GET/POST /v1/skills/registry…`, `GET /v1/skills/paths`) and the model
catalogue (`GET /v1/catalogue`, `/v1/models`, `/v1/overlay`;
`POST /v1/catalogue/refresh`, `/v1/overlay/entries`). DESIGN §06 asks
Knowledge for "search, code graph, skills/plugins, approvals and source
provenance" and Providers for "models, eligibility, cost policy" — today
none of that is reachable from the browser, so owners must fall back to
the CLI for everyday knowledge, registry and catalogue work.

## What Changes

- **Knowledge › Search** (first tab of the Knowledge area): project-scoped
  search with a query box, a kind filter (code/doc — plus the server's
  other kinds), highlighted snippets, explicit empty / no-index-yet /
  error states, and keyboard flow (Enter searches, arrows move through
  results). Results are inert data (ADR-020/023).
- **Knowledge › Skills**: keep the intake list; add a Registry table
  (name, pin/version, source and licence, state, approved-by/at) with the
  registry commands as row actions — each behind a confirm that explains
  its effect and offered only when the row's state allows it — and a
  skill-paths table per agent from `/v1/skills/paths`, with
  mark-path-verified.
- **Providers › Models** (new tab in the Providers area): catalogue table
  (provider, model, price class with unknown = paid per ADR-021,
  eligibility and reason, tool support, source, evidence age/snapshot
  age), free-only and eligible-only filters, a "Refresh catalogue"
  button, and an "Add reviewed overlay entry" form following the overlay
  API contract with inline validation errors.

## Capabilities

### Modified Capabilities
- `web-ui`: adds knowledge-search, skill-registry and model-catalogue
  views over existing read/local-scope routes; no endpoint, dependency
  or token change.

## Impact

New view/model modules under `packages/web/src` (knowledge-search,
skill-registry, models and their model files), `api.ts` additions for the
routes above, `main.tsx` wiring, a `.kn-` CSS block at the end of
`styles.css`, and tests under `packages/web/test`. No server change, no
new dependency, no credential handling beyond existing session scope.

## Traceability

- PRD: DW-005, DW-012, DW-013, DW-021.
- ADRs: ADR-018 (loopback API), ADR-019 (React web UI), ADR-021 (no
  unexpected paid calls — unknown price = paid), ADR-024 (skill
  registry), ADR-025 (knowledge index).
- GitHub issue: none filed.
- EXECUTION.md scenarios: none (presentation over shipped endpoints).

## Open questions

- Resolved 2026-12-14 by the architect: new `SectionId`s `knowledge`
  (first Knowledge tab, landing) and `models` (Providers tab between
  connections and keys). Navigation rendering is being rebuilt by
  R-N07; this change adds only ids/labels/areas plus the pinned-count
  update (15 → 17).
