# Proposal: redo-with-note

## Why

Found live on tip-split, 2026-12-24. Tasks that ran on a stale base can both pass review and integrate cleanly, yet duplicate each other's design: 1-1 built a `tip_split/` package and 1-2 a separate `tip_split.py`. The reviewer has no recovery that keeps the work and rebuilds it on the latest code:
- Fail rejects the task.
- Request changes creates a follow-up on the old base.
- Redo on latest is only offered after a refused integration.

## What Changes

- `redo-on-latest` also accepts a reviewer `note` (1–2000 characters) for a task in `awaiting-review` or `reviewed` without a recorded conflict. The note goes into the operator note in place of the conflict paths. The backup branch, branch reset and return to `ready` are unchanged.
- Web: the Reviews row's "…" menu and the task page offer "Redo on latest…", which opens a note field and a confirmation. TUI: the Command Center gets the same action, with a note prompt.

## Capabilities

### Modified Capabilities

- `task-lifecycle`: redo on latest with a reviewer note.

## Impact

- Code: `cli/serve.ts` (the redo condition and note text), `web/src/approvals-view.ts`, `web/src/main.tsx`, and the TUI app/keymap.
- Tests: redo with a note and no conflict works; an empty note without a conflict is refused (409); the web menu sends the note.
- No dependency, spend or protected setting.

## Traceability

- PRD: DW-009, DW-010, DW-014. ADRs: ADR-014, ADR-022. GitHub issue: none. EXECUTION.md: WEB-ONLY-JOURNEY.
