# Design: web-project-git-onboarding

## Context

The controller already implements every write this change consumes
(ADR-017 single writer, ADR-018 admission):

| Route | Scope | Handler (serve.ts) | Success body |
|---|---|---|---|
| `GET /v1/remotes/:projectId` | read | api.ts `remote-get` | `{ remote }` or 404 envelope |
| `POST /v1/remotes` | local | `handleRemoteCommand` → `connect` | 201 `{ remote }` |
| `POST /v1/remotes/:projectId/commands` | local | `connect` / `scopes` / `disconnect` / `settings` (always refused) | 200 `{ remote }` / `{ disconnected }` |
| `POST /v1/projects/:projectId/push` | local | `RemoteService.push` | 200 `{ ok, ref, commit }` or `{ ok:false, reason\|kind, ... }` |
| `POST /v1/projects/:projectId/github` | local | `RemoteService.githubOp` | 200 `{ ok:true, url\|issues\|issue }` or `{ ok:false, reason, detail? }` |
| `POST /v1/projects/:id/onboarding` | local + human | `handleOnboardingCommand` | 200 `{ choice, imported, tasks, sync? }`; refused import → 403 body with `refused` + `error` |
| `DELETE /v1/projects/:id` | local + human | `handleProjectRemove` | 200 `{ project }`; 409 `project-not-empty`, 403 `insufficient-scope`, 404 |

Push refusals are HTTP 200 with `ok:false` (a domain outcome, not an
envelope error); `sendJson` returns them as success, so the client maps
`reason` strings (`no-remote`, `protected-branch`, `force`,
`unknown-branch`, `scope-missing`) to messages and the `kind`/`detail`
failure shape to the redacted server detail. Onboarding's refused import
arrives as HTTP 403 with both `refused` and an `error` envelope;
`sendJson` surfaces `serverMessage`, and the client additionally reads
`refused.reason` from the failure — the failure state keeps envelope
text, so showing `serverMessage` covers it.

Remote registration stores only the URL, scopes, auth method *name* and
an optional keychain *reference* (ADR-021/ADR-028). There is no token
input anywhere; the UI renders the stored `auth` name and `keychainRef`
only, exactly as `serializeRemote` returns them.

## Structure (mirrors the existing page pattern)

- `project-detail-model.ts` — pure payload builders, shape guards and
  outcome mappers (`parseRemote`, `connectBody`, `scopesBody`,
  `pushBranches`, `onboardingBody`, `removeConfirmMatches`,
  `actionDisabledReason`, `recentActivityModel`). No fetch, no React:
  unit-testable without a DOM, like `projects-model.ts`.
- `project-detail-view.ts` — JSX-free view (createElement, server-
  renderable like `projects-view.ts`). Tabs are real `<button>`s with
  `role="tab"`/`aria-selected` and keyboard activation; every transient
  string is inert React text. CSS prefix `.prj-` only.
- `project-detail.ts` — the fetch client. It reuses api.ts `sendJson`
  (exported for this change; the envelope/verdict handling stays in one
  place) for POST/DELETE, and mirrors `loadProjects`' hand-rolled GET
  for the remote read, where a 404 envelope means "no remote" (a null
  result), not a failure.
- `projects-agents-pages.tsx` — `ProjectDetailPage` container (loads
  project row, remote, tasks, scopes; owns busy/error/toast state) and
  `ProjectsPage` gains detail routing + the Register button.
- `main.tsx` — passes `onOpenRegistration` (opens the switcher form via
  a stable callback into the shell topbar flow) and `onToast` down to
  `ProjectsPage`; on removal the App reselects via the existing
  `selectProject('')` + reload nonce path.

Registration reuse: the switcher form lives in `shell.tsx` (TopBar).
The Projects page button must open *that* form. Rather than duplicating
the form, `main.tsx` owns a `registrationRequest` nonce passed to the
shell; the shell opens its form when the nonce changes (existing
`addProject` behaviour). The page button increments the nonce through a
prop callback. This keeps one registration implementation (spec
scenario: "no second implementation exists").

