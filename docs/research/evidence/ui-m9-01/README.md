# M9-01 web foundation — screenshot evidence

Playwright captures of every shell section at 390 px and 1440 px in
both themes (dark = default indigo-night, light), plus extras:
`task-sheet-*` (detail sheet open), `plugin-detail-*`,
`command-palette-*`, `tasks-empty-{dark,light}.png` (the contextual
empty state), and real-data shots `tasks-real-1440-dark.png` +
`tasks-real-390-light.png`.

- Naming: `<section>-<width>-<theme>.png` (e.g. `dashboard-1440-dark.png`).
- 66 PNGs total; `manifest.txt` lists the 64 fixture captures in capture
  order. The real-data shots are appended to the manifest after them.
- Captured 2026-12-11 (correction 3 re-shoot) against the built
  `packages/web/dist` served by a localhost fixture server that answers
  `/v1/*` with contract-shaped payloads. `GET /v1/dashboard` returns
  404 there (the route does not exist yet), so the dashboard shows its
  fixture banner — the real first-run experience, not a mock presented
  as live. The header switcher now resolves unaided to the fixture's
  first registered project (`alpha`); `tasks-empty-*` switches to
  `beta` (no tasks) to prove the contextual empty state.
- `tasks-real-1440-dark.png` + `tasks-real-390-light.png` are not
  fixture data: captured from a live `devweft serve` started from this
  worktree with a scratch `DEVWEFT_HOME` holding ONLY project `demo`
  with two planned tasks (`t-demo-1`, `t-demo-2`), opened with fresh
  browser storage and the switcher never touched — the selection
  resolves to `demo` and Tasks lists both tasks unaided. The one-time
  `/ui?t=` bootstrap URL was read from the scratch data dir and never
  recorded here.
- Theme was seeded via `localStorage["devweft-theme"]`;
  `prefers-reduced-motion` was emulated, so no animation blur and the
  aurora layer is static in these captures.
- Chromium: `~/.cache/ms-playwright/chromium-1255` (present; no skip).

Behaviour proven by the captures: dark/light token switch, sidebar
vs fixed bottom bar (≤720 px, five primary items + More sheet),
tables→cards on narrow screens (Tasks, About), fixture banner,
glass panels over the aurora layer, stat tiles with tweened numbers
and sparklines, relative timestamps everywhere (absolute in
tooltip), Tasks table with state filter chips + search and the
detail sheet (lifecycle timeline, green/red tinted diff, evidence),
state chips with icon + label, project dropdown switcher, palette
focus trap highlight, plugin detail with approve/reject controls.

Correction 2 (architect review): the page column no longer overflows
the viewport at any width (border-box everywhere + shrinkable grid
track); thread linkage is rest-state pair dots on the agent/board
cards with a single lane-routed thread drawn only for the
hovered/focused pair (`dashboard-thread-hover-1440-*.png` shows the
t-290 hover — line runs through the empty strip between the panels,
never across card text); unknown model/role render as a muted dash
instead of a noise chip (`—` in Tasks tables and the sheet facts
row; the latest `attempt-launched` owner shows as the model in the
sheet when recorded); diff added/removed lines carry green/red
tint + text colour with the +/− gutter, AA in both themes.

Correction 3 (first-run defect): the header switcher resolves its
selection against `GET /v1/projects` on load — the remembered project
(`localStorage`, correction-3 key `devweft-project`) while still
registered, else the first registered project, else "No projects
yet"; it never selects an unregistered id and re-checks whenever the
registry (re)loads. Empty list endpoints are valid results now, and
each view renders a contextual empty state instead of the generic
"Empty / Nothing here yet" panel: Tasks says "No tasks in &lt;project&gt;
yet" with the `devweft task plan --project &lt;project&gt; "<title>"` hint
(or the `devweft project add <name> <path>` hint with no project);
Approvals keeps its panel with "Nothing awaiting review." (its
already-contextual empty copy).
