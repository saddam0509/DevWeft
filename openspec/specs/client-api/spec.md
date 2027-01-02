# client-api Specification

## Purpose
Defines the single loopback HTTP/JSON + SSE contract every DevWeft client uses: versioning, the error envelope, SSE resumption, and the one admission function (Host, Origin, bearer token, UI session) that runs before every route.

## Requirements

### Requirement: Loopback-only versioned contract
The client and controller SHALL speak over loopback HTTP/JSON on `127.0.0.1` only, versioned under `/v1/`; the CLI client SHALL refuse a contract-major mismatch before issuing any other request. (ADR-018; PRD DW-003, DW-024)

#### Scenario: Version match connects
- **WHEN** the CLI calls `GET /v1/version` and the contract major matches
- **THEN** the requested subcommand proceeds normally

#### Scenario: Major mismatch refused
- **WHEN** the CLI calls `GET /v1/version` and the contract major differs
- **THEN** the CLI reports both versions, exits `1`, and sends no further requests

### Requirement: Contract version endpoint
The system SHALL expose `GET /v1/version` returning `{ api: "1.x", devweft }` so clients can detect contract and product versions before any other call (ADR-018; DW-003).

#### Scenario: Version endpoint response
- **WHEN** a client calls `GET /v1/version`
- **THEN** it receives JSON with `api` (1.x.y form) and `devweft` fields, where `devweft` is the package `VERSION` (the same value the CLI and MCP `serverInfo` report)

### Requirement: Single error envelope
Every route SHALL return errors only as `{ "error": { "code": "<kebab-case>", "message": "<redacted text>" } }` with the matching HTTP status; no route-specific error shape is permitted (ADR-018; DW-022).

#### Scenario: Error uses the envelope
- **WHEN** any route fails for any reason
- **THEN** the response body matches the error envelope exactly and the HTTP status matches the failure kind

#### Scenario: Error message is redacted
- **WHEN** a failure message would contain a secret value or token shape
- **THEN** the `message` field contains `[REDACTED:<kind>]` in its place and no raw secret (ADR-033; DW-022)

### Requirement: Admission before every route
The system SHALL run the single `admit()` admission function before every route handler, and SHALL refuse any route that declares no required `Scope` (ADR-018; DW-022).

#### Scenario: Handler runs only after admission passes
- **WHEN** `admit()` returns `{ ok: true, ... }` for a request
- **THEN** the route handler runs with that principal and its scopes

#### Scenario: Route without a declared scope is refused
- **WHEN** a route declares no `Scope`
- **THEN** the request is refused before the handler runs and no state changes

### Requirement: Host must be DevWeft's loopback authority
Admission SHALL require the `Host` header to be DevWeft's own loopback authority — or, when remote mode is on, an exact allowed remote host (ADR-027) — and SHALL refuse any other `Host` with status 421 (403 for an unlisted host while remote mode is on) (ADR-018, ADR-027; DW-022).

#### Scenario: Foreign Host refused
- **WHEN** a request arrives with a `Host` that is not DevWeft's loopback authority
- **THEN** admission returns `{ ok: false, status: 421, code: "bad-host" }` in the error envelope and the handler does not run

#### Scenario: Own loopback Host admitted
- **WHEN** a request arrives with DevWeft's own loopback `Host`
- **THEN** the Host check passes

### Requirement: Origin must be DevWeft's own origin
When `Origin` is present it SHALL be DevWeft's own origin — or, on an allowed remote host, `https://<that exact host>` — otherwise admission refuses with 403; cookie-authenticated mutations additionally require DevWeft's own `Origin` (the remote https origin while remote) (ADR-018, ADR-027; DW-022).

#### Scenario: Foreign Origin refused
- **WHEN** a request carries an `Origin` that is not DevWeft's own origin
- **THEN** admission returns `{ ok: false, status: 403, code: "bad-origin" }` and the handler does not run

#### Scenario: Cookie mutation without own Origin refused
- **WHEN** a cookie-authenticated mutation arrives with a missing or foreign `Origin`
- **THEN** admission refuses it with 403 and no state changes

### Requirement: CLI bearer token
The CLI SHALL present a bearer token read from the owner-only token file under `<config>`, compared in constant time; a missing or wrong token refuses admission with 401. The bearer token SHALL never be accepted through a remote host, even when correct (ADR-018, ADR-027; DW-003, DW-022).

#### Scenario: Missing bearer token refused
- **WHEN** a CLI request arrives without a bearer token
- **THEN** admission returns `{ ok: false, status: 401, code: "unauthenticated" }`

#### Scenario: Wrong bearer token refused
- **WHEN** a CLI request presents a bearer token that does not match the token file
- **THEN** admission returns 401 with the error envelope and the handler does not run

#### Scenario: Correct bearer token admitted as cli principal
- **WHEN** a CLI request presents the token-file bearer token from the local host
- **THEN** admission returns a `cli` principal with the `local` scope

### Requirement: UI session bootstrap
`devweft ui` SHALL bootstrap the web UI with a fresh one-time URL token minted per call by the authenticated local-only bootstrap route, exchanged for an `HttpOnly; SameSite=Strict` cookie; the token is single-use and UI sessions are stored hashed in the durable store (no sidecar database file) so they survive controller restarts (ADR-017, ADR-018; DW-003).

#### Scenario: One-time token exchanged for cookie
- **WHEN** the browser presents a fresh one-time UI token from `devweft ui`
- **THEN** it receives an `HttpOnly; SameSite=Strict` session cookie and a hashed `ui_sessions` row is stored

#### Scenario: Reused one-time token refused
- **WHEN** an already-exchanged one-time UI token is presented again
- **THEN** admission refuses it with 401 and no session is created

#### Scenario: UI session survives controller restart
- **WHEN** the controller restarts and the browser presents its existing UI session cookie
- **THEN** admission admits it from the hashed stored session without a new bootstrap

#### Scenario: Spent bootstrap link shows a guidance page
- **WHEN** a spent or invalid one-time UI token is presented to `GET /ui`
- **THEN** the response is a small HTML page (strict CSP, no script) telling the user to run `devweft ui` again, not the JSON error envelope

