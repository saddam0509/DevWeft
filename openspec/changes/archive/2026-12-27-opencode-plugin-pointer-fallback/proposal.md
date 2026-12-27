# OpenSpec Change: opencode-plugin-pointer-fallback

## Summary
When OpenCode plugin symlinks are refused with EPERM on Windows without Developer Mode, the installer previously copied the pinned plugin file. That copy lost its original `import.meta.url` and could not find its dispatcher scripts. This change makes the fallback write a small pointer module that re-exports the pinned clone's plugin with a `file:///` URL, so all relative paths resolve inside the clone.

## Motivation
- The copied plugin loaded in OpenCode but did nothing because its `findScripts()` looked for `../scripts` relative to the copied file.
- A pointer module keeps the original module's location, scripts, and core package paths intact.
- It also keeps the pinned clone as the single source of truth.

## Scope
- `packages/devweft/src/agentplugins/install.ts`
- `packages/devweft/src/agentplugins/types.ts`
- `packages/devweft/src/cli/serve.ts`
- `packages/devweft/src/egmreview/runner.ts`
- `packages/devweft/src/agentplugins/catalogue.ts`
- `packages/devweft/src/agentplugins/agentplugins.test.ts`

## Traceability
- PRD: DW-002, DW-005, DW-022, DW-023
- ADR: ADR-042, ADR-032, ADR-023, ADR-017
- GitHub issue: none yet
- EXECUTION.md: none

## Tasks
- [x] Replace `copyFile` seam with `writeFile` and `readFile`.
- [x] Write pointer module using `pathToFileURL`.
- [x] Update tests for pointer fallback, idempotent refresh, and non-EPERM refusal.
- [x] Verify OpenCode loads the pointer and a hook runs.
- [x] Update catalogue text.
