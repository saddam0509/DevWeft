# DevWeft Production-Readiness Review — Report

- **Date:** 2026-12-18
- **Branch / commit:** `freebuff/fae827f00fdd7c6d77e7c4dd` / `1320cf91`
- **Basis:** code, specs, docs, graph and command results recorded in [EVIDENCE.md](EVIDENCE.md)
- **Scope:** review and recommendations only. No product code was edited; no commit, push, deploy or publication was done.
- **Follow-up (same day):** F1, F4, F5, F6, the root cause behind the F7 e2e failures and part of F8 were fixed and a live L0 run was made — see [FIXES.md](FIXES.md). The verdict below describes the baseline commit `1320cf91`.

## Verdict

**DevWeft is not yet production-ready at commit `1320cf91`.** The core design has strong controls (loopback admission, CSP, transactional migrations, lease fencing, release checks), but several release blockers remain:

1. A first-run token race can delete the API token file.
2. Worker network egress is on by default, including L1.
3. There is no operator backup/restore path for the primary store.
4. Lint and test gates are not green on this commit.
5. Packaging, release and status documents do not match the repository.

The existing owner gates (OA-11/OA-15/OA-17 acceptance, OA-9 signing, OA-32 pack freeze) are real blockers and are not counted as new defects.

## What is already in good shape

- **Local API admission:** loopback Host and Origin checks, credential checks and scopes are ordered in `packages/devweft/src/api/admit.ts`; CSP and security headers are strict; request bodies are capped at 1 MiB; token files are created with mode `0600`.
- **Worker file protection:** `protectedPaths` is wired from execution into the sandbox; sealed/L2 runs or `network === false` add `--unshare-net`.
- **Store integrity:** migrations are transactional with rollback tests; `schema_version` is tracked; leases use fencing tokens and atomic claim/lease logic.
- **Spend safety:** free-only eligibility is fail-closed with a reviewed overlay; `npm audit --omit=dev` reports 0 vulnerabilities.
- **Release consistency:** `scripts/release.ts check` passes: 118 bundled components, notices fresh, SBOM matches.
- **Validated specs:** OpenSpec strict validation passes 65/65 (58 specs and 7 active changes).
- **Web and website:** both test suites pass with 0 failures; both builds succeed. The web build warns about a large `elk` chunk (about 1.5 MB).

## Findings (ranked)

### F1 — High — Token creation race deletes the winner's token

**Evidence:** `packages/devweft/src/api/token.ts:62-73`. On `EEXIST`, the comment says "Clean up nothing", but line 69 runs `unlinkSync(tokenFile)`; the read-back at line 75 then returns null and throws `bearer token file ... could not be created`.

**Impact:** If two processes create the first token at the same time (for example, a CLI and `serve`), the loser deletes the winner's file. The winner keeps a token that no client can read; the next client creates a new token and gets `401`. A local process can also trigger this race to break local authentication.

**Fix:**
- On `EEXIST`, do not unlink. Read the existing file, retry a small number of times for the writer to finish, and verify it is non-empty.
- Ensure the winner wrote atomically or that readers handle a partial/empty file safely. Keep `0600` and never log the token.
- Add a concurrency test that starts two token creations at the same time and asserts one token on disk, both callers get the same value, and later clients authenticate.

**Acceptance:** A multi-process race test passes repeatedly; no unlink path remains; startup never returns "could not be created" while a valid token file exists.

### F2 — High — Worker network egress is enabled by default

**Evidence:** `packages/devweft/src/execution/index.ts:1670` passes `network: true` for worker runs. `packages/devweft/src/sandbox/index.ts:1092-1094` disables the network namespace only for sealed/L2 runs or explicit `network: false`.

**Impact:** A prompt-injected or malicious worker can send repository data and available credentials to an external host, or probe loopback services on the host. This weakens the main containment promise of the sandbox, especially for L1 ("reduced isolation").

