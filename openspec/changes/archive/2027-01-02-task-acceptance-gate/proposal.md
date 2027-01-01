# Task acceptance gate, run records and model report

## Why
Today `task_complete` moves a task straight to human review with no automatic checks, so people review work that does not build or pass tests. Free models especially need a check loop. Owner approved step 2 of the harness plan, 2027-01-01 (ideas borrowed from revfactory/harness: producer-reviewer, verification, evolve; no code or plugin reused).

## What changes
- **Project checks:** DevWeft detects a project's test, lint and build commands (package.json scripts, pytest, go test, cargo test, Makefile `test`) and the person confirms them once per project; nothing unconfirmed runs. Stored in project config `checks`.
- **Acceptance gate:** after `task_complete`, the confirmed checks run in the task's sandbox (same guard point as the leak guard, before `running → awaiting-review`). Pass: review. Fail: the task goes back to the agent with the failing output; after 2 failed retries it is blocked with reason `checks-failed` for a human (owner decision).
- **Run record:** each attempt stores check names, exit codes, duration, output tail, agent and model; shown on the task detail in web UI and TUI.
- **AI review (producer-reviewer):** optional review of the diff by the existing reviewer role before human review; **off by default**, per project (owner decision).
- **Model report:** per model and role, gate pass rate on first try and average retries, from run records; shown under Connections → Models and usable by the free router ranking later.

## Traceability
PRD DW-009, DW-017, DW-022, DW-024. ADR-021 (free-only for AI review), ADR-023, ADR-039, ADR-041 (guard point), ADR-045 (router ranking input, later). GitHub issue: none yet. EXECUTION.md: task lifecycle scenarios (complete → review).

## Out of scope
Running unconfirmed commands; new task states; Harness.io or any external CI service; automatic router re-ranking (recorded only).

## Owner approval
Given 2027-01-01 (retry twice then human; AI review off by default). No new dependency, no spend.

## Docs
Website: new page "Automatic checks before review"; update "Your first project, step by step", "Chat & spec explained" (tasks section) and Troubleshooting (`checks-failed`). Wiki: same pages.
