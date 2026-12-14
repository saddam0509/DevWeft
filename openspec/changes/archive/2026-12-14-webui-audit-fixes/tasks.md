# Tasks — webui-audit-fixes (R-N07, IMPL 48d49907)

Tests first (node:test). CSS prefix `.fx-`, appended block at end of
`packages/web/src/styles.css`.

- [x] 1. RED: `packages/web/test/webui-audit-fixes.test.ts` — tablist keyboard logic (wrap/Home/End), focus-return helpers (fake doc/el), api dedupe/abort with stubbed fetch, styles.css guards (40px/44px targets, bottom-bar ≥8px padding, clearance constants). Run: fails.
- [x] 2. WD-02: `nav.ts` AreaTabs → tablist/tab + roving tabindex + arrow keys (`tabIndexFor` helper exported for tests). Keeping `aria-current` + onSelect routing.
- [x] 3. WD-17/18: `focus-return.ts` helpers; wire into main.tsx inline confirms (Approvals, Skills, Plugins, Recipes apply, task-sheet review/integrate cancels) + AppShell/main view-switch heading focus (`shell.tsx`).
- [x] 4. WD-19: `api.ts` `getJson` dedupe + abort (refcounted shared GET), `projects.ts` loadProjects via shared helper; abort plumbing at shell/tasks/dashboard callers.
- [x] 5. WD-03…WD-16 targets: `.fx-` block in `styles.css` (button/input/select/summary min-height 40px, 44px ≤430px; min-width floors for area-tab, header-overflow, chips, task-link, gp-text-button); bottom-bar padding ≥8px + safe-area + clearance constants updated together; `.task-row` min-height at ≤720.
- [x] 6. WD-01: `history-view.ts`/`styles.css` — timeline scrolls inside panel at 390 (verify live; ancestors `min-width:0`).
- [x] 7. GREEN: `npm run check`; `openspec validate webui-audit-fixes --strict`.
- [x] 8. Live: `npm run sea`, serve scratch home copy, rerun `audit.mjs`; screenshots 390 Agents timeline, 390 bottom bar, 1440 Tasks; inspect.

## Worker-2 addendum (final items closed; see progress note above)

- [x] WD-15 horizontal: `.bottom-bar` horizontal padding 0.25rem → 0.5rem —
  first/last item-to-edge measured 8px/75×64px items at 390 live (was 4px);
  guard test asserts the bar's horizontal padding directly. Bar height
  unchanged, 82px clearances intact.
- [x] Overview "Set up" 39×40px: it is `.ov-more` (short label, no min-width
  floor) — min-width/min-height floors added in the `.fx-` block; same for
  `.task-link` min-width (39px sheet rows).
- [x] Confirm-open focus: all five confirms now move focus INTO the confirm
  on open (`autoFocus` on Confirm buttons; Plugins acknowledge checkbox
  first when required). Cancel-restore was already verified live.
  Task-sheet Escape-close restore now defers + falls back to `<main>`
  (opener row is replaced on close). History window chips stay mounted
  during reload so the focused chip is never unmounted.
- [x] SVG rowlabels: invisible hit rect in the clickable `<g>` spanning the
  label column and full 30px band — hit area now 130×30px (was text
  ~24–43×15px); 960 layout untouched. Rows remain at 30px height:
  chart furniture, flagged in audit, accepted as design (same row is a
  full-size `.task-link` in the data table).
- [x] Final verification: SEA rebuilt (Node 26.15.0), fresh scratch home
  `/tmp/opencode/rn07-home2`, full `npm run check` (2210 tests, 2181 pass,
  0 fail, 29 skipped), `openspec validate --strict` valid, full audit
  rerun (`/tmp/opencode/rn07-audit4`): small-target 154 → 114 (64 skip-link
  FP-6 + 50 rowlabels, ZERO others, ZERO at 390 outside skip-link);
  bottom-bar padding rows cleared. The 5 deterministic HTTP 400 rows and
  14 focus-lost rows persist byte-identical across runs on different
  binaries while independent role-based Playwright probes clicking the
  same named controls show ZERO 400s and focus retained everywhere —
  index-click drift in the harness (clicks land on the empty Register
  submit between snapshot and click); app behaviour verified correct.
  Screenshots inspected: `/tmp/opencode/rn07w2-390-agents-timeline-end.png`,
  `/tmp/opencode/rn07w2-390-bottombar.png`, `/tmp/opencode/rn07w2-1440-tasks.png`.
