# Design

## Context

See proposal.md for motivation. This change adds a future `Learning` module, operating presets, and learning aids rendered through the existing web UI (ADR-019) and TUI (ADR-020) views. It consumes, and does not restate: `Config.get()` / `Config.explain()` and the tighten-only rule (capability `configuration`); `eligible()` and the spend policy (capability `provider-eligibility`); catalogue price classes (capabilities `provider-eligibility`, `provider-catalogue`); `KnowledgeIndex.search` (capability `knowledge-search`); and `redact()`. No new dependency is introduced. Behaviour is identical on Linux, macOS and Windows; the aids are text and labels, and platform differences belong to the consumed views (ADR-023) (DW-021, DW-003; ADR-021, ADR-031).

## Goals / Non-Goals

**Goals:**

- Presets as ordinary, overridable configuration defaults that never hide a feature.
- An optional learning layer: labelled explanations, structure view, Git command equivalents, and debugging checklists.
- Free-first, clearly labelled provider and model discovery reusing catalogue price classes.

**Non-Goals:**

- Courses, grading, progress tracking, or hosted learning content.
- Explanations by paid models outside the user's spend policy.
- Any new surface, dependency, or model-calling path outside `eligible()` and the spend policy.

## Decisions

### Shared contracts (from the proposal, verbatim)

Owned here:

- Presets as a Config key `preset: student|standard`. Applying a preset writes ordinary configuration values, which the user can see and override. Project files can only tighten them (capability `configuration`).
- The explanation record: `{ taskId, diffRef, model, generatedAt, text }`, labelled as generated, stored as an event, and never an input to a state transition.

Consumed:

- `Config.get()` and `Config.explain()`, and the tighten-only rule (capability `configuration`).
- `eligible()` and the spend policy (capability `provider-eligibility`).
- Catalogue price classes (capability `provider-catalogue`).
- `KnowledgeIndex.search` (capability `knowledge-search`).
- The web UI and TUI views (capabilities `web-ui`, `tui`).
- `redact()`.

### Preset table

Applying a preset writes the ordinary values below at the user level; each stays individually changeable, and project files may only tighten them (capability `configuration`). Keys named `policy.spend`, `learning.enabled` and `scheduler.maxConcurrentWorkers` are the proposed configuration keys; the underlying precedence and tighten-only mechanics are owned by capability `configuration` (DW-021; ADR-031).

| Key | `student` | `standard` |
|---|---|---|
| `preset` | `student` | `standard` |
| `policy.spend` | `free-only` | *(unchanged — no value written for spend)* |
| `learning.enabled` | `true` | `false` |
| `scheduler.maxConcurrentWorkers` | `1` (conservative, sequential) | *(unchanged — no value written)* |

Notes:

- `student` is the only preset that writes a spend value; `standard` writes none, so it can never widen a user's `free-only` policy by itself. A project file setting `preset: standard` over a user `free-only` policy therefore changes nothing about spend — and any widening a preset would imply is ignored and reported under the tighten-only rule.
- The learning layer defaults to off except under `student`; either preset's values remain individually overridable at user level and via one-invocation flags (capability `configuration`).

### Learning aids: which need a model

| Aid | Needs a model? | Source | Behaviour with no eligible model |
|---|---|---|---|
| Plain-language explanation of a completed task's diff | Yes — only via `eligible()` under the spend policy | Eligible model; stored explanation record | Skipped with a stated reason; no record stored |
| Architecture / structure view | No | `KnowledgeIndex.search` (capability `knowledge-search`) | Still shown; empty index shows an explicit empty state |
| Git command equivalent and effect | No | Stored Git action data / local templates | Still shown |
| Guided debugging checklist for a failed check | No | Local templates keyed to the failed check | Still offered |
| Free-first provider/model ordering and paid labels | No | Catalogue price classes (capabilities `provider-eligibility`, `provider-catalogue`) | Ordering and labels still shown; unknown price labelled unknown, never free |

### Explanation flow

1. When the learning layer is on and a task completes with a diff, the `Learning` module asks `eligible()` (capability `provider-eligibility`) for a model under the effective spend policy.
2. If a model is eligible, it generates the explanation; the record `{ taskId, diffRef, model, generatedAt, text }` is stored as an event, labelled as generated, with `redact()` applied, and linked to the task and diff in both views. It is never read by any state transition.
3. If no model is eligible, or the task has no diff, generation is skipped and a stated reason is shown; the non-model aids above continue unaffected.

### Free-first ordering

Provider and model lists sort by catalogue price class — free and local first, then paid and unknown-price, each labelled — using the classes owned by capabilities `provider-eligibility` and `provider-catalogue`. Unknown price is never presented as free (ADR-021). This is a presentation ordering only; it grants no eligibility.

## Risks / Trade-offs

- [A preset value can be mistaken for a locked mode] → Presets write ordinary values only; `Config.explain` shows each value's source, and every value stays individually changeable.
- [A project-file preset could appear to widen spend] → Tighten-only applies to preset-derived values exactly as to directly set values; widening is ignored and reported, and `standard` writes no spend value at all.
- [Explanations could be mistaken for authoritative task state] → Records are labelled as generated, linked to task and diff, stored as events, and excluded from every state transition.
- [A model call could bypass the spend policy] → Generation is gated by `eligible()` under the effective policy; no other calling path exists, and scenarios are testable with a stub eligible model or with no eligible model, without paid calls.

## Migration Plan

Documentation only in M0; there is nothing to deploy or roll back. At implementation, presets are additive configuration values with no data migration, and the learning layer defaults off except under `student`.

## Open questions

- ADR conflict: none identified. Presets reuse capability `configuration` precedence and tighten-only (ADR-031), spend gating reuses ADR-021, the structure view reuses ADR-025, and rendering reuses ADR-019/ADR-020; no ADR is contradicted, so no new or amended ADR is proposed here.
- The exact schema names for the learning-layer and concurrency keys (`learning.enabled`, `scheduler.maxConcurrentWorkers`) are proposed in the preset table; the lead architect may rename them when the `configuration` schema is published, without changing the behaviour specified.
