# Production-Readiness Review — Evidence

- Date: 2026-12-18 (UTC)
- Repository: `saddam0509/DevWeft`
- Branch: `freebuff/fae827f00fdd7c6d77e7c4dd`
- Commit reviewed: `1320cf91` (`2026-12-17T17:53:51+06:00`, `docs: add OA-46 record ...`)
- Working tree at start: clean (no tracked changes); repository tags: 0
- Review type: evidence and report only. No product code, tests, specs or release files were changed. No commits, pushes, deploys or publications were made.
- Host: Linux container; Node `v24.22.1`; npm `11.19.1`; Python `3.12.3`; Git `2.43.0`.
- Host limits: `git config --get user.name` and `user.email` were empty; `bwrap` was not installed; Chrome/Playwright was not tested in a browser.

## 1. Tool and skill setup

All tools were installed outside the repository. The lockfile and product dependencies were not changed.

| Tool | Version / pin | Location |
| --- | --- | --- |
| OpenSpec | `1.16.1` (`@fission-ai/openspec@1.16.1`) | `/tmp/devweft-tools/openspec` |
| Graphify | `graphify 0.9.120` (`graphifyy==0.9.120`) | `/tmp/devweft-tools/venv/bin/graphify` |
| Graphify source (read) | `05849b4d4fca94a4cba8b70501346720246106ed` | `/tmp/devweft-tools/graphify-src` |
| Ponytail source (read) | `c01848810e995f356b91dfcf5d1d24fa8c5dda67` (v5.4.0) | `/tmp/devweft-tools/ponytail-src` |

- `OPENSPEC_TELEMETRY=0` was set for every OpenSpec command.
- Freebuff account skills saved: `openspec-workflow`, `graphify`, `ponytail`, `ponytail-audit`, `ponytail-review`. Skill text was reviewed before saving; no hooks or scripts were added.
- `npm ci --ignore-scripts --no-audit --no-fund` installed 200 packages from the existing lockfile.
- Working logs were kept under `.tmp-review/` during the review and removed before delivery.

## 2. Verification gates

| Command | Result | Evidence |
| --- | --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | PASS | 200 packages |
| `npm run typecheck` | PASS (exit 0) | no type errors |
| `OPENSPEC_TELEMETRY=0 openspec validate --all --strict` | PASS | 65 passed, 0 failed: 58 specs + 7 active changes |
| `OPENSPEC_TELEMETRY=0 openspec list --json` | INFO | 7 active changes; see section 5 |
| `npm run lint` | **FAIL (exit 1)** | 50 problems; all `no-unused-vars` in 10 files |
| `npm run check` | **NOT COMPLETE** | Boundary check passed; test run did not finish; see section 3 |
| `npm run web:build` | PASS | Vite build passed; warning: `elk` chunk about 1.5 MB |
| `npm run web:test` | PASS | 787 tests: 782 pass, 0 fail, 5 skipped |
| `npm run website:test` | PASS | 193 tests: 191 pass, 0 fail, 2 skipped |
| `npm run website:build` | PASS | website build completed |
| `node scripts/release.ts check` | PASS | 118 bundled components; notices fresh; SBOM matches |
| `node scripts/secret-scan.ts` | PASS (exit 0) | no findings; scanner limits are in finding F10 |
| `npm audit --omit=dev` | PASS | 0 vulnerabilities |
| `python3 -m unittest scripts.ops.test_devweft_watchdog scripts.ops.test_devweft_lease_git` | **FAIL** | 302 tests, 1 failure; see section 4 |

### Lint error breakdown (`npm run lint`, 50 problems)

| File | Errors |
| --- | ---: |
| `packages/devweft/src/tui/model.test.ts` | 17 |
| `packages/devweft/src/tui/app.ts` | 10 |
| `packages/devweft/src/tui/model.ts` | 6 |
| `packages/devweft/src/tui/mission-control-v2.test.ts` | 6 |
| `packages/devweft/src/projectfiles/index.test.ts` | 5 |
| `packages/devweft/src/tui/companions-palette.test.ts` | 2 |
| `packages/devweft/src/tui/lifecycle.test.ts` | 1 |
| `packages/devweft/src/projectfiles/index.ts` | 1 |
| `packages/devweft/src/mcp/task-notes.test.ts` | 1 |
| `packages/devweft/src/knowledge/research-export.test.ts` | 1 |

