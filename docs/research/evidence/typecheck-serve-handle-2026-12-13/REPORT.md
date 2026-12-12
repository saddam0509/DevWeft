# Typecheck verify — serve.test.ts ExecutionHandle (2026-12-13)

**Task:** IMPL-TYPECHECK-VERIFY (Agent Manager `0637e8a1`).
**State: PASS** — typecheck ran (did not skip), exit 0; `serve.test.ts` passes 7/7.
**Skills applied: none** — verify-only (deterministic checks, per task mandate).
**Worker model:** `omniroute/coding-free-fallback`.

## Baseline (verified)

- Worktree reset hard to `origin/docs/foundation` before any work:

  ```text
  $ git fetch origin --prune
  $ git reset --hard origin/docs/foundation
  HEAD is now at 3313248 docs+fix: refresh capability matrix; type TestExecutionHandle for serve tests
  $ git rev-parse HEAD
  331324871c83e7677b43d7e8aa941915613d4a67
  $ git branch --show-current
  am/impl-typecheck-verify
  $ git status --porcelain        # clean at baseline
  ```

- **No product source edited, no commit, no push** in this task. Only this
  evidence file is written (`npm ci` installs `node_modules/`, which is
  git-ignored).
- Root cause this verifies: commit `3313248` («CI typecheck failed because
  handleFor returned ExecutionHandle without the test-only __complete hook»)
  added `type TestExecutionHandle = ExecutionHandle & { __complete: () => void }`
  in `packages/devweft/src/cli/serve.test.ts`. This run confirms that fix is
  green under a real (non-skipped) typecheck.

## 1. Environment

```text
$ node --version && npm --version
v24.21.0  11.19.0        # ~/.nvm/versions/node/v24.21.0/bin/{node,npm}
$ sha256sum package-lock.json
b3a55e1e705baa7e516a77aadd5e755db6c3513c130fcdc27eb0b777a60b39dc  package-lock.json
$ ls node_modules/typescript/bin/tsc   # absent before install (skip risk)
ls: cannot access 'node_modules': No such file or directory
```

`scripts/typecheck.ts` exits 0 without checking anything when
`node_modules/typescript/bin/tsc` is absent (clean skip), so `npm ci` is a
hard prerequisite for a meaningful run.

## 2. Install — `npm ci`

```text
$ npm ci
added 85 packages, and audited 89 packages in 2s

38 packages are looking for funding
  run `npm fund` for details

found 0 vulnerabilities
npm ci exit: 0
$ node node_modules/typescript/bin/tsc --version
Version 7.0.2
```

## 3. Typecheck — `npm run typecheck` (must NOT skip)

```text
$ npm run typecheck
> typecheck
> node scripts/typecheck.ts

typecheck exit: 0
```

Raw output was that two-line npm banner and nothing else (42 bytes total):
no `typecheck: skipped (typescript not installed…)` line, and no diagnostics.
Confirmation searches over the full captured output:

```text
$ grep -nE "ExecutionHandle|__complete|skipped" typecheck.log
(no matches)
```

Direct `tsc` rerun (bypassing the runner script) agrees:

```text
$ node node_modules/typescript/bin/tsc --noEmit
direct tsc exit: 0          # 0 bytes of output — zero errors
```

In particular there are **no `ExecutionHandle` / `__complete` errors** — the
errors commit `3313248` fixed in `serve.test.ts` do not recur. Because the
typecheck is green (`strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes` per root `tsconfig.json`), **no edit to
`serve.test.ts` was made** (task step 7 applies only on failure).

## 4. Serve tests — `node --test packages/devweft/src/cli/serve.test.ts`

```text
$ node --test packages/devweft/src/cli/serve.test.ts
✔ Fix A: configured runner identifiers get no invented price, listing or capabilities (3.314236ms)
✔ Fix B: old shutdown preserves replacement discovery files; owned files are removed (0.554653ms)
✔ Fix A end-to-end: unknown configured runner stays ready without a lease (2968.081363ms)
✔ serve dispatch isolation: throwing launch refuses per-task and siblings still launch (task 5.1) (29.97945ms)
✔ serve dispatch isolation: blocked coder chain refuses per-task naming the role (task 5.1) (7.809276ms)
✔ serve dispatch isolation: missing repository refuses per-task while sibling launches (task 5.1, delta scenario) (18.458762ms)
✔ M1-14: merged overlay candidate is eligible for a fake runner under free-only (0.829564ms)
ℹ tests 7
ℹ suites 0
ℹ pass 7
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 3349.69238
serve.test exit: 0
```

## 5. Verdict

| Check | Command | Exit | Result |
| --- | --- | --- | --- |
| Install | `npm ci` | 0 | 85 packages, typescript 7.0.2 present |
| Typecheck | `npm run typecheck` | 0 | Ran (not skipped); no `ExecutionHandle`/`__complete` errors |
| Typecheck (direct) | `node node_modules/typescript/bin/tsc --noEmit` | 0 | 0 bytes output |
| Serve tests | `node --test packages/devweft/src/cli/serve.test.ts` | 0 | 7 pass, 0 fail |

HEAD `3313248` typechecks clean on a real install and `serve.test.ts` is
green. No code change was needed.

Skills applied: none — reason: verify-only.
