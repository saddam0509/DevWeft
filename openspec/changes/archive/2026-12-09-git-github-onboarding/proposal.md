# Proposal

## Why

DW-014 makes Git and GitHub optional, with connection and mutation scopes approved by the user. DW-015 makes repository onboarding optional: skip it, import existing specs or issues, or define work manually. `task-lifecycle` already owns checkouts, task branches and human-approved merges, and ADR-028 decided the branch policy and agent credential limits. What is not yet specified is how a project connects to a remote, what DevWeft may push, and how work enters a new project.

## What Changes

- **git-remote:**
  - A project works with no remote at all: local Git only.
  - Connecting a remote is an explicit user action. It records the remote, the auth method (the user's existing `gh` or Git credential helper, or a fine-grained token in the keychain), and the approved mutation scopes:
    - push to `task/*`;
    - push to `ai/*`;
    - open pull requests;
    - read issues;
    - write issue comments.
  - DevWeft never pushes to the default or protected branch, never force-pushes, and never changes repository settings.
  - Each push is checked against the approved scopes before it runs. A refused push leaves the local commits intact and is recorded as an event.
  - Network or auth failure on push keeps the work local and is retried only on request or on the next integration, never in a loop.
- **project-onboarding:**
  - On adding a project, the user picks one of:
    - skip (no analysis);
    - analyse the repository (knowledge index sync only, no model calls without eligibility);
    - import existing OpenSpec specs, Markdown specs or GitHub issues (read scope);
    - define tasks manually.
  - Imported items become `draft` tasks with their source recorded. Nothing becomes `ready` without the architect or user planning it.
  - Onboarding can be re-run or skipped later.

## Capabilities

### New Capabilities

- `git-remote`: optional remote connection, credentials by reference, mutation scopes, push checks, failure behaviour.
- `project-onboarding`: onboarding choices, import sources, the resulting draft tasks.

### Modified Capabilities

- (none). `task-lifecycle` keeps checkout, branch naming and the human merge gate. This change references them.

## Shared contracts

Owned here:

- The remote record: `{ projectId, remote: url, auth: gh|credential-helper|keychain-token, scopes: (push-task|push-ai|open-pr|read-issues|comment-issues)[] }`. Credentials are stored by reference only, never in the store or config files.
- `checkPush(projectId, ref) -> { allowed: true } | { allowed: false, reason: no-remote|scope-missing|protected-branch|force }`.
- Import result: `{ source: openspec|markdown|github-issue, sourceRef, taskId }` per imported item, with tasks created in `draft`.

Consumed:

- Task states, checkout and branch naming, and `approve-merge` (capability `task-lifecycle`).
- The keychain secret reference (capability `provider-accounts`).
- `KnowledgeIndex.sync` (capability `knowledge-index`).
- `admit()` with the `local` scope for connecting and changing scopes (capability `client-api`).
- `redact()` and `log()`.

## Impact

- Future `GitRemote` and `Onboarding` modules, and a `remotes` table. Git and `gh` are the user's own installed tools; there is no new dependency.
- M0: documentation only.

## Traceability

- PRD: DW-014, DW-015, DW-023 (no credential leakage).
- ADRs: ADR-028 (branch policy, agent credentials limited to `task/*` and `ai/*`), ADR-021 (keychain), ADR-017, ADR-018.
- GitHub issue: #12.
- EXECUTION.md scenarios: 8 (main unchanged until human approval; recoverable commits on approved branches).

## Out of scope

Hosting providers other than GitHub (the generic Git remote still works). CI configuration of user projects. Automatic backlog generation by a model. Applying ADR-028's ruleset to DevWeft's own repository, which stays parked.

## Owner approval required

None.

## Acceptance criteria

1. Scenarios cover the no-remote project working end to end locally, connecting with each auth method, and a credential never appearing in the store, config, logs or events.
2. Push scenarios: an allowed `task/*` push; a refusal for each `checkPush` reason; failure keeps commits and records an event; no retry loop.
3. Onboarding scenarios for each choice. Imports create `draft` tasks with their source, and re-running is idempotent (no duplicate tasks for the same source item).
4. The contracts appear verbatim in design.md.
5. `openspec validate git-github-onboarding --strict` passes.
