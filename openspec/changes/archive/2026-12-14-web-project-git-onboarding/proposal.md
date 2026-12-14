# Web UI project detail: Git remote & GitHub, push, onboarding, removal

## Why

The controller already exposes every project-level write the Web UI needs —
`GET/POST /v1/remotes`, `POST /v1/remotes/:projectId/commands`,
`POST /v1/projects/:id/push`, `POST /v1/projects/:id/github`,
`POST /v1/projects/:id/onboarding`, `DELETE /v1/projects/:id` — but the
Web UI never calls them. The Projects page is a one-row table with a
Switch control, while DESIGN §06 asks for "switch/create/register, local
path, repository, status, recent activity". Users must leave the UI for
all remote, push, onboarding and removal work.

## What changes

- The Projects page gains a "Register project" button that reuses the
  existing switcher registration flow, and each row opens a Project
  detail page (Overview / Git & GitHub / Onboarding / Danger zone tabs).
- Overview shows path, target branch, status, current branch when known,
  task summary and recent activity from the project's events.
- Git & GitHub shows remote status, the approved mutation scopes as
  checkboxes, and Connect / Change scopes / Disconnect through the
  remote commands; "Push task branches" previews branches before a
  confirmed push through `POST /v1/projects/:id/push`; GitHub connect
  through `POST /v1/projects/:id/github` never displays tokens and
  states that merges to protected branches stay human-approved (ADR-028).
- Onboarding offers scan / import existing specs or issues / skip
  (DW-015) with progress and result.
- Danger zone removes the project via `DELETE /v1/projects/:id` behind a
  type-the-name confirmation explaining that checkouts and branches on
  disk are kept.
- Every action has loading, success toast, the API envelope error text,
  and a disabled state with reason when the session scope is insufficient.

## Traceability

- PRD: DW-004 (project registry), DW-014 (Git remote), DW-015 (project
  onboarding).
- ADR: ADR-018 (loopback API + admission), ADR-019 (web UI), ADR-028
  (remote scope discipline, human-approved protected merges).
- GitHub issue: none yet.
- EXECUTION.md scenarios: none affected (no controller behaviour change).

## Out of scope

- Any controller, store or API change.
- Repository-settings operations (refused by the controller; the UI never
  offers them).
- A repository-settings or merge-approval flow; protected-branch merges
  stay human-approved outside this UI (ADR-028).
- Pushing the target branch or any force push (controller-refused).

## Owner approval required

None: no new dependency, no spend, no install, no GitHub settings change.
