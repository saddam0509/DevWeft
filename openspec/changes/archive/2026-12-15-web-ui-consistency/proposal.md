# Proposal

## Why

The owner's review of the installed build (UF-01..06, UF-09; `docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md`) found buttons, forms and padding inconsistent across Web UI pages, empty states with the logo misplaced, record creation in inline forms, meaningless row arrows, lists without pagination, many controls that do nothing, and no global search. This change makes the Web UI (and the shared list/search model the TUI consumes) consistent and honest: one button hierarchy and placement rule, one form and empty-state pattern, modal creation, server-backed pagination, global search, and an audited guarantee that every visible control works or is removed.

## What Changes

- **One page-header and button rule (UF-01):** every page header carries at most one primary action at the top-right; row-level actions move into a trailing `⋯` kebab menu (the existing tasks-row pattern generalised); the five competing button class families (`btn-primary`, `gp-action`/`gp-link`, `prj-primary`, `kn-*`, `sec-primary`, text-link buttons) collapse into one family (primary, secondary, ghost, destructive) built on the existing brand tokens (`--space-1..6`, `--radius-*`, `--btn-primary-bg`, `.btn` 9px 14px from `brand-guide.html`).
- **One form pattern (UF-01):** every field uses the shared label-above-control, hint and inline-error pattern on the spacing scale; the `gp-field`/`kn-field`/`prj-field`/`new-task-field` variants are replaced by one field component, and validation errors are associated with their field (`aria-describedby`) instead of a single form-level line.
- **Modal creation (UF-03):** all record creation (account, vault key, reviewed overlay entry, recipe import, project registration, task edit) moves into modal dialogs with focus trap, Esc-to-close and focus return — reusing the existing dialog pattern from `task-dialog.tsx`/`tasks-sheet.tsx`/`palette-view.tsx`. Inline confirms for destructive or irreversible commands stay inline by design and are named as such in the audit table.
- **Empty states (UF-02):** every list's empty state uses one shared component: the brand logo mark centred above one helpful message, an optional CLI hint, and at most one primary action. Ad-hoc `.empty-state`/`.gb-empty` blocks and the inline `ListTodo` icon in the tasks empty state are removed.
- **Row affordance (UF-04, UF-13):** no trailing chevron or arrow on any list row unless the whole row navigates (the Overview `.ov-edge.br-edge` flow separators are named and removed); a row activation opens the record's detail (sheet or detail view) and row actions live only in the trailing kebab.
- **Server-backed pagination (UF-05):** every list endpoint accepts `?limit=&offset=` (default 25, maximum 100 clamped; an offset past the end returns empty `rows` with the true `total`) and returns `{ rows, total }`, replacing the current named-key envelopes — a breaking wire change landed atomically with the Web UI, TUI host adapters and CLI commands; every list UI renders a keyboard-operable pager (page size, total count, prev/next, page indicator) with loading, empty and error states. Lists specified: tasks, projects, approvals (pending and reviewed), accounts, vault keys, models, skills intakes, skill registry entries and paths, plugins, recipes, history transitions, knowledge results, leadership history, licences.
- **Global search (UF-09):** pressing `/` (outside text fields) and the top-bar search button open one global search dialog over tasks, OpenSpec specs/changes, project files, agents and providers, backed by one server endpoint (default limit 20 per kind, maximum 50 clamped); a file result opens the R-U04 file-tree preview (copy-path until R-U04 lands); the existing Ctrl/Cmd-K command palette keeps working and gains the same `/` entry point.
- **No dead controls (UF-06):** design.md carries an audit table of every page's visible controls with disposition *wire* or *remove*; the spec adds a normative requirement that no visible control renders without a working handler, and that disabled controls always carry a visible reason.
- **Shared Web UI/TUI model (UF-14, owner decision 4):** pagination and search are specified once, in the `client-api` capability, as the shared API contract both the Web UI and the TUI consume — no second TUI-only implementation. The TUI gains the same `/` global search over the same endpoint.