## Navigation state

Detail open state is App-level? No — page-local: `ProjectsPage` holds
`detailId: string | null`. Row click sets it (and does **not** switch
the active project — switching stays the Switch button's job); Back
clears it. The shell's project selection is untouched by viewing a
detail, except removal, which must clear a deleted selection through
the existing reconciliation (the shell re-resolves against the reloaded
registry). Because `ProjectsPage` remounts on `reloadNonce`, removal
increments the nonce and clears `detailId`.

## Overview recent activity

`GET /v1/events` is SSE-only (api.ts `handleEvents` streams; there is no
JSON history route). Recent activity therefore comes from the SSE stream
the App already holds? That stream lives in `main.tsx` and is not
exposed per-page. Options considered:

1. Poll route — none exists; adding one is a controller change (out of scope).
2. Subscribe in the detail container to `/v1/events`, collect project
   events for a short window, render the last N. Doubles as live update
   during the session (push/onboarding events appear).
3. Derive "recent activity" from the task list's `updatedAt` only.

Decision: option 2 with a bounded buffer (last 8 matching events) plus
the honest empty state "No recent activity recorded yet". Events carry
`projectId`, `kind`, `actor`, `payload`, `createdAt` (StoredEventView in
api.ts). The model filters `projectId === detailId` and renders
`kind` + relative time; payload values are shown only for known-safe
keys (ref/commit/url already redacted server-side per DW-023).

## Push preview

Which branches exist locally is not exposed by any read route. The
client knows task branches from the task list (`TaskDetail.branch` on
`GET /v1/tasks/:id` — but the list route returns `TaskSummary` without
`branch`). Preview derivation, honest version:

- Candidate branches = distinct non-null `branch` values fetched per
  task via `getTask` for tasks in non-terminal states, filtered to the
  pushable `task/<id>-<slug>` shape, plus `ai/integration` when the
  remote has the `push-ai` scope.
- Each preview row shows `branch → <remote url>` and the gate the
  controller will apply (`push-task` / `push-ai` scope required), or the
  refusal reason when the scope is missing (disabled row, reason text).
- Confirm pushes sequentially, one POST per branch; outcomes render
  per-row (pushed commit short hash / refusal reason / failure detail).

This never fabricates: a task without a recorded branch contributes no
preview row, and the empty state says so.

## Scope gating (presentation only)

`sessionScopes()` returns `['local']` or `[]` (api.ts). The container
derives one reason string (`actionDisabledReason`): no `local` scope →
"needs local scope; re-run `devweft ui`". The controller re-authorises
every POST regardless (ADR-018). Remote-scope-specific disables use the
stored remote's `scopes` (e.g. read-issues missing → issues button
disabled naming the scope).

## Onboarding progress

The endpoint is synchronous (no progress stream). "Progress" is the
busy state on the chosen card plus the result panel: sync counts for
`analyse`, imported items + task ids for `import`, recorded-choice note
for `skip`. Markdown import path input is optional (project-relative;
server validates). `manual`/`defer` choices exist server-side but are
not offered: the task names scan/import/skip (DW-015 UI scope).

## Danger zone

Typed-name confirm: input must equal the project id exactly
(`removeConfirmMatches`). Copy states checkouts and branches on disk
are kept. Controller refusals (409 non-terminal tasks, 403 scope, 404)
show the envelope text. Success: toast + back to list + shell
reconciliation drops the deleted id.

## Platform differences

None: same-origin fetch against the loopback controller (ADR-018);
path rendering reuses `tildePath`. No shell, no filesystem access.

## Open questions settled

- Recent activity source → bounded SSE subscription (above).
- Registration reuse → shell nonce opens the one existing form (above).
- Push preview source → recorded task branches + `ai/integration` gate (above).
- `manual`/`defer` onboarding choices → not offered in this UI (above).
