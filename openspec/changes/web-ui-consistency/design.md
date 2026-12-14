# Design

## Context

Owner review 2026-12-15 (UF-01..06, UF-09; `docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md`). The Web UI already ships most of the primitives this change needs — tokens (`tokens.css`, 4px `--space-1..6`, `--radius-sm/md/lg`, `--btn-primary-bg`), a modal-dialog pattern (`task-dialog.tsx`, `tasks-sheet.tsx`, `palette-view.tsx`: focus-in, trap, Esc, return-focus), a kebab row menu (`tasks-view.ts` `lc-menu`), a `BrandIcon` (`brand.ts`), and server list endpoints behind the `admit()` gate (`packages/devweft/src/api/api.ts`). What is missing is convergence: button/field class families doubled per page, creation living inline, empty states hand-rolled per view, no paging anywhere (`pagina`/`pageSize`/`perPage` have zero hits in web and server sources), no `/` search (only Ctrl/Cmd-K palette over locally loaded tasks), and several controls that render without a working handler. The TUI already binds `/` and `:`/Ctrl-K (`tui-keymap` spec) over the same loopback API (ADR-018/020), so search and paging belong in the shared `client-api` contract, not in either renderer. A live Playwright audit of the installed build (review R-U01) found three populated-state dead controls the static pass missed — Setup 'Add a key (todo)', Overview 'Plan: unknown', Agents>Roles 'Edit planner' — and confirmed the Overview flow separators (`.ov-edge.br-edge` '→') as the decorative arrows the owner saw; the audit table below now covers populated states, and re-auditing against the R-U06 demo seed is a task (6.3a).

## Goals / Non-Goals

**Goals:** one button family + header placement; one field pattern; all creation in modals; one empty state with centred logo mark; kebab row actions, no decorative chevrons; server-paginated lists with keyboard pagers; global `/` search over tasks, specs, files, agents, providers; a normative no-dead-controls guarantee backed by the audit table below; shared API contract for Web UI and TUI.

**Non-Goals:** custom provider/agent CRUD (UF-07/UF-08), Overview KPI set (UF-10, undecided), seed data (UF-11), task↔OpenSpec sync mechanics (UF-13/decision 1), project file tree (decision 3) beyond being a search kind, TUI Mission Control rebuild/mockup (TF-01..04/decision 4), new dependencies, CSP changes, eligibility changes.

## Decisions

### D1 — Button family (UF-01)

One family in `styles.css`, token-based: `btn` base geometry from `brand-guide.html` `.btn` (9px 14px, 6px radius, weight 600), variants `btn-primary` (existing `--btn-primary-bg`), `btn-secondary`, `btn-ghost`, `btn-destructive`. Migrate `gp-action`, `gp-link`, `gp-text-button`, `prj-primary`, `prj-register-btn`, `prj-danger-btn`, `kn-btn-secondary`, `kn-overlay-submit`, `sec-primary`, `ov-more`/`ov-inline`, `task-link`, `prj-open-link`, `history-rowlabel` onto it; delete the old classes. The tasks-page kebab (`lc-menu-button`) is the reference row-action control. *Alternative rejected:* keeping per-page families with shared tokens — that is the current failure mode (UF-01).

### D2 — Page-header placement (UF-01)

The shell already renders eyebrow + `AreaTabs` above `children` (`shell.tsx:623-624`); each page's `h2.page-title` becomes the header row: title left, the page's single primary action right (new `PageHeader` in `primitives.tsx` or a shell-level slot). Primary actions: Tasks→New task, Projects→Register project, Accounts→Add account, Keys→Add key, Models→Refresh catalogue (secondary; the overlay-entry create is secondary in its dialog), Recipes→Import recipe (opens dialog). Dialog submits are primary inside the dialog only. *Alternative rejected:* keeping primaries in toolbars/intros — placement variance is UF-01's complaint.

### D3 — Field pattern (UF-01)

