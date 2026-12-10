# Proposal: M6-04 learning support (student preset)

## Why

The living `learning-support` spec (DW-021; DW-022; DW-003; ADR-017, ADR-019,
ADR-020, ADR-025, ADR-031, ADR-021) is approved but not implemented. The
`configuration` schema already declares the `preset` (`standard`/`student`),
`spendPolicy` and `learning` keys, but the effective `learning` value is never
derived from the preset, and there is no learning module: no preset-dependent
defaults through the tighten-only rule, no model-generated diff explanation
gated by `eligible()`, no architecture view from the knowledge index, no Git
command equivalents, no debugging checklists, and no free-first ordering with
paid/unknown labelling outside the catalogue reads. This change implements the
spec's requirements through the existing config, models, knowledge, store and
API ports; it adds no new surface and no parallel system.

## What Changes

- The effective `spendPolicy`, `learning` and `maxWorkers` keys gain
  preset-derived defaults in `loadConfig`: effective preset `student` derives
  `spendPolicy: free-only`, `learning: true` and `maxWorkers: 1` at the layer
  (default/user/project/flag) the effective preset came from; `standard`
  derives `learning: false` and writes no spend or `maxWorkers` value.
  Preset-derived values are tightened by the tighten-only rule exactly like
  directly-set values: a project-file preset that would widen spend or a trust
  setting is ignored and reported, never silently applied, and a project-file
  preset that tightens spend takes effect with source `project`. Every
  preset-derived value stays an ordinary configuration value reported by
  `Config.explain` and individually changeable in any file.
- New `learning/` module (`packages/devweft/src/learning/`): explanation of a
  completed task's diff generated only by a model for which `eligible()`
  returns eligible under the effective spend policy (one labelled, linked
  record stored as a store event, never a task-state input; with no eligible
  model or no diff it is skipped with a stated reason, no model called, no
  record stored); the architecture view from the knowledge index scoped per
  project with an explicit empty state; Git command equivalents and effects
  from local templates; guided debugging checklists for failed checks only;
  and a free-first ordering of provider/model options by catalogue price
  class labelling paid and unknown-price options (unknown never shown as free).
  When the learning layer is off the aids are withheld; explanations are never
  generated and non-model aids are hidden, while Git actions themselves remain
  governed by their existing approvals.
- API: `GET /v1/learning/project/:projectId/aids` (structure view, Git
  equivalents, checklist entry point), `POST /v1/learning/tasks/:taskId/explain`
  (generate and store an explanation; `local` scope, human-principal check in
  the handler), and `GET /v1/learning/explanations?taskId=<id>` — all through
  the injected `LearningSeam` in `createApiServer`, absent seam ⇒ 501, failing
  seam ⇒ 503, exactly like the knowledge/device/quota seams. The api module
  imports no controller and the learning module opens no store.
- Serve: the handler builds the learning seam from its config, store
  (read-only task lookups), knowledge index and repository map, behind the
  privileged-principal (`cli`) check; gated explanations run through the
  injected `ExplainModel` calling seam and are stored via the existing
  controller-owned `appendEvent`. No task-state transition is ever produced.
- CLI: `devweft learn status|explanation|explain|structure|aids` (loopback
  client only; never opens the store or the config); `devweft config preset
  <student|standard> [--project]` writes ordinary values through
  `setConfigValue` (at the user level by default, the project file only with
  `--project`). Mutations check the admitted `Principal` server-side (ADR-017).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `configuration`: one new requirement — preset-derived effective defaults for
  `spendPolicy`, `learning` and `maxWorkers`, applied at the effective preset's
  layer and subject to the tighten-only rule exactly like directly-set values.
- `learning-support`: no requirement text changes. Every living requirement is
  implemented; two scenarios are delivered through the existing reads and the
  shared presentation rendering rather than a new view: "Free and local options
  sort before paid" is proven by the learning module's free-first ordering used
  by the CLI `--json` rendering and the existing models read, and "Same labelled
  explanation on both surfaces" / "Non-model aids appear without a model on
  both surfaces" are proven by the API seam's shared response shapes consumed
  identically by the web UI and TUI renderings — no separate learning surface
  is introduced.

## Impact

- `packages/devweft/src/config/schema.ts`: `presetValues` table (the only
  change the living configuration spec implies; key inventory unchanged).
- `packages/devweft/src/config/resolve.ts`: apply preset-derived values at the
  effective preset's layer, still in one `loadConfig` pass.
- `packages/devweft/src/config/index.ts`: export `presetValues`.
- New `packages/devweft/src/learning/` (`index.ts`, `learning.ts`,
  `aids.ts`, `present.ts`, tests) — the only new module.
- `packages/devweft/src/api/api.ts`: `LearningSeam` routes as above (the api
  module never imports the learning module; serve supplies the seam).
- `packages/devweft/src/cli/serve.ts`: handler `learningSeam()` wiring and the
  `handleCommand` branches for the explanation POST.
- `packages/devweft/src/cli/index.ts`, new `packages/devweft/src/cli/learn.ts`
  and `packages/devweft/src/cli/config.ts` (+ tests): the `learn` command and
  `config preset`.
- `openspec/changes/m6-04-learning-support/`: this change. Nothing else.

## Traceability

- PRD: DW-021, DW-022, DW-003.
- ADRs: ADR-031 (config precedence, tighten-only), ADR-021 (eligible-only
  generation under the spend policy), ADR-025 (knowledge index), ADR-017
  (single-writer store; admitted Principal), ADR-018 (admission, loopback
  API), ADR-019 (web UI consumption), ADR-020 (TUI/CLI consumption), ADR-029
  (module layout).
- GitHub issue: #64.
- EXECUTION.md scenarios: none directly.

## Out of scope

The web UI and TUI product views themselves (the API seam response shapes are
the shared contract both surfaces render; wiring the views is the owning
web-ui/TUI task), any new model-calling path outside an injected
`eligible()`-gated seam, and courses/grading/progress features.

## Owner approval required

None: no new dependency, no ADR change, no spend, no install, no GitHub
settings. Preset application is ordinary config writes through the existing
validated write path.

## Acceptance criteria

1. Every scenario of the living `learning-support` spec (and the one new
   `configuration` requirement) has a named test or an explicit deferral note
   in `design.md`.
2. `npm run check` green (boundary check plus the full test suite).
3. `openspec validate m6-04-learning-support --strict` green; `tasks.md` ticked
   except the final lead-architect review item.
