# Design — R-H01 Web UI Control Center (MM-14, workstream H)

Authority: `DESIGN.md` §04, §06, §07, §09, §10, §11; `brand.tokens.json` → `packages/web/src/tokens.css`
(R-G01, change `brand-design-system`); UX research pack `docs/research/evidence/ux-research-2026-12-13/REPORT.md`
(OP-2/3/4/5/6/8); audit `docs/research/evidence/architecture-product-audit-2026-12-13/REPORT.md` §3.5.
No ADR is edited. No API contract or behaviour changes. No new dependency, token, hex, CDN or paid call.

## Inventory (current build, base `e9d3c39`)

Graphify first: `graphify query "web ui routes navigation dashboard components"` (595 nodes;
verified against source lines below). Shell: `App` in `packages/web/src/main.tsx:1320`,
`AppShell` in `packages/web/src/shell.tsx:507`. All 13 sections are live (`LIVE_SECTION_IDS`,
`sections.ts:73`); the sidebar is one flat list; the phone bar is 5 primaries + More sheet.

| SectionId | View (container) | View module | Endpoints consumed (existing) |
|---|---|---|---|
| dashboard | `DashboardView` (`dashboard-view.tsx`) | flags `GET /v1/dashboard` | `GET /v1/dashboard`, `/v1/events` SSE, `/v1/version` (probe), discovery (`getDiscovery`) for banner |
| tasks | `TasksView` (in `main.tsx`) | `tasks-view.ts` | `GET /v1/tasks?project=`, `GET /v1/tasks/:id`, `GET /v1/tasks/:id/diff`, `POST /v1/tasks` |
| providers | `ProvidersHub` (`providers-hub.tsx`) | `providers-view.ts` | discovery, overlay, `POST /v1/providers/:id/test` |
| setup | `SetupWizard` (`setup-wizard.tsx`) | `setup-view.ts` | discovery/**refresh**, recipes, `POST /v1/setup/plugins/:id/install`, vault keys, provider test |
| roles | `RolesContainer` | `roles-view.ts` | `GET/PUT /v1/roles`, `GET /v1/roles/preview` |
| vault | `VaultContainer` | `vault-view.ts` | `GET /v1/vault/status`, `GET /v1/vault/keys`, commands, export/import |
| recipes | `RecipesContainer` | `recipes-view.ts` | `GET /v1/recipes`, `/:id`, plan/apply/import |
| logs | `LogsView` | `logwindow.ts` | `/v1/events` SSE tail |
| approvals | `ApprovalsView` | review-workflow | `GET /v1/tasks`, review commands |
| skills | `SkillsView` | — | `GET /v1/skills`, paths, commands |
| plugins | `PluginsContainer` | `plugins-view.ts` | `GET /v1/plugins`, `/:id`, commands |
| settings | `SettingsView` (`settings-view.tsx`) | doctor | `GET /v1/doctor`, `/v1/device` |
| about | `AboutView` | — | `GET /v1/about/licences` |

Route table (server): `packages/devweft/src/api/api.ts` `ROUTES` (L336 area); dashboard seam
`DashboardSeam` (api.ts:233) built in `cli/serve.ts` `dashboardView()` (L2920).

### `GET /v1/dashboard` real payload (verified in `serve.ts:2920-3050`)

- `agents[]` — only **leased/running** tasks, with taskId/title/model/role(null)/state/startedAt/attempt.
- `taskCounts` — **all** tasks grouped by status (draft/ready/leased/running/awaiting-review/…).
- `providers[]` — `healthy: true` = signed-in with no active limit pause; `false` = paused;
  `null` = otherwise. **`quotaUsedPct` is always null** (serve.ts:2983-2985 comment).
- `recentEscalations[]`, `freeRuns`/`paidRuns` (launch events by price class), `tokenEconomizer?`.
- Frontend feature-detection: 404/501 → contract fixtures + banner; network failure → unreachable
  state; refresh on task SSE events + 10 s poll (`dashboard.ts:103`, `DASHBOARD_POLL_MS`).

### Defects this change fixes (real data only)

1. **Fabricated sparklines.** `seedSeries(total)` (`feed.ts:47`) invents a bucketed series from
   the current total; tiles render it as a trend. No endpoint returns a time series. DESIGN §06
   "No fabricated values", §07 chart evidence table. → remove series from tiles; delete
   `seedSeries`; no chart added (see Gaps).
2. **Top metrics ≠ §06.** Current tiles: agents running / awaiting review / free runs / paid runs.
   §06 Overview: verified/total scope, running workers, ready reviews, blocked tasks. →
   tiles become: Verified tasks (`done`+`completed` count, "unknown" if absent), Running workers
   (leased+running count), Ready for review (`awaiting-review` count), Blocked tasks (`blocked`
   count). Each tile is a `<button>` drilling into Tasks filtered to that state (existing
   `onViewTasksInState` path).
3. **"Healthy" wording.** §03: never show optimistic "Healthy" when telemetry is unavailable.
   `healthy: true` means only "signed in, no pause reported". → label becomes
   "Signed in — no limit pause reported", chip symbol ✓ (never colour alone); `false` →
   "Limit paused"; `null`/`quotaUsedPct: null` → "Unknown" + "quota — unknown".
4. **Flat navigation.** §06 groups Home/Work/Agents/Providers/Knowledge/Activity/Settings.
   → sidebar groups (below); ids, order-within-group and reachability unchanged; groups are
   always-expanded landmarks (no hidden content, beginner progressive grouping = labels/order,
   not capability hiding — VISION P11).

## Target IA (routes unchanged — every SectionId keeps working)

Before → After (sidebar presentation only; `SectionId` set and `sections.ts` order of ids
unchanged so palette/bottom-bar/tests stay coherent):

```
Overview (dashboard)                      → pinned, ungrouped
WORK
  Tasks (tasks)
  Approvals (approvals)                   [review queue]
AGENTS & PROVIDERS
  Providers (providers)
  Roles (roles)
KNOWLEDGE
  Vault (vault)
  Recipes (recipes)
  Skills (skills)
  Plugins (plugins)
ACTIVITY
  Logs (logs)
SETTINGS
  Setup (setup)
  Settings (settings)
About (about)                             → pinned last, ungrouped
```

Group model lives in `sections.ts` as `SECTION_GROUPS: {id:'work', label:'Work', sections:[...]}`.
`SECTION_IDS` order is preserved (dashboard first, about last) so `sections-live.test.ts` and
palette ordering are unaffected. Sidebar renders group headings (`h2` visually small, `aria`
landmark via `role="group" aria-label`). More sheet on phones lists groups the same way.
Bottom-bar primaries unchanged (dashboard, tasks, logs, approvals, skills).

Label change: `SECTION_LABELS.dashboard` "Dashboard" → "Overview" (palette + sidebar heading
read "Overview"; the route/id and `page-title` hierarchy stay). Tests pin ids, not this string,
except where named in Tasks below.

## Overview redesign (DESIGN §06, OP-3)

Structure (top→bottom, usable at 1280×800):

1. `h1`-level title "Overview" + last-refresh caption (client render time, tabular).
2. **Needs attention** panel (exactly one persistent entry, §06 L112): first-run setup banner
   (existing `firstRunBannerVisible` condition), then counts as links: *N tasks ready for
   review*, *N blocked*, latest escalation reason + time. All from `GET /v1/dashboard` (or
   fixture only behind the existing banner). Empty look reads "Nothing needs attention right
   now" — never a fabricated zero-hero.
3. **Metric tiles** (real counts; `—` "unknown" when state key absent — e.g. a fresh home may
   legitimately have no counts): Verified / Running workers / Ready reviews / Blocked.
   Each is a button → Tasks filtered. No sparkline (no real series).
4. Live agents + board (existing thread/pair behaviour preserved — decorative linking only,
   aria-hidden, dots carry the pair; reduced-motion freezes it).
5. Providers panel (honest chips per Defect 3) + TokenEconomizer panel (verbatim, ADR-042).
6. Recent escalations timeline (existing).

Primary action context (§06): setup incomplete → "Start guided setup" (existing banner);
project selected → "New task" button (existing palette action / Tasks control reused).

## Tasks / review (DESIGN §06 L118, OP-4/OP-5/OP-6)

- Table columns stay real: Task (id+title), State chip, Model, Role, Attempt, Updated.
  Unknown model/role = muted dash "not assigned yet" (existing honest behaviour).
- Add a **status legend** line above the table: the five §03 symbols+labels (Running >,
  Ready +, Review ?, Waiting !, Failed x, Done v, Unknown/Stale ?) — static help text, no new
  data. Chips keep icon+label; colour never alone.
- Sheet: when `status === 'awaiting-review'`, a plain line reads "Implemented — a review pass
  is needed before this counts as verified." After a pass (existing review buttons), copy
  names the protected-branch rule: "Local integration recorded. Merging to a protected branch
  is yours to do in Git — DevWeft never merges it for you." (OP-6; no behaviour change.)
- Filter chips keep counts (real facets). Each row's "why waiting" (OP-4) is shown where the
  API carries it (status); quota/dependency *reasons* have no field on `TaskSummary` today —
  gap listed, not invented.

## Providers (DESIGN §06 L107, OP-7/OP-8)

Rows keep name/kind/URL/models/reviewed badge/test button. Health chip: symbol + label
(✓ Reachable · N models / ⚠ Needs a key / ✕ Not reachable / ✓ Reviewed overlay). Where the
dashboard reports a provider, add the honest line from Defect 3; quota line reads
"quota — unknown" whenever `quotaUsedPct` is null (today: always on the live build).
`healthLabel()` stays the single copy source. No secret ever rendered (unchanged).

## Setup (DESIGN §06 L124, OP-1/OP-2)

Step nav, cards and confirm blocks move to the shared panel/chip styles; first-use glosses:
"Gateway — a service that connects DevWeft to model providers", "Overlay — your reviewed
allow-list of models", "Lease — a time-limited claim so only one worker runs a task".
Copy-only; steps/contracts/persistence untouched. Connection error states already name the
controller; add the home hint text where the failure panel renders ("check `DEVWEFT_HOME`
points at the home `devweft serve` is running with") — copy only, no new probe.

## Shared components & tokens

- Chips: reuse `stateMeta` (`dashboard.ts`) + `StateChip` (exists in `dashboard-view.tsx` and
  JSX-free `state-chip.ts`); providers-view/setup-view keep their local renderers but adopt
  the same classes (`state-chip state-*`) — no new component file needed.
- All colours via existing `tokens.css` custom properties (verified present: `--state-*`,
  `--bg-*`, `--text-*`, `--border-*`, `--glass*`, `--radius-*`, `--space-*`, `--dur-*`,
  `--ease-out`, `--focus-ring`). **No token is missing** for this design; if one proves
  missing during apply, stop and ask the architect (brief rule) — do not add hex.
- Motion: no new animation. Existing `--dur-fast/normal/med` + reduced-motion block cover
  everything; hover transforms on new elements use `--dur-med` and are frozen by the existing
  media query.
- A11y (WCAG 2.2 AA): real `<button>` tiles/links, `aria-pressed`/`aria-current` preserved,
  `:focus-visible` 3px ring exists, ≥44px phone targets (bottom-bar rule), headings in order
  (groups `h2` under page `h1`... page titles are `h2` today with shell `h1` "DevWeft" — keep
  that hierarchy; group headings become `h2` siblings only where the page `h2` already exists,
  else `h3`), live regions unchanged.

## Charts & chat gaps (DESIGN §07 — omitted, with reasons)

| §07 chart | Real series today? | Decision |
|---|---|---|
| Stacked task bars by workstream | taskCounts only (no workstream field) | omit — board columns already show real counts |
| Throughput (verified over time) | no verified timestamps endpoint | omit |
| Worker state timeline | no state-interval endpoint | omit |
| Provider quota meter/timeline | `quotaUsedPct` always null; no reset/freshness fields | omit; show "quota — unknown" |
| CPU/RAM/thermal | no sampling endpoint in web contract | omit |
| Recovery timeline | no lease-epoch endpoint in web contract | omit |
| Chat / agent conversation | no message contract on `/v1/` (MCP-only today) | omit entirely |

Sparkline removal proof: `grep seedSeries packages/web/src` returns only the definition
(plus the dashboard import, which this change deletes).

## Tests changed (markup legitimately changed — named)

- `packages/web/test/dashboard.test.ts` — still passes (model unchanged). Run to confirm.
- `packages/web/test/ui-premium.test.ts` — bottom-bar/grouped-sidebar assertions only if the
  pin breaks; `seedSeries`/sparkline pins updated (deleted series → assert no fabricated
  trend is rendered).
- `packages/web/test/a11y-m11-02.test.ts`, `tasks-view.test.ts`, `providers-render.test.ts`,
  `setup-render.test.ts`, `sections-live.test.ts`, `palette.test.ts`, `review-workflow.test.ts`
  — update only strings pinned to changed markup ("Dashboard"→"Overview", tiles, legend,
  health copy). Each updated test is called out in the finish report.
- New tests: `sections.ts` group model (union = SECTION_IDS, no dupes); dashboard metric model
  (absent state → unknown, not zero); providers honest quota line.

## Verification (exact counts recorded in finish report)

`npm run typecheck`; `npx oxlint --deny-warnings <changed files>`;
`node scripts/check-boundaries.ts`; `npm test --workspace=@devweft/web` (web: `npm run web:test`);
`npm run check`; `npm run web:build` (vite build used by SEA packaging);
`openspec validate webui-control-center --strict`.
Screenshots: Playwright (in `node_modules`) vs local `devweft serve`, scratch `DEVWEFT_HOME`
under `/tmp/opencode/`, 127.0.0.1 only — dark/light × Overview/Tasks × 1280/390 (8 shots) in
`docs/research/evidence/webui-control-center-2026-12-13/`.

## Open questions (for architect, non-blocking)

1. §06 "current architect / lease epoch / standby" has no field on the dashboard seam — omitted
   (gap). Confirm OK to leave for a later backend change.
2. Scope denominator for "verified/total" (§06): no approved-scope total exists; tile shows the
   verified count with total = sum of taskCounts labelled "tasks total", or "unknown" if absent.
   Confirm wording acceptable.
