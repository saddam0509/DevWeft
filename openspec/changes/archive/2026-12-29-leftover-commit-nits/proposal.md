# Proposal — leftover-commit-nits

## Why

The 2026-12-29 Linux re-check review left two small gaps after `leftover-commit-hardening`:

1. The hardened leftover commit nulls global git config, so a file the user ignores only through a custom global `core.excludesFile` could be committed. The repo's `.gitignore`, `info/exclude` and the default `~/.config/git/ignore` still applied.
2. The TUI one-click merge dropped the server's `skipped` list (added by `windows-e2e-fixes`), so a merged task left unapproved went unmentioned. The web merge step already names it.

## What changes

- `commitLeftoverWork` reads the host user's global `core.excludesFile` outside any checkout and passes it to the hardened `git status`/`add`.
- The TUI client keeps `skipped`, and the merge toast names the unapproved tasks and the first reason.

## Traceability

- PRD: DW-010, DW-003. ADR: ADR-014, ADR-028; R-M03. GitHub issue: none.