**Fix:**
- Make offline the default for every worker level. Allow network only through an explicit per-task/provider capability.
- For tasks that need a package registry or API, prefer a loopback proxy with an allowlist and audit logging over full egress.
- Record the decision in an ADR and an OpenSpec change. Add tests that a default L1 worker cannot reach an external listener or a host loopback test port.

**Acceptance:** Default worker runs have `--unshare-net`; network-enabled runs are explicit, logged and covered by tests; a security test proves no outbound connection by default.

### F3 — High — No operator backup/restore path for the primary store

**Evidence:** No operator backup/restore runbook or command was found in `docs/operations/` or `packages/devweft/src/`. Backup/restore code found by search belongs to learning fixtures and the failure lab. The controller owns a SQLite store with WAL and a single writer; migrations are transactional but no pre-migration copy or downgrade path was found.

**Impact:** Disk loss, file corruption, a bad upgrade or an accidental deletion can destroy tasks, evidence and settings. Copying a WAL database while the controller writes is not a safe backup procedure. A production user has no tested recovery path.

**Fix:**
- Add a safe online backup command/route (for example SQLite backup API or `VACUUM INTO`), with an integrity check and checksum.
- Document retention, off-machine storage, pre-migration backup and restore into a fresh `DEVWEFT_HOME`.
- Provide a restore drill script and record its evidence. Define RPO/RTO with the owner.

**Acceptance:** A backup can be restored into a fresh home with task/evidence counts matching; the drill is documented and automated; upgrade runbook includes backup and rollback steps.

### F4 — High — `npm run lint` fails with 50 errors

**Evidence:** `npm run lint` exits 1 with 50 `no-unused-vars` errors across 10 files (mostly `tui/model.ts`, `tui/app.ts`, their tests, and `projectfiles/index.ts`). `ci.yml` runs lint, so this commit would fail that CI step.

**Impact:** The release gate is red and hides new lint regressions among existing noise.

**Fix:** Remove unused imports/variables or restore intended usage; run `npm run lint` before merging. This is a small, low-risk cleanup.

**Acceptance:** `npm run lint` exits 0 locally and in CI.

### F5 — High — Lifecycle stop-seam tests fail and hang the full test run

**Evidence:** `packages/devweft/src/cli/serve-lifecycle.test.ts:269` and `:321` fail in isolation with `waitFor timeout` at `:302` (the fake task never reaches `running`). Without `--test-force-exit`, the test process stays open after failure; in the main run the file hung for 154 s. This blocked completion of `npm run check`.

**Impact:** `npm run check` cannot finish here, and the cancel-running/pause-running seams have no passing proof. Because the tests fail before `shutdown()`, a timer or server handle is left open; failing tests should still terminate.

**Fix:**
- Find why `dispatchLeased()` does not mark the task running in this fixture (launch refusal, candidate eligibility, or setup state) and fix the product cause or the fixture.
- Always clean up server timers/dispatchers in `finally` so a failed test cannot hang the runner.
- Add a per-test timeout or ensure CI uses an explicit process exit strategy after reporting.

**Acceptance:** Both stop-seam tests pass alone and in the full suite; the file exits promptly on both pass and failure; `npm run check` completes.

### F6 — Medium — Watchdog refusal reason is overwritten; watchdog test fails

**Evidence:** `scripts/ops/devweft_watchdog.py:4431` records `probe-ack-before-reset`, then the notify-suppression path at `:4559-4575` records `notify-suppressed` for the same member and replaces `last_refusal`. The test at `scripts/ops/test_devweft_watchdog.py:4463` fails with `'notify-suppressed' != 'probe-ack-before-reset'` (302 tests, 1 failure).

**Impact:** The watchdog loses the more specific pre-reset evidence, and its CI suite is red. Operators get a less useful reason.

**Fix:** Keep the first/primary refusal or preserve a history/list of refusals. Do not let a lower-priority `notify-suppressed` replace `probe-ack-before-reset`, or store both reason and notification state separately.

