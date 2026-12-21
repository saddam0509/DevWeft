## Context

`check-boundaries.ts` allows a cross-module import only when it targets `<module>/index.ts` or `<module>/pure.ts`.

## Decisions

1. **Use `tui/pure.ts`, not `tui/index.ts`, for the CLI.** `tui/index.ts` reaches Ink and React. `cli/tui.ts` imports `tui/pure.ts` statically so non-TUI commands load without Ink installed. The five symbols the CLI needs (`recoveryLines`, `architectureLines`, `enableMouseMode`, `installMouseInputFilter`, types) have no Ink import, so they are re-exported from `pure.ts`.
2. **`ideation/index.ts` re-exports `createIdeationSeam`.** `seam.ts` imports `./index.ts`, and `index.ts` now re-exports `seam.ts`. This is a cycle between two files of one module. It is safe: `seam.ts` uses the index symbols only inside functions, and `index.ts` re-exports only. The test suite covers load order.
3. **Test needs no harness import.** `ideation.test.ts` opens a store and a controller through `store/index.ts` and `controller/index.ts`. The harness file stays private to the controller module.
4. **Pager label is a pure function** (`pagerTotalLabel`) so the wording is unit-tested without rendering.
5. **Tab rename via `TAB_RENAMES`.** One map already renames tabs for R-H19. Section ids, routes and palette names stay the same, so no deep link breaks.

## Risks

- A future symbol added to `pure.ts` that imports Ink would break non-TUI commands. Mitigation: `pure.ts` header states the rule; CLI tests run without Ink paths.