#### Scenario: Bootstrap mint requires local admission
- **WHEN** a principal without the `local` scope requests a fresh UI bootstrap token
- **THEN** the request is refused and no token is minted

### Requirement: Local scope is local-only
The `local` scope SHALL cover everything, be granted only to `cli` and `ui` principals on the local host, and never be granted to a remote principal; a request lacking its route's scope is refused with 403 (ADR-018, ADR-027; DW-022).

#### Scenario: Missing scope refused
- **WHEN** an admitted principal lacks the `Scope` its route requires
- **THEN** admission returns `{ ok: false, status: 403, code: "insufficient-scope" }` and no state changes

#### Scenario: Remote principal never receives local scope
- **WHEN** admission evaluates a remote principal for a `local`-scoped route
- **THEN** the principal's scopes do not include `local` and the route is refused with 403

### Requirement: SSE streams resume by event id
SSE streams SHALL use the `events` table id as the event `id`, resume with `Last-Event-ID`, and flush headers on stream open. After the synchronous replay the server SHALL send exactly one named `replay-complete` event carrying `{"lastId": <last replayed id or the resume id>}` and no `id:` line, so bounded one-shot readers can end deterministically while `onmessage` clients never see it and follower Last-Event-ID never moves (ADR-017, ADR-018; DW-024).

#### Scenario: Resume replays only missing events
- **WHEN** a client reconnects with `Last-Event-ID: <n>`
- **THEN** it receives exactly the events with id greater than `n`, after the response headers are flushed

#### Scenario: Resume after controller restart has no gap or duplicate
- **WHEN** the controller restarts and a client reconnects with its last seen event id
- **THEN** it receives each missing event exactly once, in id order, with no gap and no duplicate delivery

#### Scenario: replay-complete marker ends the replay
- **WHEN** a client opens `/v1/events` (with any resume id, including an empty replay)
- **THEN** it receives the replayed events in id order, then exactly one `event: replay-complete` frame whose data is `{"lastId": <last replayed id or the resume id>}` and which carries no `id:` line; a one-shot reader stops there, and a follower ignores it and keeps receiving live events

### Requirement: Streams pass through the redactor
Every SSE stream payload SHALL pass through the shared redactor before being sent; secret values and known token shapes are replaced with `[REDACTED:<kind>]` and never sent raw (ADR-033; DW-022).

#### Scenario: Secret in a stream event is redacted
- **WHEN** an event payload contains a held secret value or a known token shape
- **THEN** the client receives the event with that text replaced by `[REDACTED:<kind>]`

### Requirement: Remote session cookie admission
A `__Host-dw_remote` cookie SHALL admit a `remote` principal only on its allowed remote host, from a live hashed `remote_sessions` row within 12 h of creation; on any other host, or when expired or revoked, admission refuses with 401 (ADR-027; DW-019, DW-022).

#### Scenario: Remote cookie useless on loopback host
- **WHEN** a remote session cookie is presented with a loopback `Host`
- **THEN** admission refuses it with 401 and the handler does not run

#### Scenario: Revoked remote session refused
- **WHEN** a revoked remote session cookie is presented on its allowed host
- **THEN** admission refuses it with 401 and the handler does not run

### Requirement: Project registry endpoints
The system SHALL expose `GET /v1/projects` (read scope), `POST /v1/projects` `{id, repositoryPath, targetBranch?}` and `DELETE /v1/projects/:id` (both local scope), returning and registering stored project rows through the standard envelope; removal SHALL be refused while the project has non-terminal tasks. (ADR-017, ADR-018; DW-009)

#### Scenario: Registered project is listed
- **WHEN** a local principal registers a project and a client lists projects
- **THEN** the response carries the stored id, repository path, target branch and creation time

#### Scenario: Non-git path refused
- **WHEN** registration names a path that does not exist or is not a git work tree
- **THEN** the request is refused with the error envelope and no project row is stored

#### Scenario: Removal with live tasks refused
- **WHEN** a removal names a project with a non-terminal task
- **THEN** the request is refused and the project row remains

### Requirement: Roles endpoints expose and validate the roles configuration
`GET /v1/roles` (read) SHALL return `{ roles }`; `GET /v1/roles/preview` (read) SHALL return `{ preview }`; `PUT /v1/roles` (local) SHALL validate the body, write through the config write path, and return the validated `{ roles }`, refusing non-human principals without changing anything. (ADR-018; ADR-041 decision 6; DW-003)

#### Scenario: Roles read returns the effective configuration
- **WHEN** an admitted read-scope client calls `GET /v1/roles`
- **THEN** it receives `{ roles }` with the validated RolesConfig

#### Scenario: Roles preview returns who would run now
- **WHEN** an admitted read-scope client calls `GET /v1/roles/preview`
- **THEN** it receives `{ preview }` with the per-role active model and fallback reasons

#### Scenario: Roles write is human-gated and validated
- **WHEN** a non-human principal PUTs `/v1/roles`, or the body is malformed
- **THEN** the request is refused in the error envelope and the stored configuration is unchanged

#### Scenario: Unwired roles seam answers 501
- **WHEN** no roles seam is wired into the API server
- **THEN** the roles routes answer the `not-implemented` envelope, never a fabricated configuration

### Requirement: Setup discovery and dashboard endpoints
The loopback API SHALL expose `GET /v1/setup/discovery` (read, cached), `POST /v1/setup/discovery/refresh` (local), `GET /v1/dashboard` (read) and `POST /v1/providers/:id/test` (local) behind `admit()` with the shared envelope, 501 when a seam is absent; the dashboard SHALL additionally carry an additive server-computed `overview` (review age, first-pass, utilisation, quota headroom, integrations, trend), null when unsourced, never duplicating `taskCounts`. (ADR-018; DW-003, UF-10, UF-14)

#### Scenario: Discovery read returns the cached report
- **WHEN** an admitted read principal calls `GET /v1/setup/discovery` after a scan exists
- **THEN** the response is the cached `DiscoveryReport` and no rescan runs

#### Scenario: Refresh is local-only and rescans
- **WHEN** an admitted local principal posts to `/v1/setup/discovery/refresh`
- **THEN** a fresh scan runs and its report is returned; a principal without `local` scope is refused with 403 before any scan

