# Design: M6-04 learning support (student preset)

## Context

The living `learning-support` spec (11 requirements, 24 scenarios; DW-021;
DW-022; DW-003; ADR-017, ADR-019, ADR-020, ADR-021, ADR-025, ADR-031) is the
specification of record. The `configuration` schema (ADR-031) already declares
`preset` (`standard`/`student`, default `standard`, trust order
`['standard','student']`), `spendPolicy` (default `'free-only'`, trust order
`['budget','free-only']`), `learning` (boolean, default `false`, no trust
direction) and `maxWorkers` (number, default 2, `max-number` trust). The
archived design's preset table (2026-12-09) proposes, for `student`:
`policy.spend=free-only`, `learning.enabled=true`,
`scheduler.maxConcurrentWorkers=1`; for `standard`: no spend value written and
`learning.enabled=false`. Its open question allowed the lead architect to
rename those keys when the schema was published; the shipped schema names
exactly those keys flatly (`spendPolicy`, `learning`, `maxWorkers`), so the
table is adopted with the shipped names.

## Decisions

### 1. Preset-derived effective defaults in `loadConfig` (ADR-031)

`presetValues(preset)` is exported from `config/schema.ts` as a pure table:

| Key | `student` | `standard` |
|---|---|---|
| `spendPolicy` | `free-only` | — (no value) |
| `learning` | `true` | `false` |
| `maxWorkers` | `1` | — (no value) |

In `loadConfig`, after resolving the effective `preset` key (including the
tighten-only rule, which already covers `preset` itself because the schema
declares its wider direction), for each derived key K with value V:

- If any layer (flag, project, user) sets K directly, the derivation does not
  override it — the directly-set value wins.
- Otherwise the derivation becomes the value at the layer the effective
  `preset` came from: a flag preset derives at flag level, a project preset at
  project level, a user preset at user level, and the default `standard` preset
  derives only at default level (setting `learning: false`, which equals the
  built-in default — so a bare `standard` default changes nothing observable).
- A project-derived `spendPolicy` or `maxWorkers` that widens the user
  effective value is then refused exactly like a directly-set project value:
  the user/default value stays effective, a `WideningReport` is recorded with
  the shared widening hash and reported by `explain`, and no paid model becomes
  eligible through the preset. The widening hash covers the derived entries,
  never `preset` itself (the `preset` key's own tighten-only verdict is
  computed unchanged).
- `Config.explain(key)` reports the derived value with its source layer, so a
  preset value is visible and individually changeable — presets write ordinary
  values only, never hidden ones, and nothing hides a feature or view.

### 2. The `learning/` module (ADR-017, ADR-021, ADR-025, ADR-029)

New module `packages/devweft/src/learning/` importing only other modules'
`index.ts`. All inputs are injected seams (no store opening, no network):

- `options.config` (`get(key)`/`explain(key)`), `options.knowledge`
  (`KnowledgeIndex.search`), `options.explanation` (`ExplanationModel`).
- `explainDiff(input)` requires the effective `learning` to be on, finds the
  first candidate for which `eligible()` (role `worker`, effective spend
  policy) returns eligible, and calls `explanation.generate` exactly once with
  the diff. Returns a record `{ taskId, diffRef, model, generatedAt, text,
  label: 'generated' }` plus a sink verdict `{ stored, stateChanged: false }`.
  No eligible model ⇒ `{ status: 'skipped', reason }` where the reason names
  the spend exclusion when the only candidates are paid/unknown under
  `free-only`, or `no-diff` when the task has no diff. The module never stores
  anything and never touches task state; storing is the serve handler's event
  append (ADR-017).
- `structureView(projectId)` runs `knowledge.search` scoped to the project and
  returns its structure with an explicit `not-indexed` empty state when the
  project was never synced (empty result, no rows).
- `gitAids(action)` returns the command equivalent and plain-language effect
  from local templates for a Git action (`status`, `add`, `commit`, `push`,
  `checkout`, `pull`/`fetch`, `branch`, `merge`); layer off ⇒ `null`.
