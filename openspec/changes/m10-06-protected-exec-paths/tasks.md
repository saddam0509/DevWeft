# Tasks: M10-06 protected executable paths inside writable agent folders (GitHub #92)

## 1. Specification

- [x] 1.1 Create change `m10-06-protected-exec-paths`: `proposal.md`, `design.md` (real-install inspection recorded), delta spec for `worker-sandbox` (ADDED protected-paths + doctor requirements); verify with `openspec validate m10-06-protected-exec-paths --strict`

## 2. Execution definitions and resolver (failing-first)

- [x] 2.1 Failing-first: `packages/devweft/src/execution/l1-paths.test.ts` additions — `opencodeDefinition().protectedHomeFolders` declares cache `bin` + `node_modules`; `resolveAgentProtectedPaths` returns only existing paths strictly inside a writable declared folder (absent ⇒ nothing, outside-writable ⇒ nothing, never creates); launch spec (capturing fake sandbox) carries `protectedPaths` at L1/L2 and is unchanged when absent; general guard test over a scratch-home fixture mirroring the real install for every shipped definition
- [x] 2.2 Implement `protectedHomeFolders` on `AgentCliDefinition`, the OpenCode declaration, `resolveAgentProtectedPaths` and the `start()` wiring in `packages/devweft/src/execution/index.ts`

## 3. Sandbox policies (failing-first)

- [x] 3.1 Failing-first: `packages/devweft/src/sandbox/sandbox.test.ts` — bubblewrap argv order: protected `--ro-bind` comes after the writable parent `--bind` (ordinary and `agent*` L1-only) at L1 and L2, only for existing paths, absent path emits nothing; `packages/devweft/src/sandbox/seatbelt.test.ts` — Seatbelt profile grants read/exec on protected paths and emits the deny-write after the write allowances, absent path emits nothing; Windows L0 handle detail names protected paths as advisory
- [x] 3.2 Implement `protectedPaths` in `SandboxSpec`, the bubblewrap argv shield binds (L1/L2, last), Seatbelt read/exec grants + trailing deny-write, launch-cwd/realpath resolution on darwin, and the win32 L0 detail note in `packages/devweft/src/sandbox/index.ts`

## 4. Doctor (failing-first)

- [x] 4.1 Failing-first: `packages/devweft/src/cli/doctor.test.ts` additions — text `protected:` line under the opencode agent when the cache `bin` exists, JSON `protected` field, nothing listed when absent
- [x] 4.2 Implement the protected-paths info in `packages/devweft/src/cli/doctor.ts` (per-definition `protected` in `agentPathsL1Info`, text + JSON)

## 5. Security-review corrections F1/F2 (#92, architect correction 2026-12-13)

- [x] 5.1 F1: absent protected dirs are created owner-only (0700) by the host before L1/L2 launch (`ensureAgentProtectedPaths` in `packages/devweft/src/execution/index.ts`); the sandbox runner refuses a still-missing protected path fail-closed instead of launching unprotected. Regression: real-bwrap test `L1 real sandbox: absent protected cache bin is created read-only (F1)` plus sandbox `missing protected path fails closed (F1)`
- [x] 5.2 F2: protected paths are validated with `lstatSync` — a real directory, never a symlink, owned by the current uid — in the execution resolver/ensurer, the bubblewrap argv builder, and both sandbox runners (Linux/macOS) before any `realpath` resolution keys the deny rule. Regression: `symlinked protected path refuses launch, fail closed (F2)` (real bwrap) plus sandbox `symlinked protected path fails closed before spawn (F2)`; macOS/Windows behaviour unverified on-platform (Linux-verified only, claims scoped accordingly)

## 6. Real-machine evidence and gates

- [x] 6.1 Real Linux check: launch the real L1 bubblewrap sandbox with a scratch home holding `.cache/opencode/bin/rg`; `touch`/overwrite inside `bin` fail (EROFS/EACCES), writing `.cache/opencode/log/x` succeeds; paste the transcript in the task report
- [x] 6.2 `npx tsc --noEmit -p .` zero errors; `npm run check` green, also with `CI=true`; `openspec validate m10-06-protected-exec-paths --strict` green
- [x] 6.3 Tick every task above except 6.4; leave this box unticked:
- [ ] 6.4 Lead architect reviews, archives and updates status
