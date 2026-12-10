# Proposal

## Why

The approved living spec `project-onboarding` (DW-015; ADR-028) defines explicit onboarding choices — skip, analyse, import, define manually, defer — with imported items landing as idempotent `draft` tasks and nothing ever moving to `ready` without planning, but no code implements it: there is no onboarding module, no API route, and no way to analyse a project or import its specs/issues. M4-02 implements that spec so a project can optionally build its knowledge index and seed draft tasks without ever weakening the single-writer boundary, the `read-issues` scope gate, or the rule that imported content is data, never instructions.

## What Changes

- New `onboarding/` module realising the living-spec requirements: five explicit choices (`analyse`, `import`, `manual`, `skip`, `defer`); `analyse` runs `KnowledgeIndex.sync` only — no tasks, no model calls; `import` creates one `draft` task per existing OpenSpec change folder, Markdown spec file, or (only with the `read-issues` scope) GitHub issue, recording the source path/reference; imported text is stored as task content only and never executed; task ids are deterministic from their source so re-runs are idempotent; no onboarding path ever moves a task out of `draft`.
- `POST /v1/projects/:id/onboarding` in `packages/devweft/src/api/api.ts` (local scope, delegated to the handler serve supplies), handled in `packages/devweft/src/cli/serve.ts` in its own method behind the human-principal gate (ADR-017/018), with a small private factory obtaining the `KnowledgeIndex` (so the architect can unify it with M3-02's factory at merge) and project roots taken from serve's configured dispatch repositories.
- New `devweft onboard --project <id> analyse|import|skip|defer` CLI (`packages/devweft/src/cli/onboard.ts`, registered in `packages/devweft/src/cli/index.ts`): a loopback client of the running controller only; it never opens the store and never runs migrations.
- No store migration: draft tasks and the recorded choice live in the existing `tasks`/`events` tables; the import source is recorded in the task's `source_requirement` field (an existing column) so re-runs can detect duplicates without a new table.
- No requirement text changes: the living spec is already approved and every scenario is implemented as written. This change therefore declares `skip_specs: true`; the mechanics it settles are recorded in `design.md`.

## Capabilities

### New Capabilities

None. The `project-onboarding` capability already exists as an approved living spec.

### Modified Capabilities

None — no requirement is added, modified or removed. Implementation only; see `design.md` for the settled mechanics, the deterministic-id and source-recording decisions, and the named deferrals.

## Impact

- Affected code: new `packages/devweft/src/onboarding/` (service + tests); new local-scope route in `packages/devweft/src/api/api.ts`; onboarding handler + private knowledge-index factory in `packages/devweft/src/cli/serve.ts`; new `packages/devweft/src/cli/onboard.ts` (+ tests) and registration lines in `packages/devweft/src/cli/index.ts`. Consumed ports unchanged: `knowledge/index.ts`, `remote/index.ts`, `store/index.ts`, `accounts/index.ts`, `cli/client.ts` (LoopbackClient only), `cli/render.ts`.
- No new dependencies (Node 24 built-ins only), no network calls in tests (stubbed `gh` runner only), no credentials read or stored, no changes to OmniRoute, DSH or global OpenCode config, no paid calls.
- Parallel work note: M3-02 (knowledge search) edits the same shared files (`serve.ts`, `api.ts`, `cli/index.ts`) concurrently; this change keeps shared-file edits small and in separate functions/methods, and the knowledge-index factory is deliberately a small private method so the architect can unify both consumers at merge.
- EXECUTION.md scenarios affected: none named for the onboarding suite; traced via the living spec PRD/ADR ids instead.

## Traceability

- PRD ids (as cited in the living spec `openspec/specs/project-onboarding/spec.md`): DW-015; also cited there: DW-013 (analyse), DW-014 (issues), DW-023 (imported content as data).
- ADRs: ADR-028 (onboarding optional; `read-issues` scope for issue import; no settings changes), ADR-017 (single writer — only `devweft serve` opens the store), ADR-018 (loopback admission; `local` scope), ADR-021 (no eligibility/paid calls without approval; unknown price = paid), ADR-025 (knowledge index sync), ADR-014 (nothing leaves `draft` without planning).
- GitHub issue: #47.
- Owner approval required: none. No new dependency, ADR change, spend, install or GitHub setting; M4 work was opened by the architect under the integration-first strategy (ADR-038).
