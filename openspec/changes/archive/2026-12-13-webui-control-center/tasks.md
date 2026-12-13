# Tasks — R-H01 Web UI Control Center (MM-14, workstream H)

Work only in `packages/web` + this change + `docs/research/evidence/webui-control-center-2026-12-13/`.
No commits/push/merge/archive. Skills: `openspec-propose`, `openspec-apply-change`, `graphify`,
`frontend-ui-engineering` (loaded exactly).

## Correction round (architect review 2026-12-13) — PROGRESS NOTE

Context >75% when this round started; this note (plus §Done below) is the resume
contract for a fresh session. Trade-offs accepted by the architect 2026-12-13:
(1) architect/lease-epoch stays a recorded gap (no backend contract); (2) "Verified
tasks" tile needs no denominator; drill to `done` stays.

Correction work [steps 8–12]: §8 real-data screenshots, §9 flat surfaces, §10
unknown-tile rendering, §11 phone tiles 2×2 + bottom-bar clearance, §12 recheck +
report. Superseded pins to re-verify (aurora tests in ui-premium/motion; e2e
bottom-clearance test in ui-premium.test.ts).

CORRECTION ROUND COMPLETE 2026-12-13 (resume note for reviewers):
- §9 flattened: AuroraLayer + .aurora-* CSS deleted; --glass/--glass-bar and
  backdrop-filter removed from every app surface incl. phone bottom-bar;
  body/sidebar/cards flat --bg-base/--bg-surface (screenshots confirm).
- §10 unknown tile: short `—` + VISIBLE "unknown" word in a non-sr-only span;
  same words in the span's aria-label ("<label>: unknown").
