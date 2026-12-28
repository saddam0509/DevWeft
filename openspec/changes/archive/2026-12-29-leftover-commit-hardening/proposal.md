# Proposal — leftover-commit-hardening

## Why

The Linux re-check of the Windows work (2026-12-29) found two defects in `commitLeftoverWork` (archived change `commit-leftover-work`):

1. Host-side `git add -A` on the worker-writable checkout runs any `filter.<driver>.clean` the worker defined in checkout config together with `.gitattributes`. `hardenedGitArgs` blocks hooks, fsmonitor, ssh and pager, but not filter drivers, so a sandboxed worker could make the host run a command (reproduced with git 2.53 on Linux). This breaks R-M03.
2. Skills that DevWeft activates into the checkout are not excluded, so a do-nothing exit committed them and went to review instead of retrying, and real work carried the skill copies into the review diff.

## What changes

- If any `filter.*` config is visible in the checkout, DevWeft does not stage or commit. The exit keeps the pre-change behaviour (worker loss, `retryable`).
- The leftover commit excludes this attempt's activated skill copies.

## Traceability

- PRD: DW-010. ADR: ADR-014, ADR-028; R-M03 (#114). GitHub issue: none. Follows the archived `commit-leftover-work`.
