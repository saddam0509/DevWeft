# Proposal

## Why

The completion leak scan fails open: `scanBranchDiff` returns no findings
when the checkout is missing, the base ref is absent, git exits non-zero, or
the runner throws, and `completeTask` treats "no findings" as "scanned and
clean". A broken or tampered checkout (for example a `.git` pointer the
worker redirected after dispatch) therefore sails through the one gate that
exists to keep vault secrets out of review and integration (GitHub #115,
found reviewing R-M03/#114).

## What Changes

- `scanBranchDiff` returns a discriminated result distinguishing
  "scanned" (with findings, possibly empty) from "scan unavailable" (with a
  safe reason code and detail naming no secret value). A missing checkout,
  an absent/blank base ref, a non-zero git exit, a thrown runner error, and
  a checkout whose `.git` entry fails `validateCheckoutGitDir` (#114) are
  all "scan unavailable".
- The completion transition fails closed on "scan unavailable": the task
  stays `running`, no reviews row is queued, and a `transition-refused`
  event records reason `leak-scan-unavailable` with the concrete cause. The
  refusal surfaces to the worker in the `task_complete` tool error; secret
  values are never logged or returned.
- The existing behaviour is unchanged when the scan works: a clean diff
  completes normally; a diff containing a vault secret or a known key
  pattern is still refused with `secret-detected` (file and line only).
- The checkout pointer validation from #114 (`validateCheckoutGitDir` in
  `packages/devweft/src/checkout/index.ts`) runs before the scan inside
  `scanBranchDiff` when a repository path is supplied; a tampered pointer
  counts as "scan unavailable" and no host git runs on an invalid checkout.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `task-lifecycle`: the secret-in-diff requirement gains a fail-closed
  counterpart — when the branch diff cannot be scanned, completion is
  refused with reason `leak-scan-unavailable` and the concrete cause
  recorded, instead of passing as clean.

## Impact

- `packages/devweft/src/vault/leak-guard.ts`: result shape of
  `scanBranchDiff`; pointer validation hook; reasons never carry secret
  values or raw diff output.
- `packages/devweft/src/vault/index.ts`: re-export the new result types.
- `packages/devweft/src/controller/controller.ts` and `types.ts`: the
  `leakGuard` seam returns the discriminated result; `completeTask` refuses
  `leak-scan-unavailable` before the transition transaction, following the
  existing `secret-detected` refusal pattern (event names the cause, never
  a secret).
- `packages/devweft/src/cli/serve.ts`: the guard wiring supplies the
  project's registered repository path (from the store's project registry)
  so pointer validation can run; a project with no registered repository
  is "scan unavailable" rather than silently skipped. No Web UI surface
  changes beyond the existing event/notice text path.
- No new dependencies, no network calls, no paid services. Node built-ins
  only.

## Traceability

- PRD: DW-023 (redact credentials; no private source transfer), DW-009
  (task lifecycle), DW-014 (trust zones).
- ADRs: ADR-041 decision 2 (leak guard before `awaiting-review`),
  ADR-014 (execution boundary / completion chokepoint), ADR-028
  (protected branches; checkout discipline).
- GitHub issues: #115 (this fix), #114 (checkout pointer validation,
  R-M03, closed).
- MASTER-PROGRAMME: R-M04 (this task).
- EXECUTION.md scenarios: none directly; the living `task-lifecycle`
  requirement "A secret in the branch diff refuses completion with
  secret-detected" is extended (see delta spec).

## Out of scope

- `execution/*`, `sandbox/*`, `tui/*`, `packages/web`, `packages/website`
  (owned by other workers).
- Changing how tasks record `baseRef` at creation, the store schema, or
  the MCP tool surface.
- Re-running the scan at integration: the completion gate is the single
  chokepoint; a task can only reach `integrated` through
  `awaiting-review` → `reviewed`, which the gate now guards.

## Owner approval required

None: no new dependency, no spend, no install, no protected GitHub setting,
no ADR change. Routine proposal under the continuous-development mandate
(ADR-036/ADR-039).
