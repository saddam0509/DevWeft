# Tasks

## 1. OpenCode symlink copy fallback

- [x] 1.1 Add `copyFile` to `AgentPluginsFileSystem` and bind it to `copyFileSync` in the `serve` production seam; proof: `types.ts`, `cli/serve.ts`, `egmreview/runner.ts` type-check
- [x] 1.2 In `packages/devweft/src/agentplugins/install.ts`, fall back to copy only when the symlink error code is `EPERM`; other errors refuse and copy nothing; detail says linked or copied; proof: `agentplugins.test.ts`
- [x] 1.3 Add tests: `EPERM` fallback copies the plugin file; non-`EPERM` error refuses without copying; proof: `node --test packages/devweft/src/agentplugins/agentplugins.test.ts` 20/20 pass

## 2. Doctor checks

- [x] 2.1 Add `windows-dev-mode` and `quality-tools` checks in `packages/devweft/src/execution/doctor-check.ts` using `symlinkSync` in a temp folder with cleanup and `findOnPath`; register once from `execution/index.ts`
- [x] 2.2 Add `doctor-check.test.ts` for the non-Windows symlink check and missing-tool install hints; proof: 2/2 pass
- [x] 2.3 Check live doctor output on this Windows host: `quality-tools` ok, `windows-dev-mode` warn (EPERM) naming Developer Mode; proof: `Platform.doctor()` output 2026-12-27

## 3. Verification

- [x] 3.1 Typecheck passes (`npx tsc --noEmit`)
- [x] 3.2 Lint passes on changed and new files (`oxlint --deny-warnings`); `execution/index.ts` has one pre-existing unrelated error at line 1597
- [x] 3.3 `platform/doctor.test.ts` 20/20 pass; `agentplugins.test.ts` 20/20 pass; `doctor-check.test.ts` 2/2 pass
- [x] 3.4 `openspec validate windows-symlink-fallback-doctor-checks --strict` and `openspec validate --all --strict` pass after archive

## 4. Integration and documentation

- [x] 4.1 Update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`
- [x] 4.2 Commit on `dev` and non-force push `dev` (main untouched)
