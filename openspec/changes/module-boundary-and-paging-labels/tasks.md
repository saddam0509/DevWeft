## 1. Module boundaries

- [x] 1.1 Re-export the CLI's TUI helpers from `tui/pure.ts`; import them from there in `cli/tui.ts`.
- [x] 1.2 Re-export `createIdeationSeam` from `ideation/index.ts`; `cli/serve.ts` imports it there.
- [x] 1.3 `ideation/seam.ts` imports `api/index.ts` and `store/index.ts`.
- [x] 1.4 `ideation/ideation.test.ts` stops importing `controller/harness.ts`.
- [x] 1.5 `node scripts/check-boundaries.ts` exits 0.

## 2. Web UI labels

- [x] 2.1 `pagerTotalLabel` and its use in `Pager`; tests.
- [x] 2.2 Rename the first Projects tab to "All projects"; remove the R-H19 exception; update eyebrow tests.

## 3. Browser review fixes

- [x] 3.0a Seen in a browser on the seeded demo: the blocked-by-owner chip read "! !  On hold" (symbol twice). `blockedLabel` now returns "On hold"; the chip symbol stays. Test asserts no "! On hold".
- [x] 3.0b Seen in a browser at 760 px: the Tasks title column shrank to "Wi…". `.tasks-table .task-title` gets `min-width: 12rem` (reset on narrow screens).
- [x] 3.0c `logs -f resumes after controller restart` slept a fixed 1.2 s before reading events, so it failed under CPU load ("no events received"). It now waits for the first event, up to 15 s. Reproduced with 6 busy loops on a 2-core VM: failed before, passes after.

- [x] 3.0d Seen in a browser at 760 px: the Projects "Tasks" cell was clipped. It now shows the total on one line and each state as a no-wrap unit (`taskCounts()`), with smaller cell padding below 1100 px. Column is 152 px at 760 px. The "Registered" column still clips there; the table scrolls sideways (not fixed).
- [x] 3.0e Fixed-sleep races found by search under CPU load: `logs --task -f` and `logs --events -f` (cli.test.ts), `store/crash.test.ts` (kill before the writer committed), and five tests in `tui/app.test.ts`. Each now waits for the condition with a deadline. Assertions unchanged. Not changed (settle windows, not races): `execution.test.ts` 800 ms, `api.test.ts` 150 ms, `project-e2e.test.ts` 2 s, about 70 `tick()` calls in `tui/app.test.ts` not audited.
- [x] 3.0f Terminal (`devweft tui`) driven in a real pty against the seeded demo: the TUI opened about 3000 sockets to the controller in 3 s, took 2-14 s for the first frame and 15-19 s to quit. Cause: the stream replays stored events from id 0 and each task event started one list request. `createRefreshCoalescer` (150 ms window, one refresh per project) now batches them. After: 25 fds, first frame 2.3 s, quit 0.2-0.3 s. Unit test added in `cli/tui.test.ts`.

## 4. Verify

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run web:test`.
- [x] 4.2 Focused devweft tests (ideation, cli, tui, controller) pass.
- [x] 4.3 `openspec validate --all --strict`.