- `debugChecklist(checkId, outcome)` returns a guided checklist for a failed
  check and `null` for a passing one; no model call.
- `orderedOptions(candidates)` sorts catalog options free-first: free (local
  access counts as free) before paid and unknown, deterministic by
  provider/model; `labelOf(candidate)` returns `free`, `paid` or
  `unknown-price`. Unknown price is never labelled free.
- `aidsFor(projectId)` bundles the structure view, the Git templates and the
  checklist entry point; with the layer off it returns an empty aid set (Git
  actions themselves remain available under their existing approvals).

The effective `learning` gate is read from `config.get('learning')` on every
call, so `Config.explain`'s preset derivation drives the whole layer.

### 3. API via injected seam (ADR-017, ADR-018)

`LearningSeam` is declared in `api/api.ts` beside `KnowledgeSearchSeam` /
`DeviceSeam` and supplied through `createApiServer(options)`; the api module
imports no learning module.

- `GET /v1/learning/project/:projectId/aids` (read scope) → structure view from
  the controller-owned knowledge index plus the Git/checklist aid templates;
  absent seam ⇒ 501, failing seam ⇒ 503.
- `POST /v1/learning/tasks/:taskId/explain` (local scope) → generates an
  explanation through the seam and stores it as a labelled event through the
  serve handler's existing `appendEvent` path; the handler checks the admitted
  principal. A skipped explanation stores nothing and returns the reason.
- `GET /v1/learning/explanations?taskId=<id>` (read scope) → the stored labelled
  records for that task from the store event log.

### 4. Serve wiring (ADR-017)

`ServeHandler.learningOptions()` builds the learning module over the handler's
config, its lazily constructed knowledge index and the repository map; the
explanation model is injected (stub in tests; unset ⇒ always skipped with a
reason). The handler's `handleCommand` gains the `/v1/learning/...` branch:
only a privileged (`cli`) principal may generate explanations, and the stored
record never becomes an input to a task-state transition.

### 5. CLI (ADR-017, ADR-020)

`devweft learn status|explanation|explain|structure|aids` is a loopback client
only (never opens the store or the config); it renders the same labelled aids
the API returns. `devweft config preset <student|standard>` writes the
`preset` key through `setConfigValue` (user file by default, project file with
`--project`); the preset-derived effective values follow from decision 1 at
read time, so the CLI never writes derived values itself.

## Scenario coverage

Every living-spec scenario maps to a named test (the two cross-surface
scenarios are proven against the shared API response shapes both surfaces
render; there is no separate learning surface — see the deferral note).

