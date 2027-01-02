# Proposal: auto-integrate

## Why
Today a finished task needs two separate actions before it reaches `ai/integration`: a person passes the review, then runs Integrate. The owner first planned never to merge automatically, but expects some people to find the second step annoying and wants an option for it, offered when a project is created (owner, 2027-01-02).

## What Changes
- A per-project setting, **Integrate automatically after a passed review**, off by default. Existing projects stay off.
- When it is on and a person passes a review, the controller makes one attempt to integrate the task into `ai/integration` through the existing integration path.
- A conflict or refusal keeps the review pass and leaves the task `reviewed`. The existing Redo on latest, Reject and manual Integrate actions still apply.
- The setting is offered when creating a project in the web UI, the TUI and the CLI (`devweft project add --auto-integrate`). It can be changed later in web Settings, TUI Settings and with `devweft project auto-integrate <id> on|off`.
- The review confirmation says that passing will also integrate. The result and the activity history show what happened.
- Only a person at the local machine can turn it on. A paired remote session can turn it off.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `controller`: the stored setting, who may change it, the single integration attempt and its audit events.
- `client-api`: the routes and the additive fields on project creation and the review response.
- `cli`: the new flag, subcommand and review output.
- `web-ui`: the creation checkbox, the Settings control, the confirmation and result text. Two existing requirements are clarified so the new behaviour does not contradict them.
- `tui`: the same controls in the workspace TUI.

## Impact
`packages/devweft/src/{store,controller,api,cli,tui/workspace}` and `packages/web/src`. One forward-only store migration. Website docs, wiki and `docs/user/TASKS-PROJECTS-AND-OPENSPEC.md`.

## Traceability
- PRD: DW-003, DW-009, DW-010, DW-014, DW-022, DW-024.
- ADR: ADR-014, ADR-017, ADR-018, ADR-019, ADR-020, ADR-022, ADR-023, ADR-028, ADR-031, ADR-046.
- GitHub issue: none yet.
- EXECUTION.md scenarios: 2 (review waits with no leader), 5 (no cross-project leakage), 8 (target branch unchanged until human approval), 9 (restart).

## Out of scope
- Stage two: letting checks and AI review replace the human pass. design.md describes it as a follow-up.
- Any automatic merge into the target branch, automatic `approve-merge`, or automatic push.
- Automatic conflict resolution, automatic Redo on latest and automatic retries.
- Integrating tasks that were already `reviewed` before the setting was turned on.
- Per-task overrides, a global default, and any use of the existing `approvalMode` key.
- An undo action and pinning the merged commit to the reviewed commit.
- New controls in the older `devweft tui --classic` view. A pass there still triggers integration on the server.

## Owner approval
The owner agreed on 2027-01-02 to this proposal for stage one and asked for the option at project creation. That is agreement to draft; implementation waits for approval of this proposal.

No new dependency, spend, install or GitHub setting. No ADR change is proposed for stage one: a person still passes each review, and ADR-028 and ADR-022 already allow reviewed work into `ai/integration`. The owner should confirm that reading of "Agents still never merge on their own" (ADR-028 amendment 2026-12-23) and the remote-access rule. Both are open questions in design.md. Stage two needs an owner-approved ADR-028 amendment.
