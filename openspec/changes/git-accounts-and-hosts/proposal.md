# Git accounts and other Git hosts

Status: proposal only. Not approved for implementation.

## Why
DevWeft can use only the one Git sign-in already active on the machine, and its pull request and issue features work only with GitHub. People keep separate work and personal accounts, and many teams use GitLab, Gitea, Forgejo, Bitbucket or a plain Git server. The owner asked for this on 2027-01-02.

## What changes
- A **Git accounts** page under Connections where a person adds, tests, renames, rotates and removes several accounts.
- Each project picks one account. Tokens live in the existing key vault.
- One host interface with adapters for GitHub, GitLab (gitlab.com and self-managed), Gitea/Forgejo, Bitbucket Cloud and plain Git.
- Self-hosted support: custom address and port, a private certificate authority, and confirmed SSH host keys.
- A repository picker and optional clone when adding a project.

## Traceability
PRD DW-006, DW-014, DW-015, DW-023. ADR-017, ADR-018, ADR-019, ADR-020, ADR-021, ADR-023, ADR-028, ADR-041. GitHub issue: none yet. EXECUTION.md: "Git and review" and acceptance scenario 8.

## Out of scope
Automatic pushes; merging pull requests; changing host settings; CI control; webhooks; Azure DevOps, Gerrit and Bitbucket Data Center; switching accounts automatically; plain `http://` remotes; turning off certificate or host key checks.

## Owner approval
Required before work starts:
1. Approve the proposal and phase order. DW-014 names only GitHub, so extend its wording to other hosts.
2. Approve handing a vault token to a Git child process for one command (design D3). The vault currently says secrets never leave the controller process.
3. Decide whether pull requests may target a branch the user chooses, such as `main` or `develop`. Opening one is not a merge, but it widens today's `ai/integration` rule.
4. Decide on browser sign-in (OAuth device flow). It needs a DevWeft app registered on GitHub and GitLab under the owner's account. Recommended for a later phase.
5. Provide test accounts and disposable repositories on each host, and allow local test servers (for example Gitea and GitLab in containers) for real verification.

No new npm dependency and no spend are planned. Any that appear come back for approval.
