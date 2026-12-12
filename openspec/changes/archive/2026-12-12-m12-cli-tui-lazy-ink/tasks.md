## 1. Restore lazy Ink imports

- [x] 1.1 In `packages/devweft/src/cli/tui.ts`, replace static imports from `../tui/index.ts` with leaf imports from `../tui/setup.ts` and `../tui/model.ts` (values + types). Keep the dynamic Ink/`index` import for full-screen start only.
- [x] 1.2 Grep `packages/devweft/src/cli/` for other static imports of `../tui/index` (or `tui/index`) that would load `app.ts` at startup; fix any that are not behind the dynamic TUI start path.

## 2. Regression and validation

- [x] 2.1 Ensure `packages/devweft/src/cli/about.test.ts` scratch suite covers the no-`node_modules` path (extend only if needed). Run `node --test packages/devweft/src/cli/about.test.ts` and confirm all pass.
- [x] 2.2 Run focused TUI setup / `tui` tests that cover `wizardStepsToTuiState` / `--setup` (existing suites). Run `openspec validate m12-cli-tui-lazy-ink --strict`. Record pass counts in the finish report.
