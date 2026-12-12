# Tasks

## 1. Regression tests first (deterministic, no long sleeps)

- [x] 1.1 Normal-entry regression: against a stub/live controller whose
  `/v1/events` replays stored events, sends `replay-complete`, then holds
  the stream open idle, `status --project <id>` (text and `--json`) exits
  `0` promptly with counts — `packages/devweft/src/cli/cli.test.ts`
  (or a new focused test file beside it). Verify: the test fails (hangs /
  times out at the test harness bound) on current code and passes after
  task 2.1; no `sleep`-based waiting beyond the bound in design Q1.
- [x] 1.2 Annotation preservation: finite replay containing
  `attempt-ambiguous` for a leased/running task (with and without a later
  resolving `attempt-interrupted`/`attempt-exited`) yields the existing
  `blockedAmbiguous` annotation / no annotation, identical JSON fields —
  same test file as 1.1. Verify: assertions on parsed JSON and human
  lines match pre-change output for the same fixture.
- [x] 1.3 Degradation coverage: (a) stream ends before the marker, and
  (b) peer holds the stream open but never sends the marker — both print
  counts only, no annotations, exit `0`. If the Q1 bound has no injection
  seam, add the smallest seam (e.g. an internal option) so (b) runs
  without waiting out the production bound; document the seam in the
  test. Files: same test file; `packages/devweft/src/cli/index.ts` only
  if the seam lives there. (Applied: seam is the existing `CliIo.signal`
  — a same-process caller abort fired on the stub's request sighting;
  covers the production 10 s bound's abort path without a long sleep.)

## 2. Implementation

- [x] 2.1 In `case 'status'` (`packages/devweft/src/cli/index.ts`, the
  `--project` annotation pass only), replace the `followEvents` await
  with `client.readEventsOnce({ afterId: 0, onEvent })` plus the
  architect-approved no-marker abort bound (design Q1); keep the
  reconciliation maps/comparison/filter and all output code unchanged.
  On any non-completed replay (interrupted, aborted, refused), use empty
  annotation maps — never annotate from a partial replay. Verify:
  `npm run lint`, `npm run typecheck`, tasks 1.1-1.3 green.
- [x] 2.2 Confirm no other caller changed: `followEvents` (logs `-f`,
  TUI), `readEventsOnce` (one-shot logs), `/v1/events` API
  (`packages/devweft/src/api/api.ts`), admission/auth, and aliases are
  untouched. Verify: `git diff --stat` shows only `cli/index.ts` plus
  test files; `node --test packages/devweft/src/cli/client.test.ts
  packages/devweft/src/cli/logs.test.ts` (or the existing equivalents)
  still pass.

## 3. Verification and review

- [x] 3.1 Targeted suites: `node --test packages/devweft/src/cli/cli.test.ts
  packages/devweft/src/cli/client.test.ts` plus `npm run check`; record
  exact results in the finish report. Verify: exit `0`, no new failures.
- [x] 3.2 `openspec validate cli-status-project-oneshot --strict` clean;
  update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md` per repo process.
  Verify: validate output shows no errors; status files name the change,
  base, and test evidence.

## Apply evidence (fa4f344b, base 57f1886, branch task/cli-status-project-oneshot)

- RED: marker-present normal-entry test failed pre-fix (child killed at
  10 s harness bound, code -1), reproducing the hang.
- GREEN: 3 new tests pass (0.5 s held-open; <15 ms degradations);
  `cli.test.ts` + `client.test.ts` 31/31 pass; `npm run check`
  1990 pass / 0 fail / 26 skipped (2016 total); `npm run typecheck`
  exit 0; `openspec validate --strict` and `--all --strict` clean
  (46 items). `npm run lint` shows only the 4 pre-existing base-57f1886
  diagnostics owned by c990e7fc — no new diagnostic from this change.
- `git diff --stat`: `cli/index.ts` (status case only) + `cli.test.ts`
  only. PROJECT-STATUS.md / SESSION-HANDOVER.md updates are the
  architect's integration step (worker must not edit them).

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Rerun `openspec validate --all --strict` after archive and confirm the
  living `cli` spec carries the four new scenarios.
