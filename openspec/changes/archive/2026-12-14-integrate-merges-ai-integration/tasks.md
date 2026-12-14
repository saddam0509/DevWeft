# Tasks: integrate-merges-ai-integration

- [x] 1.1 `packages/devweft/src/checkout/merge.ts` + tests (`merge.test.ts`):
  plumbing merge into `ai/integration` (create from target when missing,
  `--no-ff` parents, conflict paths, dirty-tree refusal, working tree
  untouched) with real git in temp repos. (7 tests pass)
- [x] 1.2 `checkout/index.ts`: re-export `integrateTaskBranch` + types.
- [x] 2.1 `controller/types.ts`: `integration` seam + result types.
- [x] 2.2 `controller/controller.ts`: `integrate()` merge-first with
  `integration-recorded` audit event; conflict/unavailable/dirty refusals
  keep `reviewed`; no seam → legacy bare transition. (`integrate.test.ts`,
  6 tests incl. real-git end-to-end)
- [x] 2.3 `controller/harness.ts`: pass the seam through.
- [x] 3.1 `cli/serve.ts`: wire the seam from the store project row.
- [x] 4.1 Web/TUI labels "Integrate into ai/integration" + merge SHA in
  activity/event text; update affected tests.
- [x] 5.1 `npm run typecheck`, `npm run check`,
  `openspec validate integrate-merges-ai-integration --strict`.
  (typecheck clean via linked node_modules; check: 2298 tests, 2269 pass,
  0 fail, 29 skipped; openspec validate: valid)
- [x] 6.1 Review R-N15 B1: task tip fetched from the per-task checkout
  (`FETCH_HEAD` only); missing/invalid checkout refuses; `merged`
  only when `ai/integration` contains the fetched tip; idempotent
  short-circuit only after the fetch. Checkout + controller real-git
  tests (source ref forced to base, fresh checkout commit).
- [x] 6.2 Review R-N15 B2: refuse whenever `ai/integration` is checked
  out in any worktree (`worktree list --porcelain`), clean or dirty,
  with a switch-branches message; covers the main tree and linked
  worktrees. Existing dirty-tree test kept under the wider guard.
- [x] 6.3 Seam input carries `checkoutPath` (`types.ts`, controller via
  `checkoutPathFor`, serve wiring with a null-checkout refusal);
  design.md and the task-lifecycle delta spec updated for B1/B2.
- [x] 6.4 Rerun full checks after the review fix.