**Acceptance:** The watchdog unit suites pass; a test with both conditions present keeps the pre-reset refusal and still logs the notification suppression.

### F7 — Medium — Test suite depends on host state and timing

**Evidence:**
- Live-serve CLI tests failed without a Git `user.name`/`user.email`; with a test-only identity, `cli.test.ts` passed 24/25.
- `logs -f resumes after controller restart` passed alone (8.2 s) but failed under load with `no events received` at `cli.test.ts:782`.
- The two E2E dispatch tests in `project-e2e.test.ts` failed here after about 60 s even with identity; `bwrap` was not installed and serve reported L0. They skip only for missing Git or non-Linux, not for missing sandbox prerequisites. Root cause was not isolated.

**Impact:** Developers and CI get failures unrelated to their change; a real regression can hide behind noise.

**Fix:**
- Set local Git identity explicitly in temporary test repositories or test env, independent of the host.
- Replace short fixed sleeps and polling windows in `logs -f` tests with event-driven waits and clear timeout diagnostics.
- Detect missing sandbox prerequisites and skip with a clear reason, or run the relevant E2E at L0 by design. Add a prerequisite check to the test helper.
- Re-run the two dispatch E2E tests on a Linux host with `bwrap` to classify the current failure.

**Acceptance:** The CLI test file passes on a clean host without Git config; the streaming test passes under load; E2E tests either run with a clear prerequisite or skip with a reason.

### F8 — Medium — Status docs and OpenSpec checklists are out of date

**Evidence:**
- `README.md` still says learning missions and the Build path are "planned"/"not implemented"/"not yet available" (`README.md:18-19, 80-81, 95-96, 105-108`), while the repository and website contain learning code and specs.
- `PROJECT-STATUS.md` is dated 2026-12-15 and `ROADMAP.md` 2026-12-13, older than recent commits.
- `openspec/changes/cli-task-lifecycle-subcommands/tasks.md` and `tui-lifecycle-commands/tasks.md` have all tasks unchecked despite the lifecycle work committed in `bb1e00aa`.

**Impact:** Owners, operators and new contributors get contradictory status. OpenSpec checklists no longer show what is done, which weakens the project's required change-tracking process.

**Fix:** Do a docs reconciliation pass against the current code and website. Tick OpenSpec tasks with links to the implementing commits/tests, or archive completed changes when their remaining work is tracked elsewhere. Update status/handover dates in the same change.

**Acceptance:** README/status/roadmap claims match the repository; each active OpenSpec change has an accurate checklist or is archived.

### F9 — Medium — Release and publication path is incomplete or inconsistent

**Evidence:**
- `packages/devweft/package.json` is `"private": true`, version `0.1.0`, with no tag in the repository.
- `.github/workflows/` contains only `ci.yml`; no release or npm publish workflow exists.
- `docs/operations/SEA-PACKAGING.md:82-89` calls the npm package a first-class install path, yet the package is private and there is no publish job.
- `engines` requires Node `>=24`, while SEA documentation says SEA builds use Node 26; builds are unsigned and several owner gates remain.

**Impact:** A user cannot install a published release from this repository alone, and documented install paths do not match what the project ships. This blocks a production distribution.

**Fix:**
- Decide the release channel (npm package, signed SEA binaries, or both) and align `private`, versioning, tags and docs.
- Add a release workflow with provenance, checksums, signing per owner decision (OA-9), install smoke tests and rollback instructions.
- Clarify supported Node versions for source, npm and SEA installs.

**Acceptance:** A tagged release produces installable artifacts with checksums/signatures, followed by a clean-install smoke test on supported platforms; docs match.

### F10 — Medium — Secret scanner skips all tests and evidence

**Evidence:** `scripts/secret-scan.ts:38-39` skips every `*.test.ts` file and everything under `docs/research/evidence/`; line 93 applies the skip. The scanner passes, but a real key committed to a test fixture or evidence file would not be reported.