One `Field` renderer (label above, hint, `aria-describedby` error with `role="alert"`, focus-first-invalid on submit) replacing `gp-field` (accounts/vault), `kn-field`/`kn-check` (knowledge/models), `prj-field` (project detail), `new-task-field` (task dialog). Error text uses the existing state-failed token colour at AA (checked by `tokens-contrast.ts`). Focus behaviour reuses `focus-return.ts`.

### D4 — Modal creation (UF-03)

Extract the dialog behaviour already proven in `task-dialog.tsx` (focus-in on first focusable, Tab trap over `button,[href],input,select,textarea,[tabindex]`, Esc close without saving, return-focus on unmount, refusal keeps values, secret fields cleared) into one shared `ModalDialog` in `primitives.tsx`; the palette and task sheet migrate onto it or keep their copies behind the same contract. Inline forms to move: account add (`accounts-view.ts` `addForm` + `acc-inline-form`), vault add-key and export/import (`vault-view.ts` transfer panel — import/export is a tool dialog, still modal), overlay entry (`models-view.ts`), recipe import (`recipes-view.ts` import section), project registration (`shell.tsx` switcher form — the switcher menu stays, the form becomes a dialog), task edit form (`main.tsx` sheet edit — the sheet is already a dialog). Inline *confirms* (review pass/fail/integrate, plugin/registry commands, vault removal, account pause datetime, lifecycle destructive) stay inline: they are confirmations of an already-visible row action, not record creation; each keeps focus capture/restore (`focus-return.ts`) and is listed in the audit table as "confirm — stays inline".

### D5 — Empty state (UF-02)

`EmptyState` in `primitives.tsx` gains the normative shape: centred `BrandIcon` (96px, as `projects-view.ts:61` already does) above the message, optional hint `<code>`, at most one `btn-primary` action. Replace ad-hoc blocks: `accounts-view.ts:176`, `providers-view.ts:110`, `recipes-view.ts:236`, `roles-view.ts:292`, `setup-view.ts` ×5, `tasks-view.ts:241` (filtered-empty variant keeps Clear search as its one action), `main.tsx:1596` generic `ListTodo` icon (replaced by logo mark), `gb-empty` blocks in `main.tsx` Skills, `models-view.ts:164`, `knowledge-search-view.ts:136,155`, `.gp-empty` in approvals. Filtered-to-zero vs genuinely-empty copy distinction is preserved (`tasksEmptyCopy`).

### D6 — Kebab rows and chevrons (UF-04)

Generalise the tasks kebab (`tasks-view.ts:109-200`, `lc-menu`): trailing cell, `aria-haspopup="menu"`/`aria-expanded`, menuitems disabled with `title` reason, Esc closes and refocuses (existing `main.tsx` toggleMenu behaviour). Apply to: Accounts row (sign-in/out, pause, clear-pause), Vault keys (verify, remove), Providers (test), Skills intakes (approve/reject), Registry entries (commands), Plugins (details, approve/reject/revoke), Recipes cards (open/plan/apply). Projects rows: row activation switches project (already), `prj-open-link` opens detail. The one decorative arrow found in the live audit is the Overview flow separator (`.ov-edge.br-edge` '→', `workstream-view.ts:58`) — listed explicitly in the audit table and removed or replaced by text; no list row may carry a trailing chevron/arrow unless the whole row navigates. The TUI prompt strings (`steer t1 ›`) are prompt syntax, not row affordances, and stay.

### D7 — Pagination contract (UF-05)

