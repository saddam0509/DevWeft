# Proposal: auto-integrate

## Why
Today a finished task needs two separate actions before it reaches `ai/integration`: a person passes the review, then runs Integrate. The owner first planned never to merge automatically, but expects some people to find the second step annoying and wants an option for it, offered when a project is created (owner, 2027-01-02).

## What Changes
- A per-project setting, **Integrate automatically after a passed review**, off by default. Existing projects stay off.
- When it is on and a person passes a review, the controller makes one attempt to integrate the task into `ai/integration` through the existing integration path.
- A conflict or refusal keeps the review pass and leaves the task `reviewed`. The existing Redo on latest, Reject and manual Integrate actions still apply.
- The setting is offered when creating a project in the web UI, the TUI and the CLI (`devweft project add --auto-integrate`). It can be changed later in web Settings, TUI Settings and with `devweft project auto-integrate <id> on|off`.
- The review confirmation says that passing will also integrate. The result and the activity history show what happened.
- A person at the local machine can turn it on. A paired phone can turn it on after a passkey confirmation and can turn it off without one. Creating a project stays local (ADR-046).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `controller`: the stored setting, who may change it, the single integration attempt and its audit events.
- `client-api`: the routes and the additive fields on project creation and the review response.
- `cli`: the new flag, subcommand and review output.
- `web-ui`: the creation checkbox, the Settings control, the confirmation and result text. Two existing requirements are clarified so the new behaviour does not contradict them.
- `tui`: the same controls in the workspace TUI.
- `remote-access`: passkey confirmation before a phone turns it on.

## Impact
`packages/devweft/src/{store,controller,api,cli,tui/workspace}` and `packages/web/src`. One forward-only store migration. Website docs, wiki and `docs/user/TASKS-PROJECTS-AND-OPENSPEC.md`.

## Traceability
- PRD: DW-003, DW-009, DW-010, DW-014, DW-022, DW-024.
- ADR: ADR-014, ADR-017, ADR-018, ADR-019, ADR-020, ADR-022, ADR-023, ADR-028, ADR-031, ADR-046.
- GitHub issue: none yet.
- EXECUTION.md scenarios: 2 (review waits with no leader), 5 (no cross-project leakage), 8 (target branch unchanged until human approval), 9 (restart).

## Out of scope
- Stage two: letting checks and AI review replace the human pass, planned in `full-auto-integrate`.
- Any automatic merge into the target branch, automatic `approve-merge`, or automatic push.
- Automatic conflict resolution, automatic Redo on latest and automatic retries.
- Integrating tasks that were already `reviewed` before the setting was turned on.
- Per-task overrides, a global default, and any use of the existing `approvalMode` key.
- Undo and pinning the merged commit to the reviewed commit, planned in `pinned-review-and-undo`.
- New controls in the older `devweft tui --classic` view. A pass there still triggers integration on the server.

## Owner approval
The owner agreed on 2027-01-02 to plan this option at project creation, to plan full automation as well, and to let a phone turn it on with a passkey. Implementation waits for approval of this proposal.

No new dependency, spend, install or GitHub setting. Adding this action to the passkey list extends ADR-046; the proposed text is in `../full-auto-integrate/amendments.md`, together with the ADR-028 amendment that covers both stages. Apply those amendments before this change ships.
