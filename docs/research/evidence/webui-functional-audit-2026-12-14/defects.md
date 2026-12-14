# R-N06 Web UI functional audit — defects (2026-12-14)

Audit of every reachable Web UI control at 1440×900 dark, 1440 light, 1024, 768
and 390. Raw evidence: `findings.json` (1,039 raw rows). This file is the
**deduplicated, verified** defect list for the fix wave. Rows marked **[FP]**
are audit-tool false positives, disproven by targeted re-probes (see README);
they are kept here so nobody "fixes" them. Deduplication collapses the same
control scanned in 9 views × 5 viewports into one row.

Severity: **blocker** = control unusable / data loss risk. **major** = control
works poorly or fails intermittently. **minor** = polish / accessibility.

## Verified defects (fix wave)

| ID | Page/tab | Width/theme | Control (role + name) | Expected | Actual | Severity | Evidence | Likely file |
|---|---|---|---|---|---|---|---|---|
| WD-01 | Agents › Workers (state history) | 390 dark | — (timeline graphic) | Segment labels fully visible | Labels clipped at right edge: "Veri…", "Revi…"; time axis (06:46 PM) cut off; bars overflow container | **major** | `shot-13-agents-workers-390.png`, `verify-390-agents.png` | `packages/web/src/history-view.ts` (`Timeline()` L53, `HistoryPanel()` L94) + `history-model.ts` |
| WD-02 | All areas (tabs) | all | button "Workers"/"Roles"/"Tasks"/"Approvals"/"Skills"/"Plugins"/"Recipes"/"Connections"/"Keys"/"Setup"/"General"/"About" (`.area-tab`) | ARIA tab pattern or documented nav semantics with arrow-key support | Plain `<button>` in `nav[aria-label="… pages"]` with `aria-current="page"` only; no `role="tablist/tab"`, no arrow-key navigation. Comment in source says deliberate, but keyboard users get no tab semantics | minor | `verify-390-agents.png`; source `packages/web/src/nav.ts` `AreaTabs()` L41 | `packages/web/src/nav.ts` |
| WD-03 | Agents › Workers | 390 dark | button "Roles" 33×40; button "Workers" 51×40 | ≥44×44 px touch target | 33×40 and 51×40 — both below 44×44; "Roles" is 11 px narrower than minimum in width | minor | `verify-390-agents.png` | `packages/web/src/nav.ts` (`.area-tab`) + `styles.css` |
| WD-04 | All areas (tabs, 390) | 390 dark | button "Approvals" 61×40, "Tasks" 33×40, "Keys" 28×40, "Skills" 30×40, "Setup" 35×40, "About" 37×40 (1024) | ≥44×44 px | Height 40 px everywhere; several widths 28–37 px. Desktop threshold 40×40 also failed at 1024 for the short labels (33–37 px wide) | minor | `findings.json` small-target rows | `packages/web/src/nav.ts` + `styles.css` |
| WD-05 | Shell header | 390 dark | button "More header actions" ("…") 34×30 | ≥44×44 px | 34×30 px — smallest shell control, hardest to hit on phone | minor | `verify-390-agents.png` | `packages/web/src/shell.tsx` (`TopBar()` L139 / `HeaderOverflow()` L76) |
| WD-06 | Overview | 390 / 768 / 1024 / 1440 | button "Open task ‹id›" rows 138–419×23 | ≥40×40 (≥44 at 390) | Row height 23 px at every width; width shrinks with viewport. Rows are the primary way to open tasks | minor | `findings.json`; `shot-01`, `shot-02` | `packages/web/src/tasks-view.ts` / `tasks-sheet.tsx` + `styles.css` |
| WD-07 | Agents › Workers (history) | all | button "6 h" 40×26, "24 h" 47×26, "7 d" 40×26; "Show data table" 98×22 (1024) | ≥40×40 | Chips 26 px tall at every width | minor | `verify-390-agents.png` | `packages/web/src/history-view.ts` (`.history-window`/`.ov-chip`) |
| WD-08 | Tasks & reviews › Tasks | all | button "All 10" 60×26, "Awaiting review 5" 140×26, "Reviewed 5" 89×26; filter chips | ≥40×40 | 26 px tall | minor | `findings.json` | `packages/web/src/tasks-view.ts` + `styles.css` |
| WD-09 | Providers › Connections + Settings › Setup | all | button "Test ‹provider›" 41×23 (Connections) / …×22 (Setup) | ≥40×40 | 22–23 px tall — primary provider actions are tiny | minor | `verify-provider-test.png` | `packages/web/src/main.tsx` (Providers view) + `styles.css` |
| WD-10 | Overview / Settings / Tasks filters | all | button "View all 10 tasks" 99×22, "5 reviews ready" 126×26, "Set up" 39×21, "Hide/Show agents|gateways|local servers" …×22, summary "Show models" …×22 | ≥40×40 | 21–26 px tall text buttons | minor | `findings.json` | `packages/web/src/main.tsx`, `packages/web/src/sections.ts` chip styles |
| WD-11 | Shell header | all | button "Project: demo" 64×34; "Switch to light/dark theme" 67×34 / 65×34; "Open command palette (Control K)" 170×38 | ≥40×40 | 34 px tall (project + theme), 38 px (palette) — just under threshold everywhere | minor | `verify-light-overview.png` | `packages/web/src/shell.tsx` (`ThemeToggle()` L50, `ProjectSwitcher`) |
| WD-12 | Tasks & reviews › Tasks, Task sheet | all | input "Search tasks" 331×35 (1440), 321×35 (390); button "New task" 90×35; "Integrate locally ‹id›" 176×35 | ≥40×40 (≥44 at 390) | 35 px tall | minor | `verify-task-sheet2.png` | `packages/web/src/tasks-view.ts` |
| WD-13 | Projects / Providers / Settings dialogs | 1440 dark | button "Cancel" 65×35; "Register project" 128×35 | ≥40×40 | 35 px tall dialog actions | minor | `findings.json`; `verify-setup-full.png` (Register project form) | `packages/web/src/main.tsx` (`AboutView` L1019 area / dialogs) |
| WD-14 | Settings › Setup wizard | 1024 | button "Continue" 84×35, "Rescan this machine" 68×35, "Skip for now" 100×35, "Add a key (todo)"/"Recipe (todo)"/"Agent plugins (todo)"/"Done (todo)" …×36 | ≥40×40 | 35–36 px tall wizard actions — the first-run flow targets are small | minor | `verify-setup.png`, `verify-setup-full.png` | `packages/web/src/main.tsx` (Setup wizard) |
| WD-15 | Shell (390) | 390 dark | container `.bottom-bar` `padding-left/right = 4px`; `.nav-item` padding 2px | ≥8 px padding to bordered container | 4 px / 2 px — icon+label sit almost on the bar edge; matches owner's "padding issues" report. (Bar items themselves are 76×57, fine.) | minor | `verify-390-agents.png` | `packages/web/src/bottom-bar.ts` (`BottomBar()` L26) + `styles.css` |
| WD-16 | Providers › Connections (390) | 390 dark | button "Manage keys →" 96×21 | ≥44×44 | 21 px tall link-style button | minor | `findings.json` | `packages/web/src/main.tsx` |
| WD-17 | Dialogs (Projects, Providers, Settings, Tasks) | 1440 dark | button "Cancel", "Close task detail" 42×37 | Focus returns to trigger after dialog closes | Focus lost to `<body>` on Cancel (4 views) — keyboard user restarts tab order from top | minor | `findings.json` focus-lost rows WD-095/096/098/102 | `packages/web/src/tasks-sheet.tsx`, `packages/web/src/shell.tsx` dialog handling |
| WD-18 | Overview "Needs attention" + row buttons | 390 dark | button "Open task c-max" (timeline row), "Review: 5", "All 10", "6 h" | Focus moves to new view's first heading / retained control | Focus lost to `<body>` after activation (5 rows at 390) — after clicking view-switching controls, Tab restarts from page top | minor | `findings.json` WD-091/093/094/104 | `packages/web/src/main.tsx` (`App()` L1274), `sections.ts` |
| WD-19 | Overview / Tasks / Agents (390) | 390 dark | button "6 h", "Review: 5", "All 10" | 2xx responses | HTTP 400 `GET /v1/projects` observed once each during the high-speed full sweep (`findings.json` WD-057…059 + console WD-087…089). **Not reproduced** in 3 isolated re-runs (verify1/2/3 sections 5–6). Likely a race with stale project state during rapid clicking; keep open as "watch" | major (unreproduced) | `findings.json` | `packages/web/src/api.ts` (`sendJson` L396) — investigate project-id param during fast navigation |
| WD-20 | Overview | 390 dark | button "Running: 0", "Verified: 5/10" metric cards | Navigate / filter | Audit sweep recorded no-op at 390 (also theme-toggle "no-op" at 1440 = heuristic miss, verified working). Metrics **do** navigate at 1440 (Overview → Tasks & reviews, verified). 390 metric behaviour not isolated — suspect same heuristic miss (body-text delta < threshold). Re-verify in fix wave | minor (suspect FP) | `findings.json` WD-082/083 | `packages/web/src/main.tsx` |

