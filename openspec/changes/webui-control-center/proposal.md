# Proposal

## Why

MASTER-PROGRAMME MM-14 ("Web UI Control Center redesign", workstream H, task R-H01) requires the
Web UI to become an actionable control center per root `DESIGN.md` §06, on the R-G01 brand tokens
already integrated (`brand.tokens.json` → `packages/web/src/tokens.css`, archived change
`brand-design-system`). A-MM-10 audit (2026-12-13) classifies the current Web UI as
"Implemented, unverified … MM-14 redesign not started"; the UX research pack (R-F01, MM-13)
derives the top opportunities OP-3 (Overview answers setup/attention/blocked above the fold),
OP-4 (blocked rows name reason + freshness + next action), OP-5 (review ≠ verified must be
visibly different states), OP-6 (merge-to-protected-branch is the human's, pre-empted at the
review surface) and OP-8 (no optimistic status from stale telemetry: unknowns render "unknown",
never "healthy").

Inventory of the current build (see `design.md` §Inventory for the full evidence):

- 13 live sections in one flat sidebar (Dashboard, Tasks, Providers, Setup, Roles, Vault,
  Recipes, Logs, Approvals, Skills, Plugins, Settings, About); phone bottom bar has five
  primary + a More sheet. Every route is **kept** — this change regroups and restyles, it does
  not remove or rename any `SectionId`, API contract or behaviour.
- The Dashboard ("Overview") renders four stat tiles whose sparklines are **fabricated**
  (`seedSeries()` in `feed.ts` derives a plausible-looking trend from the current total). No
  real time-series endpoint exists (`GET /v1/dashboard` returns aggregate counts only), which
  violates DESIGN §06/§07 ("No fabricated values") and audit OP-8. The tiles also show
  free/paid *runs* instead of the §06 top metrics (verified/total scope, running workers, ready
  reviews, blocked tasks).
- "Healthy" is shown for a provider whenever the dashboard payload says `healthy: true`
  (signed-in, no pause — `serve.ts` `dashboardView()`); quota/reset/freshness fields do not
  exist on the dashboard seam today, so the honest label is the signed-in/pause fact plus an
  explicit "quota — unknown".

## What Changes

- **Regrouped navigation (same 13 section ids, same routes).** The sidebar presents the
  sections under DESIGN §06 group headings — Work (Tasks, Approvals), Agents & providers
  (Providers, Roles), Knowledge (Vault, Recipes, Skills, Plugins), Activity (Logs),
  Settings (Setup, Settings) — with Overview and About ungrouped (pinned first / last).
  Progressive disclosure for beginners: groups are plain landmarks (all sections reachable by
  keyboard without expanding anything; groups never hide content). The phone bottom bar and
  More sheet keep the same five primaries. The command palette keeps working (labels unchanged
  except Dashboard → "Overview" heading text; `SECTION_LABELS` key `dashboard` becomes
  "Overview" — palette test pins stay by id).
- **Overview redesign from real endpoints only.** `GET /v1/dashboard` (real 200 path) plus the
  existing discovery probe for the setup banner. Top metrics per DESIGN §06: verified tasks
  (done count), running workers (leased+running agents), ready reviews (`awaiting-review`
  count), blocked tasks (blocked count) — with "unknown" (`—`) when a count is absent, never a
  guessed zero. Metrics are links that drill into the Tasks view filtered to that state.
  A "Needs attention" panel lists the §06 actionable items in one place: first-run setup
  (existing banner condition), escalations (real `recentEscalations`), ready reviews,
  blocked tasks. The existing fixture/200 feature-detection, SSE + 10 s poll refresh, board
  columns, live agent cards, provider health and TokenEconomizer panel are preserved.
  **The decorative sparklines are removed** (`seedSeries` is deleted; no chart is drawn
  without a real series — see design.md gap list).
- **Tasks/review restyle.** Table keeps ID, title, state chip, model, role, attempt, updated
  (real API fields; unknown model/role already render the muted dash). Add a plain-language
  status legend (state chip = symbol + label + colour, per DESIGN §03 table) above the table.
  The task sheet gains an explicit review-vs-verified line: `awaiting-review` reads "implemented
  — needs review to be verified", and after a pass the sheet copy names that protected-branch
  merge stays the human's in Git (OP-6) — integration actions themselves change no behaviour.
