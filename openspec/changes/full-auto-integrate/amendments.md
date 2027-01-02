# Proposed amendments

Draft text only. Nothing below is in force until the owner approves it and it is copied into the named files. Replace `<date>` with the approval date.

## ADR-028 (`docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md`), append

> ## Amendment <date>: opt-in automatic integration (owner decision)
>
> The owner asked for an opt-in alternative to manual integration (2027-01-02: "I initially planned never auto merge but for some people this might be annoying. So I would like to have that option."). For a **user's own project**, each project has one integration mode, stored by the controller and `manual` by default:
>
> - **Manual:** a person passes the review and integrates.
> - **After review:** when a person passes the review, the controller integrates that task into `ai/integration`.
> - **Fully automatic:** the controller may record the passing review and integrate into `ai/integration` without a person, only when the project's confirmed checks pass on the exact merged result, the change touches no protected path, the worker and checks ran at sandbox level L1 or stronger, and an AI review returns an explicit pass for that same commit.
>
> In fully automatic mode any doubt leaves the task for human review; the controller never rejects work or resolves conflicts on its own. Every automatic decision is audited, and a person can undo an integration that has not reached the target branch.
>
> This qualifies "Agents still never merge on their own" in the 2026-12-23 amendment for `ai/integration` only. Workers still cannot merge. Merging into the target branch and `approve-merge` still need a human action each time, and nothing is pushed automatically. DevWeft's own repository policy (rulesets, `main` by pull request only) is unchanged.

## ADR-046 (`docs/decisions/ADR-046-PHONE-CONTROL.md`), append

> ## Amendment <date>: automatic integration from a phone (owner decision)
>
> The passkey re-confirm list also covers raising a project's integration mode (to after review or fully automatic) and undoing an integration. Lowering the mode and opting a single task out need only `operate`. Removing a task's opt-out needs the same passkey re-confirm as raising the mode. Registering a project stays local, so the mode is chosen at creation on the computer and can be changed later from the phone.

## PRD (`docs/requirements/PRD.md`)

DW-014, replace the description with:

> User approves connection and mutation scopes; isolated task checkouts, task branches, commits and pushes; human-approved target merges; optional per-project automatic review and integration into an AI integration branch, off by default

Under "Explicit constraints", after "no production deploy or destructive action without approval.", insert:

> Automatic review and integration are allowed only into a separate AI integration branch of a project where the user turned them on.

Under "Open decisions", replace "exact approval defaults" with:

> exact approval defaults (integration is manual by default, ADR-028)

## EXECUTION.md (`docs/architecture/EXECUTION.md`)

After "Architect may integrate reviewed work into an approved AI integration branch.", insert:

> Where the user opted in for the project, the controller may integrate after a human pass, or record the pass itself under the fully automatic policy in ADR-028.
