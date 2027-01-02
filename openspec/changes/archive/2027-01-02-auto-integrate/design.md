# Design: auto-integrate

## Context
- `controller.recordReview` has one caller, the `review` command in `cli/serve.ts`. The empty-diff check lives in that handler, and the handler treats any verdict other than `fail` as `pass`.
- `controller.integrate` runs the Git merge through an injected seam (`integrateTaskBranch` in `checkout/merge.ts`), then records `integrated` and `integration-recorded`. Without the seam it only changes status.
- `POST /v1/projects` is `local`. `POST /v1/tasks/:id/commands` and `PUT /v1/projects/:id/quality` are `operate`, so a paired phone can already review and integrate (ADR-046).
- `approvalMode` (`auto|manual`) in `config/schema.ts` is global and only displayed.
- Ports used: Store (ADR-017), the controller integration seam over the checkout plumbing (ADR-022), and the loopback API (ADR-018).

## Goals / Non-Goals
**Goals:** remove the second click after a human pass, per project, with one server-side implementation for every client.

**Non-Goals:** replacing human review, touching the target branch, background retries, undo.

## Decisions
1. **Store a column on `projects`.** A forward-only migration adds `auto_integrate INTEGER NOT NULL DEFAULT 0`, like `training_consent`. `addProject` writes it in the same insert, and removing the project drops it. A repository config file is rejected because a worker could edit it (ADR-031). `approvalMode` is rejected because it is global and a user who once set `auto` would be opted in silently.
2. **Separate enable and disable routes.** The passkey gate in `api/api.ts` (`reconfirmRouteFor`) matches on method and path before the body is read. `POST .../auto-integrate/enable` gets a new `auto-integrate-enable` entry in `api/phone.ts`, so disabling needs no passkey. Both handlers call `requireOperator`. The setting and its event are written in one transaction; repeating the same value records nothing. The web client uses `withReconfirm` in `web/src/phone.ts`.
3. **Validate before creating.** `handleProjectAdd` checks `autoIntegrate` beside `trainingConsent`, before `prepareNewRepository`.
4. **Trigger in the review handler.** After `recordReview` succeeds, if `body.verdict === 'pass'` and the setting is on, call `controller.integrate` synchronously. This keeps the empty-diff and leadership checks in front, covers web, TUI and CLI at once, and integrates before the next scheduler tick can start dependents. A background sweep was rejected: it would sweep up older reviewed tasks and need retry state.
5. **Never use the legacy path.** The automatic call is skipped when no integration seam is wired, so a task is never marked `integrated` without a merge.
6. **Failure keeps the pass.** Any error from the attempt is caught and returned as `autoIntegration: { status: 'refused', message }` with HTTP 200. `controller.integrate` has already written `transition-refused`, so `integration-conflict.ts` and the existing Redo and Reject actions work unchanged. An unexpected error that wrote no refusal gets an `auto-integrate-failed` event.
7. **Audit.** `integrate` takes optional `{ trigger: 'auto', reviewer }` and adds both to the `integration-recorded` payload. The actor is `auto-integrate`. Existing readers of `mergeSha` are unaffected.
8. **Clients read the setting when confirming.** If the read fails they warn that integration may happen. The server stays authoritative.
9. **Placement.** Web: the registration form in `shell.tsx` and a card in `settings-view.tsx` beside Automatic checks. TUI: both forms in `tui/workspace/forms.ts` and a row in Settings › Setup. CLI: `--auto-integrate` and `project auto-integrate`, modelled on `--allow-training` and `project training`.
10. **Classic TUI.** `devweft tui --classic` does not mention integration when confirming, so its review requests send `skipAutoIntegrate: true` and the task stays `reviewed`.

## Platforms
The same on Linux, macOS and Windows (ADR-023). It reuses the existing Git plumbing and adds no sandbox or process handling. Because a person reviews every task, stage one is allowed at L0, including native Windows.

## Risks / Trade-offs
- **The merged commit is not pinned to the reviewed one yet.** A worker still alive after `task_complete` could add a commit. Manual integration has the same gap. `pinned-review-and-undo` closes it.
- **Crash between pass and integration** leaves the task `reviewed` for manual integration. A crash between the merge and the status write is recovered by manual integration, which is idempotent.
- **No undo yet.** Until `pinned-review-and-undo` ships, recovery is a manual `git revert` on `ai/integration` and the task status stays `integrated`.
- **A local process holding the CLI token counts as a local human.** This is the existing trust model.
- **Clients that expect `reviewed` after a pass** see `integrated`. Both web review handlers and the TUI are updated.
- **Stale wording elsewhere.** `readiness/index.ts` says "DevWeft never merges automatically" about the target branch. It stays true for that branch; the docs task checks it.

## Follow-up: stage two (not part of this change)
Delivery order: `auto-integrate`, then `pinned-review-and-undo`, then `full-auto-integrate`. Those changes hold the binding plan; this section is background.

Stage two would add a third mode in which confirmed checks and an AI review can replace the human pass. It needs its own OpenSpec change and owner approval. Projects using stage one would not be moved into it.

- **Entry conditions:** `acceptance-gate-gaps` and `resume-after-checks-failed` are finished and archived.
- **Preconditions:** confirmed checks and a clean leak scan on the exact commit, run in a fresh checkout; an explicit `task_complete` and an exited worker; a structured AI pass over the whole diff; all dependencies integrated and no foreign commits; size limits and excluded paths (CI, dependencies, test configuration, migrations, agent instructions).
- **Execution:** one task at a time per project; rerun checks on the merged result when `ai/integration` moved; pin both SHAs; hold dependents until integration succeeds.
- **Fallback:** anything missing, skipped, failed or conflicting goes to a person.
- **Control:** enablement locally or from a phone with a passkey, per-task opt-out, automatic disable when checks change, a fuller audit record, and a human-only revert with a new transition out of `integrated`. The one-click merge would list automatically reviewed tasks and be pinned to the SHA shown.
- **Sandbox:** L1 or stronger for worker and checks. Native Windows needs WSL2.