#### Scenario: Dashboard read returns the summary shape
- **WHEN** an admitted read principal calls `GET /v1/dashboard`
- **THEN** the response carries running agents, task counts, provider rows, recent escalations, and free/paid run counts, with unknown values as `null`

#### Scenario: Overview KPIs come from stored controller data
- **WHEN** an admitted read principal calls `GET /v1/dashboard`
- **THEN** `overview.reviewQueue.oldestAgeMs` is the age of the longest-waiting `awaiting-review` task (null when empty), `overview.firstPassRate` carries `{passed, decided}` counts from recorded review verdicts (null when none), `overview.workerUtilisation` carries the active leased/running count and the live capacity or null (the tile stays visible either way), `overview.freeQuotaHeadroom` lists free-eligible accounts with reported remaining or null, and `overview.integrations` counts today's merges with a 14-day trend

#### Scenario: Unknown KPI stays null, never guessed
- **WHEN** no review verdict, capacity probe, quota reader, or integration record exists for a KPI
- **THEN** that field is `null` (or carries null members) and no zero, percent, or trend is fabricated

#### Scenario: Provider test delegates and validates its body
- **WHEN** an admitted local principal posts a valid body to `/v1/providers/:id/test`
- **THEN** the connection-test seam runs once and its `ConnectionTestResult` is returned; a malformed body is refused with the 400 envelope and no call is made

#### Scenario: Unwired seam answers 501
- **WHEN** a discovery, dashboard or provider-test route is called on a controller built without that seam
- **THEN** the response is the 501 error envelope, never a fabricated report

### Requirement: Overlay entry and recipe endpoints expose the guided-setup contract
The API SHALL expose `POST /v1/overlay/entries`, `GET /v1/recipes`, `GET /v1/recipes/:id`, `POST /v1/recipes/:id/plan`, `POST /v1/recipes/:id/apply` and `POST /v1/recipes/import` with the scopes and shapes of UX-API-CONTRACTS. (ADR-041 decisions 3–4; ADR-018; DW-005)

#### Scenario: Recipe reads are read-scope and list the bundled set
- **WHEN** a read-scope principal lists and shows recipes
- **THEN** summaries and the full recipe are returned with the contract shapes

#### Scenario: Overlay write and recipe mutations are local-scope and human-gated
- **WHEN** a non-human or read-only principal calls an overlay or recipe mutation route
- **THEN** admission or the human-principal check refuses it and nothing is written

#### Scenario: Unknown recipe id is not found
- **WHEN** a recipe is shown, planned or applied by an unknown id
- **THEN** the route answers the standard not-found envelope and nothing is written

### Requirement: Doctor report read endpoint

The system SHALL expose `GET /v1/doctor` under read scope that returns the `Platform.doctor()` report (supported flag, paths, warnings, checks with ok/warn/fail, outbound destinations) without modifying settings or files and without inventing checks outside the platform registry. (ADR-018, ADR-032, ADR-035; DW-002, DW-023, DW-024)

#### Scenario: Admitted read returns doctor report
- **WHEN** an admitted principal with read scope calls `GET /v1/doctor`
- **THEN** the response is 200 JSON containing `supported`, `paths`, `warnings`, `checks` and `outboundDestinations` matching the platform report

#### Scenario: Unadmitted caller is refused
- **WHEN** an unadmitted caller requests `GET /v1/doctor`
- **THEN** admission refuses with the standard error envelope and no doctor payload is returned

#### Scenario: Doctor endpoint is read-only
- **WHEN** `GET /v1/doctor` is called
- **THEN** no settings, roots or registered check state are modified

### Requirement: Leadership is configured through the controller by a human
Per-project leadership configuration SHALL be read through `GET /v1/projects/:id/leadership` and changed only through `POST /v1/projects/:id/leadership` by a local human principal; `devweft leader show|set|auto` SHALL use these routes and never open the store (ADR-017, ADR-018; DW-007).

#### Scenario: Human sets named candidates
- **WHEN** a human runs `devweft leader set --project p1 A B`
- **THEN** the stored configuration for `p1` lists `A` then `B`, and a leadership event is recorded

#### Scenario: Non-human principal cannot change leadership
- **WHEN** an agent or remote principal posts to `/v1/projects/p1/leadership`
- **THEN** the request is refused and the stored configuration is unchanged

#### Scenario: Leader CLI without a controller
- **WHEN** `devweft leader show` runs while no controller is running
- **THEN** it reports the controller unreachable without opening the store

### Requirement: Leadership read carries lease times
The leadership read SHALL additionally return `acquiredAt` and `renewedAt` from the lease row (`null` when no lease exists) as additive fields: no existing field is renamed or removed, and the read scope, admission and error envelopes are unchanged. (DW-007, DW-010; ADR-017, ADR-018)

#### Scenario: Extended read is additive
- **WHEN** an admitted client reads leadership for a project with a lease
- **THEN** the response carries the existing fields plus `acquiredAt` and `renewedAt`, unchanged otherwise

### Requirement: Leadership history is bounded and newest-first
The leadership read SHALL return a `history` array derived only from stored `leadership.*` events (`leadership.acquired`, `leadership.transferred`, `leadership.vacant`), newest first, default 20 entries with an optional `?limit` hard-capped at 50. Each entry carries `{ at, event, holder, epoch, reason }` read defensively from the event payload; raw payloads and credentials never ride along. (DW-007, DW-010; ADR-017, ADR-018)

#### Scenario: History is bounded newest-first
- **WHEN** an admitted read-scope client calls `GET /v1/projects/:id/leadership` for a project with more than 20 stored leadership events
- **THEN** `history` carries the 20 newest events first, each `{ at, event, holder, epoch, reason }`; `?limit=500` returns at most 50, and an invalid limit falls back to 20

### Requirement: Task lifecycle commands
`POST /v1/tasks/:id/commands` (scope `local`) SHALL accept `cancel`, `hold`, `release-hold`, `pause`, `retry`, `request-changes`, `edit` and `delete`, returning the single error envelope: 200 with the updated (or follow-up) task, 409 naming the current state when the command does not apply, 403 for read-only/remote-viewer principals. (DW-022, DW-024; ADR-018; task-lifecycle-controls)