Examples: `model.test.ts:70-78` imports `setSearchOpen`, `setSearchText`, `setSearchGroups`, `moveSearchSelection`, `searchFlatRows`, `searchSelection`, `setTasksTotal`, `turnTasksPage`, `tasksPageLabel` without use. `projectfiles/index.ts:22` imports `resolve` without use.

## 3. Main test run (`npm run check`) — partial and blocked

The background run executed `npm run check` (`check-boundaries.ts && npm test`) and did not finish. It was stopped after more than 11 minutes.

Before it was stopped, Node's test runner reported **10 failing tests**:

| Location | Failing tests | Classification |
| --- | --- | --- |
| `packages/devweft/src/cli/cli.test.ts` | 6 live-serve tests: happy paths; bad token; protected merge approval; `logs -f` resume; `logs --events`; `task egm-review` | Environment/timing. A targeted rerun with a test-only Git identity passed 24 of 25 tests. Only `logs -f resumes...` still failed under load and passed alone. |
| `packages/devweft/src/cli/project-e2e.test.ts` | `runbook owner path...` and `real serve dispatches...` | Failed after 67.7 s and 66.9 s even with Git identity; see section 4. |
| `packages/devweft/src/cli/serve-lifecycle.test.ts` | `R-N01 stop seam: cancel-running...` and `R-N01 stop seam: pause-running...` | Deterministic; see section 4. |

`packages/devweft/src/cli/serve-lifecycle.test.ts` stayed open for 154 s after its two failures. After the run was stopped with SIGTERM, Node marked many queued test files as failed. **Those queued-file failures are artifacts of stopping the run, not independent test results.** Full pass/fail totals for `npm test` were therefore not obtained.

Observed failure details:

- `logs -f resumes after controller restart with no gap or duplicate (--events alias)` failed in the targeted run with `AssertionError: no events received` at `cli.test.ts:782`. The same test passed in isolation (8.2 s) in a separate run.
- `R-N01 stop seam: cancel-running...` failed in isolation with `--test-force-exit`: `Error: waitFor timeout` at `serve-lifecycle.test.ts:302` (waiting for task status `running`). The second stop-seam test also failed. Without `--test-force-exit`, the process hung after the failures.
- Both `project-e2e.test.ts` tests failed with `fake worker commit on task/t1-t1 in the checkout ... not satisfied within 60000ms` at `project-e2e.test.ts:168` and `:367`. The serve output showed `sandbox L0 (reduced isolation)` and `listening on http://127.0.0.1:<port>`. `bwrap` was not installed in this container. The tests skip only when Git is missing or the platform is not Linux; they do not skip when sandbox prerequisites are missing.

## 4. Focused reruns and isolated failures

Commands used a test-only Git identity, without changing Git config:

```sh
export GIT_AUTHOR_NAME='DevWeft Test' GIT_AUTHOR_EMAIL='test@devweft.invalid'
export GIT_COMMITTER_NAME='DevWeft Test' GIT_COMMITTER_EMAIL='test@devweft.invalid'
```

| Command | Result |
| --- | --- |
| `node --test packages/devweft/src/cli/cli.test.ts` | 25 tests: 24 pass, 1 fail (`logs -f` resume, `no events received` at line 782), 0 skipped. This confirms the other live-serve failures were caused by missing ambient Git identity. |
| `node --test --test-name-pattern 'logs -f resumes after controller restart' packages/devweft/src/cli/cli.test.ts` | PASS: 1 test (8.2 s). Load-sensitive. |
| `node --test --test-force-exit --test-name-pattern 'R-N01 stop seam: cancel-running' packages/devweft/src/cli/serve-lifecycle.test.ts` | FAIL: `waitFor timeout` at `serve-lifecycle.test.ts:302` (3.1 s). |
| `node --test --test-force-exit --test-name-pattern 'runbook owner path\|real serve dispatches a planned task' packages/devweft/src/cli/project-e2e.test.ts` | FAIL: 2 tests, 0 pass; both timed out waiting for the fake worker commit. |
| `python3 -m unittest scripts.ops.test_devweft_watchdog scripts.ops.test_devweft_lease_git` | FAIL: 302 tests, 1 failure: `AssertionError: 'notify-suppressed' != 'probe-ack-before-reset'` at `scripts/ops/test_devweft_watchdog.py:4463`. |

