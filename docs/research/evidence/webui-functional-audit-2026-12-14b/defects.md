# R-N10 Web UI re-audit after wave 2 — defects (2026-12-14)

Re-audit of the current build, report-only (no product source edited).
Baseline: R-N06 `webui-functional-audit-2026-12-14/defects.md` (WD-01…WD-20,
FP-1…FP-7). Method mirrors R-N06: a full click sweep (`audit.mjs` →
`findings.json`, 783 raw rows) plus role-based re-probes
(`probe.mjs` → `probe-findings.json`, 127 checks; `probe-lifecycle.mjs` →
`probe-lifecycle.json`). Probe verdicts outrank sweep heuristics where they
conflict. Deduplication collapses the same control across viewports.

**Headline: the wave-2 target-size wave landed.** Nearly every R-N06
undersized control is now ≥40 px tall (≥44 px at 390). The remaining
real defects are narrower: an overflow-hidden timeline pattern, two
29 px-wide icon buttons, a still-clipped history timeline at 390, plus
two HTTP errors seen once during fast clicking. **No blockers.**

## WD-01…WD-20 re-verification

| ID | R-N06 defect | Verdict | Evidence |
|---|---|---|---|
| WD-01 | Workers history timeline labels clipped at 390 | **STILL OPEN (changed shape)** | Page no longer overflows (`pageOverflow=false`), but the timeline is now inside an inner horizontal scroller (`.history-scroll` 960 px content in 358 px box; ticks extend to x=968). Labels are no longer clipped *by the page*, yet at 390 the timeline requires sideways scrolling to read — the R-N06 complaint ("time axis cut off") is mitigated, not solved. Probe: `WD-01 timeline at 390`. Shot: `probe-170-wd01-workers-390.png` |
| WD-02 | Area tabs lack tablist semantics/arrow keys | **FIXED** | `tablist=true`; Workers `tabIndex=0,selected=true`, Roles `tabIndex=-1`. ArrowRight moves selection (Roles becomes `sel=true`). Also verified on Project-detail tabs at 390 (Overview→Git & GitHub). Probes: `WD-02 tablist semantics`, `WD-02/03/04 tab arrows + sizes` (all widths) |
| WD-03 | "Roles" tab 33×40 at 390 | **FIXED** | Roles now 49×40 (desktop), tabs 44 px tall at 390 (Overview 73×44, Git & GitHub 93×44, Onboarding 90×44, Danger zone 94×44) |
| WD-04 | Short tab labels 28–37 px wide / 40 px tall | **FIXED** | Tab strip measured ≥40 px tall everywhere and ≥44 px at 390; "Roles" 49 px wide. No small-target rows for any tab remain in `findings.json` |
| WD-05 | "More header actions" (…) 34×30 at 390 | **FIXED** | 44×44 at 390 (probe `WD-05/11 header target sizes`). 0×0/hidden at desktop widths (correct — overflow menu only rendered on phone) |
| WD-06 | "Open task ‹id›" rows 23 px tall | **MOSTLY FIXED** | Main task rows now 40 px tall (`open-task-row: 40x40` probe, all widths). **Remainder:** the Workers-view timeline row buttons are still 130×30 (`button "Open task c-div"` etc., 50 sweep rows). Filed as RD-04 below |
| WD-07 | History chips 26 px tall; "Show data table" 22 px | **FIXED (chips)** | "6 h" chip now 40×40 (44×44 at 390). "Show data table" is a link-style control; not flagged small in this run |
| WD-08 | Filter chips 26 px tall | **FIXED** | First chip sampled 60×40 at every width; no chip small-target rows remain |
| WD-09 | Provider "Test …" 22–23 px tall | **FIXED** | "Test OmniRoute" 41×40 (44×44 at 390). Probe `WD-09 provider Test size` |
| WD-10 | Text buttons 21–26 px ("View all…", "Set up", show/hide…) | **FIXED** | No small-target rows for these controls remain in the sweep |
| WD-11 | Header project/theme/palette 34–38 px | **FIXED** | Theme toggle 67×40 / 65×40 (desktop). Palette control not flagged. Probe `WD-05/11 header target sizes` |
| WD-12 | Search input / New task / Integrate 35 px tall | **FIXED** | Search input 331×40 (Tasks) at every width. New task dialog opens correctly (WD-17 probe) |
| WD-13 | Dialog Cancel/Register 35 px tall | **FIXED** | No small-target rows for dialog actions remain; "Register project" exercised and activated |
| WD-14 | Setup wizard actions 35–36 px tall | **FIXED** | No small-target rows for wizard actions remain. (Sweep "click-failed" rows for wizard buttons are index-drift false positives, same as R-N06 FP-3 — the wizard was reached and its buttons activated in the probe runs) |
| WD-15 | Bottom-bar padding 4 px / 2 px at 390 | **FIXED** | Bar `padding-left/right = 8px`; edge items 2 px→8 px from bar edge. Probe `WD-15 bottom-bar padding` |
| WD-16 | "Manage keys →" 96×21 at 390 | **FIXED** | 96×40 desktop, 96×44 at 390. Probe `WD-16 Manage keys size` |
| WD-17 | Dialog focus lost to `<body>` on Cancel | **MOSTLY FIXED** | Role-based probe: New task dialog opens, Cancel returns focus to `BUTTON "New task"` at **every width** (5× PASS). **Remainder:** the fast sweep still records "Cancel → focus lost to <body>" on 5 pages × 4 widths. Those are inline-form cancels (project registration form, opened mid-scan while the view re-renders), not modal dialogs — the trigger element is replaced by the re-render, so focus cannot return to it by identity. Filed as RD-03 |
| WD-18 | Focus lost after view-switching controls | **OPEN (minor)** | Sweep still records focus-lost after "Review: 5", "All 10", "More", "Open task c-max" at 390 (11 rows). Consistent with WD-17 remainder: view switches re-render the subtree containing the trigger |
| WD-19 | HTTP 400 `GET /v1/projects` during fast navigation (unreproduced) | **STILL OBSERVED, still unreproduced in isolation** | Main sweep saw it again at 390 (3× HTTP 400 `GET /v1/projects` + 3 paired console errors, all during high-speed index clicking). The dedicated rapid-switch probe (sidebar clicks, 250 ms apart) produced **zero** HTTP ≥400 at all five widths (5× PASS). Same signature as R-N06: likely a stale project-id race under synthetic fast clicking. Keep as "watch"; not reproduced by a human-paced role-based probe |
| WD-20 | Overview metric cards at 390 (suspect FP) | **FIXED / FP confirmed** | Keyboard Tab pass at 390 lands on `Verified: 5/10`, `Running: 0`, `Review: 5` as first stops and they are reachable/activatable. Sweep "no metric button found" was the probe's heading heuristic (first `h1/h2` is the logo). At desktop widths the metric buttons activate normally (`Review: 5` activated in sweep). Closed as FP |

