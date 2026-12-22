# Proposal

## Why

`devweft recipe apply omniroute-gateway --confirm-overlay` on a fresh install should make `omniroute/coding-free-fallback` eligible and let a `task plan` task reach running/commits without manual config. Today it does not: five numbered defects break the end-to-end path, leaving the gateway route `not-listed`, not joined into candidates, and unlisted by `devweft model list`, with serve never seeing the applied overlay/config and architect ladder keys that are never listed.

## What Changes

- **Defect 1 — recipe apply writes overlay models into `allowedRunners`:** the apply path adds each confirmed overlay entry's `provider/model` key to config `allowedRunners` (string-array, trust set-subset), so the model is listed and `eligible()` stops reporting `not-listed`.
- **Defect 2 — serve reloads config + overlay and rebuilds candidates on apply:** `handleRecipeApply` triggers a full candidate rebuild + controller rebuild after writing config/overlay, and logs a visible "config changed — serve is picking it up" line (no restart required).
- **Defect 3 — overlay entries join catalogue candidates:** `mergeOverlayCandidates` keeps unmatched overlay entries as listed candidates (they carry owner-reviewed evidence), so `devweft model list` shows `omniroute/coding-free-fallback` without a hand-written catalogue snapshot.
- **Defect 4 — `queue-reconciled` classification is config, not quota:** `classifyEmptyQueue` reports `not-listed`/`no-tool-calls` waits as `owner-only`/config (not `quota`), since `isQuotaReasons` excludes them; `ready` tasks with non-quota no-eligible reasons classify honestly.
- **Defect 5 — architect ladder keys reconciled with `allowedRunners`:** default architecture `opencode-free` ladder already names `opencode/coding-free-fallback`; the defect is that after apply, `allowedRunners` contains that key so `pickModelForStep` finds it listed. Reconcile the architect note so `devweft architect` tells the owner to add missing ladder keys to `allowedRunners`.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `recipes`: recipe apply writes `allowedRunners` from confirmed overlay entries.
- `configuration`: `allowedRunners` is a writeable user config key served by recipe apply.
- `controller`: `handleRecipeApply` rebuilds candidates + controller after overlay/config writes; logs the reload.
- `continuous-scheduling`: `classifyEmptyQueue` treats `not-listed`/`no-tool-calls` no-eligible reasons as config, not quota.
- `architect-leadership`: architect status names ladder keys and tells the owner which are missing from `allowedRunners`.

## Impact

- **Code:** `packages/devweft/src/cli/serve.ts` (handleRecipeApply, reloadConfig, rebuildCandidates), `packages/devweft/src/cli/candidates.ts` (mergeOverlayCandidates), `packages/devweft/src/controller/classify.ts` (classifyEmptyQueue / isQuotaReasons), `packages/devweft/src/architect/tiers.ts` (default architecture + note), `packages/devweft/src/cli/architect.ts` (allowedRunners read path)
- **Tests:** new real-process E2E test `recipe apply → project add --create → task plan → running → commits`; update existing recipes/serve-roles tests (not delete)
- **Docs:** none new — ADR-036, ADR-039 already cover this; PROJECT-STATUS.md / SESSION-HANDOVER.md updated at close
- **No schema change, no new dependency, no network, no new paid service** (ADR-028, ADR-035, free-only policy preserved — `omniroute/coding-free-fallback` is local/free-by-class)
- **No owner-only item**

## Traceability

- **PRD:** DW-005 (recipes), DW-016 (scheduling), DW-021 (no unexpected paid call)
- **ADRs:** ADR-021 (price class: local is free), ADR-036 (OpenSpec workflow), ADR-039 (queue/operations), ADR-041 (recipes/overlay)
- **GitHub issue:** task 7dc0c053 (IMPL R-V05)
- **EXECUTION.md scenarios:** FIRST-10-MINUTES (recipe apply end to end), MM-17 (first task reaches running)
- **Programme:** M0/M1 recipe-runnable first task (owner mandate 2026-12-13)

## Owner approval

None required. Free route only; no new dependency; no spend; no install; no protected settings.

## Out of scope

- Adding new recipes beyond the bundled omniroute-gateway
- Real OmniRoute gateway process (the test uses a stand-in on PATH like journey-e2e)
- `catalogue refresh` / live listing (defect 3 fix keeps overlay-only candidates; M2 listing is a separate change)

