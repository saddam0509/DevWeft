# Proposal

## Why

The owner cannot see where a project's files are or how work is progressing: the Overview shows only three tiles (UF-10), there is no project file view at all (UF-12: "Local directory files must be visible"), and the Web UI and TUI each derive their own dashboard reading, so the two surfaces can disagree (UF-14). The owner's decisions of 2026-12-15 bind the remedy: a read-only project file tree with preview, git badges and "Open in editor", each file linked to the task or OpenSpec change that touched it, with no built-in editor; richer Overview KPIs from real data; and one shared data/process model for both surfaces.

## What Changes

- **Project files (new local-scope read surface)**: a bounded, keyset-paginated tree of the registered project's local directory via `git ls-files` (`.gitignore` respected by git), never reading outside the project root or beyond the listed set, with git status badges, a redacted text preview, an audited controller-side "Open in editor" endpoint, and per-file links to the task or OpenSpec change that touched it. No built-in editor; the only process ever spawned is the user's configured `editor.command`.
- **Overview KPIs**: the three existing tiles stay, joined by review queue age, first-pass rate, worker utilisation, free-quota headroom, and integrations today with trend — every value derived from real controller data, `null` (rendered `—`) when no source exists, never guessed. Each KPI tile drills into the matching filtered list.
- **One shared view-model**: a single server-computed `overview` view-model (KPIs plus the files listing shape) served by the loopback API and consumed unchanged by both the Web UI and the TUI, so both surfaces always show the same state. The Web UI's `overviewMetrics()` derivation and the TUI's `dashboardFromTasks()` derivation are retired in favour of the shared payload; the TUI's 404 fixture fallback is retained for older controllers.
- No new dependency, no CSP change, no change to admission, scopes, or free-only eligibility.

Out of scope: implementing the surfaces (a follow-on IMPL change applies this spec), the TUI layout/brand migration and mockup review (UF-14's layout half belongs to the Phase U TUI change; this change settles only the shared data model), task/OpenSpec sync (UF-13, a sibling change), and any file editing.

## Capabilities

### New Capabilities
- `project-files`: the local-scope, bounded, gitignore-respecting project file listing and redacted preview over the loopback API, its git badges, its audited editor open endpoint, and its file-to-task/change links.

### Modified Capabilities
- `client-api`: the dashboard read gains an additive `overview` view-model field carrying the KPI set; new local-scope endpoints serve the project files listing, preview, and editor open.
- `configuration`: a user-only `editor.command` key names the user's editor argv (project-file values ignored, like `gatewayBaseUrl`).
- `web-ui`: the Overview gains the KPI set and a Files view, both rendered from the shared view-model; the "exactly three tiles" blanket is narrowed to what each tile shows.
- `tui`: the TUI renders the same shared overview view-model and files listing; its derivation from raw tasks is retired (404 fixture fallback for older controllers unchanged).

## Impact

- Affected at apply time (separate IMPL tasks): `packages/devweft/src/cli/serve.ts` (dashboard assembly, new routes), `packages/devweft/src/checkout/` or a new files port behind `index.ts`, `packages/web/src/dashboard.ts` + `dashboard-view.tsx` + a new files view, `packages/devweft/src/tui/dashboard.ts` + `model.ts`. This proposal edits only `openspec/changes/project-files-and-overview/`.
- No new npm dependency (git runs through the existing hardened checkout git runner; directory walking uses Node built-ins), no paid service, no telemetry, CSP unchanged, free-only eligibility untouched.

## Traceability

- **PRD**: DW-003 (terminal-first with local web UI — local files visible, both surfaces), DW-004 (multi-project — files and KPIs are per registered project), DW-009 (independent execution/review — review queue age and first-pass rate), DW-014 (git optional — status badges from the project's repo), DW-021 (accessibility — keyboard, WCAG 2.2 AA, explicit states), DW-023 (cost/privacy — secrets never previewed, redaction), DW-024 (observability — KPIs and utilisation from real controller data).
- **ADR**: ADR-017 (durable store — every KPI reads stored rows/events), ADR-018 (loopback HTTP/JSON + SSE — the shared view-model rides the existing contract), ADR-019 (React web UI — files view and KPI tiles), ADR-020 (Ink TUI — same view-model, second renderer), ADR-021 (free-only/no-spend — eligibility gate untouched), ADR-023 (cross-platform — path handling per OS), ADR-033 (log redactor — preview redaction), ADR-036 (OpenSpec workflow), ADR-041 (premium UX decisions; decision 2 leak guard and decision 5 seams).
- **Source**: `docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md` — UF-10 (more Overview KPIs), UF-12 (files must be visible), UF-14 (one unified data/process model); owner decisions 3 (project files) and 4 (shared model, KPI strip). Brand rules from `brand-guide.html` §03/§04/§05 (stat tiles, tree, motion tokens, WCAG 2.2 AA).
- **EXECUTION.md**: no scenario text changes; scenario 1/10 surfaces (overview, files) are exercised later through the implemented views.
- **GitHub issue**: none yet (spec-only task R-U04; issue to be opened by the lead architect at integrate time).

## Owner approval

None required to propose. The KPI set and the files behaviour are already decided by the owner (decisions 3–4, UF-10/12/14). Owner approval **is** required before: any new dependency (none proposed), publishing externally (none), or changing the strict CSP (none). The exact KPI definitions are settled in `design.md` from controller data that already exists; the worker-utilisation tile stays visible with capacity `—` when no probe exists (security-review correction, 2026-12-15).
