# Tasks

## 1. Shared client-api contract (server + client)

- [x] 1.1 Add shared `limit`/`offset` parsing to list routes (tasks, projects, accounts, vault keys, models, skills, registry, skill paths, plugins, recipes, history, licences); responses return `{ rows, total }` replacing the current named-key envelopes — a breaking change landed atomically with 1.3; default limit 25, maximum 100 (larger values clamp); malformed values refused in the error envelope; an offset at or past the end returns empty `rows` with the true `total`.
- [x] 1.2 Add `GET /v1/search?q=&project=&limit=` (read scope, behind `admit()`) returning grouped inert results for tasks, specs/changes, files (knowledge seam), agents, providers (default limit 20 per kind, maximum 50 clamped); unwired kind answers 501-family empty with detail, never fabricated rows; empty `q` refused.
- [x] 1.3 Update every in-repo client in the same change: Web UI (`packages/web/src/api.ts`, `projects.ts`, `history-model.ts`, dashboard quota read), TUI host adapters (`packages/devweft/src/cli/tui.ts`), and CLI commands (`cli/index.ts`, `cli/project.ts`, `cli/accounts.ts`, `cli/keys.ts`, `cli/catalogue.ts`, `cli/recipe.ts`, `cli/skill.ts`, `cli/plugin.ts`); add `searchGlobal`; update types so `total` flows to views.
- [x] 1.4 Server + client tests: page slice/total agreement, empty page past the end, limit clamp at 100, malformed refusal, filter composition, search grouping/project-scoping/empty-q/limit clamp at 50 (UF-05, UF-09).

## 2. Primitives

- [x] 2.1 One button family (`btn` + primary/secondary/ghost/destructive) in `styles.css` on brand tokens; migrate `gp-action`, `gp-link`, `gp-text-button`, `prj-*`, `kn-*`, `sec-primary`, `ov-more` onto it and delete old classes.
- [x] 2.2 `PageHeader` (eyebrow, title, single top-right primary slot) used by every page.
- [x] 2.3 One `Field` pattern (label above, hint, field-attached `role="alert"` error via `aria-describedby`, focus-first-invalid); replace `gp-field`/`kn-field`/`prj-field`/`new-task-field`.
- [x] 2.4 Shared `ModalDialog` (focus-in, trap, Esc without saving, return-focus, refusal keeps values, secret cleared) extracted from `task-dialog.tsx`; palette/task-sheet conform.
- [x] 2.5 Shared `EmptyState` (centred logo mark, one message, optional CLI hint, ≤1 primary action); replace ad-hoc empty blocks and the `ListTodo` icon.
- [x] 2.6 `Pager` (total, page indicator, page-size select, prev/next, keyboard operable, `aria-current="page"`).

## 3. Per-page migration (audit-table order)