| Requirement / scenario | Evidence |
|---|---|
| Presets set ordinary, overridable defaults only / Student preset sets free-only spend and learning on | `config/preset.test.ts` "student preset sets free-only spend and learning on (user layer)" |
| … / Standard preset sets learning off by default | `config/preset.test.ts` "standard preset keeps the learning layer off and writes no spend value" |
| … / A preset value stays individually overridable | `config/preset.test.ts` "a preset value stays individually overridable (user file beats student derivation)" |
| … / No feature is hidden by a preset | `learning/learning.test.ts` "no feature is hidden by a preset" (aids are withheld only when the layer is off; preset alone does not change views) |
| Learning layer off by default except under the student preset / Default is off outside the student preset | `config/preset.test.ts` "the learning layer is off by default outside the student preset" |
| … / Student preset turns the layer on | `config/preset.test.ts` "student preset turns the learning layer on" |
| … / Layer can be turned on without the student preset | `config/preset.test.ts` "the learning layer can be turned on under the standard preset without changing spend" |
| Project files cannot widen spend through a preset / Project preset attempting to widen spend is ignored | `config/preset.test.ts` "project preset standard cannot widen the free-only user spend (reported)" |
| … / Project file tightening spend through a preset takes effect | `config/preset.test.ts` "project preset student tightens spend and reports source project" |
| … / Project preset does not bypass tighten-only approval | `config/preset.test.ts` "project preset widening maxWorkers is ignored and reported like a direct value" |
| Explanations only by an eligible model / Stub eligible free model generates the explanation | `learning/learning.test.ts` "stub eligible free model generates the explanation; no other model is called" |
| … / No eligible model skips the explanation with a reason | `learning/learning.test.ts` "no eligible model skips the explanation with a reason; no model called, no record stored" |
| … / Only paid models under free-only skips with a spend reason | `learning/learning.test.ts` "paid-only candidates under free-only skip with a spend reason" |
| Explanation record labelled, linked, never changes task state / Completed task with a diff gets a labelled linked record | `learning/learning.test.ts` "completed task gets a labelled linked explanation record" + `cli/serve.test.ts` "explanation is stored as a labelled event linked to task and diff" |
| … / Explanation does not change task state | `learning/learning.test.ts` "explanation does not change task state" + serve test "stored explanation never changes task state" |
| … / Explanation request for a task with no diff produces no record | `learning/learning.test.ts` "a task with no diff produces no record and no model call" |
| Non-model aids still work with no eligible model / Explanation skipped, non-model aids still shown | `learning/learning.test.ts` "non-model aids still shown when explanation is skipped" |
| … / Non-model aids make no model call | `learning/learning.test.ts` "non-model aids make no model call" |
| Architecture view / Structure view renders indexed project structure | `learning/learning.test.ts` "structure view renders indexed project structure, scoped per project" |
| … / Empty index shows an explicit empty state | `learning/learning.test.ts` "empty index shows an explicit not-indexed state" |
| Git actions show their command equivalent / Git action displays its equivalent command | `learning/learning.test.ts` "git action displays its equivalent command and effect" |
| … / Layer off hides only the aid, not the Git action | `learning/learning.test.ts` "layer off hides only the aid, not the git action" |
| Failed check offers a guided debugging checklist / Failed check offers the checklist | `learning/learning.test.ts` "failed check offers the checklist with no model call" |
| … / Passing check offers no checklist | `learning/learning.test.ts` "passing check offers no checklist" |
| Free and local ordered first / Free and local options sort before paid | `learning/learning.test.ts` "free and local options sort before paid and unknown, deterministically" |
| … / Unknown price is never labelled free | `learning/learning.test.ts` "unknown price is labelled unknown-price and never shown as free" |
| Learning aids appear on the web UI and the TUI / Same labelled explanation on both surfaces | `learning/learning.test.ts` "same labelled explanation shape on both surfaces" (the web UI and TUI render the one API shape; no separate learning surface exists) |
| … / Non-model aids appear without a model on both surfaces | `learning/learning.test.ts` "non-model aids appear without a model on both surfaces" |

## Deferrals

- The web UI and TUI product views themselves are the owning tasks'
  deliverables; this change ships the one shared API response shape both
  surfaces render (decision 3/5) and proves both cross-surface scenarios
  against that shape, per the requirement's "no separate learning surface".

## Risks

- [Preset derivation could be mistaken for locked values] → derivation is
  ordinary config values at a named layer, reported by `Config.explain`, and
  any directly-set layer value wins over it.
- [A project-file preset could widen spend] → derivation at project layer goes
  through the same tighten-only gate as directly-set values, including the
  approval hash; a refused derivation is reported, never applied.
- [Explanation generation could bypass the spend policy] → the only calling
  seam is `eligible()`-gated in the learning module; with no eligible model it
  skips and stores nothing.

## Architect review (2026-12-10)

Reviewed the diff. The preset resolves through the existing layered loader: a project-level preset is subject to the same tighten-only rule as a directly set key, and its derived values are checked against the user layer (with the shipped table, `student` only tightens: `free-only`, one worker, learning on; `standard` sets only `learning`). Learning routes: reads are read scope; the explanation write is local scope plus a human principal, and no model is called unless one is injected. Merged docs/foundation (M1-15): resolved the `api.ts` and `cli/config.ts` conflicts to keep both sides, and fixed two type errors under the now-blocking typecheck (`serve.ts` explanationModel field; a test lease guard). Reran: `tsc` 0 errors; `npm run check` 1292 pass / 0 fail / 4 skipped; `openspec validate --strict` valid.