#### Scenario: Lifecycle command succeeds with an audit event
- **WHEN** a local principal holds a `ready` task
- **THEN** the response is 200 with the task `blocked`, and a `task-command` event records actor, command, from→to and reason

#### Scenario: Inapplicable command is refused 409
- **WHEN** a local principal pauses a `draft` task
- **THEN** the response is the 409 `illegal-transition` envelope naming the current state, and no status changes

### Requirement: Request-changes note is required and preserved
`request-changes` SHALL require a non-empty note (cleaned via `cleanNoteText`), move the task `awaiting-review → rejected`, and append `Reviewer requested: <note>` to the follow-up task's acceptance criteria. (DW-009, DW-024; ADR-018; task-lifecycle-controls)

#### Scenario: Missing note is refused
- **WHEN** `request-changes` is sent with an empty or absent note
- **THEN** the response is the 400 `bad-request` envelope and no task changes

#### Scenario: Note lands on the follow-up
- **WHEN** `request-changes` succeeds
- **THEN** the follow-up task's acceptance criteria end with `Reviewer requested: <note>` and the response names the follow-up id

### Requirement: Paginated list contract

Every list endpoint SHALL accept `?limit=` and `?offset=` with its existing filters and return `{ rows, total }` (`total` = filtered count before slicing), replacing its current named-key envelope — a breaking change landed atomically with every in-repo client (Web UI, TUI host adapters, CLI commands). Default limit is 25, maximum 100 (larger values clamp to 100); malformed values are refused in the error envelope. (UF-05; DW-003; ADR-018).

#### Scenario: Page slice and total agree
- **WHEN** a read client requests `GET /v1/tasks?project=p&limit=2&offset=2` for a project with 5 tasks
- **THEN** the response carries 2 rows and `total: 5`, and offset 4 returns 1 row with `total: 5`

#### Scenario: Offset past the end returns an empty page
- **WHEN** a client requests an offset at or beyond the filtered total
- **THEN** the endpoint returns an empty `rows` array with the true `total`, never an error and never the last page's rows

#### Scenario: Malformed paging is refused
- **WHEN** `limit` or `offset` is negative or non-numeric
- **THEN** the request is refused with the standard error envelope and no rows are returned

#### Scenario: Existing filters compose with paging
- **WHEN** a client combines an existing filter (task state, skill status) with `limit`/`offset`
- **THEN** `total` counts only filtered rows and pages slice the filtered set

#### Scenario: Limit above the maximum clamps
- **WHEN** a client requests `limit=500`
- **THEN** the endpoint serves at most 100 rows (clamped, no error) and `total` still reports the full filtered count

#### Scenario: No paging params returns the default page
- **WHEN** a client omits `limit` and `offset`
- **THEN** the endpoint returns the first 25 rows with the true `total`

### Requirement: Global search endpoint

The system SHALL expose `GET /v1/search?q=&project=&limit=` (read scope, admitted) returning grouped, project-scoped, case-insensitive results for tasks, specs/changes, files, agents and providers; the default limit is 20 and the maximum 50 per kind (larger values clamp); an absent seam answers 501 for that kind, never fabricated rows. (UF-09; DW-003, DW-013; ADR-018, ADR-025).

#### Scenario: One query returns every kind
- **WHEN** an admitted read client searches a term present in a task title and a provider name
- **THEN** the response groups both hits under `tasks` and `providers` with per-kind counts

#### Scenario: Search never crosses projects
- **WHEN** the same term exists in two projects' files
- **THEN** only the requested project's files are returned

#### Scenario: Empty query is refused, not a full dump
- **WHEN** `q` is empty or whitespace
- **THEN** the request is refused in the error envelope

#### Scenario: Markup in snippets stays data
- **WHEN** a file snippet contains HTML-like text
- **THEN** it is returned as a plain string value for inert rendering by every client

#### Scenario: Search limit defaults and clamps
- **WHEN** a client omits `limit`, or requests `limit=100`
- **THEN** each kind group carries at most 20 results by default and at most 50 when clamped, with no error

### Requirement: Provider and agent management routes

The loopback API SHALL expose `GET|POST /v1/providers`, `GET|PUT|DELETE /v1/providers/:id`, `POST /v1/providers/:id/enable|disable`, and the `agents` equivalents, listed under the same admission and error-envelope rules as existing `/v1/` routes. (UF-07, UF-08; DW-005, DW-006, DW-022; ADR-018)

#### Scenario: List returns records over the existing contract

- **WHEN** an admitted client reads `GET /v1/providers`
- **THEN** it receives `{ providers: [...] }` metadata records with no key material, under the loopback-only `/v1/` contract

#### Scenario: Unknown record is a not-found envelope

- **WHEN** a scoped client requests a provider id that does not exist
- **THEN** the API answers the standard `404 not-found` envelope and writes no audit event

### Requirement: Provider mutations require a human principal

Provider enable, create, update and delete SHALL require a human principal at the local CLI/TUI/UI; provider disable requires only `local` scope. Agent create and update SHALL require a human principal (they register an executable); agent enable/disable/delete require `local` scope. Remote or agent principals SHALL be refused before any write. (UF-07, UF-08; DW-022; ADR-018, ADR-041)

#### Scenario: Non-human principal cannot enable a provider

- **WHEN** an agent principal posts to `/v1/providers/:id/enable`
- **THEN** admission answers `403 insufficient-scope` and the provider stays disabled

#### Scenario: Local scope may disable a provider

- **WHEN** a local-scope principal (non-human) posts to `/v1/providers/:id/disable`
- **THEN** the provider is disabled, one audit event is appended, and the next scheduling pass withholds its candidates

#### Scenario: Bad Origin is refused before any mutation

- **WHEN** a request to a mutation route carries a foreign `Origin` header
- **THEN** admission refuses it before the human-principal check and no record changes

### Requirement: Change metadata is served from the project tree
The API SHALL expose the project's OpenSpec changes (active and archived) as metadata read from `<root>/openspec/changes/` — name, `tasks.md` checkbox counts and the archived flag — behind the existing admission, and SHALL require a validated `changeName` (with optional `specItemId`) on manual task creation; the versioned contract and its bounds stay unchanged. (DW-003, DW-024, DW-004; ADR-018)

