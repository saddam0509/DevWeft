# Proposal: pinned-review-and-undo

## Why
Integration merges whatever commit the task branch holds at that moment. Nothing records which commit was checked or reviewed, and the review diff can be text the worker wrote into a checkpoint. An integrated task also cannot be taken back. Both gaps should close before DevWeft reviews work on its own.

Delivery order: `auto-integrate` → **this change** → `full-auto-integrate`.

## What Changes
- Each check run records the commit it tested.
- When auto-integrate is on, the review diff comes from Git and names its commit. A pass records that commit, and integration refuses any other.
- One-click merge can be pinned to the `ai/integration` commit the person saw.
- A person can undo an integration with a revert commit on `ai/integration`. The task becomes `rejected` and can be retried.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `task-lifecycle`: pinned commits and the undo transition.
- `client-api`: pinned diff, pinned merge and the undo route.
- `remote-access`: passkey confirmation for undo.
- `web-ui`, `tui`, `cli`: sending the pin and offering undo.

## Impact
`packages/devweft/src/{store,checkout,controller,specsync,api,cli,tui/workspace}` and `packages/web/src`. One forward-only migration. Website and wiki docs.

## Traceability
- PRD: DW-003, DW-010, DW-014, DW-022, DW-024.
- ADR: ADR-014, ADR-017, ADR-018, ADR-022, ADR-023, ADR-028, ADR-046.
- GitHub issue: none yet.
- EXECUTION.md scenarios: 8 (target unchanged, recoverable commits), 9 (restart).

## Out of scope
- Automatic review (`full-auto-integrate`).
- Undoing work that is already in the target branch, and undoing several tasks at once.
- Changing the default diff or manual flow for projects with auto-integrate off.
- Rewriting history or resetting `ai/integration`.

## Owner approval
The owner approved this change and the amendments in `../full-auto-integrate/amendments.md` on 2027-01-02. Implementation starts after the development work then in progress has landed. The ADR-046 amendment of 2027-01-02 covers the passkey rule for undo. No new dependency, spend, install or GitHub setting.