Server (`client-api`): every list route gains `limit`/`offset` parsing (default limit 25, maximum 100 clamped, malformed → envelope error) and returns `{ rows, total }`, replacing the current named-key envelopes (`tasks`, `projects`, `plugins`, …) — a **breaking change** to the loopback wire shape, landed atomically with every in-repo client (Web UI, TUI host adapters in `cli/tui.ts`, CLI commands in `cli/index.ts` et al.). An offset at or past the end returns empty `rows` with the true `total`. Slicing happens at the store seam where a list accessor exists (`store.listTasks(projectId)`, `listProjects()`) — v1 slices the already-project-scoped array and counts before slicing; this keeps SQL-free determinism and matches current list sizes, while the *contract* (total + page) is the shared behaviour both clients rely on. Web: one `Pager` component (total, "Page x of y", page-size select 10/25/50, Prev/Next buttons, keyboard operable, `aria-current="page"`), wired per list with filter/page-size resets to page 1 and stale-GET abort via existing `http-get.ts` dedupe. TUI: board panes show `page x/y · total` from the same response; page-turn keys fetch the next server page (full Mission Control rebuild stays out of scope).

### D8 — Global search (UF-09)

New route `GET /v1/search?q=&project=&limit=` (read, behind `admit()`) in `api.ts`, kind union: `task` (store `listTasks` filter by id/title), `spec`/`change` (OpenSpec tree under the project — read-only file walk bounded by the existing project registry path, never outside it), `file` (knowledge seam `KnowledgeSearchSeam.search({projectId, query, limit})` at `api.ts:53,2000` — project-scoped, snippet as data), `agent` (dashboard/supervision seam rows), `provider` (discovery seam rows). Default limit 20 per kind, maximum 50 clamped. Unwired kind → that group answers 501-family empty with `detail` text, never fabricated rows (precedent: knowledge-search case). Web: `/` keydown handler in `main.tsx` (guard: not in `input,textarea,select,[contenteditable]`, not while palette open) opens the existing palette dialog in search mode; `palette.ts` `buildPaletteResults` gains server results merged after sections/actions; Ctrl/Cmd-K behaviour unchanged; a file result opens the R-U04 file-tree preview (architect decision Q1), copy-path until R-U04 lands. TUI: `/` opens the search overlay over the same endpoint; `f` filters the current list (architect decision Q2). CSP unchanged: all rendering inert text, no new inline styles/scripts.

### D9 — No dead controls (UF-06)

Normative rule in specs; remediation per audit table. Pattern fixes: (a) optional-handler props either become required at the callsite or the view omits the control — never renders `disabled: !handler` or `onX?.()` silently; (b) every `disabled` driven by scope/state carries its reason as visible text or `title` (precedent: `registerDisabledReason`, kebab item reasons); (c) `TokenEconomizerPanel` (exported, tested, but mounted by no view — Overview deliberately dropped its panel) is **removed with its tests' mount expectations updated**, or mounted; audit disposition: remove (the rail line carries the fact with a wireable Set up control); (d) populated-state dead controls found live (Playwright): Setup step-nav buttons for steps past the furthest-reached step render enabled but `resolveProgress` clamps the click back — they must not render enabled (disable with reason or actually navigate); Setup failure-block Retry buttons call `onGoToStep(current)` and refetch nothing — wire them to the step's loader; footer Skip/Continue on the final Done step act on nothing — omit or navigate; Overview flow stage buttons render actionable even when the stage value is `unknown` (null) — plain text or drill-with-reason; Roles 'Edit planner' must visibly open the planner editor in populated states or be removed. Focus retention for all new dialogs reuses `focus-return.ts`.

### D10 — Shared model (UF-14)

Paging and search are specified once in `client-api`; both renderers consume `{ rows, total }` and grouped search results. No TUI-only list or search implementation. TUI visual rebuild (TF-01..04) is a follow-on change consuming the same contract.

## Page audit (UF-06) — disposition per visible control

Method: every `h('button',…)`/`<button>` in `packages/web/src/*.{ts,tsx}` was extracted with balanced-brace attribute parsing; every view's optional props were compared against its container callsite in `main.tsx`, `providers-hub.tsx`, `accounts-hub.tsx`, `projects-agents-pages.tsx`, `dashboard-view.tsx`, `setup-wizard.tsx`. Syntactically, all buttons carry handlers (submit buttons ride form `onSubmit`); the deadness is semantic, listed below. The live Playwright audit of the installed build (review R-U01) then exercised populated states and found three further dead controls — included below with wire/remove decisions. "Wire" = give it a real handler at the callsite or in the view; "Remove" = delete the control (and its CSS); "Modal" = move into the D4 dialog.