#### Scenario: Change list reads metadata from the project tree
- **WHEN** an admitted client requests the change list
- **THEN** each active and archived change is returned with its name, ticked/total counts from `tasks.md` and its archived flag, and no path outside the project root is read

#### Scenario: Link accepted on manual create
- **WHEN** an admitted manual task-create request carries a validated `changeName` (and optionally `specItemId`)
- **THEN** the created task records the link and the change's `tasks.md` gains (or creates) the line, or the request is refused with the shared error envelope

#### Scenario: Create without changeName is refused
- **WHEN** an admitted manual task-create request omits `changeName`
- **THEN** the request is refused with the shared error envelope and no task row or file is written

### Requirement: Spec sync endpoint is explicit
Specification↔task synchronisation SHALL be triggered only by an explicit request (the sync endpoint or `devweft spec sync`), SHALL report per-change checkbox counts, and SHALL NOT start a file watcher by default; the endpoint sits behind the same admission as every other route. (DW-003, DW-004; ADR-018)

#### Scenario: Sync rewrites checkboxes and reports counts
- **WHEN** an admitted client requests a sync for a change
- **THEN** the response carries that change's ticked/total counts after reconciliation, and no watcher is started

#### Scenario: Unadmitted sync is refused
- **WHEN** a request without valid admission asks for a sync
- **THEN** it is refused with the shared error envelope and no file is read or written

### Requirement: Project files endpoints are local-scope and confined
The API SHALL expose `GET /v1/projects/:id/files`, `GET /v1/projects/:id/files/preview?path=` and `POST /v1/projects/:id/files/open` behind `admit()` at LOCAL scope through the shared error envelope, honouring the `project-files` capability bounds: `git ls-files` membership, keyset pagination, root containment, text-only capped redacted preview, and no mutation of any file or project row beyond the audited editor spawn. (UF-12; DW-003, DW-004, DW-023; ADR-017, ADR-018)

#### Scenario: Files read is local-scope
- **WHEN** an admitted local principal lists files and previews a text file
- **THEN** both answer 200 with the envelope shapes, and the project work tree is byte-identical afterwards

#### Scenario: Remote principal never receives file content
- **WHEN** a remote principal (read scope, local stripped by admission) calls either files GET
- **THEN** the request is refused with 403 before any listing or read, and no path or content is returned

#### Scenario: Open is local-scope too
- **WHEN** a read-only or remote principal posts to `/files/open`
- **THEN** the request is refused with 403 and no process is spawned

### Requirement: Bootstrap token TTL is 1 hour
`mintBootstrapToken()` SHALL record `bootstrapCreatedAt = now()` and the bootstrap route SHALL treat a token older than `BOOTSTRAP_TTL_MS = 60 * 60_000` (1 hour) as stale, serving the expiry guidance page instead of the UI. A single-use token that is not stale still answers the UI; a consumed or unknown token answers the expiry page. (DW-003; ADR-018; gap-analysis-uncommitted)

#### Scenario: Stale bootstrap token serves expiry page
- **WHEN** a bootstrap token was minted more than `BOOTSTRAP_TTL_MS` ago and is presented to the bootstrap route
- **THEN** the response is the expiry guidance page (401, HTML, no script, no token) telling the user to run `devweft ui` again

#### Scenario: Fresh bootstrap token still answers the UI
- **WHEN** a bootstrap token was minted less than `BOOTSTRAP_TTL_MS` ago and matches `unusedBootstrap`
- **THEN** the response is the DevWeft UI as before

### Requirement: Bearer token creation is race-safe
When the bearer token file is absent, `requireBearerToken` SHALL create it with mode `0600` using an exclusive create (`wx`); if another process wins that create (`EEXIST`), the loser SHALL keep the winner's file, read the winner's token with bounded retries, and return that same token. It SHALL never unlink or regenerate an existing token file, and an existing empty file SHALL still be refused. (DW-003, DW-022; ADR-018; release-readiness-fixes)

#### Scenario: Concurrent creators share one token and keep the file
- **WHEN** several processes call `requireBearerToken` on the same absent token path at the same time
- **THEN** every caller returns the same non-empty token, the file still exists with mode `0600`, and a later client authenticates with it

#### Scenario: Existing empty token file is still refused
- **WHEN** the token file exists but contains only whitespace
- **THEN** `requireBearerToken` throws and does not regenerate or delete it

### Requirement: The architect plan accepts a task weight

`GET /v1/architecture` SHALL accept an optional `weight` query parameter naming one of `trivial`, `small`, `standard`, `heavy`, `critical`. An unknown value SHALL be refused with 400. When omitted, the plan is built for `standard`. (ADR-017, ADR-018)

#### Scenario: A valid weight builds that plan

- **WHEN** a read-scope client requests `GET /v1/architecture?weight=heavy`
- **THEN** the response carries `weight: "heavy"` and the plan's step for the heavy weight

#### Scenario: An unknown weight is refused

- **WHEN** a read-scope client requests `GET /v1/architecture?weight=foo`
- **THEN** the route answers 400 and no plan is returned

### Requirement: Persistent multi-turn requirements chat via dual adapter (DW-003, DW-005, DW-011, DW-023; ADR-015, ADR-018, ADR-021)
The controller SHALL store ideation chat sessions and messages durably and route turns through either a configured HTTP endpoint (OpenAI/Anthropic-compatible) or an installed native agent CLI, refusing ineligible paid routes under `free-only` policy.

#### Scenario: Conversation persists and routes via fake HTTP adapter
- **WHEN** a user creates an ideation session and sends a message against an eligible loopback endpoint
- **THEN** both user and assistant messages persist in the store and survive reopening

#### Scenario: Unknown-price route is refused under free-only policy
- **WHEN** a session targets an unreviewed paid model while `free-only` policy is active
- **THEN** the controller returns a clear policy refusal and makes zero upstream calls

### Requirement: Ideation session exports a safe project BRS/PRD document (DW-015, DW-022; ADR-017)
Users SHALL export a chat session to `docs/requirements/<slug>.md` inside the registered project root, refusing path escapes and preserving existing files unless overwritten explicitly.

