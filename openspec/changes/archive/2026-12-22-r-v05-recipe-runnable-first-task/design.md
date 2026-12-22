# Design: Recipe-driven Model Eligibility and Discovery

## Context
A user applies a recipe (e.g., `omniroute-gateway`) to configure their local DevWeft environment. This should immediately make the models/gateways defined in the recipe's overlay entries eligible for use, without needing a manual configuration edit or a restart of the `serve` process.

## Root Causes
1. **Defect 1 (Missing `allowedRunners`):** `recipe apply` only writes the overlay entries. It doesn't update `config.json`'s `allowedRunners` with the keys of the new overlay entries. Without these keys in `allowedRunners`, the overlay models are ignored during candidate building.
2. **Defect 2 (No Reload/Notification):** `handleRecipeApply` in `ServeHandler` writes the files but doesn't tell the running `ServeHandler` to reload them.
3. **Defect 3 (Strict Join):** `mergeOverlayCandidates` only includes overlay entries if their `provider/model` key is already in `allowedRunners`. This prevents "unlisted" overlay entries from ever appearing in the catalogue.
4. **Defect 4 (Queue Misclassification):** `classifyEmptyQueue` uses `isQuotaReasons` to decide if a queue is `quota` or something else. `isQuotaReasons` only looks for specific quota signals. Any other `no-eligible-candidate` reason (like `not-listed`) is caught by a catch-all fallback that labels it `quota`.
5. **Defect 5 (Architect Misalignment):** The architect's default tiers use model keys like `opencode/coding-free-fallback`. However, the architect reads `allowedRunners` as its source of available models. If `allowedRunners` is empty, the architect sees nothing.

## Proposed Solutions

### 1. Recipe Apply: Populating `allowedRunners`
In `packages/devweft/src/cli/serve.ts` (the `ServeHandler.handleRecipeApply` implementation), after confirming the overlay:
- For each `overlayEntry` in the recipe, calculate its `provider/model` key.
- Read the current `allowedRunners` from `config`.
- Add the new key(s) to the set.
- Write the updated `allowedRunners` array back to `config.json`.

### s2. Serve: Reloading and Notifying
- In `handleRecipeApply`, after successful writes, call `this.reloadConfig()` and `this.reloadOverlay()`.
- Call `this.rebuildCandidates()` to ensure the next scheduling tick sees the new entries.
- (Optional but good) Log an `info` message: `config and overlay reloaded; new candidates available`.

### 3. Candidate Merging: Allow Overlay to Expand Catalogue
Modify `packages/devweft/src/cli/candidates.ts:mergeOverlayCandidates`:
- Instead of filtering `overlayEntries` by `allowedRunners`, let all `overlayEntries` pass through into the candidate pool.
- `eligible()` will still correctly report `not-listed` or `access-unverified` for entries not in `allowedRunners`, but they will at least be *present* in the catalogue and the `model list`.
- *Wait*, the existing `overlayCandidates` function *does* filter. I will modify `mergeOverlayCandidates` so it effectively says: "Start with bare `allowedRunners` candidates, then merge all `overlayEntries` (which might be the same as the bare ones but with more evidence)".