Watchdog code path:

- `scripts/ops/devweft_watchdog.py:4431` records `probe-ack-before-reset` for a pre-reset acknowledgement.
- Later, on the same pass, `scripts/ops/devweft_watchdog.py:4559-4575` records `notify-suppressed` for the exhausted target and overwrites `last_refusal`. The test at `test_devweft_watchdog.py:4463` expects `probe-ack-before-reset`.

## 5. Source, docs and spec observations

- Token race: `packages/devweft/src/api/token.ts:62-73`. After `EEXIST`, the comment at lines 63-64 says "Clean up nothing", but line 69 calls `unlinkSync(tokenFile)`. The read-back at line 75 then fails.
- Network: `packages/devweft/src/execution/index.ts:1670` sets `network: true` for worker runs. `packages/devweft/src/sandbox/index.ts:1092-1094` adds `--unshare-net` only for sealed runs or when `network === false`.
- Event scan note: `packages/devweft/src/api/api.ts:2235` says the shortcut scans project events with "no kind/time index filter in the store". `events` is created at `packages/devweft/src/store/store.ts:184`; no `events` index was found there.
- Secret scan exclusions: `scripts/secret-scan.ts:38-39` (`relPath.endsWith('.test.ts') || relPath.startsWith('docs/research/evidence/')`) and skip logic at line 93.
- Package metadata: `packages/devweft/package.json` lines 2-4: `"name": "devweft"`, `"version": "0.1.0"`, `"private": true`; engines `node >=24`.
- SEA docs: `docs/operations/SEA-PACKAGING.md:82-89` calls the npm package "first-class, not a degraded fallback", says `npm install` gives the same command, and says CI smoke-tests SEA on `ubuntu-latest` only. SEA artefacts are unsigned (lines 90-95).
- Workflows: `.github/workflows/` contains only `ci.yml`. No release or npm publication workflow exists in the repository. No Git tags exist.
- README status drift: `README.md:18-19`, `:80-81`, `:95-96`, and `:105-108` say learning missions/Build are planned and "not implemented"/"not yet available". Source and website now contain learning code/specs (for example `packages/devweft/src/learning/`, the website Learn page); the prior inventory found 151 learning source files and 2 learning specs. The status text was not reconciled in these lines.
- OpenSpec active changes (`openspec list --json`): `website-v2-story` 14/16; `tui-lifecycle-commands` 0/5; `pack-trust-boundaries` 0/23; `pack-storage-lifecycle` 0/15; `install-profiles` 0/21; `gap-analysis-uncommitted` 0/6; `cli-task-lifecycle-subcommands` 0/5. `cli-task-lifecycle-subcommands/tasks.md` and `tui-lifecycle-commands/tasks.md` still have every box unchecked, although lifecycle implementation was committed in `bb1e00aa`.
- Backup/restore: `docs/operations/` has no operator backup or restore runbook for the main DevWeft store. Searches for backup/restore in `docs/` and `packages/devweft/src` found only learning-mission fixtures and failure-lab fixtures (for example `learning/apartment-export.ts`), not an operator store backup command.
- Store migrations: `packages/devweft/src/store/store.ts` uses transactional migrations with a `schema_version` table; rollback and migration tests exist. No pre-migration backup or downgrade path was found.
- Workflows / platform checks: CI runs the full checks on Ubuntu; macOS and Windows run only sandbox, vault and ACL subsets.

## 6. Limits and unverified items

- Full `npm test` totals are unknown because `serve-lifecycle.test.ts` hung the runner after failing.
- The two `project-e2e.test.ts` dispatch tests were not verified on a Linux host with `bwrap` installed. Their failure in this container may be environmental; root cause was not isolated.
- No browser/UI manual review was done in this pass; web and website tests/builds were the checks used.
- No release/SEA binary was built or smoke-tested; only the local release consistency check ran.
- macOS/Windows behaviour and signed-artifact/OA gates were not tested.
- No product changes were made, so all findings are review results, not fixes.