- §11 phone: `.kpi-row` is a 2-col grid at ≤720px (2×2 for 4 tiles);
  bottom-bar clearance 72px → 78px (bar's measured height at 390px) in
  app-shell padding, shell-main padding and root scroll-padding.
- Verified lifecycle: controller uses reviewed/integrated/approved-merge
  (not done/completed); overviewMetrics counts all five keys; stateMeta,
  StateChip icon and the sheet reviewNote widened likewise (+2 tests).
- §8 evidence re-captured with REAL data (project demo, 8 tasks:
  draft 5 / retryable 3; tiles honestly unknown; Tasks legend + sheet
  verified). Unreachable without a real agent: awaiting-review,
  running/leased, blocked, reviewed/done — all need the worker/skill/
  model path (local/llama3.1:8b exits without reporting; no legal CLI
  verb transitions into them). Recorded as gaps, not faked.
- One pre-existing lint error fixed in passing (unused React in the
  ui-premium render helper). Checks: typecheck 0, oxlint 0, boundaries
  ok, web 378/378, npm run check 2110 (2081 pass, 0 fail, 29 skip),
  web build ok, openspec strict valid.

Scratch home: `/tmp/opencode/r-h01-home-screens` (DEVWEFT_HOME). Seed via REAL CLI
only — never hand-edit the DB: `devweft project add demo <fresh git repo>` then
`devweft task plan --project demo --title ... --objective ...` per state; reach
done/awaiting-review/blocked/running only via real lifecycle commands (lease needs
a worker claim; try `devweft supervise`/worker commands, else record the gap).
Screenshots: Playwright (in repo `node_modules/.bin/playwright`); serve must be
reachable — `devweft serve` binds 127.0.0.1 ephemeral; the UI URL is one-time:
GET it via Playwright `page.goto(uiUrl)` ONCE per browser context, then keep that
context/page for all shots (reloads reuse the session cookie). Theme via the app's
own `localStorage['devweft-theme']` then reload. Views: Overview `#dashboard-heading`;
Tasks `#tasks-heading`; sheet screenshot: open a task row.

`node`/`npm` on PATH fail (ModuleNotFoundError) — prefix every command with
`export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"`. `node_modules` in this
worktree is a symlink to `~/Projects/DevWeft/node_modules` (untracked, expected).

Flat surfaces (§9): REMOVE the aurora layer component + its CSS (shell.tsx
`AuroraLayer`, styles.css L98–142 block + reduced-motion `.aurora-blob` rule);
drop `backdrop-filter` where it only frosted the glow (`.panel`, `.sidebar`,
`.stat-tile`, topbar L393 area, L899 area used by toasts/sheet) — keep the blur
only on `.bottom-bar`/glass bars IF flat-token based (see tasks.md §9). Body
background = `--bg-base`; sidebar/cards = `--bg-surface` flat. Skeleton shimmer
gradient (L553) is a loading pattern, not brand artwork — keep. Thread gradient
(L877) is a 1px accent line — keep.

Unknown tile (§10): StatTile unknown branch renders short `—` + visible
"unknown" sublabel inside `.stat-value`/`.stat-label`, same words in the
accessible name (sr-only already says "unknown" — make it visible text too).

Phone tiles (§11): `@media (max-width:720px)` — `.kpi-row` grid 2 columns
(`grid-template-columns: 1fr 1fr`), `min-width:0` on tiles; bottom-bar clearance:
the shell main already has padding-bottom calc(72px + safe-area) at L1570/L1622 —
VERIFY against the real rendered app at 390 (bar height = padding .35rem +
items + safe-area); if the last card is covered, raise to the computed bar
height; the e2e test `phone bottom-bar clearance` in ui-premium.test.ts pins
root scroll-padding + main padding — keep it green.

Final checks (exact counts into the report): `npm run typecheck`;
`npx oxlint --deny-warnings <changed>`; `node scripts/check-boundaries.ts`;
`npm run web:test`; `npm run check`; `npm run web:build`;
`openspec validate webui-control-center --strict`; then `send_session` the report
to architect `92f67aac`. No commit/push/merge.

## 1. OpenSpec
- [x] 1.1 Create change `webui-control-center` (proposal, design with inventory + target IA
      and chart/chat gaps, delta on `web-ui`, tasks) tracing MM-14, ADRs, DESIGN.md.
      Proves: `openspec validate webui-control-center --strict` (zero warnings).
- [x] 1.2 Confirm no token is missing from `tokens.css` for this design (grep verified in
      design.md); if missing during apply, ask architect `92f67aac` — do not add hex.

## 2. Navigation grouping
- [x] 2.1 `packages/web/src/sections.ts` — add `SECTION_GROUPS` (Work / Agents & providers /
      Knowledge / Activity / Settings) reusing the existing ids; `SECTION_IDS` order unchanged.
      Proves: new unit test (union = SECTION_IDS, no dupes) + `sections-live.test.ts`.
- [x] 2.2 `packages/web/src/shell.tsx` — grouped sidebar (headings are landmarks, never hide
      sections) + grouped More sheet; collapsed rail keeps aria labels.
      Proves: `ui-premium.test.ts`, `a11y-m11-02.test.ts` (update only pinned markup).
- [x] 2.3 `packages/web/src/palette.ts` — `SECTION_LABELS.dashboard` → "Overview" (id unchanged).
      Proves: `palette.test.ts`.

## 3. Overview control center
- [x] 3.1 `packages/web/src/feed.ts` — delete `seedSeries` (fabricated trend); keep
      `sparklinePoints` helpers (unused removal only if nothing imports them).
      Proves: `grep seedSeries packages/web/src` empty; typecheck.
- [x] 3.2 `packages/web/src/dashboard-view.tsx` + `primitives.tsx` — four §06 metric tiles
      (verified / running workers / ready reviews / blocked) from `taskCounts`, absent →
      `—` unknown; tiles are buttons drilling to Tasks via existing `onViewTasksInState`;
      no sparkline rendered. Proves: new model test + `dashboard.test.ts`.
- [x] 3.3 Needs-attention panel (setup banner condition, review/blocked counts, latest
      escalation) with honest empty state. Proves: `dashboard.test.ts` scenarios.
- [x] 3.4 Provider health copy: "Signed in — no limit pause reported" / "Limit paused" /
      "Unknown" + "quota — unknown" when `quotaUsedPct` is null; never "Healthy".
      Proves: dashboard/providers render tests (updated pins named in finish report).

## 4. Tasks / review restyle
- [x] 4.1 `packages/web/src/tasks-view.ts` — status legend (symbol+label) above the table;
      sheet copy: awaiting-review = implemented-but-not-verified; protected-branch merge
      stays the human's in Git. No behaviour change.
      Proves: `tasks-view.test.ts`, `review-workflow.test.ts` (update only pinned strings).

## 5. Providers & Setup restyle
- [x] 5.1 `packages/web/src/providers-view.ts` + `providers-model.ts` — shared chips,
      honest quota line, health copy single-sourced in `healthLabel`.
      Proves: `providers-model.test.ts`, `providers-render.test.ts`.
- [x] 5.2 `packages/web/src/setup-view.ts` — shared card/chip styles + first-use glosses
      (gateway, overlay, lease); copy only. Proves: `setup-render.test.ts`, `setup-model.test.ts`.

## 6. Styles (tokens only)
- [x] 6.1 `packages/web/src/styles.css` — control-center classes (groups, tiles-as-buttons,
      legend, attention panel) using existing `tokens.css` tokens only; no new hex;
      reduced-motion block still covers everything; ≥44px phone targets preserved.
      Proves: `tokens-contrast.test.ts`, `brand-parity.test.ts`, `ui-premium.test.ts`.

## 7. Verification (exact counts in finish report)
- [x] 7.1 `npm run typecheck`; `npx oxlint --deny-warnings <changed files>`;
      `node scripts/check-boundaries.ts`; `npm test --workspace=@devweft/web`;
      `npm run check`; `npm run web:build`; `openspec validate webui-control-center --strict`.
- [x] 7.2 Playwright screenshots (dark/light × Overview/Tasks × 1280/390) vs local
      `devweft serve` with scratch `DEVWEFT_HOME` on 127.0.0.1, saved under
      `docs/research/evidence/webui-control-center-2026-12-13/`.
- [x] 7.3 Finish Agent Manager task `6434561d` + `send_session` report to architect
      `92f67aac` (IA before/after, files changed, check counts, screenshot paths, gaps,
      `Skills applied:`, open questions). No commit/push/merge/archive.

## 8. Correction: real-data evidence
- [x] 8.1 Seed scratch home via real CLI only: project + tasks in ready, awaiting-review,
      blocked, done (running/leased if a legal lifecycle path exists; else record gap).
      Proves: `devweft task list --project demo` output strings in the report.
- [x] 8.2 Re-capture Overview + Tasks dark/light at 1280/390 + one Tasks detail sheet into
      `docs/research/evidence/webui-control-center-2026-12-13/` (same filenames + sheet).
      Proves: visual inspection of tiles, attention panel, legend, sheet notes.

## 9. Correction: flat app surfaces
- [x] 9.1 Remove aurora layer (`AuroraLayer` in shell.tsx) + its CSS; body/sidebar/cards on
      flat `--bg-base`/`--bg-surface`; drop backdrop blur except flat glass bars.
      Proves: grep aurora in src = only tokens.css defs; screenshots flat; AA test green.

## 10. Correction: honest unknown tile
- [x] 10.1 StatTile unknown → short `—` + visible "unknown" sublabel; same words in
      accessible name. Proves: dashboard/ui tests green; screenshot readable.

## 11. Correction: phone tiles + bottom-bar clearance
- [x] 11.1 `@media (max-width:720px)`: `.kpi-row` 2×2 grid; main padding-bottom =
      bottom-bar height + safe-area inset (verify rendered, keep clearance test green).
      Proves: 390 screenshots; ui-premium clearance test.

## 12. Correction: recheck + report
- [x] 12.1 Full check suite with exact counts (see PROGRESS NOTE) + `send_session` report
      to `92f67aac`. No commit/push/merge.
