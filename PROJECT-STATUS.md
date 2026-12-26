# DevWeft — project status

**Latest (2026-12-26 — Windows 11 E2E run and fixes, OpenSpec `windows-e2e-fixes`):**
- **Environment:** Windows 11 Pro, Node 24.19, L0 sandbox only, source build, fresh scratch home `D:\Temp\dw-verify`, OmniRoute `omniroute/auto/pro-coding` through the reviewed-overlay `secretEnv` pipeline (commit `2c3b2270`).
- **Passed live:** `devweft serve` (L0), `doctor`, `ui`, `devweft stop`; project registered from the web UI (new folder + first commit) and from the CLI; task t-cli drafted and dispatched to a real OpenCode worker; worker attempted twice (attempt 1 exited without `task_complete` → retryable by design; attempt 2 reported completion → `awaiting-review`); diff shown in the web Changes tab; Pass review in the web UI; `task integrate`; one-click Merge into main in the web UI; TUI non-TTY replay exits 0. MCP `devweft` server connected (5 tools) inside the worker.
- **Fixed (OpenSpec `windows-e2e-fixes`):**
  1. `devweft key add` over the loopback client timed out at the 10 s idle limit on the first Windows DPAPI write (write completed, CLI said `controller unreachable`, retry stored a duplicate key). POST `/v1/vault/keys` and `/v1/vault/keys/<id>/commands` now get 60 s (`cli/client.ts`).
  2. Project registration emitted `openspec init failed: spawn ...\npm\openspec ENOENT` on Windows: `findOnPath` returned the extensionless POSIX shim. It now checks PATHEXT variants and runs `.cmd`/`.bat` through `cmd.exe /d /s /c` with `shell: false` (`execution/quality-tools.ts`). Live re-check: new project registration created `openspec/` with no warning.
  3. One-click merge merged `main` but returned 409 `illegal-transition` when the worker had archived the linked change; the UI showed an error and the task stayed `integrated`. The route now catches per-task `IllegalTransitionError`, returns 200 with `approved` + `skipped`, and the merge step shows a note (`cli/serve.ts`, `web/src/merge-step.tsx`). Live re-check in Chrome showed the note, not an error.
  4. Startup `opencode models` listing timed out at 10 s (`listing-failed`, exit 124) although it takes <1 s in a terminal. OpenCode v2.4.4 runs a background service; its log showed the first call waited 23.5 s for workspace init and MCP connect. The listing timeout is now 30 s (`listing/listing.ts`); a real timeout still records `listing-failed` and lists nothing.
- **Also fixed:** `overlay-secret-env` had no delta spec (OpenSpec strict failed); added `specs/worker-execution/spec.md`. Typecheck error in `serve.ts` (`providerRow.name` → `displayName`) from `2c3b2270`.
- **Checks:** typecheck 0; lint 0 on changed files; `client.test.ts` 9/9; `quality-stack.test.ts` 4/4; `serve-approve-merge.test.ts` 5/5; `review-workflow.test.ts` 10/10; `web:build` ok; `openspec validate --all --strict` 73/73.
- **Not done / open:** full `npm test` not run on Windows; TUI interactive (Ink) not exercised in a TTY; signed Windows binary (OA-9) and npm package (OA-11) remain owner-held; full test suite not run; the startup `opencode models` timeout is fixed but has not been re-tested from a cold OpenCode service on this machine.

**Repository housekeeping (2026-12-25 evening):**
- Branches: `docs/foundation` renamed to `dev` (GitHub redirects old links). Only `main` (releases), `dev` (integration) and `website` remain on GitHub; a ruleset blocks deleting or force-pushing them. Local: 316 merged or archived branches and 147 worktrees removed after a full backup bundle and per-worktree archives of uncommitted work (`/home/sadi/Projects/DevWeft-reports/`).
- Docs: SECURITY.md for 0.1.0, README/ROADMAP release state, CONTRIBUTING branch model; community files (code of conduct, support, issue forms, PR template); community profile 100%. Wiki published (10 pages).
- Security: private vulnerability reporting, Dependabot alerts and security updates, CodeQL default setup on. Dependabot 9 → 0 (site overrides); CodeQL 23 → 0 (one real fix in ideation draft escaping, 22 dismissed with reasons). Actions must pin to SHAs.
- Website: hero button and install tab follow the visitor's OS (Linux binary; macOS and Windows from source).

**Released (2026-12-25): DevWeft 0.1.0.** `main` fast-forwarded to the integration branch (3d5fb4e6); tag `v0.1.0` at e4947709; GitHub Release https://github.com/saddam0509/DevWeft/releases/tag/v0.1.0 with devweft-linux-x64 (unsigned), devweft-0.1.0.tgz, sbom.cdx.json and SHA256SUMS (download + checksum + `--version` verified). Website live at https://devweft.pages.dev/ (Cloudflare Pages, `website` branch, root `site`). CI green on the integration branch after fixing the boundary import, a cwd-relative test, a timing-flaky journey test and the web entry size gate.

**Latest (2026-12-25 afternoon — 0.1.0 release candidate):**
- Integrated: web-premium-shell 1.3/1.4 (shared `ui.ts` Tabs/SkeletonRows, stylesheet on the type/spacing scale), memory-pressure-gate (swap + PSI/macOS/Windows pressure; new workers wait under sustained high pressure; web, TUI and CLI show it), CLI draft-with-dependency status, swap gauge in the TUI workspace computer panel.
- Archived: memory-pressure-gate, live-agent-sessions, project-branch-detection, tui-lazygit-redesign, web-tui-ux-polish, agent-progress-board.
- Readiness (Linux): packaged SEA binary fresh install, restart persistence, upgrade/rollback; a real free-model task planned → running → awaiting-review → integrated on the packaged binary; route sweep 104 shots and keyboard/reduced-motion sweep 52 pages clean.
- Release media: README rebuilt with a web tour GIF/WebM and screenshots from the seeded demo home (`docs/media/`, scripts in `scripts/demo/`); no private paths.
- Owner-only still open: macOS/Windows real runs, code signing and npm publication (OA-9/OA-11), website publication.

**Latest (2026-12-25 morning — web UX pass):** WUX-13/14/19 (footers, chips)/22/23/24/26/34/36 integrated and checked live; route sweep 5.1 at 1440/390 × dark/light: 104 shots, no overflow, errors or failure blocks (results.json). Web tests 986, e2e 27.

**Latest (2026-12-25 — free router complete and archived):** `free-model-router` and `offline-model-integration` are archived; living specs `free-router` and `offline-models` were added. Live acceptance:
- A consenting project's OpenCode worker finished a task through Kilo. A project without consent stayed on no-training sources.
- Web, TUI and CLI agree on the router's 17 sources.

New today:
- Per-project training consent (migration 34; `devweft project training`; a web checkbox).
- Automatic order tries cloud first, local servers last.
- Local servers get a 5-minute header timeout.
- The no-training header for workers.

UI fixes:
- Empty Owner columns are hidden (WUX-49).
- The Projects path and a task state bar (WUX-17).
- The Overview counts the router's ready sources.

Checks: devweft 4501/0 (27 skip), web 966/0, site 93/0, e2e 27/0, openspec 76/76.

**Previous (2026-12-24 — one-click merge, chat workspace, UI consistency):** owner approved one-click "Merge into main" (ADR-028 amended 2026-12-23; web button + TUI `M`, local human only, refuses conflicts/dirty target, then approves merged tasks). Chat & spec is a ChatGPT-style workspace (chat list with rename/delete, model picker in the composer, safe markdown with code blocks, Spec side panel, chat id in the URL, DevWeft logo). Task Overview banner and contract cards, Activity timeline, Settings cards, Setup inside the shell with working step tabs; one gradient page-title style and consistent headers/buttons/cards on every page. Verified in Chrome (dark and light) and in the visible TUI. Full suite 4104/0 before the consistency merge; web 875/0. Archived: one-click-merge, web-only-journey, web-chat-manage, web-visual-polish, web-ui-consistency, web-session-terminal.

**Previous (2026-12-23 night — web-only journey, OpenSpec `web-only-journey`):** owner asked that DevWeft be usable from the web app alone. Chrome walk-through on an isolated home: new project → New task → free OpenCode worker → diff review → integrate → merge into main from the web terminal → Approve merge (task `approved-merge`); Chat & spec with the connected local provider (no env key) → draft OpenSpec (now committed to ai/integration, tree stays clean) → linked tasks; vault unlock with a passphrase; run settings (workers, stall, test command) via `GET/PUT /v1/config`. Empty states point at web actions; folder browser hides dot-folders. Still CLI-only by design: backup/restore/upgrade/store maintenance, spend/sandbox/egress/gateway config (ADR-028 then; amended 2026-12-24 for the one-click merge).

**Latest (2026-12-23 evening — owner design review, agent progress board, web terminal):**
- **Owner feedback acted on:** web Overview rebuilt project-first (colour state tiles, KPI line, "Agents at work" board); task page with lifecycle stepper, chips, facts card, visible tabs; TUI back to the navy-black canvas with blue accents, chat coloured per kind (agy/OpenCode style), Progress view on key `4`. OpenSpec `agent-progress-board`.
- **Web session terminal:** Agents → Sessions lists live sessions and opens them in an xterm terminal (stream, keys, resize, kill/revive); Overview session cards open it. OpenSpec `web-session-terminal`; `@xterm/xterm` 6.0.0 + `@xterm/addon-fit` 0.11.0 (MIT, owner-approved class). tmux now keeps a trailing `;` literal.
- **Recheck fixes:** Activity Event/Actor columns were 1px wide; heading focus ring after navigation; rail ignored registered providers; TUI session focus kept a task tab, task rows showed ids not titles, header lacked blocked count; a committed `packages/web/node_modules` self-link broke npm (exit 216).
- **Checks:** devweft 4095/0 (27 skip) before the terminal merge; web 852/0; `openspec validate --all --strict` 77/77. All verified in Chrome and a real PTY on an isolated home.

