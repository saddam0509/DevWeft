# Web UI re-audit fixes (R-N12 / IMPL b342cbb7) — re-probe evidence

Date: 2026-12-14. Change: `webui-reaudit-fixes` (OpenSpec strict-valid;
PRD DW-003/DW-021/DW-024; ADR-019/ADR-041). Fixes the 2026-12-14b
re-audit residuals RD-01…RD-07, WD-01 and the WD-17/WD-18 remainder,
plus the WD-19 root cause found during this work.

**Build audited:** local integration baseline (`95aeefa`, R-N11 merge)
plus this change, `npm run web:build` + SEA `dist/devweft` built with
Node v26.15.0, served on a **copy** of the review test home
(`~/.local/opt/devweft-review/devweft-home-real2` → `/tmp` scratch
home). Every server was stopped by PID. The owner's running controller
was never touched.

**Scripts (this folder contains their outputs):**
- `audit.mjs` / `probe.mjs` — the 2026-12-14b scripts, re-run verbatim
  (`AUDIT_OUT` pointed here): `findings.json`, `probe-findings.json`,
  `screenshots/`.
- `rn12-http-probe.mjs` — role-based follow-up probe (hidden paths:
  leadership editor/confirm cancel, Knowledge submit, task sheet,
  vault). Captures full URLs of HTTP ≥ 400 and post-cancel
  `activeElement`.
- `rn12-audit-replay2.mjs` — faithful replay of audit.mjs's exact
  390-viewport sequence (nav buttons skipped, delayed responses keep
  accumulating, dialogs cancelled between clicks) with full URLs and
  response bodies. This is what identified the WD-19 root cause.

## WD-19 root cause (found by `rn12-audit-replay2.mjs`)

The audit's truncated label `HTTP 400 /v1/projects` (audit.mjs:331
slices the URL to 120 chars from `/v1/`) is really
`POST /v1/projects` with an empty `id`: the index-click sweep opens the
shell's Register-project form and clicks its submit with all fields
empty. `registrationBody()` in projects.ts explicitly has "no
client-side validation beyond trimming", so the empty submit POSTs and
the server answers 400 `invalid project id ""` (serve.ts:4329). The
audit attributes the delayed response to whichever control it clicks
next ("Review: 5", "All 10", "Choose architects"), which is why it
looked like fast-navigation noise.

**Fix:** `registerProject()` in api.ts now fails locally with
"Project id is required." / "Repository path is required." when either
is empty — no wire request, no 400, the form keeps every field.
Regression pinned in `packages/web/test/webui-audit-fixes.test.ts`
(no POST reaches the wire; concurrent `loadProjects()` deduped; empty
project ids never fetch).

**Replay after fix:** 0 HTTP ≥ 400 across Overview, Tasks (35
interactives), Agents/Workers, Providers, Knowledge, Settings,
Activity at 390. Audit after fix: `http` findings 4 → 1 (only the
RD-06 404 below), `console` 4 → 1.

## Before/after rows per defect

| Defect | Before (2026-12-14b) | After (this run) |
|---|---|---|
| RD-01 “More actions for ‹id›” 29px wide | small-target 29×40 (29×44 at 390) on every task-row viewport | **0 rows** — `.lc-menu-button` ≥40×40 (44×44 ≤430px) |
| RD-02 “Open project ‹name›” 29px wide | small-target 29×40 / 29×44 at 390, all viewports | **0 rows** — `.prj-open-link` ≥40px hit area (44px ≤430px) |
| RD-05 Knowledge input/select 36px tall | small-target 320×36 / 84×36, all viewports | **0 rows** — `.kn-input`/`.kn-select` min-height 40px |
| RD-04 timeline row buttons 30px tall | small-target 130×30 (desktop+phone rows) | **0 rows** — `ROW_H` 40 (hit rect 40px); rows ≥40px, 44px at 390 |
| WD-01 timeline at 390 | `beyondViewport=[history-svg right=976 …]`, inner scroller | `pageOverflow=false beyondViewport=[] innerScrollers=[]` (probe WD-01); stacked full-width list at ≤430px |
| RD-03/WD-17 remainder | leadership/vault inline confirms never captured the opener | capture-on-open (`captureReturnFocus`), restore-on-cancel (`deferredRestoreReturnFocus`) wired in `projects-agents-pages.tsx` + `vault-view.ts`. Live 390 probe: after editor Cancel and after confirm Cancel, `activeElement=BUTTON "Choose architects"`. Vault live check blocked by locked scratch vault; wiring pinned by unit tests + same helper live-verified on leadership. |
| RD-06 `GET /v1/remotes/<project>` 404 | 1 http row + 1 console row at 390 | Still 1+1 — by design below |
| WD-19/RD-07 intermittent 400s | 3 http rows + 3 console rows at 390 | **0 rows** — empty registration submit no longer POSTs (see root cause above); replay + audit both clean |

Small-target totals: 197 → 44 rows. The 44 remaining are all the
`Skip to main content` skip link (1×1 by design, pre-existing, not an
RD defect). `focus-lost` rows: 47 → 47 (same set; the audit measures
the *clicked* control unmounting at index coordinates, while RD-03's
manual role-based verification passes — see the Cancel rows above).
Total findings: 783 → 624; `added` keys are 3 new focus-lost labels at
390 (index-click coordinates shuffled by the stacked timeline), no new
http/console/small-target classes.

## RD-06 note

The request is kept intentionally: the project tab cannot know there
is no remote without asking. `getRemote()` already maps the 404
`not-found` to `{ ok: true, value: null }` (an empty state, never a
failure) and there is no `console.error` in `packages/web/src` — the
paired console line is the browser's own network log for the 404
response, which no client code can suppress. Pinned by test in
`webui-audit-fixes.test.ts`.

## Screenshots

Fresh-build shots from this run, all < 300KB, in `screenshots/`
(task sheet/menu, Knowledge search, leadership, projects, Workers
history at 1440 dark/light and 390), e.g.:

- `probe-113-task-sheet-1440-dark.png`, `probe-127-task-sheet-1440-light.png`, `probe-169-task-sheet-390.png`
- `probe-103-knowledge-search-1440-dark.png`, `probe-159-knowledge-search-390.png`
- `probe-105-leadership-1440-dark.png`, `probe-119-leadership-1440-light.png`
- `probe-170-wd01-workers-390.png`
- `shot-55-agents-workers-390.png`, `shot-54-tasks-reviews-tasks-390.png`, `shot-56-projects-390.png`

## Gates

- `npm run typecheck` — clean
- `node --test packages/web/test/*.test.ts` — 636 pass
- `npm run check` — 2256 pass, 29 skipped, 0 fail
- `openspec validate webui-reaudit-fixes --strict` — valid
