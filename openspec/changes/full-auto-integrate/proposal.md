# Proposal: full-auto-integrate

## Why
With `auto-integrate` a person still reviews every task, and chains of dependent tasks stop at each review. The owner asked on 2027-01-02 to plan full automation as an option.

Delivery order: `auto-integrate` → `pinned-review-and-undo` → **this change**.

## What Changes
- The per-project setting becomes three modes: **Manual** (default), **After my review** and **Fully automatic**.
- In fully automatic mode the controller passes and integrates a task into `ai/integration` when confirmed checks pass on the merged result, no protected path is touched, the worker ran sandboxed and a structured AI review passes.
- Anything else stays in the normal review queue with the reason. The controller never rejects a task on its own.
- The mode is offered at project creation in the web UI, TUI and CLI, and in project settings. A single task can opt out.
- Merging into the target branch stays a human action and shows which tasks were reviewed automatically.

## Capabilities

### New Capabilities
- `auto-integration`: the fully automatic review and integration policy.

### Modified Capabilities
- `task-lifecycle`, `controller`: the controller may record the review under this policy.
- `configuration`: AI review is required in this mode.
- `client-api`, `web-ui`, `tui`, `cli`: choosing the mode and seeing outcomes.

## Impact
New module `packages/devweft/src/autointegrate/`; changes in `checks`, `checkout`, `controller`, `store`, `vault`, `api`, `cli`, `tui/workspace` and `packages/web/src`. One forward-only migration. New website and wiki page.

## Traceability
- PRD: DW-003, DW-009, DW-010, DW-014, DW-022, DW-023, DW-024.
- ADR: ADR-014, ADR-017, ADR-018, ADR-021, ADR-022, ADR-023, ADR-028, ADR-031, ADR-041, ADR-045, ADR-046.
- GitHub issue: none yet.
- EXECUTION.md scenarios: 2 (no reviewer), 4 (free-only), 5 (projects isolated), 8 (target unchanged), 9 (restart).

## Out of scope
- Automatic merge into the target branch, automatic `approve-merge` or push.
- Automatic rejection, conflict resolution or Redo on latest.
- Fully automatic mode without an L1 sandbox, including native Windows.
- User-editable protected paths or limits, and installing dependencies for the retest.
- Processing tasks that were already waiting for review when the mode was turned on.
- DevWeft's own repository workflow.

## Owner approval
The owner approved this change and the amendments in `amendments.md` on 2027-01-02. Implementation starts after the development work then in progress has landed. The owner confirmed that fully automatic mode requires WSL2 on Windows. No new dependency, spend, install or GitHub setting.
