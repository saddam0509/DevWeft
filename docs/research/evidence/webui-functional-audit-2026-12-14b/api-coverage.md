# R-N10 API-to-UI coverage (2026-12-14)

Static cross-check: every route in the controller table
(`packages/devweft/src/api/api.ts`, `ROUTES` L372+) against callers in
`packages/web/src`. This verifies the R-N02/R-N03/R-N04/R-N05 gap lists
("no UI caller" at wave-2 planning time) and the reminder routes from
R-N06. "Caller" = a `getJson`/`sendJson`/`fetch` in `packages/web/src`
(at `api.ts` `getJson`/`sendJson` call sites, or a direct fetch).

## R-N gap list — all now covered

| Route | UI caller |
|---|---|
| `GET /v1/accounts` | `packages/web/src/api.ts:636` (`getJson('/v1/accounts')`, Accounts hub) |
| `POST /v1/accounts` | `api.ts:660` (`sendJson('/v1/accounts', 'POST', …)`) |
| `POST /v1/accounts/:id/commands` | `api.ts:671` |
| `GET /v1/quota` | `api.ts:636`; also `dashboard.ts:343` |
| `GET /v1/projects/:id/leadership` | `api.ts:681` |
| `POST /v1/projects/:id/leadership` | `api.ts:691` |
| `GET /v1/remotes` | **no list caller** (see below) |
| `GET /v1/remotes/:projectId` | `project-detail.ts:46` (404 = no remote) |
| `POST /v1/remotes` | `project-detail.ts:71` |
| `POST /v1/remotes/:projectId/commands` | `project-detail.ts:88` |
| `POST /v1/projects/:projectId/push` | `project-detail.ts:132` |
| `POST /v1/projects/:projectId/github` | `project-detail.ts:161` |
| `POST /v1/projects/:id/onboarding` | `project-detail.ts:197` |
| `DELETE /v1/projects/:id` | `project-detail.ts:206` `removeProject()`; called from `projects-agents-pages.tsx:299` |
| `GET /v1/projects/:id/knowledge/search` | `api.ts:928`, `knowledge-search.ts:48` |
| `GET /v1/skills/registry` | `api.ts:940` |
| `POST /v1/skills/registry/:name/commands` | `api.ts:956` |
| `GET /v1/skills/paths` | `api.ts:961` |
| `GET /v1/catalogue` | `api.ts:976` |
| `GET /v1/models` | `api.ts:701`, `api.ts:989` |
| `GET /v1/overlay` | `api.ts:767`, `api.ts:862`, `api.ts:997` |
| `POST /v1/catalogue/refresh` | `api.ts:1005` |
| `POST /v1/overlay/entries` | `api.ts:1012` |
| `POST /v1/remote/pairing` | `api.ts:1026` |
| `POST /v1/remote/revoke` | `api.ts:1045` |
| `GET /v1/remote/access` | `api.ts:1017` |
| `GET /v1/device` | `api.ts:1053` |
| `GET /v1/local-models` | `api.ts:1058` |
| `POST /v1/tasks/:id/commands` (lifecycle) | `api.ts:511` `postTaskCommand`; callers `main.tsx:456/470/488/1521` (review/integrate/request-changes/lifecycle) |

## Routes with no web UI caller (deliberate — all channels covered elsewhere)

| Route | Why no UI caller |
|---|---|
| `GET /v1/accounts/:id` | List + quota join is sufficient (`GET /v1/accounts` + `GET /v1/quota`); single-account read is an API convenience, unused by any client |
| `GET /v1/remotes` | List view unused; the UI always addresses one project (`GET /v1/remotes/:projectId`). Listed for completeness — if a remotes overview page is ever wanted, this is the route |
| `GET /v1/skills/registry/:name` | List (`GET /v1/skills/registry`) suffices; the UI never needs a single-row read |
| `GET /v1/skills/:id` | Intake list + commands cover the Skills tab; single-intake read unused (note: `GET /v1/plugins/:id`, `GET /v1/recipes/:id`, `GET /v1/task-templates/:id` *do* have callers — `api.ts:313/783/166`) |
| `POST /v1/remote/pair` | **Deliberately not a browser flow.** Pairing-code redemption happens on the remote device (ADR-027); the browser only issues codes (`POST /v1/remote/pairing`) |
| `POST /v1/ui/bootstrap` | Login-flow internal (mints a fresh one-time token after cookie auth); no page calls it directly. Not a user-facing gap |
| `POST /v1/tasks/:id/approve-merge`, `approve-reject` | Protected-branch approval stays a human/CLI action (approve scope, ADR-028). The Web UI deliberately uses local-scope `review`/`integrate`/`request-changes` commands instead (`main.tsx:456/470/488`) — the UI copy says so explicitly ("This records a local review verdict; it is not a protected-branch merge approval") |

## Method note

Verified by grepping `packages/web/src` for each route path (literal and
template forms) on 2026-12-14 against commit `e069a11`. The R-N02…R-N05
gap lists are closed: every route those changes named now has a UI
caller, except the seven above, each of which is unused **by design**
(different channel, or covered by a list route). No route was found
that has a UI caller but is missing from the controller table.
