# Tasks: M1-05 SandboxBackend on Linux

All code under `packages/devweft/src/sandbox/`; OpenSpec under
`openspec/changes/m1-05-sandbox-linux/`. Node built-ins only; erasable TypeScript;
relative imports with `.ts`; other modules only via their `index.ts`.

- [x] 1. Write failing tests first (`node:test`, `*.test.ts` next to code) covering:
  level detection with injected probes (bwrap present/usable, missing, trial failure),
  unavailable-level handles, win32/darwin unavailability, L0 env clearing + limits
  reporting + process-group kill, L1 confinement + die-with-parent (real bwrap 0.11.1).
  File: `packages/devweft/src/sandbox/sandbox.test.ts`.
  Proves: `node --test packages/devweft/src/sandbox/sandbox.test.ts` fails RED before code.
  Result: RED confirmed (`ERR_MODULE_NOT_FOUND` for `./index.ts`), then GREEN 12/12.
- [x] 2. Implement `SandboxBackend` port and providers in
  `packages/devweft/src/sandbox/index.ts` (port + `createSandboxBackend`).
  Proves: task 1 tests pass GREEN; `npm run check` passes.
  Result: `npm run check` → boundary check ok, 18 tests pass / 0 fail.
- [x] 3. Real-host scenarios: L0 env/limits/group-kill and L1 confinement/die-with-parent
  run for real on this machine (bwrap 0.11.1 installed).
  Proves: the real-host tests in task 1 pass, not skipped.
  Result: 12/12 pass, 0 skipped (bwrap 0.11.1, systemd user scope and prlimit present).
- [x] 4. `openspec validate m1-05-sandbox-linux --strict` passes; tick tasks with results.
  File: `openspec/changes/m1-05-sandbox-linux/`.
  Result: "Change 'm1-05-sandbox-linux' is valid".
