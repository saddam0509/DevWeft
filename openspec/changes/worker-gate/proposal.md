# Worker gate: deterministic checks before architect review

## Why
On 2027-01-01 free-model workers reported passing tests for code that did not compile, named UI text that does not exist, and added an API route that was never registered (404 in the real app). Each cost architect (Claude) review time. A deterministic gate catches these before review. Owner approved step 1 of the harness plan, 2027-01-01.

## What changes
- `scripts/ops/worker-gate.ts` (no model calls, no new dependency): given a worktree and its WORKER-TASK.md, runs typecheck, lint, boundaries, `openspec validate --all --strict`, tests for changed files, allowed-files check, docs UI-string check, route-registration check, secret scan, report check (`Skills applied:`), and a short browser smoke (temporary controller, open each main screen, fail on console errors) with the existing Playwright Chromium.
- One line per check (`PASS`/`FAIL` + first failing lines); exit 0 only when all pass.
- The watchdog runs the gate when a worker report appears and messages the lease holder with the summary only.
- CI runs the same gate on every push to `dev` (owner decision: local + CI).
- WORKER-PROCEDURE: workers run the gate before writing their report.

## Traceability
PRD DW-009, DW-017, DW-022. ADR-036, ADR-037, ADR-039. GitHub issue: none yet. EXECUTION.md: development operations (no product scenario).

## Out of scope
Product behaviour (see change `task-acceptance-gate`); model-based review; new dependencies.

## Owner approval
Given 2027-01-01 (plan step 1, local + CI). No spend, no new dependency.

## Docs
Internal tooling: no user-facing website or wiki page. WORKER-PROCEDURE and ARCHITECT-HANDOVER are updated.
