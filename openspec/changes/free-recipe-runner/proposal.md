# Proposal: free-recipe-runner

## Why

Found on the 2026-12-24 fresh install: applying the **Free student** recipe (the student default) leaves `allowedRunners` empty, so `devweft doctor` warns "no runner configured" and every task waits at `ready` forever. The recipe text promises "the models already installed on this machine (OpenCode listing) approved through the reviewed overlay", but the recipe carries no overlay entries and writes no runner. The only documented fix is the OmniRoute recipe, which needs a key. A browser session cannot widen `allowedRunners` (trust: set-subset), so the confirmed recipe apply is the only sanctioned path.

## What Changes

- A recipe MAY carry `runnerCandidates`: an ordered list of overlay entries, each evidence-bound like `overlayEntries` (free claim only with a public source).
- Planning picks the **first** candidate whose `provider/model` the cached discovery report lists for the required agent (e.g. OpenCode's model listing) and adds it as an overlay change; apply with `confirmOverlay` writes it and merges its key into `allowedRunners` (existing rule).
- When no candidate is listed, the plan names a missing item `runner` with a fix ("no free model from this recipe is listed by `opencode models`; add one or use the OmniRoute recipe") instead of silently planning a setup that cannot run.
- `free-student` gains runner candidates with public free evidence (OpenCode Zen free models, verified against opencode.ai docs at implementation time) plus `omniroute/coding-free-fallback` (evidence already used by `omniroute-gateway`).
- Web Setup plan shows the chosen runner as "Runner: provider/model (free — source)"; the TUI recipe plan does the same.

## Capabilities

### Modified Capabilities

- `recipes`: runner candidates in the recipe schema; plan picks a discovered candidate or names `runner` missing.

## Impact

- Code: `packages/devweft/src/recipes/index.ts` (schema, validate, planRecipe), `packages/devweft/recipes/free-student.json` + `src/recipes/bundled.ts`, web `setup-view.ts` plan rows, TUI recipe plan text.
- Tests: `recipes.test.ts` (pick first discovered, none discovered → missing, evidence rules), `serve-recipes-routes.test.ts` (apply writes allowedRunners), web `recipes.test.ts`.
- No new dependency, no spend, no network beyond existing discovery; free-only policy unchanged (unknown cost is still paid).

## Traceability

- PRD: DW-005 (recipes), DW-016 (scheduling), DW-021/DW-023 (no unexpected paid call, evidence-bound free claims)
- ADRs: ADR-021, ADR-036, ADR-041 (recipes/overlay), ADR-017
- GitHub issue: none yet
- EXECUTION.md: FIRST-10-MINUTES, MM-17 (first task reaches running)

## Out of scope

- Classifying arbitrary discovered models as free by name (a "-free" suffix is not evidence).
- Changing the trust rule that keeps browser sessions from widening `allowedRunners` directly.

## Owner approval

None required: no dependency, spend, install or protected setting.