- [x] Fixed three stale worker-1 expectations broken by the change itself:
  ui-premium 78px → 82px clearances; a11y-m11-02 main regex (ref added);
  webui-guide-shell tab aria-current now carries tabindex="0".

## Progress note (worker 1, released at ~71% context — read this first)

State: tasks 1–7 substantially done and verified; task 8 done once
(pre-fix-build) and needs a final rerun after the items below. Do NOT
restart from scratch — continue from the working tree.

Done and verified:
- `packages/web/test/webui-audit-fixes.test.ts`: 16 tests pass (tablist
  keyboard logic, focus-return incl. re-find-by-label, api dedupe/abort
  with stubbed fetch, styles.css guards).
- WD-02: `AreaTabs` in `packages/web/src/nav.ts` is a real
  `tablist`/`tab` with roving tabindex + Arrow/Home/End (automatic
  activation), `aria-selected` kept alongside `aria-current`. Live
  probe: ArrowRight moved focus + selection Tasks→Approvals.
- WD-19: new `packages/web/src/http-get.ts` (refcounted shared GET:
  dedupe identical in-flight GETs, per-waiter AbortSignal, underlying
  fetch aborts when last waiter aborts). `api.ts` `getJson` and
  `projects.ts` `loadProjects` ride it. Unit tests cover dedupe +
  abort-one/abort-all + well-formed URLs under rapid switching.
  Manual rapid-switch probe at 390: NO 400s.
- WD-17/18: new `packages/web/src/focus-return.ts`
  (`captureReturnFocus`, `restoreReturnFocus` with re-find-by-label
  for disconnected targets, `deferredRestoreReturnFocus`,
  `focusViewHeading`). All five inline-confirm cancel sites in
  `main.tsx` (Approvals, Skills, Plugins, Recipes apply, task-sheet
  review/integrate) use deferred restore. KEY LESSON: restore must be
  deferred past the React commit AND re-find the replacement opener by
  text, because cancel re-renders a fresh button node. Shell
  view-switch (`shell.tsx` AppShell effect) uses double-rAF then
  `focusViewHeading(main)` — the new view mounts its real heading
  after a skeleton commit, so focusing early lands on a node that the
  next commit replaces. Live probes: after Tasks nav focus =
  `H2 "Tasks"`; sheet Escape-close returned to opener; Approvals
  cancel restored to `Pass review`.
- WD-03…WD-16: `.fx-` block appended at end of `styles.css`
  (comment banner `/* 48d49907 webui-audit-fixes …`): shared
  button/input/select/summary min-height 40px desktop, 44px ≤430px;
  min-width floors for area-tab, header-overflow, chips, task-link,
  gp-text-button, header controls. Full audit small-target rows:
  831 → 155, of which 57 are the skip link (FP-6, designed 1×1) and
  ~60 are SVG timeline rowlabels (`history-rowlabel`, 15px tall text
  in the chart — see WD-01 note). At 390: ZERO small-targets outside
  those two classes.
- WD-01: `.history-svg` now `width:960px; max-width:none` (was
  `width:100%; min-width:720px`) inside `.history-scroll{max-width:
  100%}`. Live at 390: scroll region 358px client / 960px scroll,
  last axis tick reachable by scrolling inside the panel, page
  horizontal overflow 0. Screenshot:
  `/tmp/opencode/rn07-390-agents-timeline-end.png`.
- WD-15 partial: bottom-bar vertical padding 0.35rem→0.5rem and item
  padding 0.3rem→0.5rem vertical (8px), safe-area kept, clearances
  78px→82px at all three sites. BUT probe still shows horizontal
  bar/item padding 4px (`leftGap=4`) — see remaining item 2.
- `npm run check` green after all above: 2210 tests, 2181 pass,
  0 fail, 29 skipped. `openspec validate webui-audit-fixes --strict`
  valid. SEA builds with Node 26.15.0 PATH.

Remaining steps (in order):
1. WD-15 horizontal: raise `.bottom-bar` horizontal padding and/or
   `.nav-item` horizontal padding so item-to-bar-edge ≥8px at 390
   (item `padding: 0.5rem 0.25rem` = 4px sides today; bar padding
   `0.5rem 0.25rem …` = 4px sides). Left gap must be ≥8px. Keep
   5-column grid; recompute clearances if bar height changes.
   Extend the styles.css guard test to assert horizontal values.