**Latest (2026-12-23 afternoon — usability overhaul integrated; Chrome + TUI E2E):**
- **Integrated:** TUI workspace and follow-ups, web premium shell, live sessions, orchestration hardening, web live sync, brand fonts (OA-47 approved by the owner).
- **E2E (owner's Chrome + real PTY):** full loop passes: web registers project and provider, creates a task; a free-route worker implements it; review and integrate from the web; TUI and web stay in sync both ways. Found and fixed: web did not update live, worker socket path overflow with endless re-lease, trust prompts not shown as waiting. Evidence: `docs/research/evidence/critical-review-2026-12-23/e2e-chrome/`.
- **Checks at 87b02d3a:** devweft 4087 pass / 0 fail / 27 skip; web 837/0; scripts 98/0; `openspec validate --all --strict` 75/75.
- **Open:** UI findings W1–W9/S1 (in progress); paid-CLI smoke blocked by folder-trust prompts (owner), Grok config error (owner), no Codex credits, Cursor agent CLI not installed.

**Latest (2026-12-22 afternoon — reviews and provider failover):**
- **Integrated:** R-V02 TUI palette under real PTY (`0c83fe2`), R-V03 coverage map (`20fd7fa`: 27 covered / 20 partial / 13 none of 60 W scenarios).
- **Workers:** R-V01, R-V04, R-V07 running; R-V05 and R-V06 back for corrections.
- **Ops fixes:** watchdog multi-claim (`d22121d`), provider errors transient + "(Free)" fallbacks (`47f50a7`), duplicate nudge not counted (`68e4ec1`); OpenCode `model-failover` plugin repaired (owner-approved, outside the repo).
- **Owner action:** remove Groq from OmniRoute `coding-free-fallback` (dashboard).

**Earlier (2026-12-22 later — acceptance programme started, Claude epoch 19):**
- **Owner mandate:** install DevWeft here and prove real-life use (providers, new/existing projects, parallel workers, continuous development, failover, quota continuation); then rebuild the website myself with real captures. Catalogue: [docs/acceptance/SCENARIO-CATALOGUE.md](docs/acceptance/SCENARIO-CATALOGUE.md) (89 scenarios), ledger [docs/acceptance/RESULTS.md](docs/acceptance/RESULTS.md).
- **Installed:** SEA at `~/.local/opt/devweft/releases/devweft-0.1.0-819ee0b-fix1` (built from 248d3b0 tree), `~/.local/bin/devweft` → it; previous review binary kept; data roots backed up to `~/DevWeft-local-artifacts/pre-install-2026-12-22/`. Store upgraded v19→v30 with verified snapshot. Controller running from `devweft start`.
- **Fixed by architect:** `248d3b0` — `devweft start` in a SEA spawned `<binary> serve` (A04).
- **Live results:** 5 pass (A02, A04, A07, C01, K01), 4 fail (A01, A05, A11, B03), 3 blocked (B02 owner key, M01 → R-V05).
- **Archived:** six complete OpenSpec changes (`b0869a0`); `--all --strict` 70/70.
- **Workers (Agent Manager dispatch):** R-V01 journey-e2e fix (queued, first spawn on wrong model re-queued), R-V02 tui-learn-pty fix, R-V03 coverage map (queued), R-V04 failover/continuation E2E, R-V05 recipe → runnable first task (P0), R-V06 first-run CLI (version commit, `stop`, grok detect, provider kind), R-V07 TUI idle repaint (after R-V02 review). Each has a REVIEW task.
- **Website:** reviewed ([evidence](docs/research/evidence/website-review-2026-12-22/REVIEW.md)); rebuild by the architect after M01–M04 pass.
- **Owner action:** `devweft key add omniroute` (B02) — the key prompt is hidden; only the owner can enter it.

**Latest (2026-12-22 — Claude primary architect, epoch 19, `92f67aac`; independent recheck @ `c8d4d7f`):**
- **Lease:** OpenCode backup hold expired 06:47Z; cooperative handover `b0d52d27` → `architect` (epoch 19), instructions digest `34fd75de…` acked, `lease check` matched. Untracked local leftovers (11 `dw-*.png`, `.devweft/config.json`, dated 12-16) moved out of the repo to `~/DevWeft-local-artifacts/2026-12-16/` to clear the dirty-tree guard.
- **Synced (ff-only):** `docs/foundation` `1320cf9` → `c8d4d7f` (54 commits: store recovery, architect tiers/plan, pack storage/trust/install profiles, production pilot, CLI provider/agent add, scratch projects, task templates, TUI/web/Windows fixes); `website` `7027e9a` → `db82df8` (675 commits). Several commits came from outside the architect workflow (authors `sam7`, `t`, `DevWeft Coding Agent`).
- **Recheck (Linux):** typecheck 0; lint 0; boundaries ok; `openspec validate --all --strict` 73/73; web 802 pass / 0 fail / 5 skip; website 207/0/2; scripts 93/0/3; devweft 3941 pass / **2 fail** / 26 skip (3969). `npm run check` is therefore **red**.
- **Defects (reproduce in isolation, not load):** (1) `cli/journey-e2e.test.ts:61` — two stand-in workers never both commit "together" within 90 s (serve up on loopback, sandbox L1); (2) `cli/tui-learn-pty.test.ts:149` — real PTY step `open-palette` fails with empty stdout. Both introduced by incoming commits (`ee465bb`, `2847736`); prior evidence was from another sandbox. Need IMPL tasks.
- **Graphify:** refreshed locally (`graphify update .`, 32 727 nodes) — the 12-21 "not installed" gap is closed on this machine.
- **Open OpenSpec changes (14):** complete but unarchived — `install-profiles`, `learning-path-catalogue`, `m6-student-workflow-packaging`, `module-boundary-and-paging-labels`, `pack-trust-boundaries`, `store-pre-migration-snapshot`; nearly done — `architect-tiers` 65/67, `parallel-worker-guard` 24/25, `store-recovery-and-portability` 23/24, `web-tui-ux-polish` 7/8, `website-guided-walkthroughs` 7/8, `website-v2-story` 14/16, `website-visual-review` 16/18; not started — `offline-model-integration` 0/3.
- **Next:** fix the two E2E defects; review and archive the six complete changes; close the near-done tails; reconcile ROADMAP completion matrix and OWNER-ACTIONS (OA-32/30/34/36/9 decided 2026-12-18).

**Latest (2026-12-21 — owner answers to the audit, OpenSpec `module-boundary-and-paging-labels`):**
- Module boundaries fixed: `node scripts/check-boundaries.ts` now exits 0 (was 10 violations). CLI uses `tui/pure.ts`; `ideation/index.ts` re-exports the seam; the ideation test no longer imports the controller harness.
- Web UI: the pager reads "25 of 42 items" on a partial page; the first Projects tab is now "All projects" (R-H19 holds with no test exception).
- Checks (Linux): typecheck 0; lint 0/0; web tests 795 pass / 0 fail; devweft ideation/cli/tui/controller tests pass with a git identity set; `logs -f resumes after controller restart` was load-sensitive (fixed 1.2 s sleep); it now waits for the first event and passes under 6 busy loops on 2 cores. Browser review also fixed a doubled `!` on the On hold chip and a squeezed Tasks title column at 760 px. Later pass: Projects Tasks cell made readable at 760 px (Registered column still clips; table scrolls sideways). Fixed-sleep races fixed in cli/crash/tui-app tests. Real-pty run of `devweft tui` found a request storm (about 3000 sockets, 15 s quit) from replayed events; fixed with a 150 ms refresh coalescer (quit 0.2 s).
- Not done: Graphify refresh (`graphify` not installed here); cross-project total in the Tasks header; recorded video tour (skipped, no recording tool); owner read of walkthrough captions (task 3.3).

**Latest (2026-12-21 — website visual review, refusal tests, Projects 760 px; OpenSpec `website-visual-review`):**
- Website: the motion gate was stuck on "paused" on long pages, so charts drew flat (quota bars all 100%, checkpoint off its lane). Fixed (`threshold: 0`). Quota relay data corrected; orchestration graph is one even row; Geist and Geist Mono self-hosted for all text, buttons and code; app-frame bars, student storyboard, composer labels, gallery (30 rem columns, full-size links) and the planned terminal slot fixed. Nav label shows `&`.
- Website, second pass: accent text moved to the readable link colour; reduced motion no longer empties the quota relay bars; two long lane labels shortened. 54 views (9 pages x 3 widths x 2 themes) checked.
- Web UI: Projects table shows cards from 721 to 1099 px; Registered column visible at 760 px (seen in a browser).
- Controller: refusal tests for socket-bind, untrusted executable, outer catch and `checkout-failed`; the last one also repeated each second and now dedupes (behaviour change: one event per lease, attempt and reason).
- Checks (Linux): website tests 206 pass / 0 fail; website build ok; browser audit at 320/390/760/1280/1440 px in both themes: no overflow at 760 px or wider (320/390: only the student swipe track, by design).
- Not done: Graphify refresh (not installed here); real phone and real desktop browser view (owner); walkthrough caption read (task 3.3); video tour 4.2.

**Latest (2026-12-21 — solution audit, real screenshots and guided walkthrough, OpenSpec `website-guided-walkthroughs`):**
- Audit report: `docs/research/evidence/solution-audit-2026-12-21/REPORT.md` (13 findings, 5 owner questions). Biggest open item: `npm run check` fails on 10 module-boundary violations (F1).
- Website: 8 of 9 screenshots recaptured on a seeded 42-task demo (synthetic, labelled so); alt text and captions corrected; new in-browser guided walkthrough (3 tours, ring + cursor + caption, reduced-motion safe, no new dependency) on the home page and Product tour.
- Fixed: lint error and a Linux-only test in `projectfiles/browse.test.ts`; 4 stale Web UI tests.
- Checks (Linux): typecheck 0; lint 0/0; web tests 794 pass / 0 fail; website tests 200 pass / 0 fail; website build ok; `openspec validate --all --strict` 71/71; secret scan ok.
- Not run: Graphify refresh (`graphify` is not installed here), Windows/macOS, full `packages/devweft` suite, every walkthrough step viewed by a person.

**Latest (2026-12-21 — CLI proof for `architect status`, OpenSpec `architect-tiers` 6.5):**
- Added `packages/devweft/src/cli/architect.test.ts` (2 tests) that run `devweft architect status` through `runCli` on a fresh home: text output (source, weight/step, note, models "not listed" until `allowedRunners` names them), `--json` shape, unknown weight and unknown argument (exit 2), and an invalid `architecture.json` (exit 1, issue message, no plan printed). No product code changed; task 6.5 ticked.
- Checks (Linux): new test 2/2; typecheck 0; oxlint 0 warnings / 0 errors on the new file; `openspec validate --all --strict` 70/70.
- Not run: full test suite, Graphify refresh (`graphify` is not installed in this sandbox), Windows/macOS. Remaining open tasks: architect-tiers 10.5/10.6 (owner), parallel-worker-guard 6.6 and store-recovery 6.3 (owner Windows/macOS), web-tui-ux-polish 3.2 (Playwright visual check), website-v2-story 0.1/4.2 (owner/media tooling), offline-model-integration 1-3 (proposal only, no delta spec for the preset change; needs a proper proposal before work).

**Latest (2026-12-20 — the architect plan in the TUI and Web, OpenSpec `architect-tiers`):**
- New read-scope `GET /v1/architecture` serves the plan from an injected seam: 501 unwired, 503 with `architecture-unavailable` when it throws, 401 without a token. Serve builds the view from the same `architecture.json` reader, `allowedRunners` keys and recorded pauses as the CLI, and rebuilds it per request.
- TUI: palette action `Architect plan` opens one read-only overlay with the active architect, its model, the step and the hand-back time; Esc closes it. `tui/architecture.ts` formats bounded lines and never invents data.
- Web: an **Architect plan** panel under Settings, beside store recovery. It names the active architect (primary or backup), the model step, the hand-back time and any config issues; a failed read shows an error, not a guessed plan.
- Docs: ARCHITECT-TIERS "Where to see the plan"; client-api, tui and web-ui deltas; tasks 12; README row.
- Checks (Linux): typecheck 0; lint 0/0 on 831 files; new route test 3/3; TUI formatter 3/3; Web view test 2/2; TUI model/tui suites 75/75; OpenSpec 68/68 strict; Web build passes.
- Not done: per-task weight in the TUI/Web view (they show the standard weight), live serve/browser look at the new panel, owner Windows/macOS run.

**Previous (2026-12-20 — the architect plan drives dispatch, OpenSpec `architect-tiers`):**
- `serve` now rebuilds the architecture plan when it launches a task whose role is `architect` or `reviewer`. The launch uses the task weight's ladder step and the active architect (primary, or the first available backup during a limit pause), and records one `architect-launch` event with tier, model, weight, step, `onBackup` and `handbackAt`.
- The hand-back is automatic: the plan reads the recorded pauses at every launch, so once the pause ends the next launch uses the primary again. No timer, no restart and no second state.
- A launch is refused and named, never guessed: `architecture-config-invalid` for a bad `architecture.json` and `no-architect-model` when no ladder key is listed. Every other role keeps the lease-owner or coder-chain choice.
- `architecture.json` and the pause rows are read through one shared reader (`cli/architecture.ts`), used by both `architect status` and dispatch, so they judge the file the same way.
- New CLI test proves the import conflict refusal and `--replace-conflicts` through `runCli` on a seeded install profile: refused text names the table, key and column, no store is left behind, and the opt-in replaces one row.
- Docs: ARCHITECT-TIERS gains "What the plan does to real work", the controller delta gains the launch requirement and three scenarios, README row updated.
- Checks (Linux): typecheck 0; lint 0/0 on 827 files; architect 9/9, CLI store recovery 3/3, serve dispatch 5/5; controller 132/132; serve/store suites 25/25; OpenSpec 68/68 strict.
- Not done: a separate long-running architect process (the leased worker runs on the architect model; the controller stays the only launcher), Web/TUI plan view, owner Windows/macOS run, owner confirmation of the ladder keys.

**Previous (2026-12-19 — parallel worker guard, OpenSpec `parallel-worker-guard`):**
- New `src/workers/` port: `parseFileScope` reads declared files and globs from a task's in-scope text; `scopePathsOverlap`/`findScopeConflicts`/`admitScopeClaims` decide which ready tasks may run together; `classifyWorkerOutput` separates `working`, a real `needs-input` question and a `provider-stop` (a disguised limit is never a question).
- The controller's leasing phase now checks the scope guard against the live holder row before any lease, so two tasks leased in the same tick cannot both claim one file. A wait stays `ready` and records one `scope-conflict {holderTaskId, path, holderPath}`; a task with no path in its scope behaves exactly as before.
- `serve` records one `worker-needs-input` event per attempt for a real question; provider limits keep their own `provider-stop-detected` path.
- This change does not move launching or killing to the architect: the controller stays the only launcher and stopper (ADR-017), and the watchdog keeps memory/orphan/stall stops. GPU bounds local-model choice only, per the owner's answer.
- Docs: `docs/operations/PARALLEL-WORKERS.md` (resource rule, scope claims, worker states, safe stop, honest token note) and a README row.
- Checks (Linux): typecheck 0; lint 0 warnings / 0 errors on 826 files; controller suite 132/132 pass; workers 5/5 and scope guard 2/2; serve dispatch/lifecycle/device/recovery suites 15/15 pass; `openspec validate parallel-worker-guard --strict` valid and `--all --strict` 68/68.
- Not done: Web/TUI view of scope waits and questions, an autonomous architect agent that plans the queue, automated checkpoint-first stop under memory pressure, VRAM-aware local-model admission, and the owner's Windows/macOS run.

**Previous (2026-12-19 — architect tiers, provider stops and safe import, OpenSpec `architect-tiers`):**
- New `src/architect/` port: provider stop detection (`detectStopSignal`), explainable task-weight classification, a tier/ladder architecture (Claude primary, Codex backup, OpenCode free worker) and a pure failover plan with a recorded hand-back time.
- `serve` now reads worker output with the detector. The first published limit line in an attempt records one `provider-stop-detected` event with its evidence line and pauses every matching account until the named reset. A line that offers a purchase or a wait is marked `disguised`: it is a provider stop, not user input. No reset means no invented pause.
- `devweft architect status [--weight <w>] [--json]` shows the plan read-only; an invalid `architecture.json` is refused with every issue named and an unlisted model is never chosen.
- `store import` no longer replaces a differing row silently: identical rows are skipped and counted, a conflict refuses the whole import with table, key and differing columns, and `--replace-conflicts` is the explicit opt-in. A refused import leaves no store behind.
- New test boots the real `runServe` against a damaged store with a verified snapshot: serve starts, reports the snapshot and the kept damaged file, and the restored store holds the task.
- Docs: `docs/operations/ARCHITECT-TIERS.md`, `docs/research/architect-tiers-provider-stops.md` (magpie and the providers' published messages, with links), BACKUP-RESTORE import rule, README rows.
- Checks (Linux): typecheck 0; lint 0 warnings / 0 errors on 821 files; targeted suites 33/33 pass (architect 8, store recovery 13, CLI recovery 4, real serve recovery start 1, serve dispatch/lifecycle 7); `openspec validate architect-tiers --strict` valid and `--all --strict` 67/67; the `architect status` command was run against a fresh home and reports the built-in plan with every model `not listed` until `allowedRunners` names them.
- Not done: launching a separate architect agent from the plan (today the plan, pause and hand-back are wired), Web/TUI plan view, a CLI test for `architect status` text/JSON, a CLI test for the import conflict, and the owner's Windows/macOS run. The default ladder keys are placeholders until the owner confirms them in `architecture.json`.

**Previous (2026-12-19 — store recovery, portability and platform CI, OpenSpec `store-recovery-and-portability`):**
- Start-up now falls back automatically: `serve` opens through `openStoreWithRecovery`, so a store that will not open is replaced by the newest verified snapshot (damaged file kept, both paths printed); `DEVWEFT_AUTO_RECOVER=0` opts out and keeps the original error.
- Completed the recovery story around the pre-migration snapshot: `backup snapshots|prune --keep|rehearse|recover --yes`, `store check|compact|export|import`, an upgrade rehearsal on a throwaway copy, fallback recovery that keeps the damaged file at `<store>.damaged-<time>.db`, snapshot retention with a keep-at-least-one rule, read-only health with evidence gaps (rows without a file, files without a row), and a one-controller-per-home lock in `serve`.
- Portable export/import: every table as JSON Lines plus `manifest.json` (open format, blobs as `$blob` base64); import builds the current schema, inserts in one transaction, lets restored rows win over migration seed rows, refuses an existing target without `--force`, and leaves no partial store.
- Surfaces: read-scope `GET /v1/recovery` (501 unwired, 503 throwing, 401 no token), a Web recovery panel under Settings, a TUI `recovery` palette overlay, and a doctor Recovery section. Restoring stays a CLI action with the controller stopped; no surface mutates a live store.
- Gates: CI gains an Ubuntu isolation job with real bubblewrap (sandbox + store recovery suites + drill) and runs the store backup/recovery/import suites on the macOS and Windows runners; `npm run perf:gate` measures store open, 2,000 event inserts, health check and snapshot listing, and enforces only owner-set budgets (none set — report only).
- Docs: `BACKUP-RESTORE.md` (new sections), `FIRST-10-MINUTES.md`, `MANUAL-TEST-GUIDE.md`, README capability row.
- Checks: typecheck 0; lint 0 warnings/0 errors on 754 files; store suite 167/167 pass; new targeted suites 25/25 pass (store recovery, CLI recovery, backup, recovery route, perf gate, CI workflow); TUI suite 275/275 pass; Web tests 791 pass / 5 skip / 0 fail; `web:size` ok; `openspec validate --all --strict` 66/66.
- Snapshot ledger (idea 13) decided against in design D9: a table would drift from disk, so the verified file list stays the single answer.
- Not done: item 11 (release signing, owner) skipped as instructed; item 12 (pack archive import) remains blocked by OA-32/ADR-043 (folder-only import frozen). Windows and macOS runs are for the owner; the new CI jobs run the same suites there. Browser visual check of the Web panel was not run in this sandbox.

**Latest (2026-12-19 — pre-migration store snapshot, OpenSpec change `store-pre-migration-snapshot`):**
- A forward upgrade of the store can no longer run without a recovery copy. Before the first pending migration on a file store, `openStore` writes `<store>.pre-migration-v<N>.db` plus a `.sha256` sidecar, using the existing `VACUUM INTO` backup code. If the copy fails, the open throws `StoreError` and no migration runs. One snapshot per source version: an intact one is reused, a damaged one is replaced. `:memory:` and a fresh store write nothing; `preMigrationSnapshot: false` is the escape hatch.
- Code: `packages/devweft/src/store/backup.ts` (`preMigrationSnapshotPath`, `snapshotBeforeMigration`; `inspectStoreFile` counts a missing old table as zero), `store.ts` (snapshot in `runMigrations`), `types.ts` (`OpenStoreOptions.preMigrationSnapshot`), `index.ts` (exports), `migrations.test.ts` (4 new tests: snapshot then restore into a fresh home, one snapshot on reopen, failed upgrade restores, fresh and opted-out write none).
- OpenSpec: new change `store-pre-migration-snapshot` (proposal, design, store delta spec with two requirements and seven scenarios, tasks); task 5.3 (this status update) ticked.
- Docs: `docs/operations/BACKUP-RESTORE.md` gains a "Pre-migration snapshots" section (path, when one is written, fail-closed rule, verify/restore commands, cleanup) and the upgrade steps name the automatic snapshot.
- Checks: store tests 157 pass / 0 fail (~106 s), typecheck exit 0, lint 0 warnings and 0 errors on the changed files, `openspec validate store-pre-migration-snapshot --strict` valid, `openspec validate --all --strict` 65/65. Graphify is not installed in this sandbox, so the graph was not refreshed. Windows was not tested; all checks ran on Linux.
- Pushed commit `9aac42ed` to `docs/foundation` and the chat branch. The change is not archived; that waits for review.

**Latest (2026-12-19 — pack-trust-boundaries 5.2/8.x):**
- Added a regression test proving data reading/rendering needs no sandbox level (no pack code runs); `packExecutionFloor` stays refusal-only on empty levels. Updated `packages/devweft/src/packs/trust.test.ts`.
- Ticked pack-trust-boundaries 5.2, 8.1, 8.2, 8.3; recorded validation (boundaries ok, typecheck 0, lint 0, targeted trust tests pass; OpenSpec CLI unavailable; full npm test has pre-existing unrelated failures).
- Remaining open roadmap items: pack-storage-lifecycle 3.2 (deferred, OA-32), website-v2-story 0.1 (owner acceptance) and 4.2 (media tooling OA), R-Q06/R-Q07 (owner). pack-storage-lifecycle 4.2/5.1/5.2 now ticked (Web panel wired; Playwright still unrunnable here).

**Latest (2026-12-19 — profile plan summary + apply error handling):**
- Improved the Web setup wizard profile step plan summary: now shows to-add/to-keep/missing/to-remove with measured sizes (formatBytes), shared-with labels, runtime status, peak temporary space, reused bytes and budget note, plus blockers. Mirrors the packs panel plan UI.
- Hardened apply error handling in setup-wizard.tsx: doApplyProfile now checks res.ok, parses controller error messages, sets applied id only on success, and reports added/removed/skipped counts; doPlanProfile uses safe JSON parsing.
- Validation: boundaries ok, typecheck 0, lint 0, web:test 787 pass/5 skip. OpenSpec CLI available (symlinked from npx cache); validate --all --strict 64/64 pass; npm test (full) recorded 14 pre-existing failures in unrelated spec-manager/sandbox suites, none in web/setup. Windows host and Playwright visual checks untested in this Linux sandbox.

**Latest (2026-12-19 — TUI interactive packs view):**
- Wired the existing plain-text pack storage/profile renderers into an interactive TUI palette view: `packs` palette command opens a read-only overlay that fetches `GET /v1/packs` through a new `TuiPacksSource` seam, renders `packStorageLines`, closes on Esc. Added `packsOpen`/`packsInput`/`packsMessage` state and `setPacksOpen`/`setPacksInput`/`cancelPacks`; `TuiPacksSource`/`TuiPackStorageInput` exported. Web/TUI apply still goes through CLI/Web panel; overlay is read-only.
- Checks: typecheck 0, lint 0, boundaries ok, targeted TUI tests pass (85). Windows host still untested.

Updated: 2026-12-19 | Stage: release-readiness fixes plus learning-path catalogue, TUI Learn wiring and durable goal record; live source run at L0 reached awaiting-review/reviewed; owner gates unchanged

**Latest (2026-12-19 — TUI Learn wiring, durable goal record, Web browser check):**
- **Goal record:** migration 29 adds single-row `learning_path_goal`; `createCareerPaths` accepts a durable `goalRecord`; `createLearningPathService` wraps catalogue + career goal; `GET/POST /v1/learning/goal` (read/local scope) bound in `serve.ts`. A switch writes only the goal record: no progress, evidence, events, installs or packs change.
- **Surfaces:** Web `LearningPathsPanel` uses the API goal record (localStorage removed); TUI Learn overlay lists the catalogue with availability and goal marker, Tab switches focus, Enter sets the path goal; non-TTY `devweft tui --mission` prints the path lines and saved goal.
- **Tests/checks:** path-catalogue integration test (completed mission progress + evidence survive a switch, goal persists after store reopen), API goal route tests, TUI model/CLI tests, Web view test; typecheck 0, lint 0, boundaries ok, web tests 787 pass / 0 fail, web build ok, targeted tests 69+12 pass, learning-path-catalogue strict valid.
- **Browser check (real serve + built Web, sandbox Playwright Chromium with extracted libs/fonts):** 5 cards with honest labels, goal switch to Data and SQL marks Current goal + notice, GET `/v1/learning/goal` returns it, remount reads the server goal, 390px no horizontal overflow, reduced motion disables card animation, 0 console errors. Windows host still untested; screenshots are sandbox-only.
- **TUI real-PTY check + regression test (2026-12-19):** real 70×160 PTY against live `serve`: palette `learn`, Tab focus, down/down/up arrows, Enter set Data and SQL, `*` marker, clean exit 0; API returned `{"goal":{"pathId":"data-and-sql"}}`; a fresh TUI process showed the saved marker. Added `packages/devweft/src/cli/tui-learn-pty.test.ts` + `packages/devweft/test/helpers/pty-drive.py` (skips on Windows / missing python3); test passes in 19.4s.

**Earlier (2026-12-18 — sandbox verification, Web packs panel, website branch sync):**
- **Owner request:** finish dev, verify in sandbox (Windows laptop not reachable from this Linux cloud sandbox), improve Web/TUI UX, complete learning paths, update website branch, commit/push per batch. Dev pushed to `docs/foundation`; website pushed to `website`.
- **Web UI:** `PackStoragePanel` in the Learn area shows packs, totals, profiles, plan preview and confirm-after-preview apply with animated entrance, skeleton and hover motion (disabled under reduced motion). `web:build` ok, typecheck/lint ok, `packs-view.test.ts` fixed to node:test (2/2).
- **TUI:** plain-text pack storage/profile-choice renderers and tests remain wired only as modules (interactive palette view still pending).
- **Sandbox live run:** source `serve` on `/tmp/dw-live-sandbox` with `/tmp/dw-repo` (3 tasks: t1 ready, t2 held/blocked, t3 ready), `pack install --from valid-course --yes` (733 B, tier local), `profile list`, `doctor` install-profile section, non-TTY `tui` exit 0. Evidence: `docs/research/evidence/sandbox-live-2026-12-18/REPORT.md`. Windows install/run was not possible here.
- **Website branch:** fast-forwarded to current foundation and added `ScreenshotGallery` (nine real 1920x1080 captures) with scroll-linked reveal and reduced-motion fallback; website tests 193 pass / 0 fail, build ok, pushed to `website`.
- **OpenSpec:** `web-tui-ux-polish` (valid); `learning-path-catalogue` implemented end to end and tasks 1.1-3.2 ticked. `openspec validate --all --strict` 64/64.
- **Full suite (`npm test`, test git identity env):** 3913 tests, 3860 pass, 7 fail, 46 skipped. The 7 failures are this container's known limits (no `bwrap` for L1/plugin sandbox tests; L0 process-group stop semantics): L0 stop kills whole group, L1 confines writes, L1 sandbox dies with parent, plugin crash fixture, two real sandbox backend integration tests, stop kills children/grandchildren.
- **Learning paths (2026-12-19):** five built-in paths (web foundations, data and SQL, testing and release, security foundations, AI engineering) over six shared packs and skills via `learning/path-catalogue.ts` (shared pin `pack.local-projects@1.0.0`, honest availability: installed / missing locally / planned; goal-only selection). Read-only `GET /v1/learning/paths` seam + `devweft learn paths [--json]`; TUI plain-text renderer `learningPathLines`; Web `LearningPathsPanel` in the Learn area (animated cards, local goal, no downloads). Live sandbox check: CLI exit 0, JSON 5 paths / 6 packs / 0 downloads. typecheck 0, lint 0, web tests 786 pass / 0 fail, web build ok, targeted learning/API/TUI/CLI tests 20 pass.
- **Still open:** Windows host install/run and Playwright visual checks (not possible in this Linux sandbox), TUI interactive pack/profile view, remaining R-Q06/R-Q07 deferred pack threat families, R-Q05 Web setup wizard profile step.

**Latest (2026-12-18 — Phase Q packs: storage lifecycle, trust boundaries, install profiles):**
- **Owner decisions recorded:** OA-32 ADR-043 accepted (pack format frozen, folder-only import); OA-30 optional learning code bundled in the SEA binary; OA-34 disk budgets report-only; OA-36 licences approved (Apache-2.0 core, CC BY 4.0 lessons, MIT/Apache-2.0 sample code, CC0 data); unsigned SEA only, no npm publish, website tour video 4.2 skipped for 0.1.
- **Built:** migrations 26–28 (pack installations/references/operations, quarantine + grants, install profiles + applied pointer; schema 28); `packs/admission.ts`, `packs/lifecycle.ts` (five-state model, digest, stage→verify→commit journal, references, remove/clean/reconcile), `packs/trust.ts` (local/built-in/revoked tiers, quarantine, digest-scoped grants, capability prompts, absolute sandbox floor helper, untrusted label + remote-asset report), `packs/profiles.ts` (five profiles, closed-field validation, plan/apply/switch/custom preview, per-profile storage report, doctor summary); API routes `/v1/packs*`; `cli/pack.ts` and `cli/profile.ts` wired into the CLI; `doctor` install-profile section; TUI plain-text renderers (`tui/packs.ts`); Web view-model (`web/src/packs-view.ts`); `scripts/footprint.ts` harness + `docs/operations/FOOTPRINT-BASELINE.json` (linux-x64 source build measured, other platforms unverified; no budget enforced).
- **Live check:** source `serve` on a scratch home: `pack list` empty state, `pack install --from fixtures/valid-course --yes` (tier local, 733 B), `profile list`, `profile show student`, `profile apply essential --yes` (removed pack, learner data untouched), `profile edit custom --set ...` all worked through the controller API.
- **Checks:** lint 0/0, typecheck 0, boundaries ok, packs+store+learning tests 1146/1146, footprint+TUI tests 5/5, website tests 191 pass/0 fail, `openspec validate --all --strict` 62/62.
- **Still open in these changes:** Web UI storage/profile screens and TUI interactive wiring (view models + tests only; Playwright not run in this VM), `/v1/packs` trust-prompt surfaces on Web/TUI, sandbox-floor gate wiring into runner/validator dispatch, full negative catalogue rows deferred to R-Q06/R-Q07, archive import (deferred by OA-32), full `npm run check` (container lacks `bwrap` and fails process-group stop tests). Changes stay active for review.

**Latest (2026-12-18 — release-readiness fixes + live run):**
- **Fixed:** F1 token creation race (`api/token.ts` no longer unlinks on `EEXIST`; 6-process race test passes, 4/4); F4 lint (0 errors on 763 files); F5 lifecycle stop-seam (`serve-lifecycle.test.ts` 6/6; deterministic device probe, leftover `seed` task removed, dispatcher shutdown in `finally`); F6 watchdog primary refusal kept when `notify-suppressed` follows (292/292); discovered agents seed at the host-available sandbox level (`serve.ts`) — fixes the `sandbox-unavailable` failure on L0-only hosts and the two `project-e2e` real-serve dispatch tests (both pass after the fix); docs/guides/website `task plan --change demo` examples; README learning/companions status matches the source build; `cli.test.ts` sets its own Git identity (no host git config needed; targeted 5/5 pass).
- **OpenSpec:** new `release-readiness-fixes` (strict valid); `tui-lifecycle-commands`, `cli-task-lifecycle-subcommands`, `gap-analysis-uncommitted` ticked with evidence and archived; `openspec validate --all --strict` 63/63.
- **Checks:** `npm run lint` 0; `npm run typecheck` 0; targeted suites 41/41; `website:test` 191 pass/0 fail/2 skipped; `web:build` ok. First full `npm run check` (old code for the e2e files): 3874 tests, 3817 pass, 11 fail, 46 skipped — 4 failures were the pre-fix discovered-level bug and were re-run green after the fix; the other 7 are this container's limits (no `bwrap` for L1/plugin sandbox tests; process-group kill semantics in the container). No clean full-suite result on this host.
- **Live run:** source `serve --port 3000` with scratch home `/tmp/devweft-live`, project `demo` and three tasks (`t1`–`t3`); local scripted worker registered as custom-cli at L0, calling `task_complete` over the attempt socket; all three reached `awaiting-review` on attempt 2 (`backup/fake-runner`; attempt 1 failed on the L1-seeded discovered agent — the F7 bug), commits on `task/t1-t1`…`task/t3-t3`, `main` unchanged; `devweft task review t1` → `reviewed`; TUI PTY showed Review 2 · Done 1 · Pass 1/1. Web UI not visually verified (chat browser blocks localhost; preview host rejected 421; no Playwright browser binary); `GET /v1/tasks?project=demo` matches the TUI states. Detail: `docs/research/evidence/production-readiness-2026-12-18/FIXES.md`.
- **Still open (not changed):** F2 worker network default (ADR-022 decision; real agents need provider egress), F3 operator backup/restore, F9 release/packaging/signing, F10 secret-scan skips tests/evidence, F11 event index/retention, F12 platform CI; owner gates OA-11/OA-15/OA-17/OA-9/OA-32/OA-27 unchanged. No commit or push made.

**Latest (2026-12-15 afternoon — OpenCode epoch 18, `b0d52d27`, pro-reasoning):**
- **Lease:** cooperative handover Grok → OpenCode seat; hold through 2026-12-22 active (no handback). Failover: Claude → Codex → Grok → Gemini → OpenCode. Instructions matched. Independent recheck @ `446076d`: check 2615 pass / 0 fail / 29 skipped; typecheck exit 0; OpenSpec 74/74 strict; R-P04b review remedies (46 focused tests) re-proven on foundation — merge `34a8f7d` verified well-formed (parents `7b719f7` + `267abc7`, pushed, tree clean).
- **Integrated @ `34a8f7d` (pushed):** R-J05d/e/f (`64bbb13`/`240df06`/`13a5e95`, website:test 136/136; modules unmounted — R-J06), R-P01c companions catalogue (`7b719f7`), R-P04b free-resource catalogue + preflight (`34a8f7d`). Openspec 74/74 strict.
- **Closed:** stray session `51bef185` killed → archived; worker `c88a3f94` confirmed dead. R-P04b worker `3978aee0`: finished, killed → archived after integration (worktree preserved until reconciled).
- **Integrated wave 2 @ `d4bd05f` (pushed):** R-J06 mount `4af4dd6`, R-J07 M9 Learn `a29265d` (website:test 161/161; media §4 + quality §5 of website-v2-story remain), R-P01d companions loopback `775e5d6`, R-P02s learning-paths 1.1 loader `653294d`, R-Q01b pack-manifest 1.1+1.2+1.4 `d4bd05f`.
- **Integrated waves 7 @ `c4876e6` (pushed):** R-P02z mentor 2.3 `9c8c3ca`, R-J10 quality 5.1 `139dabe` (178/178, 90 legs), R-P01h companions launch 3.1 `70eb0c9` (45/45), R-Q01f pack fixtures 3.1+3.2 `c4876e6` (25/25). REVIEWs `6ac091dc`/`b52d80a2`/`9baafa85`/`198c14c7` finished; workers killed → archived.
- **Watchdog `--service` leak fixed (`d126cca`, 290/290):** a `serve --service` that inherited R-J10's pane identity (`41a95a70`) outlived it and spawned MCP children across worktrees (owner-reported 17:13 incident). Watchdog now reaps provably-abandoned services; restarted pid 3677840 (pane `%30`) reaped pid 3591525 + 19 children at 17:32:55 and relaunched R-P02y/R-J11. No task missing (7 open tasks reconciled).
- **Integrated wave 8 @ `23de611` (pushed):** R-P02y learning interviews 2.1 `2d3dc49` (128/128), R-J11 website quality 5.2 `23de611` (Lighthouse unavailable, no new dep). `openspec validate --all --strict` 74/74.
- **Watchdog corrected (owner 2026-12-15):** plain-bash `%30` run stopped; owner deleted all watchdog terminals; fresh managed terminal `44f3ecbe` `devweft-watchdog-rerun` nested under OpenCode architect `b0d52d27`, pid 3729670 active. Unnecessary terminals (`f0a01065`, `a988d45d` v3) removed.
- **Phase P fence lifted (owner 2026-12-15):** all pending tasks proceed in the established approach; genuine owner gates (OA-27 story text, OA-32 pack freeze, OA-30/34, OA-24, website 4.2 tooling) still gate their slices only.
- **Integrated wave 9 @ `54398cc` (pushed):** R-J12 brand derivatives `79dbfc4` (6/6, PNG digest unchanged), R-P02aa learning imports `b6c2271` (267/267), R-P01i companions MCP `54398cc` (81/81). Typecheck 0, boundaries ok, `--all --strict` 74/74. Workers killed → archived.
- **Integrated wave 10 @ `61b3fff` (pushed):** R-P01k companions TUI palette 4.2 `2dd7014` (33/33 targeted, honest unknown fallback), R-P05c apartment reference 2.2 `8d2b11f` (12/12 new, 161/161 learning; AM-01/02/04/09-transition green, server-side role denial in; PWA/hosted-auth deviations recorded honestly), R-P01j companions web panel 4.1 `61b3fff` (web:test 741/0, GET-only never launches, screenshots recorded; parallel tasks.md ticks conflict resolved keeping both). Typecheck 0, boundaries ok, `--all --strict` 74/74. design-companions §3–§4 complete (archive tail remains). Workers killed → archived.
- **Integrated wave 11 @ `ce437c0` (pushed):** R-P02ab flagship content 4.1–4.3 `cfac319` (171/171), R-P05d apartment export/restore 2.4 `74a7cb0` (166/166, AM-07 green), R-P02ac learning web 5.1 `ce437c0` (web:test 766/0, screenshots 14/14). Typecheck 0, boundaries ok, `--all --strict` 74/74. One spawn-footer mismatch (`04dd9e78`) recovered via dispatch remove/add; no wrong-model edits. Known gap: CLI serve doesn't forward `missionPacksDir` yet — fix is R-P02ad. Workers killed → archived.
- **Integrated wave 12 @ `1c37f55` (pushed):** R-P02ad serve missionPacksDir forwarding `6b9d1de` (12/12; flagship pack materialises on first CLI boot — R-P02ac gap closed), R-P05e apartment acceptance 3.1 `232762f` (AM-01..05/07/10 pass; AM-06/AM-09 honestly failed → 3.2, AM-08 not-evidenced), R-P02ae learning TUI 5.2 `1c37f55` (264/264 TUI). Typecheck 0, boundaries ok, `--all --strict` 74/74. One spawn-footer mismatch recovered via dispatch remove/add. Workers killed → archived.
- **Integrated wave 13 @ `5007b40` (pushed):** R-Q04a primitives loader 2.1 `3d7435c`, R-Q04c instance store 2.3 `1d071dd` (migration 22), R-Q04b host-only execution 2.2 `2fe63a6` + architect fix `5007b40` (seam now consumes the loader's validated `{ref}` bodies; duplicate barrel type exports removed; full check 3130 pass/0 fail). Workers killed → archived.
- **Integrated wave 14 @ `c3416f1` (pushed):** R-P05f apartment fault simulations 3.2 `4bc6bc7` (AM-06/AM-09 fixed; AM-08 honestly not-evidenced), R-Q04e mentor/persona wiring 3.2 `231035f`, R-Q04d assistance levels 3.1 `5668201` + architect fix `c3416f1` (monotonic learning attempt/hint timestamps — kills the intermittent `attemptHistory` misattribution flake; 5/5 learning-glob runs green). Workers killed → archived.
- **Integrated wave 15 @ `4fb6e44` (pushed):** R-P05g apartment gating 3.3 `2ad8e39`, R-Q04f locale overlays 3.3 `007cfb5`, R-Q04g durability 3.4 `4fb6e44`. Full check green (3222 tests, 3193 pass/0 fail/29 skipped). Workers killed → archived.
- **Archive batch (pushed @ `b7b9683`):** `learning-paths` → `apartment-maintenance-mission` → `learning-primitives-and-progress` archived in order (living `learning-paths` spec composed; OA-27 story-text gate carried explicitly — build complete, story approval still owner-gated), then `design-companions`, `free-resource-catalogue`, `project-research-artifacts`, `brand-design-system` archived (brand tails 6.1/6.2 + website 5.3 evidenced; living tui/web-ui/website fat requirements split to satisfy the 500-char strict rule). `openspec validate --all --strict` 70/70. Repo lint remains red on 54 pre-existing errors in untouched files (recorded in brand tasks 6.1).
- **Integrated wave 16 @ `5173672` (pushed):** R-Q10a assessment records/cap 2.1 `7ad42ce` (migration 23, QA-14), R-Q10b explain-back 2.2 `94a2fcf`, R-Q10c attribution 2.3 `5173672`. Learning glob 328/328, `--all --strict` 70/70. Workers killed → archived (one transient wrong-model spawn recovered cleanly).
- **Integrated wave 17 @ `4dcd268` (pushed):** R-Q10d portfolio export 3.1 `ffc3b3b` (QA-16), R-Q10e no-upload 3.2 `0accb2c` (QA-09), R-Q10g restart/tamper 3.4 `92dd3d9`, R-Q10f sign-off 3.3 `4dcd268`. Full check green (3290 tests, 3261 pass/0 fail). Workers killed → archived.
- **Learning chain closed:** `learning-assessment-portfolio` §4 tails ticked and the change archived last of the chain (after `learning-paths` + `apartment-maintenance-mission`, both archived earlier this session). `pack-manifest-and-compatibility` archived @ `fed1268` (R-Q01 code integrated; OA-32 freeze and sibling OAs carried as open gates — R-Q02/R-Q03 wait on OA-32).
- **Integrated wave 18 @ `e54ab77` (pushed):** scales §2 (PRIMM `b1338c7`, meta `3e9911c`, workspace `0a946e3` + fix `e8159be`) and retention §2 (export `53b28dc`, store migration 24 `b506ebf`, retrieval `e54ab77`). Learning glob 426/426, `--all --strict` 69/69. Workers killed → archived.
- **Integrated wave 19 @ `9d66294` (pushed):** scales §3 (`a1a5f65`/`b93d085`/`40188b2`), retention §3 (`765fee2`/`1c67882`/`d4a4526`/`9d66294` — milestones presentation tail honestly open), debug §2.1 `53eea5f`, playgrounds §2.1 `fb0ce68`. Learning glob 539/539, `--all --strict` 69/69. Workers killed → archived.
- **Integrated wave 20 @ `77fa0bb` (pushed):** debug hints/failure-academy/arch lab (`d429252`/`20b21ab`/`4a00495`), playgrounds PRIMM + checker core (`236d70e`/`4fdc226`, 4.1/4.2 honestly unticked pending §3 runtime), ai-engineering §2 (`2184d69`/`ebfe748`), career §2 (`e99ccd5`), collaboration §2 (`c0557e7` + fix `f928acb`). **Full check @ `77fa0bb`: 3579 tests, 3550 pass, 0 fail, 29 skipped.** Owner runtime-failover ops edits committed (`95d0fb0`/`77fa0bb`, watchdog 292/292). Workers killed → archived.
- **Archived 2026-12-16:** `learning-scales-and-comprehension` (+7 requirements) and `learning-retention-and-knowledge` (+8) into living `learning-paths`; `--all --strict` 67/67. §4 evidence at the `77fa0bb` full check.
- **Integrated wave 21 @ `127743a` (pushed):** ai MCP/model-choice, debug evidence/surfaces/OA-33 admission, playground runtime+a11y+frame serving (R-Q04g), ai-engineering surfaces (R-Q12b), collab team/consent, career founder/rehearsal/paths, educator authoring, specialist activities (R-Q13b). Full check @ `127743a`: 3821 tests, 3792 pass, 0 fail, 29 skipped. Workers killed → archived.
- **Archived 2026-12-16 @ `264bb50`:** debug, playgrounds, ai-engineering, career, collaboration (+38 requirements) into living `learning-paths`; `--all --strict` 62/62. Remaining open changes are owner-gated: `install-profiles`, `pack-storage-lifecycle`, `pack-trust-boundaries`, `website-v2-story` (OA-32/30/34/29/35/36/27 + media tooling).
- **Website real screenshots @ `348e6bd`:** nine fresh 1920×1080 captures from a disposable loopback demo (flagship mission enrolled, ch.1 verified via API); flagship honestly `available`; real terminal one-shot capture shown in the TUI slot (PTY recording still Planned pending 4.2 tooling). website:test 191/0/2-skip, build/typecheck/boundaries clean, `--all --strict` 62/62. Publication owner-gated.
- **Next:** OA-32 pack.json freeze ADR draft for owner decision; repo-wide lint (~54 pre-existing errors) needs a task; milestones surfacing tail (route/TUI rows) still open; interactive Ink TUI still capture + 4.2 recording open.
- **Integrated waves 5–6 @ `89334ca` (pushed):** R-P06a `b59b51c`, R-P03e `783fecd`, R-P01f `2733373`, R-Q01d `049e5dd`, R-P02w `237996c`, R-P03f `e4b2b70`, R-P01g `7bf1f5c`, R-P02x `0864915`, R-Q01e `89334ca`. Watchdog footer bugs behind the wave-6 spawn kills fixed + relaunched (pid 3445479).

> **Note on counts (IMPL-AUDIT-07):** Dated sections below are historical snapshots at their date/baseline, not current totals — historical numbers are preserved as written. Verified current on `docs/foundation` (2026-12-14 evening checkpoint): `openspec validate --all --strict` = **71 passed**. Rerun the checks for current test totals.

**Latest (2026-12-15 afternoon — Grok epoch 17):**
- **Lease:** hold through **2026-12-22**; `handback-ready` refused (owner). Watchdog pid active; planner `nothing/hold`.
- **Integrated @ `37346ee`:** R-N22 archived + living lease sync; R-U02b; R-U05b. Gates: openspec 77/77; check 2539 pass; web:test 727; release:check ok.
- **Owner review:** SEA binary refreshed; demo home seeded `--epoch now-16h`; serve **45031**.
- **Next:** R-U07 IMPL `c29b87a7` / worker `fbe3a3e7`; then REVIEW `b8e6d0c6`.

**Latest (2026-12-14, evening checkpoint — Claude, epoch 14):** see [SESSION-HANDOVER](SESSION-HANDOVER.md) § 2026-12-14 evening checkpoint.
- **Integrated on `docs/foundation`:**
  - R-N12, R-N13, R-N14 and R-N15: fixes from the installed E2E run (R-K20 findings).
  - R-N17: the watchdog fails closed on a worker model mismatch.
  - R-N18: TUI header separator.
  - R-N19: OA-33 licence evidence; no exceptions needed.
- **Specs merged (Phase Q learning, spec-only, not built):** R-Q01..R-Q05, R-Q08a, R-Q08b, R-Q08c, R-Q08d, R-Q08e, R-Q08f.
- **Checks:** `openspec validate --all --strict` 71 passed.
- **OA-33 decided by the owner (2026-12-14):**
  - A: Pyodide, Blockly and JupyterLite are optional packs.
  - B: QEMU, containerlab, Mininet, Renode, Godot and OpenTofu are detect-only.
  - C: Juice Shop is sandbox-only.
  - D: Sandpack's hosted bundler, Killercoda and Wokwi are refused.
- **Repo `opencode.json`** allowlists only the `omniroute` provider (commit `0fbbf46`). It follows two wrong-model incidents (one worker on local Ollama, one on OpenCode's built-in free model); both workers were stopped.
- **Owner action:** restart the live watchdog to load the R-N17 checks. Until then the architect checks each worker's model by hand.
- **In progress:**
  - R-N16 Mermaid rendering: an opus review found overlapping renders leak the prototype patches; fixes are with the worker.
  - R-K21: installed E2E re-run.
  - R-Q08g: career and specialist spec.
- **Owner review install:** `~/.local/opt/devweft-review`, rebuilt at `11c6bcf`+. Start with `devweft serve --port 45031`; get a login link with `devweft ui`. The owner is reviewing the Web UI and TUI now.
- **Next:**
  1. After R-K21 passes, send the owner ONE acceptance checklist.
  2. Phase P/Q builds follow UI acceptance.
  3. R-Q06, R-Q07 and R-Q09 wait on OA-29..OA-32 and OA-34..OA-36.

**Latest (2026-12-13, master mandate — epoch 14, Claude):** see [SESSION-HANDOVER](SESSION-HANDOVER.md) epoch 14 and [MASTER-PROGRAMME](docs/planning/MASTER-PROGRAMME.md) §4.
- **Integrated:**
  - Watchdog: R-B01 through R-B04; architects now acknowledge an instruction digest (R-B04).
  - Branches cleaned to `main`, `docs/foundation`, `website` (R-D06).
  - Security: M10-06 sandbox protected paths; #113, #114 and #115 fixed and closed; log files 0600.
  - Design: brand tokens from the owner's DESIGN.md (R-G01); TUI Mission Control (R-I01); Web UI Control Center (R-H01); website redesign slices 1–3 (R-J01).
- **Concurrent real run:** four OpenCode agents (3 parallel, 1 queued) each followed its task contract and merged cleanly, after the R-C02 fix (agents were not being given their task). Gate C is met on Linux on that basis.
- **Real OpenCode E2E PASS** on the free route ([evidence](docs/research/evidence/real-opencode-e2e-2026-12-13/README.md)): it reached awaiting-review with a correct, tested diff and was merged by the owner with git. Gate C is met on Linux.
- **Two P0 defects found by that run, fixed:** R-C01 (task leases were never renewed) and R-M06 (OpenCode ran outside the sandbox through the user's background service).
- **Installed review build:** superseded by the 2026-12-14 owner review install (port 45031, see checkpoint above). Agents need `sandboxToolchainPaths` to see home-installed tools; `devweft doctor` suggests it. Website preview: http://127.0.0.1:4173/.
- **Owner-only:** OA-24 review (emblem; build in progress); OA-25 parked; #29 + OA-11/15/17; website publication.
- Older "Latest" blocks below are historical; their lease holders and URLs are superseded.

**Latest (2026-12-13, product-completion mandate — epoch 9):**
- **OPS watchdog handback recovery (#111):** OpenSpec `ops-watchdog-handback-recovery` archived as `2026-12-13-ops-watchdog-handback-recovery`. Integrated `43946ee` / merge `60d4d6e` on `docs/foundation`. Fixes: tried-name exclusions scoped to failed-activation sequence; unknown `reset_ts` → bounded periodic probe (future deadlines still gate); strict quota-evidence identity (no Codex banner under Grok). Suite **198/198**; `openspec validate --all --strict` 46/46. Live watchdog restarted pid **591068** with matching `source_sha256`; automatic Codex probe→verify→handback to epoch **10** (Codex acked); no manual `lease handover`; OA-20 preserved.

- **M16 website depth pass (#110):** OpenSpec `website-depth-pass` archived — ≥6 verified product PNGs, live `UiFragment` (`data-ui-fragment`), `TuiStage`, per-page `data-moment` on all explainers. Gates: `website:test` 73/73; `website:build` green. Branch `website/premium-redesign` @ `ee2bbad` merged to `docs/foundation`. Preview http://127.0.0.1:4173/ . Public publish owner-only. OA-20 still blocked.
- **M15 website craft polish (#109):** OpenSpec `website-craft-polish` archived — progressive TerminalStage, interactive provider/platform lanes, architecture reduced-motion polish, PlaceholderPage removed. Gates: `website:test` 65/65; `website:build` green. Branch `website/premium-redesign`; merged to `docs/foundation`. Preview http://127.0.0.1:4173/ . #109 closed.

- **Owner mandate active:** Continuous development, product completion, security and full E2E acceptance (local install, Playwright, website preview authorised; no public publish / protected `main` / paid routes).
- **TUI board selection keys:** OpenSpec `tui-board-selection-keys` archived — board-focused j/k/arrows call `moveTaskSelection` via `select-move`; log/events still scroll. `model.test` 36/36.
- **M14 website premium redesign (#108):** OpenSpec `website-premium-redesign` implemented on dedicated branch `website/premium-redesign` and merged into `docs/foundation`. Locked `packages/website/docs/DESIGN.md` (dark pine `#0c1210` + ochre `#d9a441`); hash SPA with eight explainer routes; TerminalStage; interactive architecture hub; real product screenshots; 47/47 `website:test`; `website:build` green. Local preview http://127.0.0.1:4173/ . Owner still owns public publish.
- **HEAD:** M14 merge on `docs/foundation` after evidence packs through `f4c9906`. Website http://127.0.0.1:4173/ 200; app http://127.0.0.1:44851/ 401. `browser-ff-wk` 20/20; `sea-upgrade-rollback` PASS; TUI PTY + sched evidence recorded. `worker-sandbox` still defective (OA-20). No release accepted.
- **Capability matrix refresh (IMPL-AUDIT-MATRIX):** `docs/research/evidence/product-capability-audit-2026-12-12/` — `repository-build` defective→partial; new `ci-gates`/`continuous-scheduling` partial; `worker-sandbox` still defective (OA-20); **no release accepted**.
- **BLA assessment: Reject.** Evidence `docs/research/evidence/bla-assessment-2026-12-13/REPORT.md` (pin v3.10.5 / `f39f557`). Anti-inspector/WebDriver/Playwright detectors by default; self-seal fails under `--inspect`; no SEA support; transparency conflict. REGISTER row updated to Rejected. No product enablement.
- **Website preview (owner review):** http://127.0.0.1:4173/ — loopback Vite production preview; marketing QA D1/D2 integrated (`db38580`).
- **Packaged app preview:** http://127.0.0.1:44851/ (notices-embed binary). Bootstrap: `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home /tmp/devweft-sea-reinstall-sadi/bin/devweft ui`. GET `/v1/about/licences` 200 / 54 entries.
- **Integrated earlier:** continuous-scheduler; watchdog quota hardening (195 tests); Ubuntu packaged install; SEA web-UI embed; capability audit matrix; SEA-RETEST.
- **M10-06:** evidence ready; REVIEW `f7f40df3` still OA-20 — do not force-release; idle worker `c5ba1b22` preserved.
- **Audit wave complete (02–08):** repository-build claim fixed; CI watchdog job (195 tests); OA-11 prep pack; browser real-run; release-gate refresh (54 components); status-count annotations; website publish checklist (owner-only). Living specs **46**.
- **CI note:** typecheck fixed (`TestExecutionHandle` in `serve.test.ts`, evidence `typecheck-serve-handle-2026-12-13/`); CI run on `3313248` all jobs success including typecheck. Browser-interact evidence `browser-interact-2026-12-13/` (15/15).
- **Lease:** epoch **10**, holder `4a0d0f77` (`architect-backup` / Codex), acked after automatic #111 handback. Claude still quota until 15:00 Asia/Dhaka (`before-reset`). Grok standby.
- **Owner blockers:** OA-20; #29 + OA-11/15/17; website publication; optional OA-21.

**Latest (2026-12-12, Cursor backup epoch 7):**
- **Lease:** epoch **7**, holder `2cdb5708` (`architect-backup-cursor`), acked. Failover from Codex (`4a0d0f77`) on quota. Primary `92f67aac` still errored; `handback_requested=true` — do **not** hand back until primary is available.
- **Integrated:** `ops-nonblocking-development` → `a7d1bd8` (162 watchdog tests; 45 strict specs). Durable continuation wake-ups, gated roadmap evidence, alert-only cleanup candidates.
- **Integrated:** M12 local review workflow TUI+web (`cb17435`/`b7d001d`; archive `2026-12-12-m12-review-workflow`). REVIEW `5756e10b` finished. 69 TUI + 8 web review tests green; protected merge stays fenced.
- **Integrated:** M12 TUI setup + web Settings/doctor (#103) → `6c2d072` / merge `e406ac8`; archive `2026-12-12-m12-tui-setup-web-settings-doctor`. `GET /v1/doctor`, live Settings, `devweft tui --setup` + palette Setup. Architect recheck: doctor 5/5, settings 11/11, TUI 43/43, web 347/347, openspec 44/44.
- **Verified:** native Grok watchdog compatibility (REVIEW `07dcbd0a` finished): 8 focused grok/tertiary tests green on foundation; OpenSpec `ops-am-grok-status-delivery` remains open for live cutover tasks 1.2–1.4 (conversation resume continuity still unresolved; Cursor holder preserved).
- **Integrated:** M12 retire coming-next fixtures (#104) → `530ac29` / merge `b4f0b4c`; living web-ui length fix `02be958`; archive `2026-12-12-m12-retire-coming-next-fixtures`. Deleted `fixtures.ts` + PlaceholderView/`.coming-next`; `sections-live.test.ts` pins every SectionId live. Gates: web:test 356/356; openspec 44/44. Worker `845cb368` kill→archive. Watchdog idle-claim for `5756e10b` reconfirmed stale (`done`). Idle-claim for REVIEW `67dd10fc` (#104) ~14:26 also stale (`done`); no finish/release.
- **Integrated:** M12 CLI TUI lazy Ink (#105) → `a23c2ce` / merge `a8d5a6a`; archive `2026-12-12-m12-cli-tui-lazy-ink`. `tui/pure.ts` Ink-free port; boundary checker allows `pure.ts`; about scratch 7/7; focused 28/28; openspec 44/44; boundaries ok. Worker `18a3fcb8` kill→archive.
- **Owner:** OA-20 (M10-06 claim) — ESCALATE `f7f40df3` re-acked again ~14:27 Asia/Dhaka on 2026-12-12 (epoch 7); recovery 2/2 exhausted; no revive/replace; primary releases when available. Prior same-day re-acks ~14:22, ~14:09, ~13:50. OA-22 resolved (native Grok enabled).
- **Integrated:** M13 website + brand (#106) → `2dc7dfc` / merge on `docs/foundation`; archive `2026-12-12-m13-website-brand`; living `website` spec. Private `@devweft/website`, SVG brand, landing, ADR-029 amend, SEA fence, `DEPLOY.md`. Gates: website:test 10/10; website:build ok; openspec 45/45; check 1987 pass / 26 skip. #106 closed; worker `11fe48d1` kill→archive.
- **Integrated:** M13b website CI + OG metadata (#107) → `5854090` / merge `f603d41`; archive `2026-12-12-m13-website-ci-og-metadata`; living `website` gains CI + social-preview requirements. Gates: website:test 12/12; openspec 45/45; #107 closed.
- **Queue:** ready=0 aside OA-20 in_progress. Continuous mandate at valid owner-only stop. Blockers: OA-20 release; Grok cutover 1.2–1.4 (continuity); #29 + OA-11/15/17; website publish; optional OA-21.

**Latest (2026-12-11, continuous mandate — Cursor backup epoch 5):**
- **Standing continuous-development mandate** recorded in [AGENTS.md](AGENTS.md), [SESSION-HANDOVER](SESSION-HANDOVER.md), [ARCHITECT-HANDOVER](docs/operations/ARCHITECT-HANDOVER.md), [WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md): lease holder runs plan→…→push→next without routine approval pauses; empty queue ≠ done.
- **Skill inventory and enforcement:** [SKILLS.md](docs/technology-register/SKILLS.md) taxonomy + mandatory `skills:` / `Skills applied:`; TE/EGM project-enabled (OA-21 for optional Unified CLI). Evidence: [skill-compat-2026-12-11](docs/research/evidence/skill-compat-2026-12-11/).
- **Wave 10** integrated except REVIEW M10-06 (**OA-20**); independent pre-review note in `docs/research/evidence/m10-06-pre-review/` (1932 pass with uncommitted sandbox test).
- **Wave 11 complete:** M11-01 (#98), M11-02 (#99), M11-03 (#100), M11-04 (#101) merged. M11-04 ships bundled task templates (`bugfix`/`feature`/`docs`/`investigate`) via `GET /v1/task-templates`, `task plan --template`, and an accessible New-task dialog; living `task-templates` + `web-ui` specs; archive `2026-12-11-m11-04-task-templates`. Checks: catalogue/API/web template suites green; `openspec validate --all --strict` 42/42.
- **Wave 12 started:** M12-01 (#102) OpenSpec `m12-01-setup-deeplink-skiplink` — TE empty state → Setup Agent plugins + skip-link; IMPL `fe2fb6c6` **done** / worker `b85cd73c` finished with **uncommitted** worktree; REVIEW `a385d94d` pending. Watchdog ESCALATE `f7f40df3` re-acked (OA-20; no further revive). M10-06 still OA-20. Lease epoch 5 = `2cdb5708`.
- **Codex handover checkpoint (2026-12-11):** Cursor backup stopped productive work; SESSION-HANDOVER §8 updated for Codex; workers preserved; lease not modified (`handback_requested=true`, `handback_ready=false`). Pending non-product instructions: AM status-detection fix; Cursor→Grok migration.
- **Lease handover fix (2026-12-11):** `lease handover --to` no longer writes `holder: null` (archive `2026-12-11-ops-lease-handover-holder-id`; living `development-architect-lease`). Live transfer: epoch **6** holder `4a0d0f77` (Codex) acked; Cursor standby.

**Previous (2026-12-11, afternoon):**
- **Plugins:** TokenEconomizer and Elephant-Goldfish Model are installed for development (project scope; TokenEconomizer also for OpenCode by owner exception, tool pruning propose-only), [ADR-042](docs/decisions/ADR-042-TOKENECONOMIZER-AND-EGM.md).
- **M10-01 merged (#91):** DevWeft detects both plugins per agent, offers a consent-gated install pinned to a reviewed commit, and shows TokenEconomizer's own measurements in `devweft status` (verified on real data; this also confirmed TokenEconomizer records the OpenCode workers' sessions).
- **Security fix 572114f:** an EGM review of the M10-01 design found that the read-write `~/.tokeneconomizer` sandbox mount let a sandboxed agent replace `bin/te`, which runs on the host. It is now read-only. The same class of bug in the older OpenCode cache mount (`~/.cache/opencode/bin/rg`) is being fixed in M10-06 (#92).
- **EGM headless proof:** the full EGM review ran unattended through `claude -p --plugin-dir` (evidence in `docs/research/evidence/egm-proof/`); M10-02 (#93) builds the EGM review step on it.
- **Checks:** 1881 tests pass, 40 strict specs.

**Previous (2026-12-11, midday):** Wave 9 (premium UX and guided setup, [ADR-041](docs/decisions/ADR-041-GUIDED-SETUP-AND-PREMIUM-UX.md), contracts in [UX-API-CONTRACTS](docs/architecture/UX-API-CONTRACTS.md)) is 5 of 7 integrated, each verified with real runs on the owner's machine: M9-02 key vault (#84; Linux encrypted-file fallback here, macOS keychain and Windows DPAPI round trips proven in CI via draft PR #90 after three Windows fixes), M9-03 discovery and connection test (#85; finds the owner's OmniRoute at 127.0.0.1:8080 from OpenCode's config, reachable and needing a key; no config key leaks), M9-04 roles designer backend (#86), M9-05 starter recipes and confirmed overlay writes (#88), M9-07 load-cap hysteresis (#89; never caps dispatch to 0, one event per change, which also fixed the flaky runbook test). In review/correction: M9-01 premium web foundation (#83) and M9-06 terminal mission control (#87). 1842 tests pass (0 fail), 39 strict specs, CI green on 5c8de64. Next: wave 10 UI screens (providers hub and setup wizard, vault, roles designer, recipes gallery) on the M9-01 shell once it merges.

**Previous (2026-12-10, late night):** Wave 8 integrated after review and a literal end-to-end test of the real product. M8-01 L2 sealed sandbox (Linux bwrap, macOS Seatbelt; proven on macos-latest and windows-latest, PR #77); M8-02 Windows owner-only ACLs (PR #78); M8-03 web plugins view decisions; M8-04 projects table, `project add`, serve dispatch wiring, single version 0.1.0, `devweft ui` token refresh, MCP launch command; M8-05 runbook-path fixes (reviewed-overlay evidence, one blocked-state event per change, one-shot `logs` exits, exactly one transition per worker exit so silent exits end in `failed` instead of a relaunch loop); M8-06 a real agent installed under home (OpenCode, Node via nvm) now starts inside L1 with its sign-in folders and the MCP launcher bound (PR #81). 1610 tests pass (0 fail, 22 skipped), 35 strict specs, CI green on check, typecheck, sea and sandbox-os (macOS, Windows). The owner's manual walkthrough is [MANUAL-TEST-GUIDE](docs/operations/MANUAL-TEST-GUIDE.md). Owner-held: #29 release 0.1 gate, OA-11/15/17 acceptance runs (a real model call inside L1 is part of them), OA-19 (optional), OA-9 signing.

**Earlier (2026-12-10 night):** Waves 6 and 7 integrated after review; the development queue is empty and every planned capability (M1–M7) has a living spec. Wave 7: M6-05 macOS L1 Seatbelt and Windows L0 sandbox, proven on macos-latest and windows-latest CI (the real-OS run found an invalid profile operation, unresolved symlinked paths, missing start-up rules and a Unix-only tool lookup; fixed in PR #72); M6-06 SEA packaging; M1-16 oxlint gate; M7-04 specialist integrations (one shared plugin host) and M7-04b specialist tools on the per-attempt MCP server. 1494 tests, 35 strict specs, CI green on check, typecheck, sea and sandbox-os (macOS, Windows). Failover (ADR-040) live with Codex then Cursor (c9f9f107) backups. Owner-held: #29 release 0.1 gate, OA-11/15/17 acceptance runs with the owner's accounts, OA-19 Mermaid licences (optional), OA-9 signing.

**Current decisions:** Option C (modular reuse, [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md)) and the execution boundary ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md)) are approved. DevWeft owns the controller; Ordewell's runner layer (`StructuredRunner`, runner manifests, task-tool MCP server, accounts, limit readers) is reused as a pinned library behind a DevWeft worker interface. Claw Orchestrator, Gas Town and Agetor are references only. Provider gateway approved ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)): optional, default none (OpenCode native providers); Magpie first adapter, API-key/local only. Core language/runtime approved ([ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)): strict TypeScript on Node.js 24 LTS+, one supervised process. Durable store approved ([ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md)): `node:sqlite` behind a Store port. IPC/adapter protocol approved ([ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)): loopback HTTP/JSON + SSE, MCP for agents and tools. Local web UI approved ([ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md)): React 19 + Vite + TypeScript, selected Ordewell components adapted. Terminal interface approved ([ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md)): plain CLI commands plus Ink 8 TUI with bounded views; SEA embeds Node 26 LTS (ADR-016 amended). Provider catalogue, eligibility and accounts approved ([ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)): models.dev snapshot + live listing + reviewed overlay; unknown price = paid; per-project training consent; no same-provider account failover; keychain secrets (access method open). Worker isolation approved ([ADR-022](docs/decisions/ADR-022-WORKER-ISOLATION.md)): per-task shared clones, whole-process bubblewrap/Seatbelt sandbox, sealed runs, Windows labelled reduced isolation. **Ratified 2026-12-08** ("Ratify all"; recorded while the owner was away): OS support matrix ([ADR-023](docs/decisions/ADR-023-OS-SUPPORT-MATRIX.md)), skill intake ([ADR-024](docs/decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md)), knowledge backend ([ADR-025](docs/decisions/ADR-025-KNOWLEDGE-BACKEND.md)), browser manager ([ADR-026](docs/decisions/ADR-026-BROWSER-MANAGER.md)), remote access ([ADR-027](docs/decisions/ADR-027-REMOTE-ACCESS.md)), releases, gates and branch policy ([ADR-028](docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)). Point 1 is complete.

## Planning sequence

| Step | Status | Evidence / next action |
|---|---|---|
| Product vision and initial requirements | Documented | [Vision](docs/product/VISION.md), [PRD](docs/requirements/PRD.md); detailed module acceptance criteria still pending |
| Technology discovery | Initial baseline complete | [Register](docs/technology-register/REGISTER.md): 30 latest owner-supplied resources and 62 earlier candidates/references |
| Foundation reuse strategy | Approved | [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) |
| 1. Master technology evaluation | Complete | Execution boundary ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md)) and provider gateway ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)) approved with gate tests; core language/runtime ([ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)) and durable store ([ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md)) and IPC/adapter protocol ([ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)) web UI ([ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md)) and terminal interface ([ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md)) and provider catalogue/eligibility/accounts ([ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)) and worker isolation ([ADR-022](docs/decisions/ADR-022-WORKER-ISOLATION.md)) approved; ADR-023–028 (OS matrix, skill intake, knowledge, browser, remote access, releases/gates/branch policy) ratified 2026-12-08 |
| 2. Final technical architecture | Complete | [TECHNICAL-ARCHITECTURE.md](docs/architecture/TECHNICAL-ARCHITECTURE.md) final 2026-12-08: topology, modules and ports, data, flows, trust zones, packaging; §7 closed by source layout ([ADR-029](docs/decisions/ADR-029-SOURCE-LAYOUT.md)), Ordewell consumption ([ADR-030](docs/decisions/ADR-030-ORDEWELL-CONSUMPTION.md)), configuration ([ADR-031](docs/decisions/ADR-031-CONFIGURATION.md)), data roots ([ADR-032](docs/decisions/ADR-032-DATA-ROOTS.md)), logging ([ADR-033](docs/decisions/ADR-033-LOGGING.md)), plugin interface ([ADR-034](docs/decisions/ADR-034-PLUGIN-INTERFACE.md)) and telemetry ([ADR-035](docs/decisions/ADR-035-TELEMETRY.md)); 034–035 taken on the owner's delegation |
| 3. Detailed functional specifications | Complete 2026-12-09 | 16 OpenSpec changes archived in five batches (GitHub #1–#16, milestone "M0 Point 3"), 32 living capability specs in `openspec/specs/`, `openspec validate --all --strict` clean. Every PRD requirement DW-001–DW-025 and EXECUTION.md scenarios 1–9 map to capabilities; scenario 10 is release-level ([TRACEABILITY.md](docs/requirements/TRACEABILITY.md)). 63 open questions are recorded in the archived design.md files for the M1+ implementation changes |
| 4. OpenSpec | Complete (moved ahead of Point 3, 2026-12-09) | [ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md): OpenSpec 1.16.1, `spec-driven` schema, Claude Code and OpenCode integrations, mandatory for all feature and architecture work |
| 5. Development planning | **Complete 2026-12-09**; development authorised by the owner, integration-first ([ADR-038](docs/decisions/ADR-038-INTEGRATION-FIRST.md), [matrix](docs/architecture/INTEGRATION-MATRIX.md), [ADR-039](docs/decisions/ADR-039-DEVELOPMENT-OPERATIONS.md)) | [DEVELOPMENT-PLAN.md](docs/planning/DEVELOPMENT-PLAN.md): milestones M1–M7 mapped to ADR-028 releases and capabilities; M1 broken into 13 tasks in 7 waves (GitHub #17–#29, milestone "M1 walking skeleton (0.1)"); M1 entry approvals E1–E5 listed |
| 6. Development | In progress (2026-12-10) | M1 and M2 code integrated (release 0.1 and 0.2 acceptance are owner-run: OA-11, OA-15). Release 0.3 modules M3-01 to M3-07, M4-01, M4-02 integrated; M3-08 wiring integrated. Baseline `7420b0c`: 988 tests, 35 strict specs. Paused pending owner actions (OA-17 acceptance). Later milestones wait on OA-3, OA-14, OA-16, OA-2/OA-9 |

## Point 3 detailed functional specifications (complete)

**Done 2026-12-09:** first two Point 3 changes drafted in parallel by OpenCode workers (Agent Manager, separate worktrees on `docs/spec-task-lifecycle-controller` and `docs/spec-provider-catalogue-eligibility`), reviewed and corrected by the lead architect, applied (M0 documentation checks), archived and merged locally into `docs/foundation`. Shared `eligible()`/`recoveryCandidates()` contract (ADR-021) identical in both. Open questions carried forward: `events` retention; task slug collisions; whether `ai/integration` is pushed; budget amounts and per-task cost ceilings enforced by the scheduler outside `eligible()`; keychain access method; merit ranking (DW-008) and architect leadership transfer need their own changes.

**Done 2026-12-09, batch 2 (#3–#6):** four changes drafted in parallel by four OpenCode workers, reviewed (T2 exit-reason mapping corrected; T1 route-prefix inconsistency `/api/` vs `/v1/` recorded as an open question for the M1 API change), archived and merged into `docs/foundation`. One worker session stalled on a local model and wrote nothing; it was replaced by a fresh OmniRoute session.

**Done 2026-12-09, batch 3 (#7–#10):** `knowledge-index` (ADR-025), `browser-evidence` (ADR-026), `architect-leadership` (DW-007/008/010, scenario 2), `presentation-surfaces` (ADR-019/020). Review corrections: leadership lease expiry and restart; redact-before-hash for text evidence and the unredactable-screenshot risk; scopes are assigned only by `admit()` on the controller. Merged worktrees removed, branches kept.

**Done 2026-12-09, batch 4 (#11–#14):** `plugin-interface` (ADR-034; decision: when L1 is unavailable a plugin does not start, L0 only by explicit local opt-in per plugin and digest), `git-github-onboarding` (DW-014/015), `device-local-models` (DW-016/018; KV unit fix), `learning-support` (DW-021).

**Done 2026-12-09, batch 5 (#15–#16):** `third-party-transparency` (DW-001; owner-reviewed licence exception per dependency and version), `specialist-integrations` (DW-025). These closed the last PRD coverage gaps.

**M1 in progress (2026-12-09).** Integration-first reassessment done: [ADR-038](docs/decisions/ADR-038-INTEGRATION-FIRST.md) (DevWeft governs existing tools; `ExecutionBackend` with `process` default and opt-in `agent-manager`; Ordewell deferred), [ADR-039](docs/decisions/ADR-039-DEVELOPMENT-OPERATIONS.md) (Agent Manager queue with IMPL/REVIEW pairs, dynamic workers, manual architect lease, Codex standby), OpenSpec change `integration-first-alignment` archived (32 specs valid). M1 starts with zero dependencies (Node 24 runs TypeScript natively). Owner items, none blocking: [OWNER-ACTIONS](docs/operations/OWNER-ACTIONS.md) OA-1 to OA-6.

M1 checkpoint `92d8522` (2026-12-09): M1-01 and M1-03 to M1-12 are integrated on `docs/foundation`.
- Checks: 389 tests pass (+1 opt-in skip); 35 living specs pass strict validation; the deterministic graph is refreshed.
- M1-11: the CLI integrated after the independent review's corrections. Protected-merge approval is disabled in M1, because no human-bound authentication exists (ADR-028).
- M1-12: restart reconciliation, the fence check inside the store transaction, worker MCP over a per-attempt Unix socket, and `serve` dispatch through the process backend.

M1-13 (#29, release 0.1 gate) and M1-14 (#31, reviewed local overlay file) are integrated; baseline `fc9dba6`, 443 tests pass (+1 skip), 35 specs strict. A deterministic development watchdog (Agent Manager lifecycle hooks plus `scripts/ops/devweft_watchdog.py`) supervises workers, cleans up verified orphaned processes and protects memory; M2 was approved on 2026-12-10 (OA-13).

**M2 wave 1 integrated (2026-12-10), baseline `6a9acea`: 602 tests pass, 35 specs strict.**
- M2-01 catalogue (#32, migration 4)
- M2-02 priced-candidate resolution (#33)
- M2-03 accounts (#34, migration 5)
- M2-04 merit ranking (#35)
- M2-05 read-only OmniRoute route-evidence adapter (#36)
- M2-06 per-project leadership lease (#37, migration 6)

Every store write goes through the running controller (ADR-017). The account and catalogue CLIs talk to `serve` over the loopback API. Next: M2-08 connects these modules to `serve` and adds the release 0.2 gate (scenarios 1 to 4). M2-07 waits on OA-3.

Release 0.1 now waits only on the owner: scenarios 8, 9 and 10 (OA-11), using the overlay steps in the runbook. M1-02 CI waits on OA-2.

**Workflow (2026-12-09, [ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)):** every feature, behaviour or architectural change goes through OpenSpec: propose, approve, apply, validate (`openspec validate --strict`), review, archive. Claude is lead architect and reviewer; Agent Manager runs OpenCode workers (owner's OmniRoute/DSH free routing) in separate worktrees on `docs/spec-<change>` or `task/<id>-<slug>` branches. Rules: [AGENTS.md](AGENTS.md), [openspec/config.yaml](openspec/config.yaml).

**Next:** the owner runs the release 0.1 scenarios; M2 follows the epic backlog. (On 2026-12-08 the owner said: "From now on, go for your recommandation for the remaining tasks." Design choices are therefore taken on recommendation and recorded as Accepted ADRs; installs, paid calls, account and GitHub settings actions stay parked. Do not repeat Point 1 or Point 2 research.)

### Parked for the owner (needs a decision, download, account or settings change)

1. Install SkillSpector (Python 3.12/3.13 via uv; downloads) to test the scanner adapter (ADR-024).
2. Install XERJ and/or Graphify to test knowledge adapters (ADR-025).
3. Confirm the Lightpanda AGPL-3.0 position: separate unmodified process, never bundled (ADR-026).
4. Choose and test a remote transport (SSH, WireGuard, Headscale or Tailscale; terms and cost of hosted coordinators) (ADR-027).
5. Apply the GitHub ruleset on `main` and set up an agent GitHub App or fine-grained token (ADR-028).
6. Code signing for Windows and macOS (paid accounts) (ADR-023, ADR-028).
7. Keychain access method; Linux needs `libsecret-tools` (ADR-021).
8. Install `@ordewell/core` 0.16.0 in a scratch folder to check load-time side effects and tree-shaken bundle size (ADR-030).
9. OpenSpec 1.16.1 (standalone) is in use; npm `@fission-ai/openspec` latest is 2.3.0. Upgrade only with owner approval: it is shared with other projects (ADR-036).
10. Hard gate: add `openspec validate --all --strict` to per-PR CI when CI exists (M1, ADR-028/ADR-036).

Open items to test before release: ADR-015 Magpie conditions; ADR-018 Windows token-file ACL, stream buffering by proxies/antivirus, session expiry/revocation; ADR-019 Firefox/Safari, SEA asset embedding, keyboard/screen-reader use, long-log performance; ADR-020 Windows/macOS terminals and SEA builds, keyboard/paste, web UI assets in the SEA, GPG verification of Node downloads; ADR-021 first verified overlay entries, live listings and limit readers against real accounts; ADR-022 real agent task inside L1, macOS Seatbelt with whole agents, Windows/WSL2, other distributions' user-namespace policies, egress allowlist, shared-clone cleanup and `gc` safety; ADR-024 SARIF mapping, licence detection, per-agent skill paths; ADR-025 `.gitignore` handling, very large repositories, ranking quality; ADR-026 real-world sites on Lightpanda, browsers inside L1; ADR-027 real transports and mobile browsers; ADR-031 tighten-only check per trust setting; ADR-033 redactor gate; ADR-034 plugin protocol and sandboxing (M7).

## Repository rules

Repository: https://github.com/saddam0509/DevWeft
Documentation working branch: `docs/foundation`. Default branch: `main`. Initial documentation commit: `2d6b1587a30059123787754eea45dabb622e829f`.

Read the branch HEAD (not main) at the start of each new session. Confirm it before writing. Keep main untouched until human approval; do not assume branch protection is configured. Do not create development branches, issues or install dependencies until the relevant stage is approved. Record each approved decision in Git and update this status and the handover at meaningful checkpoints.

## Known limitations

The research is selective source inspection and documentation review, not a complete audit of all repositories, security certification, compatibility test or runtime benchmark. The register is a candidate inventory, not a dependency lockfile. No application has been implemented. Exact source versions, integration costs, OS support and provider terms remain to be resolved. No private customer data, account details or logs are included in the public repository.

Priority-recovery review passed 131 watchdog tests, including isolated planner and transition-writer fixtures. Native Grok cutover follows this integration.

### 2026-12-18 production-pilot checkpoint

- OpenSpec change `production-pilot-readiness` (F2/F3/F9/F10/F11/F12): backup/verify/restore CLI + drill + `docs/operations/BACKUP-RESTORE.md`; secret scan now covers tests and evidence with a hashed fake-fixture allowlist (`scripts/secret-scan-allowlist.json`); migration 25 adds event indexes and `devweft events prune`; tag release workflow builds unsigned checksummed artefacts; README/docs platform claims aligned.
- Owner decision: L1 worker egress stays open (ADR-022 reaffirmed); L2 stays sealed.
- Evidence: `docs/research/evidence/production-readiness-2026-12-18/PILOT-FIXES.md`.
- Owner items still open: OA-9 signing, npm publication decision, RPO/RTO confirmation, OA-11/OA-15/OA-17 acceptance, OA-32 pack freeze.

### 2026-12-19 install-profiles Web setup profile step (task 3.1)

- Added `profile` step to the Web setup wizard (`packages/web/src/setup-model.ts`, `setup-view.ts`, `setup-wizard.tsx`): five profiles (Essential, Student, Professional, Educator, Custom) with plan summaries, Essential default, skippable/resumable like existing steps, approval required before any mutation.
- View-model + render tests pass (787 pass, 5 skip); typecheck and lint clean.
- Playwright visual checks remain unrunnable in this Linux sandbox.

### 2026-12-20 architect-plan per-task weight (change: architect-plan-per-task-weight)

- API `GET /v1/architecture` accepts an optional validated `weight` query param (400 on unknown).
- Serve seam builds the plan for the requested weight (default `standard`); TUI seam passes it through.
- TUI palette confirm parses a trailing weight token (e.g. `architect heavy`); pressing `w` in the overlay cycles weight and refetches.
- Web Architect plan panel has a weight selector that refetches with `?weight=`.
- Tests: 5/5 architecture-route, 4/4 TUI architecture, 3/3 Web architecture-view pass; typecheck clean.

### 2026-12-20 UX audit R&D batch (branch feat/ux-audit-rnd-ideation)

- OpenSpec changes: `webui-live-bugfixes-and-dev-proxy` (tasks complete), `project-open-and-workspace-resume`, `guided-onboarding-and-plain-ux`, `tui-mouse-support`, `ai-requirements-chat-and-spec-pipeline`, `default-quality-stack-and-deploy-lifecycle`. `openspec validate --all --strict`: 76 passed, 0 failed.
- Delivered: local-scope `GET /v1/fs/browse` + Web Register-project folder browser + TUI `Open project` overlay; `devweft start [--no-open] [--tui] [--project]` writing a fresh one-time UI URL; TUI SGR mouse support (`--no-mouse`, `DEVWEFT_TUI_MOUSE=0`) with hit-testing and overlay close; store migration 30 (`ideation_sessions`, `ideation_messages`); `packages/devweft/src/ideation/` (OpenAI/Anthropic/native-CLI adapters, free-only policy refusal, BRS export with traversal/overwrite guards, OpenSpec scaffold+strict validate, sync reuse) wired on `/v1/ideation/*`; Web **Idea & Spec** section (23 sections) and TUI `idea` overlay; read-only `GET /v1/projects/:id/readiness` + Release & Deploy Readiness panel; default quality stack (OpenSpec + Graphify when present + Ponytail + approved skills) composed into `buildTaskPrompt`.
- Verified: `node scripts/typecheck.ts` EXIT 0; `packages/web` build EXIT 0; new unit/route tests 19 pass + browse 5 pass + TUI model/palette/mouse/app suites pass; Web sections/dashboard/palette/projects tests 19 pass. Live Windows check with `DEVWEFT_HOME` temp: `devweft start --no-open --json` spawned serve and printed URL, UI root 200 with session cookie, `GET /v1/fs/browse` 200, `POST /v1/projects` 201, readiness JSON correct (`autoDeploy:false`), ideation paid 403 `policy-refused`, free 201, BRS export 200, traversal slug 400, invalid draft 422 with zero syncs.
- Not yet verified live: interactive TUI PTY (mouse, `idea` overlay, `Open project`), Chromium click-through of Idea & Spec / Register project / readiness / onboarding, and OpenSpec CLI validation + valid draft sync on this machine (`spawn openspec ENOENT`). Remaining unticked tasks: project-open 1.4, guided 1.4, tui-mouse 1.4, ideation 1.6, default 1.4.

### 2026-12-20 live Windows E2E verification (interactive TUI + Web UI)

- Fixed during live verification:
  - `devweft start` cold-start wait raised from 15 s to 30 s (first-run seeding took ~12 s and the launcher reported failure while the controller was still starting).
  - `validateOpenSpecDefault` now runs through the shell on Windows so npm's `openspec.cmd` shim resolves (`spawn openspec ENOENT` fixed); `openspec validate <slug> --strict` now passes live.
  - Web Register/Open project modal moved outside the topbar `<header>`; its backdrop-filter created a containing block that anchored the fixed modal above the viewport.
  - Dashboard "Start from an idea" now always opens Idea & Spec (previously redirected to Setup when no model was configured).
  - Idea & Spec panel adds a provider/model catalogue picker, honest sync-status text, and a note that task sync refuses a dirty Git working tree.
  - TUI Tasks empty view now shows quick-start hints; tree empty state shows the same hints.
- Live verified on Windows with a disposable Git+OpenSpec repo and a loopback mock OpenAI endpoint:
  - TUI in a real PTY (111x56): mouse click on the Tasks tab switched views; `Open project` palette action opened the folder browser with roots and repo markers; `Idea & Spec chat` listed sessions, opened a chat, sent a message and displayed the mock reply; `q` exited, cleaned up mouse mode and returned the shell prompt; Tasks empty view showed quick-start hints.
  - Web UI in Chromium: fresh-home Overview showed Start here cards and setup banner; Start from an idea opened Idea & Spec; started a chat, sent a message and saw the mock reply; Save as BRS wrote `docs/requirements/web-idea.md`; Draft OpenSpec scaffolded and strict validation passed; Validate & Sync Tasks returned 200 (noop when no task status changed; dirty-tree refusal shown honestly before committing drafted files); Register project modal is centred in the viewport and browses roots (`D:\`); Project Detail shows Release & deploy readiness with real gates and `autoDeploy:false`; only console error was the expected 409 from the dirty-tree refusal.
  - `devweft start --no-open --json` started a controller and printed a one-time UI URL on first run; `start` reused the running controller on second run.
- Checks: typecheck clean; web build OK; openspec validate --all --strict clean; targeted devweft/web/TUI tests pass (one timing-sensitive app test `D-2` failed once under full-file run and passed alone). All six UX changes now have every task ticked; archive after review.

### 2026-12-20 task sync links and updates created tasks

- `POST /v1/ideation/sessions/:id/draft-openspec` with `sync: true` now reads dotted-decimal `tasks.md` items and creates or links one controller task per item (id `<slug>-<item-id>`, linked to the change and `specItemId`). Existing unlinked tasks with that id are linked; linked task titles update from `tasks.md`; checkbox state still commits through `specSync`.
- Response carries `tasks.created` and `tasks.updated`; Web Idea & Spec shows created/updated counts and honest checkbox-sync status.
- Focused test `packages/devweft/src/ideation/ideation.test.ts` covers task creation/linking, title update, and a committed checkbox update from task status.
- Follow-up: when a freshly linked change has matching checkboxes, the sync response reports `sync.status: "linked"` with a message and created/updated counts instead of `noop`; the focused test now asserts this first result. Living spec updated and change archived.
- Live Web UI recheck (Windows Chromium, fresh home, disposable repo, mock OpenAI): Idea & Spec chat, Draft OpenSpec, commit, and Validate & Sync Tasks showed "Created 3 linked controller tasks. Task sync: linked (checkboxes already matched)." and created `web-idea2-1-1`..`1-3` linked to change `web-idea2`; no console errors. Fixed awkward wording that always printed `updated 0` and repeated "linked"; counts now list only non-zero parts and the linked label states that checkboxes already matched.

### 2026-12-21 three functional gaps closed (branch task/gaps-providers-scratch-templates)

- `providers add|remove`, `agents add|remove` (change `cli-register-provider-agent`); `project add --create` and the web "Start a new project here" box (change `project-start-from-scratch`); owner task templates through `devweft templates`, the HTTP routes and the New task dialog (change `custom-task-templates`). All three archived; `openspec validate --all --strict` 73/73.
- New real-`serve` tests with a stand-in agent: `cli/journey-e2e.test.ts` (scratch project, owner template, two parallel workers, a later task, web/CLI parity) and `cli/limit-fallback-e2e.test.ts` (provider limit line pauses the account). Report: `docs/research/evidence/full-journey-2026-12-21/REPORT.md`.
- Not checked: real agent CLIs and keys, Windows/macOS, the new web controls in a browser. Graphify not installed.

