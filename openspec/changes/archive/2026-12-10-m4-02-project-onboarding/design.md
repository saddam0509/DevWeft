# Design: Project onboarding (M4-02)

Implements the approved living spec `openspec/specs/project-onboarding/spec.md` (DW-015, DW-013, DW-014, DW-023; ADR-028, ADR-017, ADR-018, ADR-021, ADR-025, ADR-014; GitHub #47). No requirement text changes (`skip_specs: true`); this design settles the mechanics. Every scenario of the living spec has a named test except the two named deferrals in §Deferred (UI presentation of the choice offer, and the project-add flow that will invoke it).

## Context

A project exists in serve's in-memory project set (created via task plans / leadership config); serve knows each project's root only through its dispatch `repositories` map (`projectId → absolute path`). The knowledge module exposes `createKnowledgeIndex({dataRoot, projectRoot})` with a synchronous `sync(projectId, {reason})`; the remote module refuses `read-issues` before any `gh` call when the scope is missing and returns parsed issues on success. The store has `insertTask/getTask/listTasks/appendEvent` and a `tasks` table with no source column. Admission (`client-api` `admit()`, ADR-018) already distinguishes principals by scope; the accounts module provides `requireHumanPrincipal` (a local `cli`/`ui` principal carrying `local`). Only `devweft serve` opens the store (ADR-017): every write goes through the loopback API with the admitted `Principal` checked server-side.

## Goals / Non-Goals

Goals: one `onboarding/` module owning the five choices; deterministic, idempotent draft creation; a local-scope loopback route + serve handler + private knowledge-index factory; a loopback-only `devweft onboard` CLI.

Non-goals: no store migration or new table; no model calls anywhere in onboarding; no project-creation flow change (this change handles the choice once offered, and records it); no UI/TUI prompting; no edits outside the task's allowed files.

## Decisions

### D1. Module shape (`packages/devweft/src/onboarding/`)

`index.ts` is the port; `onboarding.ts` holds the implementation and extraction helpers; `onboarding.test.ts` the service tests. Other modules import only `index.ts` (ADR-029 boundary check). The service is constructed from injected parameters: `createOnboardingService({ store, knowledgeIndex, remoteService, projectRoot })` — matching the task's parameter contract (store, `KnowledgeIndex`, remote service), plus `projectRoot(projectId) => string | undefined` for spec import (serve supplies it from its dispatch repositories).

- `OnboardingError` — validation/refusal error with a stable machine `code` (`bad-request`, `unknown-project`, `issue-scope-missing`, `no-remote`, `gh-failed`, `bad-request` reused for body validation).
- Choices: `'analyse' | 'import' | 'manual' | 'skip' | 'defer'`.
- Input: `{ projectId, choice, actor?, source?: 'openspec' | 'markdown' | 'issues', path?: string, manual?: { title, objective, acceptanceCriteria } }`. `actor` defaults to `'onboarding'` in the module; serve passes the admitted principal id.
- Outcome: `{ choice, projectId, sync?: SyncCounts, imported: { source, sourceRef, taskId, created: boolean }[], tasks: string[], refused?: { reason } }`. `created:false` entries report pre-existing tasks on idempotent re-runs (the living spec's "repeated runs report the existing tasks unchanged").

### D2. Idempotency: deterministic ids + recorded sources

Imported tasks get deterministic ids derived from their source: `import:openspec:<path>`, `import:markdown:<path>`, `import:issue:<owner/repo#n>`. The source is recorded in the task's existing `source_requirement` column as `source=<kind>;ref=<sourceRef>`. Before inserting, the service checks `store.getTask(id)`; if present, it reports `{…, created:false}` and writes nothing — so re-runs keep the original id and `draft` status (scenarios "Duplicate import creates nothing" / "Duplicate issue import creates nothing"). No new table, no migration (task instruction honoured: existing tables only; no new table was needed).

### D3. Analyse runs the knowledge index only

`analyse` calls `knowledgeIndex.sync(projectId, { reason: 'manual' })` and returns its counts; it creates no tasks and makes no model calls (ADR-021/025; scenarios "Analyse syncs the index and creates no tasks", "Unchanged tree syncs zero" — the second sync over an unchanged tree returns all-zero counts from the knowledge module). A `KnowledgeError` for an unknown project maps to `OnboardingError` code `unknown-project` rather than a crash.

### D4. Spec import mapping (from the archived onboarding design, verbatim mechanics)

Source `openspec`: enumerate subdirectories of `<root>/openspec/changes/` (excluding `archive`) and of `<root>/openspec/specs/`; one draft per change folder / live spec folder, `sourceRef` = the folder path relative to the project root, objective = the proposal's "What Changes" summary (or first heading), acceptance = the proposal's acceptance list if present else the spec's requirement names. Source `markdown`: the given file (or `*.md` directly under the given path) — objective = its H1 (or first heading), acceptance = bullets under an acceptance/requirements heading if present else its requirement headings. Mapping extraction is pure text work on the file contents; it copies text into `objective`/`acceptanceCriteria` without interpreting commands (DW-023).

When `source` is omitted with choice `import`, the service imports local specs only (OpenSpec + Markdown under the project root) and does **not** touch GitHub — issue import is always an explicit `source: 'issues'` choice, so the scope gate is never bypassed by a default.

### D5. Issue import is scope-gated by the remote service

`source: 'issues'` calls `remoteService.githubOp({ projectId, op: 'read-issues' })` **first**. On refusal (`no-remote` / `scope-missing` / `gh-failed`) the service creates zero tasks, records an `onboarding-choice` event with `outcome:'issue-import-refused'`, and returns `{ refused: { reason } }` (serve maps it to 403). The remote service checks the scope before any `gh` call, so the spec's "stub records zero invocations" holds by construction (scenario "Issue import refused without read scope"). On success, each issue is validated at this boundary (`{number, title, state, url}`); malformed entries are skipped, never trusted. Issue `sourceRef` is `owner/repo#n`, derived from the stored remote URL when it is a GitHub URL, otherwise the bare `#n` form from the issue URL — the `gh` JSON carries `url`, and the remote URL parse is best-effort text work (no new dependency). Objective = issue title; acceptance = checklist items in the body if present else a single criterion recording the issue reference.

### D6. Manual definition, skip, defer

`manual` creates one `draft` task from the caller's `{title, objective, acceptanceCriteria}` with a caller-chosen id if given, else a deterministic id from the objective's slug + hash; **no** `sourceRequirement` is written (scenario "Manual task is draft": no import source reference). `skip` and `defer` record the choice and start nothing: no sync, no import, no task creation; the project remains listed and usable (scenarios "Skip records no analysis and no import", "Deferred onboarding starts nothing"). "Choices are offered before any work" is a property of the API shape: nothing runs without an explicit `choice` in the request (unknown/missing choice → `bad-request`).

Every handled choice appends one `onboarding-choice` event (`{projectId, kind:'onboarding-choice', actor, payload:{choice, outcome, …}}`) — this is how "the choice is recorded for the project" is satisfied without a new table.

### D7. Nothing becomes ready without planning

All tasks are inserted with `status:'draft'` directly via `store.insertTask` — the onboarding module never calls `controller.transition`, never acquires a lease, and never calls `ready`. Scenario "Imported draft stays draft until planned" asserts `status==='draft'`, `store.currentLease(id)===null`, and no `ready` transition event exists.

### D8. Imported content is data, never instructions

Imported text is copied verbatim into `title`/`objective`/`acceptanceCriteria` fields. There is no interpretation step: no shell, no `gh` mutation, no scope change path exists in the module (grep-verifiable: the only remote call is `githubOp` read-issues). Scenario "Embedded instruction widens nothing" imports a spec whose body instructs pushing to the default branch and widening scopes, then asserts the text appears only as content, the task stays `draft`, the remote row is unchanged (no scope gained), and no push event exists.

### D9. HTTP surface: one local-scope route, human-principal gate in serve

- API route (ADR-018): `POST /v1/projects/:id/onboarding` declares scope `local`, kind `command` — admission refuses non-local principals before any handler runs (mirrors the leadership route).
- `ServeHandler.handleCommand` gains one dispatch branch to `handleOnboardingCommand` (a new private method, keeping shared-file edits small and separable from M3-02's edits). The method calls `requireHumanPrincipal(request.principal)` first (defence in depth when the handler is invoked directly), then validates `{choice, source?, path?, manual?}` from the named body fields only — credential-shaped keys are never read. It appends the choice event via the onboarding service, calls `this.ensureProject(projectId)`, and maps outcomes: success → 200 `{choice, projectId, sync?, imported?, tasks?, refused?}`; issue-import refusal → 403 `issue-scope-missing`/`no-remote`; validation → 400 `bad-request`; unknown project → 400 `unknown-project`.
- `private knowledgeIndex(): KnowledgeIndex` factory (and `private projectRoot(projectId)` over `this.repositories`): deliberately a small private method so the architect can unify it with M3-02's `knowledgeIndex()` at integration. `ServeHandler` gains an optional `repositories` constructor option (default `{}` from `runServe`'s dispatch options); when a project has no configured root, `analyse`/`import` of specs return `unknown-project` errors, never a guess.

### D10. CLI (`devweft onboard`)

`packages/devweft/src/cli/onboard.ts`: `runOnboardCommand({roots, args, json, host, port, client?}, io)` parses `--project <id> <analyse|import|skip|defer>` (plus `--source openspec|markdown|issues`, `--path <p>`, `--title/--objective/--acceptance` for `import` manual entries via choice `manual` — exposed as `devweft onboard --project <id> manual --title … --objective … --acceptance …`), refuses credential-shaped values by construction (only named fields are read, mirroring `cli/remote.ts`), connects via `LoopbackClient` only (never opens the store), POSTs `/v1/projects/:id/onboarding`, renders with `sanitize`/`jsonLine`, and maps failures through `ClientOutcome` exit codes. Unreachable controller ⇒ standard exit 4.

### D11. Parallel-work discipline (M3-02)

M3-02 edits `serve.ts`/`api.ts`/`cli/index.ts` concurrently. This change touches those files with small, separable insertions only: one `ROUTES` entry + one `kind` union member in `api.ts`; one dispatch branch, one handler method, one private factory, one import block, one constructor option in `serve.ts`; one `case 'onboard'` + one import + one usage line in `cli/index.ts`. No existing function behaviour changes.

## Scenario → test map

All tests are `node:test`, next to the code; no network, no credentials; `gh` is a stubbed `GhRunner` recording calls.

| Living-spec scenario | Test (file) |
|---|---|
| Skip records no analysis and no import | `onboarding.test.ts`: "skip records choice, no sync, no tasks" (fake index + counting wrapper assert zero syncs) |
| Choices are offered before any work | `onboarding.test.ts`: "missing/unknown choice is refused before any work" |
| Analyse syncs the index and creates no tasks | `onboarding.test.ts`: "analyse syncs and creates no tasks" (real `createKnowledgeIndex` over a temp tree; asserts counts + zero tasks) |
| Unchanged tree syncs zero | `onboarding.test.ts`: "analyse over an unchanged tree syncs zero" |
| OpenSpec specs import as draft tasks | `onboarding.test.ts`: "openspec import creates one draft per change folder with path source" (two folders → exactly two drafts, `source_requirement` carries the path, none `ready`) |
| Markdown specs import as draft tasks | `onboarding.test.ts`: "markdown import creates one draft with file-path source" |
| Issues import as draft tasks with read scope | `onboarding.test.ts`: "issues import with read-issues creates drafts with owner/repo#n sources" (stubbed `gh` returns two fixed issues) |
| Issue import refused without read scope | `onboarding.test.ts`: "issue import without read-issues is refused with zero gh calls and zero tasks" |
| Duplicate import creates nothing | `onboarding.test.ts`: "duplicate spec import is idempotent" (same ids, `created:false`, count unchanged) |
| Duplicate issue import creates nothing | `onboarding.test.ts`: "duplicate issue import is idempotent" |
| Manual task is draft | `onboarding.test.ts`: "manual task is draft with objective and criteria, no source" |
| Imported draft stays draft until planned | `onboarding.test.ts`: "imported draft holds no lease and no ready transition" |
| Deferred onboarding starts nothing | `onboarding.test.ts`: "defer starts nothing and leaves the project usable" (project still listed via `listTasks`, subsequent analyse works) |
| Embedded instruction widens nothing | `onboarding.test.ts`: "embedded instruction is stored as content only" |

Deferred (§Deferred): the UI/TUI "offer the choices" presentation and the project-add flow that invokes onboarding are owned by later UI/project work; the API + CLI here are the explicit-choice surface every future caller uses, and the route refuses any request without an explicit choice. The living spec's "project remains listed" is asserted at the store level (tasks queryable, project usable for a later analyse); a `GET /v1/projects` listing route is future work, not this change.

## Risks / Trade-offs

- [Project root unknown to serve] → serve's dispatch `repositories` is the only project→path source today; unknown roots refuse loudly (`unknown-project`) instead of guessing a path. The architect unifies this with M3-02's knowledge wiring at merge.
- [A spec file at an unexpected path is missed by import] → import enumerates the spec'd locations (`openspec/changes/`, `openspec/specs/`, an explicit `--path` markdown file/dir); deterministic fallbacks in D4 keep objective/criteria populated, and drafts are planned by a human before anything becomes `ready`.
- [Import text contains a credential-shaped string] → serve's API layer redacts outbound text; the module stores imported text as task content exactly as the spec requires (data, not instructions); no credential path is read.

- Architect review: imports read only regular files whose real path lies inside the project root. A symlinked spec.md or proposal.md (for example one pointing at a private key) is never read, and a markdown path that leaves the root is refused (test added; it fails without the fix). Repository content is untrusted.