| Page (section) | Control | Finding | Disposition |
|---|---|---|---|
| Overview | Stat tiles, dependency-flow nodes, rail attention chips | Render as `<button disabled={!onDrill}>` (`workstream-view.ts:46,63,179`); `onDrill` is wired in prod (`main.tsx:2310` passes `viewInTasksInState`), so they work today but the disabled-without-reason pattern is the UF-06 smell | Wire already; spec: omit button (plain stat) when handler absent; keep drill behaviour |
| Overview | Dependency-flow stage "Plan: unknown" | Stage value is `null` (unknown) yet still renders an enabled button (`workstream-view.ts:59-67`); Playwright found it not actionable | **Wire** the drill for known values; render unknown stages as plain text (or disabled with reason) — never an actionable-looking button with nothing behind it |
| Overview | Flow separators `.ov-edge.br-edge` | Decorative '→' spans between flow stages (`workstream-view.ts:58`) — the right-side arrows the owner saw | **Remove** the separator spans (or replace with text labels) |
| Overview | TokenEconomizer "Set up" line | Works via `onOpenSetupStep` (`dashboard-view.tsx:220`) | Keep; unify to secondary button (D1) |
| Overview / all | `TokenEconomizerPanel` component | Exported and unit-tested (`tokeneconomizer-view.test.ts`, `a11y-m11-02.test.ts`) but mounted by **no** view; Overview spec forbids the panel | **Remove** component + update its two test files to the rail line |
| Tasks | New task (toolbar primary + empty-state duplicate) | Two primaries visible in empty state (`tasks-view.ts:232,247` + `main.tsx:1567`) | Header primary only (D2); empty state carries the single action (D5) |
| Tasks | Row kebab ⋯ | Wired (`toggleMenu`, Esc refocus) — the reference pattern | Keep; generalise (D6) |
| Tasks | Filter chips, search input | Wired; search is client-side over the full list | Wire to server paging/filter (D7) |
| Tasks | Lifecycle confirm "Back" | Works (closes confirm) | Rename secondary "Cancel" for consistency (D1) |
| Approvals | Pass/Fail review, Request changes, Integrate | Wired behind `canReviewLocally`; without local scope the action cell is empty and a scope note renders (`approvals-view.ts:159`) | Keep; add kebab? No — inline row actions are the three primary verbs; keep as secondary buttons with disabled reasons when scope refused (D9) |
| Approvals | Confirm rows (inline) | Wired, focus captured/restored | Stays inline confirm (D4) |
| Projects | Register project button | Wired via shell registration form (inline in switcher) | Modal (D4); header primary (D2 already top) |
| Projects | Row click switch + `prj-open-link` + Switch text button | All wired; three affordances for two outcomes | Keep row-click + Open; Switch becomes kebab item (D6) |
| Projects detail | Connect form, Save scopes, Push preview/confirm, GitHub buttons, Onboarding, Remove | All optional handlers are passed by `ProjectDetailPage` (`projects-agents-pages.tsx:308`) — verified wired | Keep; forms become modal where they create remote records (connect) else stay inline panels; disabled reasons already via `title` |
| Agents | Retry (failure), task links, history window chips, leadership editor | Wired (`projects-agents-pages.tsx:417,427`) | Keep; paginate history transitions (D7) |
| Agents/Leadership | Move up/down, Remove, Save order | Wired; Save opens inline confirm | Editor stays page-inline (it edits a list draft, not a record create); confirm stays inline |
| Providers | Test (row), "Manage keys →" link | Wired; Test only with local scope, else cell empty + note | Test into kebab (D6); link becomes secondary button |
| Accounts | Sign in/out, Pause, Clear pause | Wired; pause opens inline datetime form | Row actions → kebab (D6); pause form → modal (D4, it creates a pause record) |
| Accounts | Add account toggle + inline `addForm` | Wired but inline (UF-03) | **Modal** (D4); toggle becomes header primary (D2) |
| Models | Refresh catalogue, Free/Eligible filters | Wired via optional props passed by container (`main.tsx:958-974`) | Keep; Refresh is the header secondary; filters to server query (D7) |
| Models | Overlay entry form (inline) | Wired; inline create (UF-03); errors form-level | **Modal** (D4) + field errors (D3) |
| Vault (Keys) | Verify, Remove (+inline confirm), Add key form, Export/Import panel | All wired (`vault-view.ts:396-410` passes every handler) but creation/transfer are inline page panels (UF-03) | Add key → **Modal**; Export/Import → tool **Modal**; Verify/Remove → kebab (D6); removal confirm stays inline |
| Setup wizard | Step nav buttons (incl. 'Add a key (todo)') | Future-step nav items render enabled (`setup-view.ts:124-131`) but `goToStep` → `resolveProgress` clamps `current <= furthest`, so clicking a step past the furthest silently does nothing; Playwright confirmed 'Add a key (todo)' dead | **Wire** by disabling steps past the furthest with a visible reason (or `goToStep` navigates there) — never an enabled no-op |
| Setup wizard | Failure-block Retry buttons (recipes/plugins/preview) | Call `onGoToStep(current step)` (`setup-view.ts:431,604,715`) — re-selects the same step, refetches nothing | **Wire** each Retry to its step loader (recipes/plugins/preview) |
| Setup wizard | Footer Skip/Continue/Start over on final Done step | `advance` clamps at the last step (`setup-model.ts:465-467`); on Done, Skip/Continue act on nothing | **Remove** Skip/Continue from the final step (or navigate/close the wizard) |
| Setup wizard | Test provider, Recipe plan/apply, Key save, Begin install (+confirm) | Wired by `setup-wizard.tsx` (all optional props passed, verified `setup-wizard.tsx:419` props list) | Keep wizard inline (it is a guided flow, not list-page creation); confirms stay inline; buttons unify (D1) |
| Roles | Chain move/remove/add, toggles, Save/Reset, drag handles | Wired (`main.tsx:1117-1163` passes all); drag handle is `aria-hidden` decoration with `title` | Keep; editor is a draft designer (not record creation) — stays inline; header primary = Save (dirty-gated, disabled reason shown) |
| Roles | 'Edit planner' toggle | Playwright found it not actionable in the populated build; the toggle only flips local `editing` state (`roles-view.ts:231-238`) and must visibly expand the planner editor row | **Wire** and verify against the R-U06 seed (task 6.3a); if the expanded editor still does not render/focus, **remove** the button |
| Recipes | Details toggle, Plan, Apply (+confirm), Import file/preview | Wired (`main.tsx:1344-1382`); import is inline section (UF-03) | Import → **Modal** (D4); Plan/Apply stay in detail sheet/panel; Details toggle → row activation (D6) |
| Skills (intakes) | Approve/Reject (+inline confirm) | Wired in `SkillsView` (`main.tsx:576-599`) | Keep inline confirms; row verbs stay secondary w/ scope reason |
| Skills registry | Registry commands, Mark path verified, Activate inputs panel | Wired (`main.tsx:869-885`); activation inputs render as a stray panel below the table when confirming | Activate inputs → **Modal** (D4) |
| Plugins | Details, Approve/Reject/Revoke, ack checkbox, Confirm/Cancel | Wired (`plugins-view.ts` handlers all passed, `main.tsx:694-701`) | Keep; confirm stays inline; Details is row activation |
| Knowledge | Search submit, kind filter, result rows | Wired; result `onClick` only sets keyboard selection (`knowledge-search-view.ts:69`) — mouse click appears to "open" but only highlights | Wire: Enter/click on a result opens its owning path context (file → Files/search kind) or, minimally, selection moves **and** the row is a real button with that labelled action; spec D8 covers global search, this page keeps selection semantics but labels it honestly |
| Logs | (virtualised list, summary live region) | No buttons; scrolling is wheel/keyboard native | Paginate/virtualise unchanged; pager N/A (streaming list, capped window) — recorded here so UF-05's "every list" has an explicit exception |
| History (Agents panel) | Window chips, task links | Wired | Paginate transitions (D7) |
| Settings/General | (doctor rows) | No action buttons beyond navigation | Keep read-only; no dead control |
| Security | Issue pairing code, Revoke (+confirm), Close | Wired (`security-view.tsx:162,202-215`) | Keep; primary = Issue code in header (D2) |
| Device | Retry, Refresh | Wired (`device-view.tsx:64,69,115`) | Keep (secondary) |
| Local models | Retry | Wired (`local-models-view.tsx:61,66`) | Keep (secondary) |
| About | (licence table) | No controls | Paginate licences (D7) — table only |
| Shell | Palette trigger, theme toggle, overflow menu, More sheet, area tabs, sidebar, bottom bar, project switcher, Add-project form | All wired; Add-project form is inline in the switcher (UF-03 pattern) | Add-project → **Modal** (D4); `/` opens search in palette (D8); tabs already meet the tab pattern |
| Shell | Skip link | Real anchor to `#main-content` | Keep |