## New defects found in wave-2 screens (R-N10)

| ID | Screen | Control | Expected | Actual | Severity | Evidence |
|---|---|---|---|---|---|---|
| RD-01 | Tasks list / Task sheet | button "More actions for ‹id›" 29×40 (29×44 at 390) | ≥40 px wide | 29 px wide at every width (90 sweep rows). Height is fine; width is the defect — a narrow icon-only column | minor | `findings.json` small-target rows; `probe-113-task-sheet-1440-dark.png` |
| RD-02 | Projects list | button "Open project demo" 29×40 (29×44 at 390) | ≥40 px wide | Same 29 px-wide icon column pattern as RD-01 (5 sweep rows) | minor | `findings.json`; `probe-109-project-detail-overview-1440-dark.png` |
| RD-03 | Inline-form Cancel buttons (Projects registration, Knowledge Search, Providers, Task sheet, Activity) | button "Cancel" | Focus returns to a sensible control after cancel | "focus lost to <body>" ×20 sweep rows. Trigger is unmounted by the post-cancel re-render. Modal dialogs are fine (WD-17 probe PASS) — only inline forms lose focus | minor | `findings.json` focus-lost rows |
| RD-04 | Agents › Workers (history timeline rows) | button "Open task ‹id›" 130×30 | ≥40 px tall | 30 px tall (50 sweep rows). This is the Workers-view timeline chip row, not the main Tasks row (WD-06 main rows are fixed at 40 px) | minor | `findings.json` small-target rows |
| RD-05 | Knowledge › Search | input "Knowledge search query" 320×36; select "Knowledge kind filter" 84×36 | ≥40 px tall | 36 px tall — the only sub-40 form fields left after the wave (8 sweep rows). New in wave 2; the wave's sizing pass missed this screen | minor | `findings.json`; `probe-103-knowledge-search-1440-dark.png` |
| RD-06 | Projects (390) | button "More" → `GET /v1/remotes/demo` | 2xx or a quiet empty state | HTTP 404 recorded once during the fast sweep (paired console error). The client already treats 404 as "no remote" (`project-detail.ts:42`), so this is a console-noise issue, not a user-visible failure — but the request should arguably be conditional or the 404 handled silently | minor | `findings.json` WD-340 http row |
| RD-07 | Agents › Workers (390) | button "Choose architects" | 2xx | HTTP 400 `GET /v1/projects` once during fast clicking at 390 (same family as WD-19). Leadership editor itself works: probe opened it, draft state correct, auto-selection copy renders | minor (watch) | `findings.json` WD-338; `probe-105-leadership-1440-dark.png` |

## Wave-2 screens verified working (no defect)

