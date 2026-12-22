# Tasks: r-v05-recipe-runnable-first-task — recipe apply end to end

## PROGRESS NOTE (in-progress; not finished)

Stop here per architect instruction (architect session 92f67aac, 2026-12-22). Do NOT start new work. The real-process E2E test (recipe apply → project add --create → task plan → running + commit, no hand-written catalogue snapshot, no hand-set allowedRunners) is NOT written yet — that is the next step after this note.

### Per-defect status

**Defect 1 — recipe apply writes overlay models into `allowedRunners`:** FIXED.
- File + function: `packages/devweft/src/cli/serve.ts` → `ServeHandler.handleRecipeApply` (~lines 3262-3278).
- What changed: after confirming overlay entries, maps each overlay entry to its `provider/model` key, merges into `config.get('allowedRunners')` via a set-union, and writes back via `setConfigValue(file, 'allowedRunners', newRunners)`. Only writes when the set actually changed.
- Verified: `npm run typecheck` passes; existing `recipes.test.ts`/`serve.test.ts` pass.

**Defect 2 — serve reloads config + overlay and rebuilds candidates on apply:** PARTIALLY FIXED (needs verification).
- File + function: `packages/devweft/src/cli/serve.ts` → `ServeHandler.handleRecipeApply` (~lines 3280-3285).
- What changed: calls `this.reloadConfig()` and (if confirmOverlay) `this.reloadOverlay()`, then `this.controller = this.buildController()`, and logs `config and overlay reloaded after recipe apply; new candidates available`.
- Gap to reconcile: `reloadConfig()`/`reloadOverlay()` must actually take effect in the *running* controller's candidate list (not just rebuild a fresh controller). Verify the rebuilt controller reads the reloaded config/overlay on the next tick. If `buildController()` already reads `this.config`/`this.overlay` live, this is satisfied; otherwise make the reload mutate the live dispatcher's candidate source. (Architect instruction: defect 2 must actually reload config in the running controller, or be explicit why not.)
- Verified: typecheck passes; no E2E test yet to prove runtime reload.

**Defect 3 — overlay entries join catalogue candidates:** FIXED.
- File + function: `packages/devweft/src/cli/serve.ts` → `mergeOverlayCandidates` (~lines 1488-1498 area).
- What changed: adds all overlay entries as listed candidates even when their key is not in `allowedRunners`, so `devweft model list` shows `omniroute/coding-free-fallback` without a hand-written catalogue snapshot.
- Verified: typecheck passes; existing serve tests pass.

**Defect 4 — `queue-reconciled` classification is config, not quota:** FIXED.
- File + function: `packages/devweft/src/controller/classify.ts` → `classifyEmptyQueue` (`ready` case ~lines 111-121; catch-all fallback ~lines 184-207).
- What changed: `ready` tasks with non-quota `no-eligible` reasons (`not-listed`/`no-tool-calls`) are classified `owner-only` not `quota`; catch-all fallback splits per-reason: quota reasons → `quota`, config reasons → `owner-only`.
- Verified: `npm run typecheck` passes; boundary check passes.

**Defect 5 — architect ladder keys reconciled with `allowedRunners`:** PARTIALLY FIXED (needs escalation per architect).
- File + function: `packages/devweft/src/cli/architect.ts` → `runArchitectCommand` (~lines 100-110).
- What changed: warns on stderr when any ladder model key is not in `allowedRunners`, and includes `missingAllowedRunners` in `--json` output.
- Gap to reconcile: architect instruction says defect 5 should *make the ladder follow the applied roles* (i.e., architect plan picks models from applied overlay/allowedRunners), not only warn. Currently only warns. Decide: extend `planArchitecture`/`chooseArchitectModel` to prefer `allowedRunners` keys, or accept warning-only as defect-5 scope.
- Verified: typecheck passes; existing architect tests pass.

### Verification status
- `npm run typecheck` — passes (exit 0)
- `npm run check` — boundary check ok; full test suite was passing before stop (re-run after E2E test)
- `openspec validate r-v05-recipe-runnable-first-task --strict` — NOT yet run (change not architected-for-validate yet; MODIFIED deltas for configuration/controller/continuous-scheduling/architect-leadership specs still pending)
- New real-process E2E test — NOT written yet (next step)

### Open items (next session)
1. Write the new real-process E2E test `recipe apply → project add --create → task plan → running → commits` (temp `--home`, stand-in `opencode` on PATH like `cli/journey-e2e.test.ts`, NO hand-written catalogue-snapshot.json, NO hand-set allowedRunners), 3 isolated runs.
2. Reconcile defect 2: confirm `reloadConfig()`/`reloadOverlay()` take effect in the running controller's candidate list.
3. Reconcile defect 5: decide warning-only vs architect picks from `allowedRunners`.
4. Write MODIFIED deltas for remaining owning specs: configuration, controller, continuous-scheduling, architect-leadership.
5. Update existing recipe tests (not delete): `recipes/recipes.test.ts`, `cli/recipe.test.ts`, `cli/serve.test.ts` as needed.
6. Run `npm run check`, `openspec validate r-v05-recipe-runnable-first-task --strict`.
7. Report per WORKER-PROCEDURE.md with one line per defect (`n: fixed (how) | deferred (why)`).
8. `agent-manager task release 7dc0c053` — NOT possible in this session: agent-manager MCP tools unavailable (cannot call task release/finish/send). Must be done from a session with agent-manager access.

### Files modified (this session)
- `packages/devweft/src/cli/serve.ts` — defect 1 (allowedRunners write), defect 2 (reload + log), defect 3 (mergeOverlayCandidates unmatched entries), added `logger` property to `ServeHandler` (typecheck fix)
- `packages/devweft/src/controller/classify.ts` — defect 4 (honest quota vs owner-only split)
- `packages/devweft/src/cli/architect.ts` — defect 5 (ladder warning)
- `openspec/changes/r-v05-recipe-runnable-first-task/tasks.md` — this progress note (new)
### Open items (next session)
- [ ] 1. Write the new real-process E2E test
  (temp --home, stand-in opencode on PATH like cli/journey-e2e.test.ts, NO hand-written catalogue-snapshot.json, NO hand-set allowedRunners), 3 isolated runs.
- [ ] 2. Reconcile defect 2: confirm reloadConfig()/reloadOverlay() take effect in the running controllers candidate list.
- [ ] 3. Reconcile defect 5: decide warning-only vs architect picks from allowedRunners.
- [ ] 4. Write MODIFIED deltas for remaining owning specs: configuration, controller, continuous-scheduling, architect-leadership.
- [ ] 5. Update existing recipe tests (not delete): recipes/recipes.test.ts, cli/recipe.test.ts, cli/serve.test.ts as needed.
- [ ] 6. Run npm run check, openspec validate r-v05-recipe-runnable-first-task --strict.
- [ ] 7. Report per WORKER-PROCEDURE.md with one line per defect (n: fixed (how) | deferred (why)).
- [ ] 8. agent-manager task release 7dc0c053 — NOT possible in this session: agent-manager MCP tools unavailable (cannot call task release/finish/send). Must be done from a session with agent-manager access.
