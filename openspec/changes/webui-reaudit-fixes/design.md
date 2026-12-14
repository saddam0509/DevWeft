# Design

## Context

See proposal.md — Why. The re-audit defects (RD-01…RD-07, WD-01,
WD-17/18 remainder, WD-19) surfaced against the R-N07/R-N10 web UI.
Constraints: task scope is client-side only (`packages/web/src/**`,
`packages/web/test/**`); no new dependency or ADR change (ADR-019,
ADR-041 stand); the existing `focus-return.ts` helpers and
`http-get.ts` dedupe already implement the patterns the fixes reuse.

## Goals / Non-Goals

**Goals:**
- Every named control meets the 40×40 px (44×44 px at 390 px) floor
  by hit area, without changing the visual glyph/label.
- Inline-form Cancel and view switches restore focus per the R-N07
  pattern, including the leadership and vault confirms that lack it.
- `loadProjects()` rides the one shared in-flight GET so rapid
  navigation cannot race duplicate requests into HTTP 400 (WD-19).
- The `GET /v1/remotes/<project>` 404 stays a quiet empty state.
- The Workers timeline stacks so labels read at 390 px without
  sideways scroll, with ≥40 px rows (44 px at 390 px).

**Non-Goals:**
- No server change in `packages/devweft` — WD-19's root cause is the
  client's unshared duplicate `loadProjects()` calls (dashboard-view
  + AppShell both mount per section switch), not a server defect;
  `GET /v1/projects` is a plain read-scope list route.
- No modal-dialog changes — the re-audit verified they return focus.
- No new capability or dependency; `web-ui` deltas only.

## Decisions

### Hit-area floors via min-size CSS (RD-01, RD-02, RD-05)
`.lc-menu-button` gains `min-width/min-height: 40px`; `.prj-open-link`
gains `min-height: 40px` with padded inline hit area; `.kn-input` /
`.kn-select` raise `min-height` from 36px to 40px. The existing
≤430px media block already lifts `button,input,select` to 44px tall
and widens chip-like buttons to 44px, so the 390px floor follows —
except the menu/open buttons, which the media block must also widen
to `min-width: 44px`. Alternatives (padding only, wrapper spans)
rejected: min-size is the established pattern in this stylesheet and
keeps the glyph centred.

### Focus return by capturing the opener (RD-03, WD-17/18)
Reuse `captureReturnFocus` + `deferredRestoreReturnFocus` from
`focus-return.ts` (already wired in Approvals, Skills, Plugins,
Overlay and TaskDetail requires-review confirms): capture on open,
restore after the cancelling render commits; the helper re-finds a
replaced opener by label text, else the caller falls back to the
view heading. Wire the two gaps: the leadership editor's
`onCancelEdit`/`onCancelConfirm` (container in
`projects-agents-pages.tsx`) and the vault key-removal
`onCancelRemove` (`vault-view.ts` container) — capture when the
confirm/editor opens, restore on cancel. View switches already call
`focusViewHeading` in `shell.tsx`; inline cancels fall back to the
heading when the opener is gone. Alternative (restore synchronously
in the click handler) rejected: React batches the state change, so
the pre-render node is replaced and focus drops again — the deferred
restore exists for exactly this.

### One shared projects load (WD-19, RD-07)
`loadProjects(signal?)` currently `fetch()`es `/v1/projects` directly
while `getJsonShared()` dedupes every other GET. Re-point
`loadProjects` at `getJsonShared('/v1/projects', signal)`: identical
in-flight loads share one fetch, a superseded caller's signal aborts
only its own wait, and the server sees one well-formed request per
in-flight window. This also fixes the AppShell-vs-dashboard-view
double load on every section switch. Server-side fix rejected: the
route is stateless; the 400s came from the browser aborting/racing
duplicate fetches under synthetic fast clicking, and the dedicated
250 ms probe already showed zero errors at human pace.

### Remote 404 is already content-free (RD-06)
`getRemote()` maps 404 `not-found` to `{ ok: true, value: null }` and
no `console.error` exists in `packages/web/src` — the paired console
line in the sweep is the browser's own network log for the 404
response, unavoidable for a request the tab must make to learn there
is no remote. Keep the request; pin the contract with a test that
404 `not-found` yields the empty state and no failure surfaces, and
verify in the re-probe that no console error row remains attributable
to the client. Alternative (skip the request) rejected: the tab
cannot know a project has no remote without asking.

### Stacked timeline at narrow widths (WD-01, RD-04)
At ≤430px the timeline becomes a stacked list: each task row is a
full-width card (label, `aria-label` "Open task ‹id›", state segments
with text labels) at least 44px tall, rendered instead of the 960px
SVG with its inner horizontal scroller; the data table and legend
stay. Implementation lives in `history-view.ts` (choose the stacked
render when the viewport is narrow — a `matchMedia` seam or a prop
driven by the container), with the ≥40px row floor from `ROW_H`
growth at desktop widths. Screen-reader and keyboard behaviour is
unchanged: row labels remain buttons opening the task. Alternative
(shrink the SVG to fit 358px) rejected: 11px labels would shrink
below readable size and overlap.

## Risks / Trade-offs

- [Stacked timeline duplicates the open-task affordance] → the inner
  scroller goes away at narrow widths, so the stacked row is the only
  opener at 390 px; the data-table task links remain as before.
- [`getJsonShared` abort semantics change `loadProjects` failures] →
  aborted waits already surface as a network failure everywhere else;
  callers ignore stale results, pinned by the regression test.
- [Viewport-dependent render could flash on resize] → CSS-only
  switching is preferred where possible; any JS seam re-renders on
  the same state the window chips already use.

## Migration Plan

Client-only; no data migration. Rollback is a plain revert of the
change's commits — no server, schema, or config state is touched.
Verification: `npm run typecheck`, web tests, `npm run check`,
`openspec validate webui-reaudit-fixes --strict`, then re-run
`probe.mjs`/`audit.mjs` from the 2026-12-14b evidence folder against
a fresh build and record before/after rows per defect.

## Open Questions

- None blocking. If the re-probe still records a browser-network
  console line for the RD-06 404, it is documented as unavoidable
  rather than suppressible client-side.
