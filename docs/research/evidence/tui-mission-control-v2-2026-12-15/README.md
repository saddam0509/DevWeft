# TUI Mission Control v2 — acceptance evidence (R-U05b, task 945dfbdb; R-U04b wiring follow-up; round-2 fixes; R-U01b integration; round-3 close; round-4 polish)

Captures from a real PTY (tmux) against a disposable seeded home
(`scripts/demo/seed.ts`, R-U06) served with `devweft serve --port 0` and
viewed with `devweft tui`. No live home, credentials, tokens, or home paths
are present in this evidence (verified by grep; the seed data itself is
synthetic demo data). Recaptured after the R-U04b merge
(`docs/foundation` `8f20fac`): the KPI strip renders live server values
and tab 7 is the project-files list wired to the R-U04b endpoints.
Recaptured again (round 2, items 1–9) against a fresh `--epoch now-16h`
seed so ages read naturally (13h/14h/15h), not the fixed-epoch `0s ago`:
the frame is one continuous shared-edge grid (teed junctions `┬`/`┴`, no
doubled `││`), KPI values carry their state tones + bold, the active tab
is raised with a ready underline bracket, Waiting/Archived are collapsed
one-line summaries, centre cards carry human text only (repeats collapse
`×N`), history shows one row per live worker + Architect, providers show
a reset line only when paused with a known reset, and the footer starts
with `Tab panes`. Round 4 (polish, 6 blockers): the centre prints
`conversation unavailable` exactly once; the active tab is the mockup
`.tab.on` raised field (no `[ ]` bracket text) with two-column tab
separation so labels/counts never run together; the stray `▢` search-field
glyphs are gone (plain `/ query` field at right); RESOURCES drops the
`workers cap ?↔?` garbage when capacity is unknown and the mem total
(`15.7G / 30.5G`) always reads whole (the gauge shrinks, never slices);
collapsed Waiting/Archived project summaries are indented with their
children; and the Running KPI reads `workers 4` (not `workers 4 of —
slots`) when capacity is unknown.

## Captures

- `mission-control-160x44.png` / `.txt` — wide Overview: header, view tabs
  1–7 with counts + search field, 7-tile framed KPI strip with live values
  (Running 4 · In review 5 · Waiting 6 · Failed 2 · Integrated today 5 ·
  First-pass 10/12; `—` only where the server itself reports null, e.g.
  free-quota headroom for the seeded home), framed project tree with OpenSpec
  changes position, centre session cards + worker state history (axis,
  legend, right state word), right pane (providers, resources, runs,
  sandbox/lease, last update), command line, single key-hint footer with
  mode line (`truecolor · reduced-motion off · 160×44`).
- `mission-control-160x44-side-by-side.png` — mockup (left, owner-approved
  `tui-mission-control-v2`) | build (right) at 160×44, same height.
- `mission-control-160x44-files.png` / `.txt` — wide Files view (tab 7):
  the selected project's file list (`GET /v1/projects/:id/files`) with the
  `▸` selection marker, file sizes, and the preview block below the list
  (`preview README.md` + redacted text content from `files/preview`).
- `mission-control-120x36.png` / `.txt` — medium (120–159): right pane
  hidden behind the `T` toggle; tree + centre panes expand; exact fit.
- `mission-control-100x30.png` / `.txt` — standard (100–119): single pane
  (session) with the pane switcher (`pane: tree · [session] · inspector`),
  shortened KPI labels, exact fit.

Each `.txt` is the `tmux capture-pane -p` plain text of the same frame the
PNG was rendered from (ANSI-stripped truecolor rendering). Row and column
counts were asserted programmatically: 160×44 → 44 rows, max 160 cols;
120×36 → 36 rows, max 120 cols; 100×30 → 30 rows, max 100 cols. No line
exceeds the terminal width at any breakpoint (graceful degradation below
100 cols is covered by unit tests at 70 cols).

## Comparison against the mockup