- **Agents/Providers restyle.** Providers hub rows adopt the shared card/chip components:
  health chip shows a square symbol + label ("Reachable", "Needs a key", "Not reachable",
  "Reviewed overlay") and, where the dashboard reports `healthy`, the honest wording
  "Signed in — no limit pause reported" / "Limit paused" / "Unknown". A "quota — unknown"
  line states plainly when `quotaUsedPct` is null (today always, since the seam returns null)
  instead of a percent. No secret is ever displayed (unchanged).
- **Setup restyle.** Wizard step nav and cards adopt the same shared components and copy
  glosses for first-use terms (gateway, overlay, lease) per OP-2. No step, contract or
  persistence behaviour changes.
- **Shared components + a11y.** One `stateMeta`-driven chip (already the pattern) is reused
  everywhere instead of per-view copies; all new interactive elements are real `<button>`s
  with visible focus, ≥44 px targets on phones, keyboard reachable, `prefers-reduced-motion`
  respected (CSS block already covers new animation-free markup), and both themes use only
  existing `tokens.css` tokens (no new hex, no second palette, no CDN, no new dependency).
- **Charts/chat gap list.** No chart is added: no endpoint returns a usable time series
  (throughput, worker-state intervals, CPU/RAM sampling, recovery timeline all lack real
  seams — listed in design.md). No chat UI: no real conversation contract exists on any
  route today (task-scoped message streaming is not on the consumed `/v1/` surface), so
  DESIGN §07 chat stays out per the brief.

Out of scope: any API/route/contract change; renaming or removing sections; new npm
dependency; new tokens (a missing token is raised to the architect, not invented); editing
ADRs, `DESIGN.md`, `brand.tokens.json`, TUI, website, status/handover/programme files;
committing, pushing, merging or archiving (architect does that); `packages/website` and
`packages/devweft/src/tui`.

## Capabilities

### Modified Capabilities

- `web-ui`: sidebar grouping + Overview metrics/attention/no-fabricated-sparklines,
  Tasks legend + review-vs-verified sheet copy, Providers honest health/quota wording,
  Setup shared-component restyle — all within the existing routes, endpoints and tokens.

## Impact

- Files (Web UI only): `packages/web/src/sections.ts` (group model), `packages/web/src/shell.tsx`
  (grouped sidebar + More sheet groups), `packages/web/src/palette.ts` (label Dashboard→Overview),
  `packages/web/src/dashboard-view.tsx` (metrics, attention panel, sparkline removal),
  `packages/web/src/feed.ts` (delete `seedSeries`), `packages/web/src/primitives.tsx`
  (StatTile without series), `packages/web/src/tasks-view.ts` (legend + sheet copy),
  `packages/web/src/providers-view.ts` + `providers-model.ts` (honest chips),
  `packages/web/src/setup-view.ts` (shared cards/glosses), `packages/web/src/styles.css`
  (control-center styles using existing tokens), tests in `packages/web/test/` updated only
  where markup legitimately changed (named in `design.md`).
- No new dependency, no paid call, no telemetry, no contract change. Screenshots via Playwright
  (already in `node_modules`) against a local `devweft serve` with a scratch `DEVWEFT_HOME` on
  loopback only; saved under `docs/research/evidence/webui-control-center-2026-12-13/`.

## Traceability

- **MASTER-PROGRAMME**: MM-14 (requirement), workstream H, task R-H01, Gate D (brand).
- **DESIGN.md**: §03 (status = label + symbol + colour; never optimistic "Healthy"), §04
  (224–256 px nav, 56 px top bar, tokens only), §06 (navigation groups, Overview metrics,
  Tasks/review, Agent/provider pages, onboarding), §07 (charts/chat only with real contracts),
  §09 (motion tokens, reduced motion), §10 (WCAG 2.2 AA gates), §11 (inspect → specify → implement).
- **PRD**: DW-003 (terminal-first with local web UI), DW-021 (accessibility), DW-024
  (observability/status legibility), DW-006 (setup/providers honesty), DW-001 (one brand).
- **ADR**: ADR-018 (loopback API unchanged), ADR-019 (React/Vite web UI, strict CSP), ADR-036
  (OpenSpec workflow), ADR-041 (premium UX decisions; palette authority already re-pointed by
  R-G01), ADR-042 (TokenEconomizer panel preserved verbatim).
- **EXECUTION.md**: scenario 8 (approval honesty) and scenario 1/10 (plan→produce) exercised
  through the redesigned surfaces; no scenario text changes.
- **GitHub issue**: none yet (lead architect opens at integrate time).

## Owner approval

None required: restyle within existing tokens/routes, no new dependency, no spend, no install,
no protected setting. Escalate before: any new token/hex, any new endpoint, any token-missing
question (per brief: ask the architect, do not invent).