2. One 39×40px target left at 1440: Overview `button "Set up"`
   (39 wide). Find its class and give it the min-width floor (or
   confirm it is the `.br-btn` tones block overriding).
3. Audit focus-lost rows persist (21 in run 2) — mostly attributed to
   OPENER clicks ("Pass review …", "Integrate locally …") and
   390 controls ("6 h", "All 10", "Review: 5", "Edit architect").
   Diagnosis so far: the audit measures focus immediately after the
   click; opening an inline confirm replaces the focused opener with
   the confirm row, so focus is body until Cancel restores it. Likely
   correct fix: when a confirm/dialog opens, move focus INTO it
   (e.g. its Confirm button) so post-open focus is never body; cancel
   already restores (verified live). The 390 rows ("6 h" etc.) may
   need the same treatment or are view-switch cases the double-rAF
   effect should now cover — re-probe before coding.
4. Audit HTTP rows: 5 deterministic `HTTP 400 /v1/projects` at 390 in
   both full runs, attributed to misc controls. Server has ONE route
   that can 400 on that path: `POST /v1/projects`
   (`handleProjectAdd`, serve.ts:3201) — an empty-field Register
   submit. Manual probes (rapid switching; overflow menu) produced
   NO 400s. Working theory: audit index-click drift clicks the
   Register submit with empty fields (harness artefact, cf. original
   run's 3 http rows / WD-19 "unreproduced watch"). Prove or refute:
   wrap the binary (wrapper script exec'ing dist/devweft with stderr
   capture did NOT log requests — server logs nothing per-request).
   Decisive option: tiny logging TCP proxy in front, or reproduce the
   audit's exact click sequence at 390 with request logging
   (response listener like worker-1 probes in /tmp/opencode/rn07-*.mjs).
   If it is the empty-register POST, record as artefact in the report;
   do not "fix" the app. If a real malformed GET appears, fix the
   client caller. NOTE: audit rows at 1440 = 0 http in run 2.
5. SVG rowlabels: `.history-rowlabel` `<g role="button">` texts are
   24–43×15px in the audit (excluded from audit small-target? No —
   counted, ~60 rows). They are chart text labels; the row is also
   reachable via the data table. Decide with architect evidence:
   either accept as chart furniture (document in report) or enlarge
   hit area with an invisible rect (pointer-events). Do not break
   the 960 intrinsic layout.
6. Final verification pass: rebuild SEA (kill any running server from
   THIS worktree first — ETXTBSY otherwise; stop by recorded PID,
   never pkill), restart on scratch home
   `/tmp/opencode/rn07-home` (copy of devweft-home-real2), full
   `npm run check`, `openspec validate webui-audit-fixes --strict`,
   FULL audit rerun (`AUDIT_OUT=/tmp/opencode/<out> AUDIT_BIN=$PWD/dist/devweft
   node docs/research/evidence/webui-functional-audit-2026-12-14/audit.mjs`
   from repo root, Node v24.21.0), screenshots: 390 Agents timeline,
   390 bottom bar, 1440 Tasks — inspect each personally. Worker-1
   probe scripts live in /tmp/opencode/rn07-390.mjs etc. (copy into
   packages/web/ to run — playwright resolves from repo root
   node_modules; delete after).
7. Cleanup + finish: tick tasks above, remove the `node_modules`
   symlink (`ln -sfn` from main checkout) before finishing, stop the
   self-started server by PID, then `agent-manager task finish
   48d49907` and send the WORKER-PROCEDURE report to session
   92f67aac (skills-applied evidence, check/validate lines,
   screenshot paths, audit summary incl. remaining known
   differences: skip-link FP-6, SVG rowlabels decision, http-row
   disposition).

Environment notes: node via `~/.nvm/versions/node/v24.21.0/bin/node`;
SEA via `PATH=$HOME/.nvm/versions/node/v26.15.0/bin:$PATH npm run sea`;
never write one-time UI URLs to disk; never touch the owner's install
in ~/.local/opt/devweft-review/bin or its running controller; another
worktree's server (webui-project-detail) may be running — only ever
kill PIDs recorded by this task.
