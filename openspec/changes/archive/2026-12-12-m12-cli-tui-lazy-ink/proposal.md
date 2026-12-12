# Proposal

## Why

After #103, `packages/devweft/src/cli/tui.ts` statically imports setup helpers from `../tui/index.ts`. Evaluating that barrel loads `./app.ts` → `react`, so every CLI command — including `devweft about --licences` scratch copies with no `node_modules` — fails with `ERR_MODULE_NOT_FOUND: Cannot find package 'react'`. The file's own comment already forbids that static import; restore the invariant.

## What Changes

- Import TUI setup helpers and types from leaf modules (`tui/setup.ts`, `tui/model.ts`), not the Ink barrel `tui/index.ts`.
- Keep Ink/`react` behind the existing dynamic `import('../tui/index.ts')` path used only when the full-screen TUI starts.
- Add a regression that `about --licences` scratch packages pass without linking `react` into the temp tree.
- Confirm TUI `--setup` / palette Setup still uses the same wizard helpers.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `tui`: require that non-TUI CLI commands do not need Ink/`react` at module load
- `cli`: `about --licences` SHALL succeed without Ink/`react` present beside the CLI package

## Impact

- `packages/devweft/src/cli/tui.ts` (import paths)
- Possibly `packages/devweft/src/cli/about.test.ts` (assert no react required in scratch)
- Living `openspec/specs/tui/spec.md` and `openspec/specs/cli/spec.md` deltas
- No new dependencies, spend, ADR amendments, installs, or GitHub settings

## Out of scope

- OA-20 / M10-06 claim release
- Grok roster cutover (`ops-am-grok-status-delivery` 1.2–1.4)
- Changing Ink version or TUI UI behaviour
- SEA packaging redesign

## Owner approval required

None (bug fix restoring documented ADR-020 lazy-Ink boundary under continuous mandate).

## Traceability

- PRD: DW-001, DW-003, DW-022
- ADRs: ADR-020, ADR-029
- GitHub: #105
- Follows: #103 TUI setup / web Settings-doctor
- EXECUTION.md: CLI/TUI surfaces without pulling Ink into non-TUI commands
