## Why

M1 starts with application code (DEVELOPMENT-PLAN M1-01, GitHub #17). Workers need one layout, test command and module-boundary rule before they write anything. ADR-016 and ADR-029 fix the language and layout. ADR-039 records that Node 24 runs TypeScript natively, so the scaffold needs no packages until owner item OA-1 approves `typescript` and a lint tool.

## What Changes

- npm workspace root with `packages/devweft`, the ADR-029 package. `packages/web` and `packages/plugin-api` are not created yet.
- TypeScript run by Node 24 directly, erasable syntax only. `tsconfig.json` states the contract for a later `tsc --noEmit`.
- `npm test` runs `node:test` over `packages/*/src/**/*.test.ts`.
- `npm run check` adds a zero-dependency boundary checker:
  - one module imports another only through that module's `index.ts`;
  - no bare package imports while the package declares no dependencies.
- New capability `repository-build`.

## Impact

- PRD DW-022.
- ADR-016, ADR-029, ADR-038, ADR-039.
- GitHub #17. No EXECUTION.md scenario; it supports scenario 10's gates.
