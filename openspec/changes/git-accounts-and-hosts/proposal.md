# Git accounts and other Git hosts

Status: phases 1-4 approved by the owner on 2027-01-02, to be built after auto-merge. Implementation has not started.

## Why
DevWeft can use only the one Git sign-in already active on the machine, and its pull request and issue features work only with GitHub. People keep separate work and personal accounts, and many teams use GitLab, Gitea, Forgejo, Bitbucket or a plain Git server. The owner asked for this on 2027-01-02.

## What changes
- A **Git accounts** page under Connections where a person adds, tests, renames, rotates and removes several accounts.
- Each project picks one account. Tokens live in the existing key vault.
- One host interface with adapters for GitHub, GitLab (gitlab.com and self-managed), Gitea/Forgejo, Bitbucket Cloud and plain Git.
- Self-hosted support: custom address and port, a private certificate authority, and confirmed SSH host keys.
- A repository picker and optional clone when adding a project.
- The user chooses the target branch of a pull request, for example `main`.

## Traceability
PRD DW-006, DW-014, DW-015, DW-023. ADR-017, ADR-018, ADR-019, ADR-020, ADR-021, ADR-023, ADR-028, ADR-041. GitHub issue: none yet. EXECUTION.md: "Git and review" and acceptance scenario 8.

## Out of scope
Automatic pushes; merging pull requests; changing host settings; CI control; webhooks; Azure DevOps, Gerrit and Bitbucket Data Center; browser sign-in; TUI screens; switching accounts automatically; plain `http://` remotes; turning off certificate or host key checks.

## Owner approval
Decided by the owner on 2027-01-02:
1. Phases 1-4 are approved, to be built after auto-merge.
2. DW-014 is widened beyond GitHub (recorded in `docs/requirements/PRD.md`).
3. A vault token may be passed to Git for a single command, scoped to that account's host (ADR-041 amendment).
4. Users may open pull requests against a branch they choose, such as `main` (ADR-028 amendment).
5. Browser sign-in (OAuth device flow) is deferred.

Still undecided: test accounts and disposable repositories on each host, and permission to run local test servers such as Gitea and GitLab in containers. Until decided, verification uses stub servers only and real-host behaviour is reported as unverified.

Phase 5 is not approved. No new npm dependency and no spend are planned. Any that appear come back for approval.
