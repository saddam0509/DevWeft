# Tasks: M1-03a Platform module

## 1. OpenSpec change

- [x] 1.1 Proposal, design (settles Q5/Q6/Q9/Q10), delta spec for `platform`, this task list under `openspec/changes/m1-03a-platform/` — proven by `openspec validate m1-03a-platform --strict`

## 2. Tests first (RED, `node:test`)

- [x] 2.1 `packages/devweft/src/platform/roots.test.ts`: Linux XDG absolute/defaults/relative/empty, macOS roots, Windows roots + `%LOCALAPPDATA%` fallback, `DEVWEFT_HOME` on every OS, `--home` precedence, restart determinism, input purity, `ensureRoots` 0700 + idempotent + cache recreation — proven by failing against the absent module (RED: ERR_MODULE_NOT_FOUND)
- [x] 2.2 `packages/devweft/src/platform/doctor.test.ts`: registry (register/unregister/duplicate/throwing check), report shape and sort order, support gate (32-bit, Windows <10, macOS <13.5), WSL2 `/mnt` warning, network-FS probe + `/proc/mounts` parsing, outbound registry (set semantics, sorted, empty default), doctor read-only, no-network/no-dependency source scan — proven by failing against the absent module (RED: ERR_MODULE_NOT_FOUND)

## 3. Implement (GREEN)

- [x] 3.1 `packages/devweft/src/platform/types.ts`, `roots.ts`, `doctor.ts`, `index.ts` (port): injected-input resolution, `ensureRoots`, support gate, registries, `doctor()` report — Node built-ins only, erasable TypeScript
- [x] 3.2 Rerun the filtered tests until green; refactor without changing behaviour (38/38 platform tests pass)

## 4. Checks

- [x] 4.1 `npm run check` passes (boundary check + full test suite: 44 pass, 0 fail)
- [x] 4.2 `openspec validate m1-03a-platform --strict` passes ("Change 'm1-03a-platform' is valid")
- [ ] 4.3 Architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at review (worker does not edit them)