Binding reference: `docs/brand/tui-mockup-2026-12-15/mission-control-160x44.png`
(owner-approved) and `mission-control.html` (exact colour tokens).
The 160×44 capture reproduces the mockup region order (header → tabs →
framed KPI strip → framed tree/centre/right panes → command line → footer)
and uses the
mockup truecolor tokens. Differences are data-driven only: KPI values are
the seeded server values (R-U04b `overview` verbatim, `—` where the
server reports null), the selected session is the seeded task, and worker
history shows the seeded event stream. After the R-U05b visual-parity
review (items B–K): real box borders in `#2A3852`, uppercase muted pane
titles with right meta, header wordmark `◆ DevWeft / Mission Control`
with centre `Project …` and right pill + counters, 7 framed KPI tiles,
compact tree (live-only groups, `▰▱` change bars, `+ N more · M Specs`),
framed last-2 conversation cards with tagged events, solid `█` history
bars with framed chip legend, separate framed NEXT ACTION / NEEDS
ATTENTION sections, right pane providers/resources/sandbox-lease/last
update, single footer key-hint row, and clamped ages (future timestamps
read `0s ago`; the seeder's fixed epoch is an architect-owned item).
Round 2 additions: shared-edge framing with tee junctions (no `││`, no
`┐┌` KPI junctions), KPI values in state colour + bold, raised active
tab + framed search field, Waiting/Archived collapsed by default
(`▸ ? Waiting (31)` / `▸ v Archived (7)`, expand with `l`/toggle; needs-you
capped at 5 live rows), OPENSPEC CHANGES + VIEWS always visible at
160×44/120×36, human-only centre cards with `×N` collapse of repeated
event lines, one history row per live worker (beta-07/08, gamma-13/14
shown) plus Architect with solid `█` segments, `resets HH:MM · excluded`
only for a paused provider with a known reset (meter when quota data
exists), and a footer starting `Tab panes`. Round 4 polish: one
`conversation unavailable` line; raised `.tab.on` active tab (no bracket
text) + two-column tab separation; plain `/ search` field (no `▢`
glyphs); `workers` with no cap garbage and a whole mem total in
RESOURCES; indented collapsed project summaries; Running KPI
`workers 4` when capacity is unknown.

## How to reproduce

```sh
node scripts/demo/seed.ts --home /tmp/opencode/mc2-home-bk2 --force --epoch now-16h   # disposable home; do not point at the live home
DEVWEFT_HOME=/tmp/opencode/mc2-home-bk2 node packages/devweft/src/main.ts serve --port 0 &
tmux new-session -d -s mc2 -x 160 -y 44
tmux send-keys -t mc2 'DEVWEFT_HOME=/tmp/opencode/mc2-home-bk2 node packages/devweft/src/main.ts tui --port <serve-port>' Enter
tmux capture-pane -t mc2 -p -e   # ANSI capture; -p for plain text
```

Resize the tmux pane to 120×36 / 100×30 for the other breakpoints.

## Pending wiring (honest, not fabricated)

- R-U04b `overview` KPI fields + `FILES` endpoints — **wired** (this
  recapture): the KPI strip reads `reviewQueue` / `firstPassRate` /
  `workerUtilisation` / `freeQuotaHeadroom` / `integrations` plus the
  per-status `taskCounts`, and tab 7 lists/previews/opens project files
  via `GET /v1/projects/:id/files` (+ `/preview`, `/open`). Absent/null
  reads `—`; the next-action/needs-attention lane stays derived from the
  held task rows (labelled in the code path, never presented as server
  data).
- R-U01b `GET /v1/search` + `{rows,total}` paging — **wired** (this
  recapture): `/` search rides the debounced, sequenced `searchGlobal`
  read (real grouped hits from the server; at all-projects scope the
  selected task's project scopes the query), the old "R-U01 seam not
  wired" fallback label is gone (failed reads say `search failed`),
  project/task lists page through `{rows,total}` to the true total, and
  PageUp/PageDown turn the server page on the Tasks pane (scroll
  elsewhere). Verified live against the seeded server.
- R-U03b `GET /v1/spec/changes?project=…` — **wired** (round 3): the
  OPENSPEC CHANGES tree section reads the same source as the `n` picker
  (≤4 rows with `▰▱` progress + `a/b`, `+ N more · M Specs` footer); the
  load re-fires when the selected task's project resolves (the endpoint
  400s without `?project=`). `n` picker behaviour unchanged.
- R-U02 providers/agents — wired through the existing dashboard fixture
  derivation; live rows render when the endpoint returns them.
- `tui.reducedMotion` config key — no schema key exists in the baseline
  config (`loadConfig`/`KEY_SPECS`, outside this task's allowed files);
  reduced motion is honoured from the environment
  (`DEVWEFT_TUI_REDUCED_MOTION`, `TERM=dumb`) and `--no-color`/`NO_COLOR`
  are fully wired.
