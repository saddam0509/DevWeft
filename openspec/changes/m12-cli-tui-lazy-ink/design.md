# Design

## Context

`cli/tui.ts` documents that the Ink renderer must load lazily so installs without ink (and about scratch copies with `src/` only) keep working. #103 wired Setup walk by importing `wizardLine` / `wizardStepsToTuiState` from `../tui/index.ts`. That barrel also re-exports `TuiApp` / `renderTui` from `./app.ts`, which top-level-imports `react`. Node evaluates the whole module graph on first import, so `cli/index.ts` → `tui.ts` → barrel → `app.ts` → `react` runs for every command including `about`.

## Decisions

1. **Leaf imports, not barrel.** `cli/tui.ts` imports value helpers from `../tui/setup.ts` and types from `../tui/setup.ts` / `../tui/model.ts` (or equivalent leaves that do not import `app.ts`).
2. **Keep dynamic Ink load.** The existing `await import('../tui/index.ts')` (or equivalent) for full-screen start stays the only path that loads `app.ts` / Ink / `react`.
3. **Regression in about tests.** Scratch `about --licences` MUST pass without `node_modules`/react in the temp package; that is the acceptance gate for this invariant.
4. **No behaviour change for Setup.** Wizard helper semantics unchanged; only the import path changes.

## Alternatives considered

- Symlink `node_modules` into about scratch packages — hides the load-time coupling; rejects.
- Split `tui/index.ts` into `tui/pure.ts` + `tui/ink.ts` — larger refactor; unnecessary if callers import leaves.
- Lazy-proxy the barrel re-exports — more complex than leaf imports.

## Risks

- Missed static import from another CLI module into the barrel — mitigate with the about scratch regression and a short grep/assert in tasks.
- Type-only imports from the barrel still evaluate under Node's TS loader — prefer value and type imports from leaves only.
