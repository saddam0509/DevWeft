# Tasks

## 1. Client timeout fix

- [x] 1.1 `idleTimeoutMs` returns 60 s for POST `/v1/vault/keys` and `/v1/vault/keys/<id>/commands`; proof: `client.test.ts` new test
- [x] 1.2 Other requests keep 10 s and ideation POSTs keep 5 minutes; proof: existing and new `idleTimeoutMs` tests
- [x] 1.3 Reproduce on Windows: key add timed out at 10 s on first DPAPI write, then succeeded in ~8.7 s on retry; proof: live run log 2026-12-26

## 2. Windows PATH shim resolution fix

- [x] 2.1 `findOnPath` checks PATHEXT variants on Windows and skips the extensionless POSIX shim; proof: live `openspec` lookup returns `openspec.CMD`
- [x] 2.2 `run` starts `.cmd`/`.bat` shims through `cmd.exe /d /s /c` with `shell: false`; proof: `initOpenSpec` succeeds on a repo without `openspec/`
- [x] 2.3 Reproduce on Windows: project registration emitted `openspec init failed: spawn ...\npm\openspec ENOENT`; proof: TUI replay event log 2026-12-26

## 3. One-click merge skip fix

- [x] 3.1 `merge-integration` catches a per-task `IllegalTransitionError` after the merge, keeps approving other tasks, returns 200 with `approved` and `skipped`; proof: new test in `serve-approve-merge.test.ts`
- [x] 3.2 Web `merge-step.tsx` shows skipped tasks and reason as a note instead of an error
- [x] 3.3 Reproduce on Windows: worker archived linked change `demo`; merge into main landed but the route returned 409 illegal-transition and the task stayed integrated; proof: live run log 2026-12-26

## 4. Verification

- [x] 4.1 Targeted `client.test.ts` passes (9/9)
- [x] 4.2 Targeted `quality-stack.test.ts` passes (4/4)
- [x] 4.3 Live Windows check: a fresh vault key add on a fresh home completes without a timeout error
- [x] 4.4 Live Windows check: `findOnPath('openspec')` returns `...\npm\openspec.CMD`, `initOpenSpec` on a repo with no `openspec/` returns ok and creates it, `openSpecStatus` reports installed (2.2.0)
- [x] 4.5 Targeted `serve-approve-merge.test.ts` passes with the new skip test (5/5)
- [x] 4.6 `openspec validate --all --strict` is clean (73/73)
- [x] 4.7 Web build and typecheck pass; `review-workflow.test.ts` 10/10

## 5. Documentation

- [x] 5.1 Record the fixes in PROJECT-STATUS.md and SESSION-HANDOVER.md

## 6. Startup listing timeout fix

- [x] 6.1 Investigate: OpenCode v2.4.4 background service log shows the first `opencode models` waited 23.5 s for workspace init / MCP connect; controller killed it at 10 s (exit 124); warm calls take 0.3–1.6 s
- [x] 6.2 `listing.ts` default timeout is 30 s; proof: new test in `listing.test.ts` asserts the runner receives `timeoutMs: 30_000`
- [x] 6.3 `openspec/changes/windows-e2e-fixes/specs/provider-eligibility/spec.md` delta states the 30 s bound and the slow-first-listing scenario
- [x] 6.4 Targeted `listing.test.ts`, typecheck and `openspec validate --all --strict` pass

## 7. Full test suite on Windows

- [x] 7.1 Run the full suites on Windows 11 (devweft, web, scripts); record all failures in `docs/research/evidence/windows-test-suite-2026-12-26/REPORT.md`
- [x] 7.2 `scripts/release.ts` NOTICE containment uses `path.relative`; proof: `scripts/*.test.ts` 93 pass / 0 fail on Windows (was 4 fail)
- [x] 7.3 Test-only portability fixes: `fileURLToPath` for `REPO_ROOT` (16 files), close stores/knowledge index before `rmSync`, retry repo removal while background graphify exits, pid-matched `livedata.json` readiness, 45 s `startServe` readiness wait, `join()` fake paths, CRLF normalisation, POSIX-only mode assertions
- [x] 7.4 Document the failures that remain on a native Windows host (symlink privilege, POSIX mode/ownership bits and NTFS ACL fixtures, Windows SIGINT behaviour) with cause and re-run notes
- [x] 7.5 Re-run the full devweft suite after the fixes and record the final counts in PROJECT-STATUS.md and SESSION-HANDOVER.md

## 8. OpenSpec init exclude paths on Windows

- [x] 8.1 Reproduce on Windows: `project add --create` then `task plan` refused with "working tree is dirty (openspec/config.yaml, ...)"; `.git/info/exclude` held `/openspec\config.yaml`; proof: live run 2026-12-28
- [x] 8.2 `initOpenSpec` writes excludes as `path.relative` joined with `/`; proof: new `execution/quality-tools.test.ts` fails before the fix and passes after
- [x] 8.3 Live Windows re-check: fresh project registered, `git status` clean, `task plan` reaches `ready`