## Verified non-defects / false positives (do not fix)

| ID | Claim from sweep | Disposition |
|---|---|---|
| FP-1 | "Switch to light theme" no-op ×5 (WD-076…084 in raw) | **[FP]** Theme toggle works: `data-theme` dark→light, body bg `rgb(9,14,28)`→`rgb(245,247,252)`, label flips. Sweep heuristic only compared body-text length/interactive-name sets. Evidence: `verify-theme-light.png`, `verify-light-overview.png`. |
| FP-2 | 16× "input/textarea (no name)" 220×35 / 455×84 (WD-060…075) | **[FP]** All such fields have proper `<label for>` association (vault: Provider/Label/Account/Secret/Expires/Export passphrase/Encrypted bundle/Import passphrase; task steer: "Steer this task"; Tasks search: `aria-label="Search tasks"`). Sweep snapshot didn't resolve `label[for]`, and forms opened mid-scan lagged one render. Evidence: `verify-keys-tab2.png`, `verify-task-sheet2.png`. |
| FP-3 | 56× "click-failed" (Tasks 14, Setup 12, Connections 5, Workers 4, Overview 4, Task sheet 3, links 14) | **[FP]** Index-based clicking drifted as rows/forms re-rendered; every named control verified working via role-based re-probe: task rows open sheet ✓, Setup "Continue" advances (body 1561→948) ✓, provider "Test OmniRoute" issues call + inline result + toast ✓, metrics navigate ✓, tabs switch ✓ (even at 390: `Roles` tab present, `getByRole('tab')` = 0 because they're buttons — see WD-02). |
| FP-4 | Tab-switch "no-op" at 390: Workers/Roles/Tasks/Approvals (WD-078/079/085/086) | **[FP]** Clicking the already-active tab correctly does nothing; switching tabs works (verified at 390: Agents → Workers heading renders, `Roles` button present 33×40). |
| FP-5 | 104× "padding < 8px" on `.ov-entry`/`.log-viewport`/`.setup-group` (0px) and `.palette-kbd` (6px) | **[FP]** These are layout containers whose *children* carry the padding (headings, rows, log lines are inset in screenshots), or intentional kbd chips. Real padding issue is only WD-15 (bottom bar). Evidence: `shot-07-activity-1440-dark.png`, `verify-palette.png`. |
| FP-6 | "Skip to main content" 1×1 small target (×9 views) | **[FP]** Standard visually-hidden skip link: 1×1 until focused, then expands. Correct pattern. |
| FP-7 | Contrast < 4.5:1 | **None found.** Computed contrast scan (fg vs effective bg, WCAG thresholds) returned zero hits at all widths/themes. Project also enforces token contrast in `test/tokens-contrast.test.ts` (`packages/web/src/tokens-contrast.ts`, R-G01). Light-theme muted text (`#586a83` on `#f5f7fc`) computes ≈5.9:1 — passes. |

## Sweep totals (raw, before dedupe/disproof)

1,039 raw findings → 831 small-target (271 unique controls), 104 padding
(34 unique containers, 1 real), 56 click-failed (all FP), 16 no-name (all FP),
15 focus-lost (real, minor), 11 no-op (5 FP theme, 4 FP tabs, 2 suspect),
3 HTTP 400 (WD-19, unreproduced), 3 console-resource (paired with the 400s).

**No blockers.** Nothing was unusable: every area/tab/control responded.
The owner's "buttons not working properly" is best explained by WD-01
(clipped timeline), WD-02…WD-14 (undersized targets — 22–38 px tall across
the app), WD-15 (tight bottom-bar padding) and WD-17/18 (focus loss).
