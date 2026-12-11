# Proposal: M9-04 Roles designer backend (GitHub #86)

## Why

ADR-041 decision 6 requires a roles designer: each of Architect,
Planner, Coder, Reviewer, Tester and Docs gets a primary model plus
an ordered fallback chain, with per-role rules (free-only, budget
ceiling, tool calls required), evaluated by the existing eligibility,
ranking and leadership modules, with a preview of who would run now.
Today there is no roles configuration: workers lease the first
eligible candidate in pool order, automatic leadership succession
ranks architect candidates, and the only per-role configuration is
the leadership candidate list (`leader set`). UX-API-CONTRACTS.md
fixes the `RolesConfig`/`RolesPreview` shapes and the
`GET/PUT /v1/roles` + `GET /v1/roles/preview` routes; this change
implements the backend behind them.

## What Changes

- **New `roles` config key** (configuration): holds a `RolesConfig`
  exactly as UX-API-CONTRACTS defines it; validated by the config
  schema; project files may only tighten it (design D1/D3). The
  built-in default reproduces today's behaviour (every role uses
  ranked eligible candidates, empty chains).
- **New `roles` capability** (pure logic): `previewRoles(config,
  candidates, quota)` resolves each role through `eligible()` plus
  its role rules; empty chain = ranked default (design D2).
- **Provider-eligibility delta**: role rules compose *outside*
  `eligible()`; the budget-ceiling requirement is extended to name
  the roles fallback composition as a ceiling owner.
- **Architect-leadership delta**: when the architect role has a
  non-empty chain, leadership candidates come from that chain
  (existing leadership module, fenced as today); empty chain keeps
  ranked automatic succession.
- **Worker-execution delta**: the dispatcher chooses the worker
  model from the `coder` role chain when set.
- **Blocking**: a role whose chain has no eligible member blocks
  with one `no-eligible-candidate` event naming the role (once per
  change, per M8-05).
- **Client-api delta**: `GET/PUT /v1/roles`, `GET /v1/roles/preview`
  per the contract; PUT is local-scope and human-gated server-side.
- **CLI delta**: `devweft roles show|set|enable|disable|preview`,
  loopback client only, never `openStore`.

## Out of Scope

- Web UI / TUI presentation of roles (M9-05+); key vault (M9-03
  territory); recipes/guided setup (M9-01/02 territory).
- Planner/Tester/Docs wiring (no current behaviour to bind to);
  the `reviewer` role is computed and recorded for later use only.
- Any change to `eligible()` semantics, merit ranking inputs, or
  the leadership fencing model.

## Capabilities

### New Capabilities

- `roles`: roles configuration, preview computation, role rules,
  and the blocking event.

### Modified Capabilities

- `configuration`: new `roles` key, schema validation,
  tighten-only resolution.
- `provider-eligibility`: role rules and the budget-ceiling
  composition (MODIFIED requirement, scenarios copied verbatim).
- `architect-leadership`: architect-chain candidates when set
  (MODIFIED requirement, scenarios copied verbatim).
- `worker-execution`: coder-chain worker model selection.
- `client-api`: roles routes.
- `cli`: `roles` subcommands.

## Traceability

- PRD: DW-011 (OpenCode and gateway fallback across roles), DW-007
  (architect leadership), DW-008 (merit ranking), DW-023 (spend
  policy and budget ceilings).
- ADR: ADR-041 decision 6 (roles designer) and decision 8
  (parallel delivery); ADR-021 (eligibility), ADR-031 (config
  schema and tighten-only), ADR-017 (single writer), ADR-018
  (loopback API scopes), ADR-020 as amended by ADR-038 (CLI).
- GitHub issue: #86.
- EXECUTION.md scenarios: roles designer decision (ADR-041 §6);
  eligibility, ranking and leadership composition unchanged.

## Impact

- Affected code: new `packages/devweft/src/roles/**`; `config/**`
  (new key kind, tighten-only); `cli/serve.ts` (dispatcher coder
  selection, leadership architect candidates, roles seam);
  `api/api.ts` + `api/types.ts` (roles routes); `cli/` (roles
  command); tests next to the code.
- `ranking/**` and `leadership/**` code unchanged — wiring only
  through their existing seams.
- No new dependency; no network calls; no credential reads.
- Owner approval: none required — ADR-041 decision 6 already
  approves the feature; no new dependency, spend or install.
