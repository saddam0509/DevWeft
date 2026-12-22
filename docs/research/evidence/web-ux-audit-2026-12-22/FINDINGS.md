# Web app UI/UX audit — 2026-12-22

Method: installed build `1048684`, real controller and store (projects `alpha`, `m01`), Playwright Chromium from the repo's existing dev dependency, every sidebar area and tab at 1440×900 and 390×844 (`audit.mjs`). 32 screens. Console errors, horizontal overflow and unlabelled controls recorded per screen (no overflow, no unlabelled controls found). Screens referenced below are in `before/`.

## Pass 1 (this change: `web-ux-pass-1`)

| id | Screen | Finding |
|---|---|---|
| U01 | Overview | Metric chips run label, value and hint together ("First-pass1/1first verdict decides", "Workers0capacity —", "Integrated today014-day trend below") and wrap into two ragged rows. |
| U02 | Overview | The "14-day trend" is a raw text list `2026-12-09: 0 · 2026-12-10: 0 · …`, not a chart. |
| U03 | Overview | Lifecycle stepper mixes weights and sizes per step, its arrows float, and "5. Deploy" wraps alone onto a second line. |
| U04 | Overview | "Dependency flow" is three unconnected buttons (Plan, Implement, Review) with no arrows or state. |
| U05 | Overview | "View all 1 tasks" (plural). |
| U06 | Overview, Agents, Activity | Failure reasons are raw event-kind lists ("completed, exited-without-report, completed, exited-without-report, retries-exhausted"). |
| U07 | Activity | Live log lines show `kind actor <event id>`; the numeric id is meaningless to the owner and the task id is missing. |
| U08 | Settings › General | Architect plan contradicts itself: "Active architect: none" carries a `primary` badge, Hand-back says "The primary is active", and "No architect model is listed" appears twice. |
| U09 | Agents, Settings | Home paths shown inconsistently: some `~/…`, others `/home/<user>/…` (opencode executable, store path, snapshots). |
| U10 | Workers | Mixed empty markers: "- Vacant", "— not reported", "—". |
| U11 | Setup | "Scanned 2026-12-22T15:30:30.609Z" raw ISO time; Test actions sit in unlabelled columns. |
| U12 | Expired link | The one-time-link-expired page is unstyled browser-default HTML. |
| U13 | Providers › Models | `omniroute/coding-free-fallback` shows "not eligible — no-tool-calls" while the scheduler leases it (R-V11 overlay rescue); `/v1/catalogue` answers 404 with no catalogue and the page logs a console error. |

## Pass 1 result

Re-run of `audit.mjs` against a binary built from this change (screens in `after/`): U01–U13 fixed as specified; the only remaining console error is the Learn mission-progress 404 (later pass). Architect review added: an all-zero trend is one line instead of empty bars, single-event log reasons read as phrases, and the architect fix hint sits in its banner.

## Later passes (recorded, not in pass 1)

- Activity: visiting each Knowledge tab records a manual `knowledge synced` event, flooding the live log (4 per visit).

- Learn: very long page; every path repeats `pack.local-projects` and loud MISSING LOCALLY badges; mission progress 404 logs a console error before enrolment.
- Setup: dense tables, long explanatory paragraph; gateway rows lack a column header for the action.
- Workers timeline: bar labels overlap at segment edges.

## Pass 2 (change `web-ux-pass-2`)

Audit additions: phone width through the bottom bar and More sheet, and the light theme at desktop (`audit2.mjs`; screens in `pass2-before/`). No horizontal page overflow at either width.

| id | Screen | Finding |
|---|---|---|
| V01 | Learn | Very long page; every path card repeats `pack.local-projects` with its full description; loud MISSING LOCALLY badges on every card; mission-progress 404 logs a console error before enrolment. |
| V02 | Activity | Groups of four `knowledge synced (manual)` events. First read as caused by viewing Knowledge; the real cause (found in implementation, matches the audit's three controller restarts) is `serve` registering each project twice at startup and labelling the startup index `manual`. Fixed: once per project, reason `startup`. Viewing Knowledge was verified side-effect free. |
| V03 | Setup, Knowledge › Design companions | Long glossary paragraph up front; detection detail is raw text with `/home/<user>/…` paths ("not-found: connection refused on loopback; … — found: install path exists; od — found: /usr/bin/od on PATH"). |
| V04 | Agents › Workers | State-history bar labels overlap at segment edges. |
| V05 | Phone | Providers, Registered agents and Setup tables are clipped inside their cards with no scroll cue; live log lines are clipped instead of wrapping; the Settings tab row clips "Local models". |
| V06 | Light theme | Warning badges (MISSING LOCALLY) look low-contrast on the light surface; must meet 4.5:1. |

### Pass 2 result

Re-run of `audit2.mjs` against a binary built from this change (`pass2-after/`): no console errors at either width (the Learn progress 404 is gone), no page overflow, V01–V06 fixed. Architect review added the startup sync label (`startup`, not `manual`, pinned in `serve-knowledge.test.ts`) and a light-theme pack-card background (the dark-tuned black wash read as heavy grey).
