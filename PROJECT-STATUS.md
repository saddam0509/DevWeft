# DevWeft — project status

Updated: 2026-12-15 | Stage: Phase U complete; website v2 mounted + Learn live; companions loopback, mission loader, pack validator integrated — OpenCode architect epoch 18, hold through 2026-12-22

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
- **Learning chain closed:** `learning-assessment-portfolio` §4 tails ticked and the change archived last of the chain (after `learning-paths` + `apartment-maintenance-mission`, both archived earlier this session). Remaining open changes: spec-only learning siblings (ai-engineering, career, collaboration, debug-labs, playgrounds, retention, scales), pack-* (OA-gated), install-profiles (OA-gated), website-v2-story 4.2 (tooling-gated). Next: reconcile each against MASTER-PROGRAMME gates before any build dispatch.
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