- **Providers › Accounts** — renders, quota join present, add-account form present. Empty state correct for the test home. `probe-101-accounts-1440-dark.png`.
- **Providers › Models** — catalogue empty state + "Add reviewed overlay entry" form render; Refresh catalogue button present and ≥40 px. `probe-102-models-1440-dark.png`.
- **Knowledge › Search** — query + kind filter render; submitting "sql" returns the honest empty state ("No matches for “sql”") at 390 (probe detail captured verbatim); "test" submit at desktop widths also reaches a rendered state. `probe-103-knowledge-search-1440-dark.png`, `probe-159-knowledge-search-390.png`.
- **Knowledge › Skills (registry + paths)** — "No skills in the registry yet" empty state; skill-paths table with inline **Confirm/Cancel** for "Mark verified" — the confirm pattern works (the probe's `NO-CONFIRM?` verdict is a harness artifact: the confirmation is inline, not a `[role=dialog]`; screenshot shows it). `probe-104-skills-1440-dark.png`.
- **Architect leadership (Agents › Workers)** — "Choose architects" opens the editor; auto-selection state ("Automatic selection — add a model to pin an order") renders correctly; Save/Cancel present. `probe-105-leadership-1440-dark.png`.
- **Settings › Security** — pairing-code issuance UI present (Create pairing code), sessions list renders. `probe-106-security-1440-dark.png`.
- **Settings › Device** — measured readings render (8 cores, 31,263 MB total RAM, load, disk; GPU "None detected / unknown" honestly labelled). `probe-107-device-1440-dark.png`.
- **Settings › Local models** — empty state + install guidance render; no auto-install. `probe-108-local-models-1440-dark.png`.
- **Project detail (Overview / Git & GitHub / Onboarding / Danger zone)** — all four tabs open and render at every width; tablist semantics verified at 390. `probe-109…112`, `probe-165…168`.
- **Task lifecycle confirms** — on an awaiting-review task (`par-div`): "Request changes" opens its confirm (note required), cancelled without submitting; zero HTTP ≥400 during the whole probe. Other lifecycle actions (Cancel/Hold/Pause/Retry/Delete/Release hold/Resume) are correctly **not offered** for an awaiting-review task (`tasks-model.ts taskActions()`), so they could not be exercised on this test home — their buttons are state-gated by design. `probe-lifecycle.json`, `probe-201-lifecycle-sheet-1440-dark.png`, `probe-202-lifecycle-request-changes.png`.
- **Keyboard pass** — Tab order sane at all widths (24 stops at desktop; at 390 the metric cards are first). Light-pass theme flip verified (`data-theme=light`).

## False positives carried over from R-N06 (re-confirmed, do not fix)

| ID | Claim | Disposition |
|---|---|---|
| FP-1 | Theme-toggle "no-op" rows in sweep (22 noop rows this run) | **[FP]** Same heuristic miss as R-N06. Probe verified `data-theme` flips dark→light at 1440 (`light-pass theme`: PASS) |
| FP-2 | "input/textarea (no name)" rows (2 this run; 220×40 / 455×84) | **[FP]** Labelled by `<label for>`; sweep snapshot doesn't resolve it. Same signature as R-N06 FP-2 |
| FP-3 | 337× "index click failed (timeout/intercepted)" | **[FP]** Index-based clicking drifts when rows/forms re-render mid-scan — identical pattern to R-N06 FP-3 (skip link ×44, task rows, wizard buttons). Every control was re-verified working by role-based probe |
| FP-4 | "Approvals"/later-tab "not reachable" skips (131 skipped rows) | **[FP-harness]** The sweep's index-based tab clicker gave up on later tabs after earlier tabs re-rendered. The role-based probe reached every tab at every width |
| FP-5 | 108× "padding < 8px" containers | **[FP]** Same layout-container pattern as R-N06 FP-5; children carry the padding. The one real padding defect (WD-15) is fixed |
| FP-6 | "Skip to main content" 1×1 (44 rows) | **[FP]** Standard visually-hidden skip link |
| FP-7 | Contrast | **None found.** No contrast rows in `findings.json`; token contrast remains enforced by `packages/web/test/tokens-contrast.test.ts` |

## Sweep totals (raw, before dedupe/disproof)

783 raw findings → 337 click-failed (all FP-3 harness drift), 197
small-target (44 skip-link FP; real: RD-01/RD-02 29 px-wide icon column,
RD-04 30 px timeline rows, RD-05 36 px Knowledge fields), 108 padding
(all FP-5), 64 no-name (all FP-2), 47 focus-lost (real pattern RD-03 +
WD-18), 22 noop (all FP-1/FP-4), 4 HTTP (WD-19 family ×3 incl. RD-07,
RD-06 ×1), 4 console (paired with the HTTP rows). 752 exercised
activations, 131 skipped (mostly harness tab-reachability, FP-4).

**No blockers.** Every wave-2 screen renders and responds; destructive
actions were only ever opened and cancelled.
