# Design (M9-06 terminal mission control, #87)

## Architectural seam

The TUI is a two-file split pinned by ADR-020 and ADR-029: a **pure model** (`src/tui/model.ts`, no Ink/React)
driven by `node:test`-provable value objects and text lines, and a **thin Ink renderer** (`src/tui/app.ts`)
using `React.createElement`. The MissionControl extends the model with new view-model fields and new imports
only through `src/tui/index.ts`. The loopback wiring stays in `src/cli/tui.ts` (LoopbackClient); the model
never opens the store (single writer, ADR-017).

## Data contracts

- **Dashboard derives from existing routes until M9-03 lands.** The ViewModel inputs are the persisted
  `/v1/tasks` rows enriched with attempts from `/v1/tasks/:id` (timeline/diff are the detail surface), a
  stream history, and queue telemetry. When `GET /v1/dashboard` exists (M9-03) its shape feeds the same
  `DashboardProviderRow`-driven panes; the TUI never blocks on it today.
- **Live events feed the model.** `GET /v1/events` remains the streamed source the CLI already follows;
  the model folds new events into panes through bounded append. CORRECTION 3: the connection pill turns
  `connected` the moment the stream opens (HTTP 200 — `streamOpened` in the model, dispatched from
  `LoopbackClient.followEvents`' `onOpen`), not on the first event; the task list additionally re-reads
  every 5 s while connected (and immediately after task-changing events), keeping the selection by task
  id and returning the same state object when nothing changed so an idle tick never repaints.
- **Setup against the UX-API contracts.** The terminal wizard walks the exact `UX-API-CONTRACTS.md` routes
  (`/v1/setup/discovery`, `/v1/vault/status`, `/v1/recipes/:id/plan`, `GET /v1/roles`,
  `GET /v1/roles/preview`, `GET /v1/roles/preview`, `/v1/recipes`), mapping each legacy shape to the
  contract's snake_case reads so a `404` gracefully shows the step as `available after update` rather than
  failing.

## Architectural deltas

- **Layout is a pure view-model transformation.** `layoutForCols` chooses by width: ≥140 wide shows
  the project/task tree beside selected-task detail, then `machine` and `runs` boxes below; 80–139
  medium stacks tree over detail on the Tasks tab (with a one-line cpu/mem/workers/counts status bar),
  while Detail/Log/Events tabs replace the body with the selected full-width pane; <80 narrow shows
  one tabbed pane and Enter opens detail full-screen. `frameRows` returns styled segments; `frameLines`
  is the same exact-fit frame flattened to text. The machine sampler lives behind `TuiMachineSource` in
  the Ink app (`sampleMachine` in `cli/tui.ts`, at most one sample per 2 s) so the pure model never
  touches OS APIs. The Ink renderer paints the segmented rows verbatim; selection and scroll stay in
  the model so resize and breakpoint changes cannot drop stream lines. At extreme widths the header
  compacts to wordmark + connection pill + clock so status remains glyph-plus-word, and the compact
  footer drops whole hint groups so `q quit` and the received counter never slice mid-token.
- **Focus, filtering and selection are model state.** `pane`, `selectedTaskId`, `selectedAgentId`,
  `detailOpen`, `paletteOpen`, `filterText`. `clampPaneIndex` keeps the invisible navigation sane when rows
  come and go; `paletteActions` maps palette selections to named API intents; `viewText` renders panes as
  pure text so `node:test` can prove layout, keybinds, palette routing, sparkline and wizard behaviour
  without a TTY and without a paid call.
- **Themes are semantic tokens, not colour fallbacks.** `ThemeToken` values are semantic names; the Ink
  renderer resolves them per theme. `NO_COLOR` forces the plain text set; reduced motion freezes the
  ticker animation. Every status remains queryable as text (marker, label, number) when colour is off
  (ADR-027/Accessibility: nothing is conveyed by colour alone).
- **Mouse is a seam, not a claim.** Ink 8 has no input events for wheel/click. MissionControl defines the
  pure selection helpers now (the clamp/dimension logic), so a later mouse pass plugs into the same model
  without redesign.

## Deliberate follow-ons

The `cli/tui.ts` wiring is the deliberate follow-on (see `tasks.md`): it is the only file touching the
LoopbackClient bridge, the Ink lazy-import boundary, and `cli/index.ts` dispatch, so it stays with the
architect's review. The follow-on wires: the `--setup` flag and the `wizardStepsToTuiState` projection,
the dashboard fetch + `dashboard-unavailable` fixture fallback, `NO_COLOR` environment detection, project
switching, resize column plumb, and the per-task `/v1/tasks/:id` patch and `/v1/tasks/:id/diff` summary
reads into the detail pane. It's estimated at one wiring pass over `cli/tui.ts` + half a dozen integration
tests in `cli/tui.test.ts`.

## Architect review (2026-12-11)

Approved after three correction rounds.
- **Gates on the branch merged with foundation:** tsc 0, lint 0, `CI=true npm run check` 1917 passed and 0 failed, the change validates strict.
- **Real tmux run at 160x42** (scratch serve, project `demo`): the colourful Agent-Manager-style layout and the all-projects tree work.
- **Correction 3:** "● connected" shows immediately on an idle controller, and a task planned from another shell appears live through the 5 s poll.
- **Corrections 1 and 2:** the "? · ?" placeholders are gone, truncation ends with an ellipsis, and the pane divider works.
- **Follow-up:** the wave 10 web panels mirror this pane design.