- [x] 3.1 Tasks: header primary New task (dedup empty-state primary), server paging + filter reset, kebab kept as reference, lifecycle Back→Cancel. (Server paging/filter reset owned by R-U01b.)
- [x] 3.2 Accounts: Add account → modal (D4), row actions → kebab, pause form → modal, empty state via shared component.
- [x] 3.3 Vault/Keys: Add key → modal, Export/Import → tool modal, Verify/Remove → kebab, removal confirm stays inline.
- [x] 3.4 Models: overlay entry → modal with field errors, Refresh as header secondary, filters server-side. (Filters server-side owned by R-U01b.)
- [x] 3.5 Recipes: Import → modal, Details becomes row activation.
- [x] 3.6 Projects: Register project form (shell switcher) → modal; Switch → kebab item; row activation + Open stay; detail-page panels unchanged except button family (D1).
- [x] 3.7 Providers: Test → kebab; intro Manage-keys link → secondary button.
- [x] 3.8 Approvals/Skills/Plugins/Registry: inline confirms stay; buttons unify; registry Activate inputs panel → modal; scope/state disabled reasons visible. (Registry Activate is now a shared `ModalDialog` + `Field`s with Confirm gated on both inputs and a visible reason; registry/plugin/skill buttons unified onto `btnClass`.)
- [x] 3.9 Knowledge: result rows labelled honestly (selection vs open); global-search kinds feed the same inert rendering. (Global-search kinds owned by R-U01b §4.)
- [x] 3.10 Roles/Leadership editors stay inline (draft designers); Save is header primary, dirty-gated with visible reason. Fix 'Edit planner' (Playwright): the editor toggle must visibly open the planner editor in populated states — wire it (it already sets `setEditing`) and verify with the R-U06 seed; if the toggle still no-ops visually, remove the button.
- [x] 3.11 Setup wizard: future step-nav buttons ('Add a key (todo)' and every later step) must not render enabled while `resolveProgress` clamps them back — disable with a reason or goToStep must actually navigate there (Playwright dead control); failure-block Retry buttons must refetch (they currently call `onGoToStep(current)`); Skip/Continue on the final Done step must act (close wizard or navigate) or be omitted; flow stays inline; confirms stay.
- [x] 3.12 Settings pages (Security/Device/Local/About): header/secondary buttons per D2; licences table paginated. (Licences now server-paged via the shared `Pager` — 118 rows / 5 pages in the smoke.)
- [x] 3.13 Overview: omit-button-when-no-handler for stat tiles/flow/chips; 'Plan: unknown' must not render as an actionable button with a null value (Playwright dead control) — render plain text or drill with a reason; remove or replace the `.ov-edge.br-edge` '→' flow separators with text; TokenEconomizer rail line becomes secondary "Set up".
- [x] 3.14 Remove `TokenEconomizerPanel` and update its tests (`tokeneconomizer-view.test.ts`, `a11y-m11-02.test.ts`).
- [x] 3.15 Server-paginate remaining lists: history transitions, skills intakes, registry entries/paths, plugins, leadership history, knowledge results. (Server: leadership `historyTotal`+`offset`, knowledge `{rows,total}`+`offset`; Web: `Pager` on licences, skills intakes, plugins, registry entries/paths, leadership history, knowledge results, and the history data table — the timeline keeps its full-window load; CLI knowledge search gains `--offset`.)

## 4. Global search UI

- [x] 4.1 `/` keydown (guarded outside text fields) opens palette in search mode; top-bar search button same target; Ctrl/Cmd-K unchanged.
- [x] 4.2 `palette.ts` merges server groups (tasks, specs/changes, files, agents, providers) with sections/actions; grouped, inert, keyboard-operable; file selection opens the R-U04 file-tree preview (copy-path until R-U04 lands); spec selection navigates; task selection opens sheet.
- [x] 4.3 TUI: `/` opens global-search overlay over the same endpoint; `f` filters the current list; help (`?`) lists only real bindings.

## 5. TUI

- [x] 5.1 TUI list panes consume `{ rows, total }` with page indicators; page-turn fetches next server page (no visual rebuild — TF change is separate).
- [x] 5.2 TUI keymap: `/` opens global search over the shared endpoint; `f` filters the current list; help lists only real bindings.

## 6. Verification

- [x] 6.1 Web tests + a11y tests pass; `tokens-contrast.ts` check passes; no `gp-action`/`prj-primary`/`kn-btn`/`sec-primary`/`gp-text-button` classes remain in sources.
- [x] 6.2 Server tests for paging + search pass; `openspec validate web-ui-consistency --strict` clean.
- [x] 6.3 Served-build smoke: every control in the design.md audit table performs its action or is absent; pager and `/` search exercised at 1440px and 390px, keyboard only. (Keyboard-only Playwright smoke on the demo-seeded home: `docs/research/evidence/web-ui-consistency-2026-12-15/smoke/` — 10/10 checks pass incl. `/` palette → About, licences pager Page 1→2 of 5, 390px layout, and a controls-reachability audit.)
- [x] 6.3a Re-audit against R-U06 demo-seeded populated lists before acceptance: no list row (Tasks, Projects, Approvals, Skills, History, Models, Recipes) shows a trailing chevron/arrow unless the whole row navigates; Overview shows no `.ov-edge.br-edge` separators; the three Playwright-found dead controls (Setup 'Add a key (todo)', Overview 'Plan: unknown', Agents>Roles 'Edit planner') each act or are absent.
- [x] 6.4 `graphify update .` run locally (workers do not commit `graphify-out/`).
- [x] 6.5 `openspec validate --all --strict` clean.
