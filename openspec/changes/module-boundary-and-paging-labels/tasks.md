## 1. Module boundaries

- [x] 1.1 Re-export the CLI's TUI helpers from `tui/pure.ts`; import them from there in `cli/tui.ts`.
- [x] 1.2 Re-export `createIdeationSeam` from `ideation/index.ts`; `cli/serve.ts` imports it there.
- [x] 1.3 `ideation/seam.ts` imports `api/index.ts` and `store/index.ts`.
- [x] 1.4 `ideation/ideation.test.ts` stops importing `controller/harness.ts`.
- [x] 1.5 `node scripts/check-boundaries.ts` exits 0.

## 2. Web UI labels

- [x] 2.1 `pagerTotalLabel` and its use in `Pager`; tests.
- [x] 2.2 Rename the first Projects tab to "All projects"; remove the R-H19 exception; update eyebrow tests.

## 3. Verify

- [x] 3.1 `npm run typecheck`, `npm run lint`, `npm run web:test`.
- [x] 3.2 Focused devweft tests (ideation, cli, tui, controller) pass. One unrelated test (`logs -f resumes after controller restart`) fails on the unchanged baseline too.
- [x] 3.3 `openspec validate --all --strict`.