### Wording stage two would need to amend
Quoted as it stands today. Nothing here is changed by this proposal.

| Source | Current wording | Needed change |
|---|---|---|
| ADR-028, Amendment 2026-12-23 | "Agents still never merge on their own, and DevWeft's own repository policy (rulesets, `main` by pull request only) is unchanged." | New owner-approved amendment allowing controller integration into `ai/integration` in an opted-in user project. |
| ADR-028, Branch policy | "`ai/integration` (architect merges reviewed task work, EXECUTION.md)" | Name the controller acting on checks and AI review as an allowed integrator. |
| ADR-028, Context; PRD line 40 | "no autonomous merge into human-controlled branches"; "no direct autonomous merge into human-controlled target branches" | No change while the target stays manual. The amendment should say so. |
| ADR-022 | "The controller (the single writer, ADR-017) fetches the task branch back for review; only it updates integration branches, and humans merge protected targets." | Compatible; cite it in the amendment. |
| `docs/architecture/EXECUTION.md` | "Keep unreviewed work separate. Architect may integrate reviewed work into an approved AI integration branch." | State that a policy pass counts as review. |
| `task-lifecycle` › Review queue and ai/integration integration | "let the architect record pass/fail, let the architect integrate `reviewed` work into `ai/integration`" and "the task becomes `reviewed` and may be integrated into `ai/integration`" | Add the policy reviewer and controller integration. |
| `task-lifecycle` › Permissions | "the architect plans tasks, reviews work and integrates reviewed work into `ai/integration`" | Add the controller under an opted-in policy. |
| `task-lifecycle` › Allowed state transitions | "integrated→approved-merge" and "no edge skips review or writes to a protected branch." | Add the revert edge; keep the review step. |
| `task-lifecycle` › Work continues without an architect | "keep `awaiting-review` tasks queued when no architect or reviewer candidate is eligible" | Confirm that a missing reviewer still queues. |
| `task-lifecycle` › Dependent tasks launch only after review of their dependency | "SHALL launch it without an owner command once the dependency passes review." | Wait for integration in stage two mode. |
| `continuous-scheduling` › Dependency-aware blocker isolation | "the satisfied set (`reviewed`, `integrated`, `approved-merge`)" | Exclude `reviewed` in stage two mode. |
| `task-lifecycle` › Acceptance gate before review; Run records | "the task moves to `awaiting-review` with a passing run record"; "completion behaves as before and the run record says no checks were configured"; "Each completion attempt SHALL store check names, exit codes, durations, a masked output tail of at most 8 KB, agent and model" | Store the tested SHA; no checks means human review. |
| `task-lifecycle` › Integration reads the task tip from its checkout; Integration records the merge commit | "`merged` SHALL be reported only when `ai/integration` contains that fetched tip."; "`integration-recorded` naming the target branch and task branch" | Require the pinned SHA and the extra audit fields. |
| `task-lifecycle` › Checkbox follows the task's completed states | "A spec item's checkbox SHALL be ticked only when its task is `integrated` or `approved-merge`" | Cover unticking after a revert. |
| `controller` › Review queue recording and human approval gate | "record pass/fail verdicts on that row, integrate `reviewed` work" and "**WHEN** the architect marks an `awaiting-review` task as passed" | Add policy verdicts. |
| `controller` › Empty-runnable-queue reconciliation classification | "no task is auto-approved or auto-merged" | Limit this to the target branch. |
| `controller` › Protected-approval refusal records from/to | "DevWeft SHALL never write that branch." | Already stale since one-click merge; align it. |
| `configuration` › AI review off by default | "The optional AI review of a task diff by the reviewer role SHALL be off by default per project" and "the review is skipped with the free-only reason and the task still reaches human review" | Required in stage two mode, with a structured verdict. |
| `architect-leadership` › No eligible leader: work continues and vacancy is recorded | "the tasks remain in the review queue and no new architectural decision is made for them" | State whether stage two waits. Recommended: it waits. |
| `worker-execution` › Finished checkouts are pruned without losing work | "An integrated task's clone SHALL be removed only after its diff is saved." | Revert must work from `ai/integration` after pruning. |
| `remote-access` › Remote sessions get read, approve and operate | "isolation-weakening settings and skill or plugin approval SHALL require `local`" | Add enabling stage two and weakening its checks. |
| `web-ui` › One-click merge into the target branch | "on success SHALL approve every integrated task whose integration merge is now in the target." | Show automatically reviewed tasks and pin the SHA. |
| `web-ui` › Integrated tasks show the merge step | "DevWeft SHALL NOT run the merge itself (ADR-028)." | Already stale; align it. |
| `web-ui` › Tasks state column and review-versus-verified honesty | "an `awaiting-review` task is implemented and needs a review pass before it counts as verified" | Distinguish policy-verified work. |

## Resolved questions
- **ADR-028.** The owner asked on 2027-01-02 for full automation to be planned. The ADR-028 amendment of 2027-01-02 covers both stages.
- **Remote access.** Owner decision 2027-01-02: a phone can turn it on with a passkey. A pass from a phone triggers integration, because a phone can already integrate. Project creation stays local under ADR-046.
- **Commit pinning.** Delivered next, in `pinned-review-and-undo`.