Out of scope: custom provider/agent CRUD (UF-07/UF-08, separate change), Overview KPI expansion (UF-10, undecided), realistic seed data (UF-11), task↔OpenSpec sync mechanics (UF-13/owner decision 1) and the project file tree (owner decision 3) beyond their references in global search, the TUI Mission Control rebuild and mockup review (TF-01..04, owner decision 4), and any dependency, CSP or eligibility change.

## Capabilities

### New Capabilities
- None. All behaviour lands in existing capabilities.

### Modified Capabilities
- `web-ui`: page-header/primary-action placement, one button family, one form field pattern, modal creation, shared empty state, kebab row actions and chevron removal, list pager UI, global search dialog (`/`), and the no-dead-controls guarantee.
- `client-api`: shared paginated list contract (`?limit=&offset=` → `{ rows, total }`) for every list endpoint, and the shared `GET /v1/search` global-search endpoint consumed by Web UI and TUI alike.
- `tui`: global search on `/` over the shared endpoint, `f` filters the current list, paginated list behaviour per the shared contract, and the no-dead-controls guarantee for keyboard hints.
- `tui-keymap`: `/` opens global search in both clients and `f` filters the current list; help lists only real bindings.

## Impact

- Affected at apply time: `packages/web/src/` (views, `primitives.tsx`, `shell.tsx`, `palette*`, `styles.css`, `tokens.css` unchanged except projection of one button/field family), `packages/web/src/api.ts` (paginated list calls, `searchGlobal`), `packages/devweft/src/api/api.ts` (pagination parameters on list routes, `GET /v1/search` route), `packages/devweft/src/store/store.ts` and store ports (total counts, bounded slices), `packages/devweft/src/tui/` (search overlay over the shared endpoint, pagination of board lists). Because the `{rows,total}` envelope replaces the current named-key list envelopes, the Web UI, TUI host adapters (`cli/tui.ts`) and CLI commands (`cli/index.ts`, `project.ts`, `accounts.ts`, `keys.ts`, `catalogue.ts`, `recipe.ts`, `skill.ts`, `plugin.ts`) are updated in the same change — there is no compatibility window.
- No new dependency, no CSP change (dialogs are hand-rolled like the existing palette/dialog, external stylesheet only), no telemetry, free-only eligibility untouched (search and pagination are read-scope and never widen eligible-model routing). Server additions reuse existing seams: knowledge search port, store list accessors, `admit()` gate, error envelope.
- This proposal edits only `openspec/changes/web-ui-consistency/`.

## Traceability

- **PRD**: DW-003 (one system across terminal and web surfaces), DW-005 (provider/model legibility — models and providers lists), DW-006 (account/vault legibility), DW-021 (WCAG 2.2 AA keyboard operation), DW-022 (responsive/a11y baseline), DW-024 (status legibility, honest absence).
- **ADR**: ADR-018 (loopback API + admission), ADR-019 (React/Vite web UI; strict CSP), ADR-020 (Ink TUI consumes the same API), ADR-021 (unknown price = paid; eligibility never bypassed), ADR-025 (knowledge search port), ADR-028 (licence-reviewed dependencies only; no new dependency here), ADR-036 (OpenSpec workflow), ADR-041 (premium UX — token system, palette, focus retention, tabs).
- **Owner feedback**: UF-01 (consistency), UF-02 (empty-state logo), UF-03 (modal creation), UF-04 (row arrows), UF-05 (pagination), UF-06 (dead controls), UF-09 (search), UF-14 + owner decision 4 (one shared Web/TUI model). TF items beyond the shared-model point are out of scope (TUI visual rebuild has its own change).
- **EXECUTION.md**: `docs/architecture/EXECUTION.md` minimum end-to-end acceptance scenarios — no scenario text changes; scenario evidence later exercises the paginated, searchable lists. Branding accuracy traces to UF-01/UF-02 and the brand guide.
- **GitHub issue**: none yet (spec-only task R-U01; the lead architect opens the issue at integrate time).

## Owner approval

None required to propose this change. Owner approval **is** required before: (a) any new dependency (none planned — dialogs stay hand-rolled under ADR-028), (b) amending an ADR (none planned; ADR conflicts, if found at apply time, are recorded as open questions), (c) spend, install, or protected GitHub settings. Items needing an owner decision are recorded in design.md "Open questions" and OWNER-ACTIONS; independent work continues.
