# Tasks: M9-06 terminal mission control

- [x] 1.1 View-model derivation (`src/tui/model.ts`): `layoutForCols` chooses wide/medium/narrow mission-control
      panes; segmented `frameRows`/`frameLines` budget every size exactly (header line 1, footer last,
      ≤rows lines, ≤cols wide), including compact header/footer fallbacks at very narrow widths and
      medium tab bodies for Detail/Log/Events. Project→tasks tree, needs-you lane, detail timeline/log,
      machine gauges and runs/provider rows derive from `TuiModelState`.
      Proved by `src/tui/model.test.ts` (wide/medium/narrow panes, quota `?`, tab cycling at breakpoints,
      frame fit at 160x45/110x35/80x24/72x30, needs-you/away/machine/runs scenarios).
- [x] 1.2 Themes/palette (`src/tui/model.ts`): `nextTheme` cycles dark→light→high-contrast; `paletteActionToIntent`
      names palette actions and maps them to intents; `providerStripLine`/`sparkline` are pure text.
      Proved by `src/tui/model.test.ts` (theme cycle, palette mapping, quota unknown `?`,
      sparkline shape, no-colour output).
- [x] 1.3 `src/tui/setup.ts`: `wizardStepsToTuiState` maps legacy setup/discovery responses to terminal
      steps, `404` → `available after update`, never throws. Proved by `src/tui/setup.test.ts`.
- [x] 1.4 `TuiApp` in `src/tui/app.ts`: segmented wide/medium/narrow composition, project→tasks tree with
      needs-you lane, selected-task detail/timeline/log, machine/runs panels, events/log tabs,
      palette/filter/help/detail states, `a`/`r`/`R`/`p` command routing, 2 s machine sampler, disconnect
      snapshot for the away summary, and theme variable. Ink harness tests in `src/tui/app.test.ts`.
- [x] 1.5 `src/tui/index.ts` exports the new model/setup types and functions; boundary checks pass
      (`node scripts/check-boundaries.ts`).
- [x] 1.6 Evidence: real tmux captures of wide/medium/narrow from the running controller in
      `docs/research/evidence/tui-m9-06/` (colour `capture-pane -p -e` + plain, 160x45/110x35/72x30).
- [x] 1.7 `src/cli/tui.ts` wiring — dashboard feature detection, NO_COLOR/version plumbing, resize column
      plumb, bounded task-log read seam (`<logs>/tasks/<id>/*.log`), `createdAt`/`updatedAt` mapping,
      first-task checkout probe, `sampleMachine` (device profile + `os.loadavg/totalmem/freemem` +
      `statfs`, swap `—`), and review/retry/pause command routes; covered by `src/cli/tui.test.ts` and
      the model/app suites. (CORRECTION 1 item 9 evidence path.)
- [ ] Lead architect reviews, archives and updates status
- [x] C2. Correction 2 (tmux-found defects, live re-capture): plain `devweft tui` loads every project
      (`GET /v1/projects` → per-project `GET /v1/tasks?project=`), two-project groups + needs-you lane naming
      each project; `npm run lint` clean; unknown model/role omitted from tree rows (model shown only from an
      attempt-launched owner or dashboard agent); all truncations end in `…` by display width; wide/medium
      frames carry a dim `│` pane divider. Proved by `model.test.ts`/`app.test.ts`/`cli/tui.test.ts` and the
      real `serve`+tmux captures in `docs/research/evidence/tui-m9-06/` (`*-allprojects*`, `*-alpha*`,
      `wide-160x45-allprojects-sse.*`).
- [x] C3. Correction 3 (live-update defects): the connection pill shows `connected` as soon as the SSE stream
      opens (HTTP 200, `streamOpened` model action dispatched from `LoopbackClient.followEvents` `onOpen`)
      instead of waiting for the first event; the task list re-reads every 5 s while connected (plus immediately
      after task events), keeping selection by task id and returning the same state object when nothing changed
      (no repaint on an idle tick). Proved by `model.test.ts` (stream-open→connected without an event;
      unreachable/reconnecting untouched; no-change identity), `cli/client.test.ts` (onOpen before first event),
      `app.test.ts` (poll picks up an externally-planned task), and the real before/after tmux captures in
      `docs/research/evidence/tui-m9-06/` (`corr3-160x42-before.*`, `corr3-160x42-after.*`).