**Impact:** A leaked credential in a test or evidence file can reach the repository and CI without triggering the secret gate.

**Fix:** Scan all text files and use an explicit reviewed allowlist for known fake fixture values, or match known secret formats plus high-entropy checks outside the allowlist. Keep failing closed on `.env` files and private keys. Ensure evidence files do not collect live credentials.

**Acceptance:** A canary secret in a test or evidence file is reported by the scanner; existing safe fixtures stay green with a documented allowlist.

### F11 — Low — Event history growth and project event scans

**Evidence:** `packages/devweft/src/api/api.ts:2235` notes a shortcut that scans a project's events with no kind/time index in the store. The `events` table is created at `packages/devweft/src/store/store.ts:184`; no `events` index was found there. No retention/pruning policy for the event log was found.

**Impact:** Long-lived installations accumulate events and slower project-level queries. This is a scaling risk, not a current correctness blocker.

**Fix:** Add indexes for the access paths used by project/task history queries; set a retention/archival policy for old events after measuring growth.

**Acceptance:** Query plans use the new indexes; a seeded large-history test stays within an agreed latency bound; retention behavior is documented.

### F12 — Low — CI platform coverage is uneven

**Evidence:** `.github/workflows/ci.yml` runs full checks on Ubuntu; macOS and Windows run only sandbox, vault and ACL subsets. README documents macOS as CI-only and Windows as L0 only.

**Impact:** Platform-specific regressions can pass CI. This is a known, documented limit rather than a new defect. It still conflicts with a multi-platform production claim.

**Fix:** Keep the current matrix as a documented support limit for 0.1, and add broader platform jobs before claiming production support on those platforms.

**Acceptance:** Supported-platform list in README matches CI jobs and release smoke tests.

## Recommended sequence

| Phase | Timeframe | Work | Exit gate |
| --- | --- | --- | --- |
| 0 — Release blockers | Now | F1 token race; F4 lint; F5 lifecycle tests/hang; F6 watchdog refusal; F7 test identity/timing/prerequisites; F8 docs and OpenSpec sync | `npm run lint`, `npm run check`, watchdog suites and CLI tests are green on a clean Linux runner; status matches code |
| 1 — Production pilot | 30 days | F2 network default/allowlist; F3 backup/restore and drill; F10 secret scan; F11 event index/retention; F12 platform plan | Default workers have no network; restore drill passes; security and restore evidence recorded; CI matrix matches support claims |
| 2 — GA release | 60–90 days | F9 packaging, publication, signing, upgrade/rollback; owner acceptance gates OA-11/OA-15/OA-17/OA-9/OA-32; cut 0.1.0 tag | Clean install from published artifact on supported platforms; signed/checksummed release; owner sign-off; runbooks tested |

### Quick wins (small, safe fixes)

1. Fix `token.ts` EEXIST handling and add a race test.
2. Preserve `probe-ack-before-reset` and add the two-condition watchdog test.
3. Remove unused imports/variables to clear all 50 lint errors.
4. Set local Git identity in temp test repos and fix cleanup/timers in `serve-lifecycle.test.ts`.
5. Tick or archive the lifecycle OpenSpec tasks and fix README/status wording.

### Larger work that needs an OpenSpec change and owner decision

- **Worker network policy** (F2): requires an ADR/spec decision on offline default and an explicit egress capability; add security tests before enabling any network path.
- **Operator backup/restore** (F3): requires owner RPO/RTO and backup location; add a CLI/route, runbook and restore-drill evidence.
- **Release packaging and publication** (F9): requires owner decision on npm vs SEA, signing keys (OA-9), and supported platforms; add release workflow and smoke tests.
- **Store event indexing/retention** (F11): add an index migration and a documented retention policy; measure before and after.

### Owner-only items (existing blockers, not new code findings)

- OA-11, OA-15, OA-17 acceptance scenarios.
- OA-9 code signing/notarization.
- OA-32 pack freeze.
- Website publication and release acceptance sign-off.
