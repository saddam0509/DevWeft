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

## 4. Verify

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm run web:test`.
- [x] 4.2 Focused devweft tests (ideation, cli, tui, controller) pass.
- [x] 4.3 `openspec validate --all --strict`.