#### Scenario: Path traversal slug is rejected
- **WHEN** a caller supplies `../../outside` as the export slug
- **THEN** the controller refuses the export with `400` and writes nothing

### Requirement: Drafted OpenSpec change is validated strictly before syncing tasks (DW-022; ADR-036)
The pipeline SHALL scaffold an OpenSpec change under `openspec/changes/<slug>/`, run deterministic strict validation, and sync approved tasks only through the existing `specSync` contract. When a validated sync creates or links controller tasks and `specSync` reports no checkbox change, the response SHALL report `sync.status` as `linked` with the created and updated counts.

#### Scenario: Invalid generated change surfaces validation errors
- **WHEN** a drafted OpenSpec change fails `openspec validate --strict`
- **THEN** the response reports the validation issues and creates zero controller tasks

#### Scenario: Validated task sync links controller tasks and updates both sides
- **WHEN** a validated change is synced and its `tasks.md` has dotted-decimal items without controller tasks
- **THEN** the controller creates or links one controller task per item and updates linked task titles from `tasks.md`
- **AND** a freshly linked change with matching checkboxes reports `sync.status` as `linked` rather than `noop`
- **AND** controller task status changes commit the matching checkbox update in `tasks.md` through specSync

### Requirement: Ideation chat rename
The controller SHALL expose `POST /v1/ideation/sessions/:id/title` at local scope with body `{ title }`. The title SHALL be trimmed and SHALL be 1–120 characters, otherwise the response SHALL be `400 bad-request`. A valid title SHALL replace the session title and keep its route and messages. An unknown session SHALL answer 404. (DW-021; ADR-019)

#### Scenario: Rename a chat
- **WHEN** a client posts `{ "title": "  Habit tracker ideas  " }` for an existing session
- **THEN** the response is 200 and the session title is `Habit tracker ideas` with its route unchanged

#### Scenario: Empty or long title refused
- **WHEN** a client posts a blank title or one longer than 120 characters
- **THEN** the response is 400 and the title is unchanged

### Requirement: Ideation chat delete
The controller SHALL expose `DELETE /v1/ideation/sessions/:id` at local scope. It SHALL delete the session and all its messages in one transaction and SHALL NOT delete or change any file in the project (saved BRS, drafted OpenSpec change). An unknown session SHALL answer 404. (DW-021)

#### Scenario: Delete a chat
- **WHEN** a client deletes an existing session
- **THEN** the response is 200, the session and its messages are gone, other sessions keep their messages and project files remain

#### Scenario: Delete an unknown chat
- **WHEN** a client deletes a session id that does not exist
- **THEN** the response is 404

### Requirement: Ideation retry without a duplicate turn
`POST /v1/ideation/sessions/:id/messages` SHALL NOT store the user turn again when the session's last stored message is a user turn with the same content (a retry after a provider error). It SHALL then request the reply for the existing turn. (DW-021)

#### Scenario: Retry after a provider error
- **WHEN** a message fails at the provider and the client sends the same content again
- **THEN** the transcript holds that user turn once, followed by the assistant reply

### Requirement: Idle plain shells stop by themselves
The live-session watcher SHALL stop a plain `shell` session only when its pane's foreground command is the shell itself and there has been no screen change, no input and no active screen stream for the idle period (default 60 minutes). It SHALL record a `session-idle-stopped` event. Agent CLI sessions and shells running a command SHALL never be stopped this way.

#### Scenario: Forgotten shell stops
- **WHEN** a shell session sits at its prompt with no output, input or viewer for 60 minutes
- **THEN** the session is killed and a `session-idle-stopped` event is recorded

#### Scenario: Busy shell and agent are kept
- **WHEN** a shell is running a command, or the session is an agent CLI, for longer than the idle period
- **THEN** the session keeps running

#### Scenario: Watched shell is kept
- **WHEN** someone is streaming the shell's screen in the web app
- **THEN** the shell is not stopped

### Requirement: Ideation chat route switch
The controller SHALL expose `POST /v1/ideation/sessions/:id/route` at local scope. It SHALL replace a session's adapter, model, base URL, command, cost class and policy, keeping its title, project and messages. The body SHALL be parsed exactly as for session create. The free-only policy SHALL refuse paid or unknown-price routes with `403 policy-refused` before anything is stored or any provider is called. An unknown session SHALL answer 404. (DW-011; ADR-019)

#### Scenario: Switch to a free route
- **WHEN** a client posts a free native-cli route for an existing session
- **THEN** the response is 200 with the updated session and its unchanged messages

#### Scenario: Paid route refused under free-only
- **WHEN** a client posts a `paid` route with policy `free-only`
- **THEN** the response is 403 `policy-refused`, the session keeps its previous route and no provider call is made

### Requirement: Streamed ideation reply
`POST /v1/ideation/sessions/:id/messages?stream=1` SHALL answer `text/event-stream` with `delta` events carrying reply text in arrival order, then one `done` event carrying the stored assistant message, or an `error` event with `code` and `message`. Failures before any reply text SHALL answer the plain route's JSON status. The plain route without `stream=1` SHALL be unchanged.

#### Scenario: OpenAI-compatible stream
- **WHEN** the http-openai provider answers an SSE body of content deltas ending in `data: [DONE]`
- **THEN** the client receives each delta in order and a `done` event whose message content equals their concatenation, and that message is the stored assistant turn

#### Scenario: Provider ignores streaming
- **WHEN** the provider answers plain JSON, or the adapter is native-cli or http-anthropic
- **THEN** the whole reply arrives as one `delta` followed by `done`

### Requirement: Streamed reply storage and policy
The streamed route SHALL apply the same free-only policy gate, user-turn de-duplication and redaction as the plain route. It SHALL store the assistant turn once, with the full concatenated text, only on success, and SHALL abort the provider request when the client disconnects.

#### Scenario: Policy refusal
- **WHEN** the session's route is refused by the free-only policy
- **THEN** the route answers 403 `policy-refused` JSON and no provider call is made

#### Scenario: Provider error
- **WHEN** the provider fails before any text, or after some deltas
- **THEN** the client receives the JSON error status, or an `error` event, and no assistant turn is stored

#### Scenario: Client disconnect
- **WHEN** the client closes the connection mid-reply
- **THEN** the provider request is aborted and no assistant turn is stored