### 4. Queue Classification: Honest Classification
In `packages/devweft/src/controller/classify.ts:classifyEmptyQueue`:
- Refactor the fallback logic.
- Instead of `if (anyReasons.length > 0) return { classification: 'quota', ... }`, we should check if the reasons are actually quota-related.
- If they are `not-listed` or `no-tool-calls`, classify as `config-wait` or similar (or just don't use `quota`). Actually, `QueueClassificationKind` includes `owner-only`. Let's look at the enum.
- If reasons include `not-listed` or `no-tool-calls`, it's a configuration issue. I'll use a descriptive classification if possible, or at least avoid calling it `quota` if it's not.

### 5. Architect: Ladder Alignment
- Update `packages/devweft/src/architect/tiers.ts` to ensure the default ladders use keys that a user would likely add to `allowedRunners` via a recipe.
- Update `packages/devweft/src/cli/architect.ts` to check if the ladder models are in `allowedRunners` and, if not, warn the user: `note: some ladder models (e.g. <key>) are not in allowedRunners; add them to use them`.

## Verification Plan

### 1. Unit Tests
- `packages/devweft/src/recipes/recipes.test.ts`: Verify that a recipe plan for an overlay entry now includes a `config` change for `allowedRunners`.
- `packages/devweft/src/controller/classify.ts`: Verify `classifyEmptyQueue` correctly distinguishes between `quota` (limit-paused) and `config` (not-listed).

### 2. End-to-End Test (The "Golden Path")
Create `packages/devweft/src/cli/recipe-apply-end-to-end.test.ts`:
1. Setup a temporary project directory (`DEVWEFT_HOME`).
2. Start a `devweft serve` process.
3. Run `devweft project add --create`.
4. Run `devweft recipe apply omniroute-gateway --confirm-overlay`.
5. Verify `config.json` now contains `omniroute/coding-free-fallback` in `allowedRunners`.
6. Run `devweft task plan --project <id> --id t1 --template my-job`.
7. Verify the plan shows the task as `ready` (not `not-listed`).
8. Verify a worker can successfully claim and run the task.
9. Repeat 3 times to ensure stability.

## Implementation Details

### Defect 1 (Writer)
`packages/devweft/src/cli/serve.ts` -> `handleRecipeApply`:
```typescript
// ... after appendOverlayEntry ...
const overlayKeys = recipe.overlayEntries.map(e => `${e.provider}/${e.model}`);
const currentRunners = this.config.get('allowedRunners') as string[] ?? [];
const newRunners = Array.from(new Set([...currentRunners, ...overlayKeys]));
if (newRunners.length !== currentRunners.length) {
  setConfigValue(file, 'allowedRunners', newRunners);
}
```

### Defect 2 (Reload)
`packages/devweft/src/cli/serve.ts` -> `handleRecipeApply`:
```typescript
this.reloadConfig();
if (confirmOverlay) this.reloadOverlay();
this.rebuildCandidates(); // Ensure next tick sees it
```

### Defect 3 (Join)
`packages/devweft/src/cli/candidates.ts` -> `mergeOverlayCandidates`:
```typescript
// Instead of:
// const overlay = overlayCandidates(overlayEntries, allowedRunners);
// ...
// out.push(byKey.get(key) ?? c);

// Use:
// All overlay entries are included, but they might still be 'not-listed'
// if they aren't in allowedRunners. This allows them to show up in model list.
```

### Defect 4 (Classify)
`packages/devweft/src/controller/classify.ts` -> `classifyEmptyQueue`:
```typescript
// ... in the fallback ...
if (anyReasons.length > 0) {
  const isQuota = reasons.some(r => isQuotaReasons([r]));
  return {
    classification: isQuota ? 'quota' : 'config-wait', // or similar
    ...
  };
}
```

### Defect 5 (Architect)
`packages/devweft/src/cli/architect.ts`:
```typescript
// In status output
if (plan.statuses.some(s => s.reason === 'not-listed')) {
  io.stdout(`warning: some ladder models are not in allowedRunners. Add them to use them.\n`);
}
```

## Architect review (2026-12-22)

- Security correction: the worker's `mergeOverlayCandidates` set `listed: true` on every overlay entry, and `eligible()` reports `not-listed` only from `listed`, so entries outside `allowedRunners` would have become runnable. Now `listed` follows `allowedRunners`; unlisted entries are visible and ineligible. Test: `serve.test.ts` "overlay entry outside allowedRunners ...".
- The recipe-apply log line now uses the controller's own logger (passed from `runServe`), not a second writer to `serve.jsonl`.
- Defect 5 stays warning-only (accepted): the architect ladder does not follow applied recipe roles yet.