TUI audit (summary): bindings listed in help are verified against `tui-keymap` spec scenarios; disposition (architect Q2): `/` opens global search (shared endpoint) in both clients, `f` filters the current list. No inert TUI bindings found in the help list; the no-dead-controls requirement keeps it that way.

## Risks / Trade-offs

- Paging every list touches many endpoints; mitigated by one shared `limit`/`offset` parse + `{rows,total}` shape and slicing at existing store seams (D7). The envelope change is **breaking** (named-key envelopes → `{rows,total}` for every list route) and is landed atomically with all in-repo clients — Web UI, TUI host adapters, CLI commands — so no client ever reads the old shape after the cutover; there is no compatibility window.
- Global search file kind depends on the knowledge seam being wired; unwired → 501 per kind (honest), never fabricated rows.
- Modal migration touches many views; mitigated by extracting one dialog primitive first (D4) and migrating page-by-page behind the audit table.

## Migration Plan

1. Contract first, atomically: `client-api` paging + `/v1/search` (server + Web UI `api.ts` + TUI host adapters + CLI commands migrated in the same change), tests. 2. Primitives: button family, `PageHeader`, `Field`, `EmptyState`, `ModalDialog`, `Pager` in `primitives.tsx`/`styles.css`. 3. Per-page migration in audit-table order (Tasks first as reference, then Accounts/Vault/Models/Recipes/Projects modals, kebabs, serverside paging per list). 4. TUI: search overlay + paging indicators over the same contract. 5. Remove `TokenEconomizerPanel` + old CSS families; re-audit populated lists against the R-U06 seed (task 6.3a); run `tokens-contrast`, web tests, a11y test, `openspec validate --all --strict`.

## Decisions (architect, review R-U01)

- **Q1:** A file search result opens the R-U04 file-tree preview (copy-path until R-U04 lands); tasks/specs/agents/providers navigate.
- **Q2:** `/` is global search in both the Web UI and the TUI; `f` filters the current list.
- **Q3:** Page size 25 (list default; `/v1/search` default 20, maximum 50; list maximum 100 clamped).

## Open Questions

- None blocking. No ADR conflict found: ADR-018 (shared loopback API), ADR-019 (React UI under strict CSP), ADR-020 (TUI over same API), ADR-025 (knowledge seam), ADR-041 (tokens/palette/focus) all support this change; ADR-028 is honoured by adding no dependency.
