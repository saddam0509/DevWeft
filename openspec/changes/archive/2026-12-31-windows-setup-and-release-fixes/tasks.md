## 1. Fix

- [x] 1.1 No-project project routes open Projects with a toast (`packages/web/src/main.tsx`); checked in a headless browser with and without a project
- [x] 1.2 Discovery process runner starts `.cmd` shims on Windows (`discovery/detect.ts`, export `resolveWindowsSpawn` from `sandbox/index.ts`); real-OS test `discovery/process-runner-windows.test.ts` in the Windows CI job
- [x] 1.3 `os.homedir()` instead of `HOME` in `cli/serve.ts`
- [x] 1.4 Catalogue reports a missing agent as not installed (`agentplugins/catalogue.ts`, `types.ts`, `cli/serve.ts`); test in `agentplugins/agentplugins.test.ts`
- [x] 1.5 Re-scan discovery after a successful install (`cli/serve.ts`)
- [x] 1.6 Clearer pointer-file and null-state messages (`agentplugins/install.ts`, `packages/web/src/setup-view.ts`)
- [x] 1.7 Release workflow: draft, Windows binary, publish (`.github/workflows/release.yml`)

## 2. Verify

- [x] 2.1 Targeted suites, full devweft and web suites, typecheck, lint, boundaries
- [x] 2.2 CI green including the Windows job (macOS sandbox job could not get a GitHub runner on 3 tries; its tests pass locally); 0.1.5 release has `devweft-windows-x64.exe` in `SHA256SUMS`
