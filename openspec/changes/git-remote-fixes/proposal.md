# Fixes for connecting and using a Git remote

## Why
A source review of `devweft remote` and the Git & GitHub tab found that GitHub actions ignored the connected repository, pull requests could not be created without a terminal, task pushes sent the stale base commit, connecting checked nothing, the auth choice had no effect, and failures were reported badly.

## What changes
- Every `gh` call names the connected repository with `--repo`.
- Pull requests are created with a title and body, so no prompt is needed.
- Task pushes send the commits in the task's checkout, after a secret scan.
- Connecting requires a registered project, a well-formed URL without credentials, and a reachable repository.
- The auth method must match the URL and decides how Git signs in. `keychain-token` is no longer offered because nothing reads it.
- The CLI exits 1 on refused or failed pushes, shows error details, and `--help` lists the flags.
- The web UI lists every task branch, lets the user choose which to push and which to open a pull request for, shows all returned issues and can comment on an issue.

## Traceability
PRD DW-014, DW-015, DW-023. ADR-018, ADR-019, ADR-020, ADR-021, ADR-022, ADR-028. GitHub issue: none yet. EXECUTION.md: "Git and review" and acceptance scenario 8.

## Out of scope
Multiple Git accounts, tokens held in the key vault, GitLab and other hosts (see `git-accounts-and-hosts`); automatic pushes; pull or fetch; choosing another pull request base; TUI controls.

## Owner approval
The owner directed these fixes on 2027-01-02. No new dependency, spend or install. Withdrawing `keychain-token` until `git-accounts-and-hosts` implements it changes a living spec requirement and should be confirmed at review.