### Requirement: Native CLI chat replies stream
When a chat reply is requested with streaming and the session uses a native CLI, the controller SHALL forward reply text as the CLI produces it: Claude Code through its stream-json partial messages, OpenCode through its JSON text parts, and any other CLI as raw output chunks. An explicit output-format flag in the configured command SHALL be kept, the stored reply SHALL be the CLI's full reply, and the non-streaming path SHALL be unchanged.

#### Scenario: Claude Code reply streams
- **WHEN** a streaming chat message is sent on a `claude -p` session
- **THEN** the CLI runs with stream-json partial messages and each text delta reaches the page in order

#### Scenario: Unknown CLI streams raw output
- **WHEN** a streaming chat message is sent on a CLI without a known stream format
- **THEN** stdout chunks reach the page as they are printed and the stored reply is the trimmed output

#### Scenario: Plain path unchanged
- **WHEN** a chat message is sent without streaming
- **THEN** the CLI runs with its configured arguments only and the reply arrives whole

### Requirement: Drafted OpenSpec content comes from the conversation
Draft OpenSpec SHALL ask the chat's own route for a structured draft and render its requirements, scenarios and tasks into the change files, bounded in size and count, before strict validation. (DW-022; ADR-036; ADR-021)

#### Scenario: Model draft becomes the change
- **WHEN** the route returns a well-formed draft with two requirements and three tasks
- **THEN** the spec holds those two requirements with their scenarios, `tasks.md` holds those three tasks, and the result reports `drafted: "model"`

#### Scenario: Synced tasks carry objective and acceptance criteria
- **WHEN** a model draft is validated and synced
- **THEN** each created controller task has the drafted objective and acceptance criteria and is not held as a draft for missing detail

#### Scenario: Oversized or hostile output is bounded
- **WHEN** the draft has more than the allowed requirements or tasks, over-long text, or markup and path-like text
- **THEN** extra items are dropped, text is truncated and rendered as plain Markdown text, and no file outside the change directory is written

### Requirement: Template fallback is explicit
When the model call fails, is refused by the spend policy, or its output does not parse or validate, Draft OpenSpec SHALL use the template draft and report `drafted: "template"` with the reason. (DW-022; DW-021; ADR-021)

#### Scenario: Unparseable reply falls back
- **WHEN** the route replies with text that is not the requested JSON
- **THEN** the template change is drafted and the result reports `drafted: "template"` with a parse reason

#### Scenario: Policy refusal makes no call and falls back
- **WHEN** the chat route is paid or unknown-price under free-only
- **THEN** no request is sent and the template is drafted with the policy reason

### Requirement: Dashboard overview can be scoped to one project
`GET /v1/dashboard` SHALL accept an optional `projectId` and, when given, compute the overview KPIs from that project's tasks, reviews and events only, echoing it in `overview.projectId`; without it the overview stays workspace-wide. (DW-003, DW-024; ADR-019)

#### Scenario: Empty project shows no other project's numbers
- **WHEN** project A has a passed review and project B has none, and the client reads `/v1/dashboard?projectId=B`
- **THEN** `overview.firstPassRate` and `overview.reviewQueue` are null and `overview.projectId` is `B`

#### Scenario: No project keeps the workspace view
- **WHEN** the client reads `/v1/dashboard` without `projectId`
- **THEN** the overview covers every project and `overview.projectId` is null

#### Scenario: Unknown project is refused
- **WHEN** the client reads `/v1/dashboard?projectId=missing`
- **THEN** the response is 404 `not-found`

### Requirement: Config writes over the API are allowlisted
`PUT /v1/config/:key` SHALL require a local human principal and SHALL write only `allowedRunners`; other schema keys answer 403 and unknown keys 400. A change to `config.json` reloads the running controller; an invalid file is recorded as `config-rejected` and the old view stays. (DW-022; ADR-018, ADR-021)

#### Scenario: Spend policy refused
- **WHEN** a client puts `spendPolicy`
- **THEN** the response is 403 and nothing is written

### Requirement: Fresh event streams replay a bounded tail
An events stream opened without `Last-Event-ID` or `since` SHALL replay only the newest events (default 200, `tail` up to 10000); a resume SHALL replay everything after the given id. (DW-024; ADR-018)

#### Scenario: Fresh connection
- **WHEN** more than 200 events exist and a client connects without a resume id
- **THEN** it receives the newest 200 and then `replay-complete`

### Requirement: Router management routes

The API SHALL serve the `/v1/router/*` management routes (sources, one source, order, test, explain, usage, endpoint, endpoint token, token rotation) behind the existing admission gate. Changes SHALL need local scope; key attachment, consent, token reveal and token rotation SHALL also need a human principal. (DW-024; ADR-018, ADR-045)

#### Scenario: Read-only session lists sources

- **WHEN** a read-scoped session calls `GET /v1/router/sources`
- **THEN** it receives every source with status, consent need, limits and usage, and no key value or key id

#### Scenario: Endpoint info never leaks the token to read scope

- **WHEN** a read-scoped session calls `GET /v1/router/endpoint`
- **THEN** it receives the base URL, port, running state and a masked token but not the router token; only a local-scope human session receives the token, from `GET /v1/router/endpoint/token`

#### Scenario: Remote session cannot attach a key or accept terms

- **WHEN** a remote or read-only session sends `PUT /v1/router/sources/{id}` with a key id, an account id or consent
- **THEN** the change is refused and nothing is stored

#### Scenario: Endpoint reports why the router is off

- **WHEN** the router is turned off or its port is busy
- **THEN** `GET /v1/router/endpoint` reports `running: false` with a readable reason, and the controller keeps serving

### Requirement: Session routes

The API SHALL serve `/v1/sessions` (GET read, POST local) and `/v1/sessions/:id` (GET read). It SHALL serve `/screen`, `/stream` (SSE), `/input`, `/resize`, `/kill`, `/revive` and `/merge`, all with the local scope. Errors SHALL use the standard envelope. Session ids SHALL match `^dw-[a-f0-9]{8,16}$`. (ADR-044, ADR-018; PRD DW-003, DW-024)

#### Scenario: No token

