# Proposal

## Why

DW-021 and VISION.md (principle 11) require the platform to serve students without locking out advanced users. They call for free-first discovery and for optional learning explanations, architecture visualisation, and guided Git and debugging. These must be presets and optional layers, not a separate product. No spec covers them yet.

## What Changes

- **learning-support:**
  - Operating presets: `student` (free-only spend policy, learning layer on, conservative concurrency) and `standard` (learning off). A preset only sets defaults. Every setting stays individually changeable, and no feature is hidden by a preset.
  - The learning layer is off by default except in the `student` preset. When it is on:
    - completed tasks show a plain-language explanation of what changed and why, generated only by an eligible model under the spend policy;
    - architecture views show the project's structure from the knowledge index;
    - Git actions show the command equivalent and what it does;
    - a failed check offers a guided debugging checklist.
  - Explanations are labelled as generated, linked to the task and diff they explain, and never change task state.
  - Free-first discovery: provider and model lists sort free and local options first and label paid ones clearly. This reuses catalogue price classes.
  - With no eligible model, the explanations that need one are skipped with a stated reason. Non-model aids still work: the command equivalents, the checklists and the structure view.

## Capabilities

### New Capabilities

- `learning-support`: presets, the learning layer, explanations, guided Git and debugging aids, free-first ordering.

### Modified Capabilities

- (none)

## Shared contracts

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

## Impact

- Future `Learning` module. No dependency.
- M0: documentation only.

## Traceability

- PRD: DW-021, DW-003, DW-022.
- VISION.md principle 11.
- ADRs: ADR-021 (spend policy), ADR-031 (configuration), ADR-019 and ADR-020 (views), ADR-025 (knowledge index).
- GitHub issue: #14.
- EXECUTION.md scenarios: 4 (free-only single-model operation).

## Out of scope

Courses, grading or progress tracking. Explanations by paid models outside the user's spend policy. Hosted learning content.

## Owner approval required

None.

## Acceptance criteria

1. Preset scenarios: `student` sets free-only and the learning layer on; every value stays overridable; no feature is hidden; a project file cannot widen the spend policy through a preset.
2. Explanation scenarios: generated only by an eligible model under the policy; labelled and linked; no state change; skipped with a reason when no model is eligible, while the non-model aids still work.
3. Free and local options are ordered first, and paid options are labelled.
4. The contracts appear verbatim in design.md.
5. `openspec validate learning-support --strict` passes.
