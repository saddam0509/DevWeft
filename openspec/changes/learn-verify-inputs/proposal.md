# Learn chapter verify inputs

## Why
Lead architect live check, 2026-12-24: a learner enrolled in the flagship mission (apartment-maintenance-001) cannot verify any chapter from either app. The verify route reads the check params from the POST body (`confirmed`, `path`, `change`, `testCommand` argv, `url`), but the web app and the classic TUI Learn overlay send an empty body. The TUI also has no key for block, complete or reopen, although its hint names them.

## What Changes
- Web: "Verify checks" on a chapter whose checks need input opens inline fields in the chapter card (a checkbox for learner-confirms; text for file-exists, openspec-valid, tests-pass, url-responds). Verify sends them in the body; Cancel closes. The test command is split on whitespace into argv and the argv is shown. git-has-commit verifies at once.
- TUI: Enter on verify opens a confirm step (learner-confirms: "Confirm you finished <chapter>? y / Esc") or a single-line text input (Enter sends, Esc cancels). `b` block, `c` complete and `o` reopen act only when the chapter's state offers that verb. The hint lines and the workspace Learn frame footer list the real keys.
- `TuiLearnSource.chapterAction` takes an optional params body; the CLI source sends it.

## Out of scope
- Server changes (the verify route already reads these params).
- Several input checks on one chapter in the TUI (every flagship chapter has one check; the TUI asks for the first input check).
- The optional `remote` param of git-has-commit.

## Owner approval
None: no new dependency, spend, install or protected setting.

## Traceability
- PRD: DW-026 (interactive learning paths), DW-003 (web UI), DW-024.
- ADR: ADR-019 (web UI), ADR-020 (TUI), ADR-041 amendment 1.
- GitHub issue: none yet.
- EXECUTION.md scenarios: Learn mission chapter verification (web and TUI).

## Impact
web-ui and tui specs (ADDED). Code: packages/web/src/{learn-mission.ts, learn-view.ts, main.tsx, styles.css}; packages/devweft/src/tui/{model.ts, app.ts}; packages/devweft/src/cli/tui.ts; tests in packages/web/test/learn-mission.test.ts, packages/devweft/src/tui/learn-mission.test.ts, packages/devweft/src/cli/tui.test.ts.
