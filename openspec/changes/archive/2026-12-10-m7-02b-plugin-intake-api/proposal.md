# Proposal: M7-02b plugin intake API routes, serve handlers, and CLI (part B)

## Why

M7-02 part A (#61) merged the plugin intake core (`landPlugin`,
`describeForApproval`, `approvePlugin`, `verifyBeforeStart`, `revokePlugin`,
`startApprovedPlugin`) but left it unreachable: no loopback API routes, no
serve handlers, and no `devweft plugin` CLI. The living `plugin-intake` spec
requires approval to be admitted only under the `local` scope via `admit()`
and approval to show declared capabilities before confirmation — those
guarantees only exist end-to-end once the core is exposed through the
controller's loopback API. This change finishes M7-02 (part B).

## What Changes

- New plugin routes in `packages/devweft/src/api/api.ts`, mirroring the skill
  routes exactly:
  - `GET /v1/plugins` (read scope) — list plugin intakes only; skill rows
    never appear.
  - `GET /v1/plugins/:id` (read scope) — one plugin intake with its approval
    description and findings; skill rows 404 as unknown plugin intakes.
  - `POST /v1/plugins` (local scope) — delegate to the injected handler
    (add a plugin from a local folder).
  - `POST /v1/plugins/:id/commands` (local scope) — delegate to the injected
    handler (`approve`, `reject`, `revoke`).
- New handlers in `packages/devweft/src/cli/serve.ts` (`ServeHandler`): every
  plugin mutation passes `requireHumanPrincipal` with the admitted Principal
  before any write, then calls the merged core (`landPlugin`, `approvePlugin`,
  `revokePlugin`). The serve handler owns the plugin host used by revocation;
  tests may inject a stub host. `PluginIntakeError` maps to the error envelope
  (kind errors → 400 with the `WRONG_INTAKE_KIND` code, refusals → 403/409 by
  code), and `SkillsError` from kind isolation maps the same way, so plugin
  rows stay refused on the skill routes and skill rows on the plugin routes.
- New `packages/devweft/src/cli/plugin.ts` via `LoopbackClient` (never opens
  the store): `devweft plugin add|list|show|approve|reject|revoke`.
  `show` prints the `describeForApproval` text verbatim; `approve` prints the
  full approval description first, and when the plugin declares origins it
  requires `--acknowledge-full-network`, otherwise it exits non-zero with that
  text and no state change.
- `cli/index.ts` gains one dispatch case and one USAGE line for `plugin`
  (dispatch and USAGE only).

## Capabilities

### Modified Capabilities

- (none — the behaviour is already specified in the living spec
  `openspec/specs/plugin-intake/spec.md`; `skip_specs: true`. This change
  implements the transport for the existing requirements "Approval is
  local-scope only" and "Approval shows declared capabilities"; every
  living-spec scenario is mapped to a test in `design.md`.)

## Traceability

- PRD: DW-005 (extensible providers and harnesses), DW-012 (evolving
  capabilities library), DW-022 (professional quality), DW-023 (cost and
  privacy — never-labelled-safe verdicts, redacted output).
- ADRs: ADR-034 (plugin interface), ADR-024 (skill intake — shared path),
  ADR-017 (durable store — single writer; the controller runs intake),
  ADR-018 (admission — local-scope-only approval), ADR-022 (worker
  isolation / sandbox levels), ADR-033 (logging/redactor).
- GitHub issue: #66.
- EXECUTION.md scenarios: none (no EXECUTION.md rows name plugin intake).

## Out of scope

Pinning a plugin tree into `<data>/plugins/` (approved plugins run from their
quarantine copy, exactly as part A settled). External scanner runs for
plugins. Web UI plugin views. Any change to the intake core in
`plugins/intake.ts`, the store, or `openspec/specs/`.

## Owner approval required

None: no new dependency (Node 24 built-ins only), no ADR change, no spend,
no install, no GitHub settings change. Application development was
authorised 2026-12-09 (ADR-038).
