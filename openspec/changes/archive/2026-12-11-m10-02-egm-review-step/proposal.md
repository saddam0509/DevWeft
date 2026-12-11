# Proposal: M10-02 EGM review step for the reviewer role (GitHub #93)

## Why

M10-01 (ADR-042) detects and installs TokenEconomizer (TE) and the Elephant-Goldfish Model (EGM), but EGM is only offered, never run. A task plan or specification is exactly what EGM's headless review is for: a fresh-context reviewer that catches blockers before coding starts instead of after. The architect proved it unattended on 2026-12-11 (`docs/research/evidence/egm-proof/`): stages 5–8 ran headless in about 8 minutes, wrote five stage reports next to the document, and skipped stage 9 only because the document had no implementation-plan section. Two fold-ins from that proof ride along: the EGM install is still unpinned (any upstream HEAD can become the installed plugin), and plugin detection matches `tokeneconomizer@*`/`egm@*` from any marketplace, so a look-alike plugin counts as the real one (D-N3).

## Goal

A task's plan/specification can be reviewed before work starts by a fresh-context EGM run in the reviewer role, with the findings attached as task evidence and blockers holding the task until a human acknowledges them.

## What Changes

- **Pinned EGM clone** (`packages/devweft/src/agentplugins/install.ts`): mirror the TE pin. Clone `https://github.com/google/elephant-goldfish-model` into `<dataRoot>/agent-plugins/egm` and always `git checkout` the v0.2.0 peeled commit `95a088f4348798a1e0053d026d27d9b4b81ec613` (the tag object is `7b3598eccb689c3e1816cc5fe3da783a0c3b1326`; verified with `git ls-remote --tags`). The Claude Code install then adds the local clone as the marketplace (`claude plugin marketplace add <cloneDir> --scope user`, then `claude plugin install egm@egm --scope user`) instead of the unpinned GitHub source. Argv arrays only, no upstream scripts, stop at first failure, argv returned — exactly the TE shape.
- **Look-alike detection fix** (`packages/devweft/src/discovery/detect.ts`, D-N3): `parseClaudePluginList` and `parseCodexPluginList` count a plugin only when its marketplace is a known one (`tokeneconomizer`↔`tokeneconomizer`, `egm`↔`egm`) — or, when the caller supplies pinned local clone paths, a clone located under the data root. Any other marketplace entry is reported as `installed: false, enabled: null, version: null` plus a new optional `lookAlike: true` marker, and never satisfies the TE report or the catalogue installable state. The OpenCode file check is unchanged (it is already path-exact).
- **Concurrent TE report** (`packages/devweft/src/agentplugins/report.ts`): the per project×host `te status` calls run concurrently under one 15 s overall budget instead of sequentially at 10 s each; the 60 s cache is kept. A budget expiry omits only the rows that have not answered.
- **New module `packages/devweft/src/egmreview/**`**: `runEgmReview` assembles a fresh review folder under `<dataRoot>/egm-reviews/<taskId>/<stamp>` — `plan.md` from the task objective (plus title, acceptance criteria and scope when present) and a copy of any `openspec/changes/<change>/{proposal,design,tasks}.md` found in the task checkout (change name taken from the task title/`sourceRequirement` when it names one, else the single change folder present; when no checkout exists yet, the project's repository path is used read-only). It runs `git init` in the fresh folder, freezes the pinned EGM clone read-only, and executes the proven argv through the existing sandbox backend at the configured level: `claude -p "/egm:egm-review plan.md uninterrupted" --plugin-dir <EGM plugin root> --allowedTools "Read,Write,Glob,Grep,Agent" --output-format json`, 30-minute timeout, review folder writable. `--plugin-dir` (session-only) is the proven loader; `--settings` + `enabledPlugins` demonstrably did not load EGM and is never used. The clone's plugin root is the folder holding `.claude-plugin/plugin.json` (verified: the clone root itself at v0.2.0, located by search, not assumed). Stage reports and the JSON result are collected as evidence; `parseConsolidatedReport` tolerantly counts blockers/majors/nits from `consolidated_review_report.md` (unknown = `null`, never guessed). When the reviewer-role agent is not Claude Code, the run returns `unavailable` with a reason — never a fallback to another agent or a paid model.
- **Role rule** (`packages/devweft/src/roles/**`): `reviewer.egmReview: 'off' | 'before-start'` (default `off`) on the reviewer assignment. Validation rejects any other value on any role; `roles preview` surfaces the effective value per role. When the reviewer is enabled with `before-start`, a task that becomes leasable (draft → ready, i.e. approve-to-start) gets its review started automatically by serve; when the finished review reports blockers > 0 the task is held (`ready` → `blocked`, event payload naming the counts) until a human acknowledges by resuming it (`resume` command → `ready`), which is the acknowledgement.
- **Task command** (`POST /v1/tasks/:id/commands`, command kind `egm-review`): local scope plus the human-principal gate server-side (spends reviewer tokens). Returns the run outcome (`completed` with counts and report paths, or `unavailable` with a reason) and the serialized task. CLI: `devweft task egm-review <id> [--project p]`.
- **Events and surfaces**: `egm-review-started` and `egm-review-finished` (counts, report paths) appended through the store; the latest review summary appears in `devweft status` (from the dashboard seam) and in task detail (`task status` / `GET /v1/tasks/:id`, same event-derived summary). TUI/web are untouched — they later read the same events.
- **Serve wiring** (`packages/devweft/src/cli/serve.ts`): lazily-built `egmreview` service over the sandbox backend, the pinned clone, and the evidence store; the `egm-review` command case; the before-start trigger + acknowledgement hold inside the serve tick path (controller module untouched, same pattern as `recordRoleBlocking`); dashboard `egmReview` slice.

## Out of scope

TUI/web rendering of EGM events, stage-9 implementation-readiness runs, reviewers other than Claude Code, auto-acknowledgement, downloading the EGM plugin inside a sandbox, editing `openspec/specs/` directly (the architect archives), committing `graphify-out/`, and any change to OmniRoute/DSH/global OpenCode configuration.

## Alternatives considered

- **Install EGM via the GitHub marketplace (current M10-01 behaviour)** — rejected: unpinned upstream HEAD becomes installed code; ADR-042 pins TE for the same reason. The local pinned clone matches the TE path and gives the review runner a known plugin root.
- **Run EGM through the worker execution backend (`ExecutionBackend.start`)** — rejected: that port owns lease fencing, eligibility and MCP wiring for coder attempts; a headless review is not a leased attempt. The sandbox backend (`run(spec, level)`) is the existing execution backend for a non-lease process and already enforces the mount rules (review folder writable, clone read-only).
- **A new `awaiting-egm-acknowledgement` task status** — rejected: task statuses are the controller's declared lifecycle (ADR-014); adding one means schema/lifecycle changes outside this task's allowed files. `blocked` with an `egm-review-finished` payload naming blocker counts is the existing hold state, and `resume` already reads as acknowledgement.
- **Fall back to the coder agent or a free model when the reviewer is not Claude Code** — rejected by the task: EGM runs only under Claude Code (`--plugin-dir`); a silent substitution would spend different tokens than the human approved. `unavailable` with a reason is honest.

## Risks and mitigations

| Risk | Mitigation |
| :--- | :--- |
| Upstream EGM layout drift (plugin root moves) | Locate `.claude-plugin/plugin.json` by search under the pinned clone and fail `unavailable` when absent; the pin only moves via a new ADR. |
| `claude` binary missing or unsigned in | The run returns `unavailable` with the spawn/stderr reason; nothing else runs. |
| Long or hung review | 30-minute timeout through the sandbox handle; expiry collects whatever reports exist and reports counts tolerantly. |
| Review folder escapes into the task checkout | Fresh folder under the data root, `git init`ed; the checkout is only read while assembling. |
| Look-alike plugin satisfies detection | Known-marketplace matching only; look-alikes are reported, never counted, and cannot feed the TE report. |
| Automatic before-start reviews spend tokens unexpectedly | Default `off`; the rule is human-set in the roles config, and the manual command is human-gated. |

## Traceability

- PRD: DW-005 (guided setup / detect existing installations), DW-006 (quota visibility — review spend is the reviewer's, never hidden), DW-011 (roles designer), DW-022 (security), DW-023 (event stream), DW-024 (CLI conventions).
- ADR: ADR-042 (EGM review step; pinned installs; sandbox read-only binds), ADR-036 (OpenSpec workflow), ADR-017 (single writer), ADR-018 (loopback admission), ADR-041 decision 6 (roles), ADR-014 (lifecycle — no new status), ADR-022 (sandbox levels).
- GitHub: #93.
- EXECUTION.md: onboarding/guided-setup and task-lifecycle scenarios (review before start; human acknowledgement).

## Owner approval required

None: ADR-042 already approved the EGM review step, consent-gated installs and pinned clones; the v0.2.0 pin is this change's reviewed content (Apache-2.0, no new DevWeft dependency, no spend beyond the reviewer's own tokens on an explicit human command or an explicit roles rule).

## Open questions

None blocking. The reviewer-role agent identity is resolved from the reviewer assignment's chain through the same preview serve already uses for dispatch; when there is no active reviewer candidate the run is `unavailable` naming that fact.