- **WHEN** `GET /v1/sessions` has no bearer token
- **THEN** the response is `401`

#### Scenario: Unknown session

- **WHEN** `GET /v1/sessions/dw-nothere1` is requested
- **THEN** the response is `404 not-found`

#### Scenario: No session host

- **WHEN** serve is started without the sessions seam
- **THEN** every session route answers `501 not-implemented`

### Requirement: Screen stream

`GET /v1/sessions/:id/stream` SHALL send `event: frame` with `{screen, status}` when the screen or status changes, polling about every 250 ms. Polling SHALL stop when the last subscriber disconnects. Session lifecycle events SHALL also appear on `/v1/events`. (ADR-044, ADR-018; PRD DW-024)

#### Scenario: Output arrives as a frame

- **WHEN** a subscriber is connected and the shell prints `dw-42`
- **THEN** a `frame` event containing `dw-42` arrives

#### Scenario: No subscriber, no polling

- **WHEN** the last subscriber disconnects
- **THEN** no further screen captures run for that session

### Requirement: Installed CLIs and task transcripts

`GET /v1/agents/clis` SHALL list each supported CLI with installed flag, absolute path, version, models, model source, efforts and paid flag, without sending a prompt. `GET /v1/tasks/:id/transcript` SHALL return a bounded, redacted tail of an attempt's worker output and normalised turns `{role, text, tool, args, result}`. Unknown lines SHALL stay raw. (ADR-044, ADR-021; PRD DW-024)

#### Scenario: Transcript of the latest attempt

- **WHEN** attempts 1 and 2 exist and no attempt is named
- **THEN** attempt 2 is returned, OpenCode `text` and `tool_use` events become assistant and tool turns, and a plain stderr line becomes an error turn

#### Scenario: Unknown task

- **WHEN** the task does not exist
- **THEN** the response is `404 not-found`

### Requirement: Auto-integrate setting routes
The API SHALL expose `GET /v1/projects/:id/auto-integrate` (`read`), `POST /v1/projects/:id/auto-integrate/enable` (`operate`, passkey for remote principals) and `POST /v1/projects/:id/auto-integrate/disable` (`operate`). Each SHALL answer `{ "enabled": boolean }`. (DW-014; ADR-018, ADR-046)

#### Scenario: Enable and read
- **WHEN** a local client calls `enable` and then `GET`
- **THEN** both answer 200 with `{ "enabled": true }`

#### Scenario: Repeating a call
- **WHEN** `disable` is called for a project where the setting is already off
- **THEN** the API answers 200 with `{ "enabled": false }` and records no event

#### Scenario: Unknown project
- **WHEN** any of the routes names a project that is not registered
- **THEN** the API answers 404

### Requirement: Project creation accepts auto-integrate
`POST /v1/projects` SHALL accept an optional boolean `autoIntegrate`, default `false`, and SHALL validate it before creating any folder or project. (DW-014; ADR-018)

#### Scenario: Created with it on
- **WHEN** a local client registers a project with `autoIntegrate: true`
- **THEN** the project is created with auto-integrate on and an `auto-integrate-changed` event is recorded

#### Scenario: Invalid value creates nothing
- **WHEN** a request has `create: true` and a non-boolean `autoIntegrate`
- **THEN** the API answers 400 and neither a folder nor a project is created

### Requirement: Review response reports the automatic integration
When a review command triggers an automatic integration, the API SHALL answer 200 with the task's final state and an `autoIntegration` object: `status: integrated` with `mergeSha`, or `status: refused` with `message`. Without an attempt the response SHALL be unchanged. (DW-024; ADR-018)

#### Scenario: Integrated
- **WHEN** the automatic attempt succeeds
- **THEN** the response is 200, the task status is `integrated` and `autoIntegration` holds the merge SHA

#### Scenario: Refused
- **WHEN** the automatic attempt conflicts
- **THEN** the response is 200, the task status is `reviewed` and `autoIntegration` holds `refused` and the conflict message

#### Scenario: Setting off
- **WHEN** a pass is recorded with auto-integrate off
- **THEN** the response has no `autoIntegration` field

### Requirement: Pinned review diff
`GET /v1/tasks/:id/diff?pinned=1` SHALL return the Git diff of the task branch tip with `source: git` and `headSha`, ignoring checkpoint text. The `review` command SHALL accept that `headSha`. Without the parameter the route SHALL be unchanged. (DW-022, DW-024; ADR-018)

#### Scenario: Checkpoint text is ignored
- **WHEN** a worker stored diff text in a checkpoint and a client asks for the pinned diff
- **THEN** the response holds the Git diff and the tip SHA

#### Scenario: No branch diff
- **WHEN** the pinned diff is requested and no Git diff is available
- **THEN** the response has an empty diff, `source: none` and no `headSha`

#### Scenario: Malformed SHA
- **WHEN** a review command sends a `headSha` that is not a full commit SHA
- **THEN** the API answers 400

### Requirement: Pinned one-click merge
`GET /v1/projects/:id/merge-preview` (`read`) SHALL return the `ai/integration` SHA and the integrated tasks it would bring in. `POST /v1/projects/:id/merge-integration` SHALL accept `expectedSha` and refuse with 409 `integration-moved` when `ai/integration` differs. (DW-014, DW-022; ADR-018, ADR-028)

#### Scenario: Unchanged branch
- **WHEN** `expectedSha` equals the current `ai/integration` tip
- **THEN** the merge runs as before

#### Scenario: Branch moved
- **WHEN** another task was integrated after the preview
- **THEN** the merge is refused with 409 and the target branch is unchanged

#### Scenario: Nothing integrated
- **WHEN** the preview is requested and `ai/integration` does not exist
- **THEN** the response has a null SHA and no tasks

### Requirement: Undo route
`POST /v1/tasks/:id/undo-integration` (`operate`) SHALL take a `reason` of 1 to 1000 characters and answer with the task and `revertSha`. (DW-010; ADR-018)

#### Scenario: Undo accepted
- **WHEN** an authorised client undoes an integrated task with a reason
- **THEN** the API answers 200 with the `rejected` task and the revert SHA

#### Scenario: Missing reason
- **WHEN** the reason is empty
- **THEN** the API answers 400 and nothing changes
