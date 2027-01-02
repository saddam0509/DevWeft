# Task execution and evidence

Status: proposed operational design implementing the confirmed continuity requirement.

## Task contract

Every task should have stable ID, project, source requirement, objective, in/out scope, relevant paths, dependencies, acceptance criteria, expected tests and evidence, complexity and risk, primary/alternative eligible capabilities, selected skill IDs/versions, branch/worktree base, permissions and cost ceiling, progress checkpoint, handover notes, owner/review status.

## Lifecycle

Draft -> ready -> leased -> running -> checkpointed / blocked / retryable / awaiting review -> reviewed -> integrated -> human review / approved merge. Failed or rejected work remains traceable. Lease/fencing tokens prevent two workers editing the same task; retry only after reconciling Git and prior execution. Distinguish verified completion from agent claims.

## Scheduling

Select by capability and merit, eligibility, actual availability and quotas, dependency readiness, project priority, resource budgets, cost policy and previous task evidence. Avoid fixed provider lanes; prefer eligible free models when configured, but do not assign unsuitable tasks. Reserve adequate leadership/review capacity where possible without sacrificing viable work. Deterministic routine dispatch; architect needed for new plans and substantive decisions. Model ID and actual account/provider must be recorded when exposed by the adapter, otherwise mark unknown.

## Git and review

One isolated task checkout and branch per task, derived from approved base: a `git clone --shared` with the main object store read-only, inside the worker sandbox ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)). Commit changes incrementally; push to dedicated branches only when authorised. Keep unreviewed work separate. Architect may integrate reviewed work into an approved AI integration branch. Where the user opted in for the project, the controller may integrate after a human pass, or record the pass itself under the fully automatic policy in ADR-028. Human-controlled target branch merges require explicit human approval. No force push, destructive reset, production deployments or scope expansion by default. Issue and pull or merge request actions on any Git host require user-approved scope. A user may choose the target branch of a pull request, including `main`; opening one never merges it.

## Evidence and efficiency

Targeted tests on changed behaviour; full regression at meaningful integration milestones or risk gates, not every minor edit. Use deterministic checks first. Reuse documented context, scoped search, project standards and verified prior results. Avoid repeated provider probes, duplicate analysis, redundant reviews and unbounded retries. Keep raw logs securely; expose compact summaries. Record what was checked, inferred and not checked.

## Minimum end-to-end acceptance scenarios

1. An architect plans tasks and assigns distinct eligible providers/models and task skills; at least two independent workers produce actual commits.
2. Simulated architect quota exhaustion transfers leadership if eligible deputy exists; both unavailable still allows ready tasks to finish and queue for review.
3. Worker interrupted midway; another eligible worker resumes from persisted task state without losing work or duplicate writes.
4. Free-only single-model setup works sequentially, without paid calls.
5. Multiple projects respect shared quotas and resource caps; no cross-project leakage.
6. A newly discovered skill is scanned, pinned and approved or quarantined; unsafe skills are never activated.
7. Browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked.
8. Main/target branch remains unchanged until human approval; recoverable commits exist on approved branches.
9. Restart the controller and reconcile leases, checkpoints and pending work.
10. A real development task, not just synthetic connectivity, demonstrates useful output. Use bounded validation; do not deliberately exhaust subscriptions.

Scenario-to-release mapping and gates are decided in [ADR-028](../decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md); the OS matrix in [ADR-023](../decisions/ADR-023-OS-SUPPORT-MATRIX.md). Provider matrix and test environments remain to be agreed.
