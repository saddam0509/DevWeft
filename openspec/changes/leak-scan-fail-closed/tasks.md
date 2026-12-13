# Tasks: leak-scan-fail-closed (R-M04, #115)

## 1. Vault scan result shape — `packages/devweft/src/vault/leak-guard.ts`

- [x] 1.1 Add `LeakScanUnavailableReason` and the discriminated
  `LeakScanResult` type (`scanned` with findings | `unavailable` with a
  reason code and a secret-free detail string); `scanBranchDiff` returns it
  on every path: missing checkout, absent/blank base ref, runner throw
  (detail carries the error name only), non-zero git exit (detail carries
  exit status only, never stdout/stderr).
- [x] 1.2 Add optional `repositoryPath` option: when supplied, run
  `validateCheckoutGitDir` before any git invocation; a validation throw
  becomes `unavailable`/`invalid-checkout` and no git runs on the checkout.
- [x] 1.3 Re-export the new types from `packages/devweft/src/vault/index.ts`.

## 2. Controller fail-closed refusal — `packages/devweft/src/controller/`

- [x] 2.1 Change the `leakGuard` seam return type in `types.ts` to the
  discriminated result shape (`{ status: 'scanned'; findings }` |
  `{ status: 'unavailable'; cause; detail }`).
- [x] 2.2 In `completeTask` (`controller.ts`), refuse `unavailable` before
  the transition transaction: append `transition-refused` with reason
  `leak-scan-unavailable`, cause and detail payload fields, then throw
  `IllegalTransitionError` naming cause and detail. Task stays `running`;
  no reviews row. `secret-detected` refusal unchanged.

## 3. Serve wiring — `packages/devweft/src/cli/serve.ts`

- [x] 3.1 Pass the project's registered `repositoryPath`
  (`store.getProject(projectId)`) into `scanBranchDiff`; a project with no
  repository row returns `unavailable`/`no-repository`; a null checkout
  path returns `unavailable`/`missing-checkout`. No early return yields a
  clean result.

## 4. Tests (node:test, next to code)

- [x] 4.1 `vault/leak-guard.test.ts`: missing checkout, absent base ref,
  git non-zero exit, and runner throw each return `unavailable` with the
  right cause and no secret in the detail; a clean real diff returns
  `scanned` with no findings; the hostile-config real-repo test still
  finds the secret through the new shape.
- [x] 4.2 `controller/leak-guard.test.ts`: fake-guard unavailable results
  refuse completion (status stays `running`, event reason
  `leak-scan-unavailable` with cause/detail, no reviews row, error message
  shows the reason); scanned-clean completes; scanned-with-findings still
  refuses `secret-detected`; wiring test uses the new shape; the old
  "reports nothing" test is replaced by unavailable assertions.
- [x] 4.3 Tampered pointer end-to-end (vault test): a real repo whose
  `.git` file points outside the worktrees area, scanned with
  `repositoryPath` supplied, returns `unavailable`/`invalid-checkout` and
  the injected runner is never called.
- [x] 4.4 Full `npm run check` green (existing tests stay green).

## 5. Validation

- [x] 5.1 `openspec validate leak-scan-fail-closed --strict` passes with
  zero warnings.
- [x] 5.2 `npm run typecheck`, `npx oxlint --deny-warnings` on changed
  files, and `node scripts/check-boundaries.ts` pass; record exact counts
  in the finish report.

## 6. Architect correction: record base at creation + legacy fallback

- [x] 6.1 Checkout provider returns the resolved base commit SHA
  (`Checkout.baseSha`) on fresh creation only (resume returns none);
  `store.recordTaskBaseRef` persists it into the existing `base_ref`
  column, only while null — no schema migration. Dispatcher records
  best-effort after `checkoutProvider.create`.
- [x] 6.2 `scanBranchDiff`: null/blank `baseRef` falls back to merge-base
  of checkout HEAD and the repository HEAD (HEAD resolved to a commit in
  the trusted repository first; merge-base through the hardened runner);
  only a failed derivation returns `unavailable`/`missing-base-ref`.
- [x] 6.3 Tests: checkout returns `baseSha` (default HEAD, explicit ref,
  resume none); vault legacy fallback clean/secret/failure;
  `cli/serve-leak-scan.test.ts` drives the real serve/API creation path
  (baseRef null at creation) clean-completes, secret-refuses, and a
  legacy row completes via the fallback.
- [x] 6.4 Spec scenarios added: "Task created without an explicit base
  ref completes when the diff is clean" and "Legacy task uses the
  merge-base fallback"; design D2 revised.
