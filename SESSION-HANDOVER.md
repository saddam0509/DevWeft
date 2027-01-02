## 2027-01-02 (night): automatic integration (read first)
- Done and archived: `auto-integrate`, `pinned-review-and-undo`.
- Next: `full-auto-integrate` (approved, not started).
- Verified on Windows with targeted tests and a browser. Not verified: Linux, a real passkey.
- Docs published: website 3fd824f5, wiki 93b96cc. Marked as arriving after 0.1.7.
- Implemented directly by the owner-directed lead (no lease); the OpenCode route was too slow. Evidence: docs/research/evidence/auto-integrate-2027-01-02.md.

## 2027-01-02 (night): Git remote fixes (read first)
- Done and archived: `git-remote-fixes`, after two independent reviews.
- Next for Git: `git-accounts-and-hosts` (planned, not started). DW-014 and ADR-028 keep both its amendments and the automatic integration ones.
- Docs published: website 55cf250e, wiki 042ab3d. Marked as arriving after 0.1.7.
- Verified locally on Windows: typecheck, lint, boundaries, targeted tests (131 of 132; the failing leak-guard control test runs plain git with a shell script), website build, browser check with a local bare remote. Not verified: a real GitHub repository, the full suite, Linux.
- Known limits: GitHub Enterprise needs `GH_HOST` or `DEVWEFT_GITHUB_HOSTS`; the push scan stops above 64 MB of diff; the completion scan still skips files git treats as binary.
- Implemented directly by the owner-directed lead (no lease).

## 2027-01-02 (evening): automatic checks follow-ups (read first)

- Done and archived: `resume-after-checks-failed`, `checks-ui-fixes`, `acceptance-gate-gaps`. On `dev` only; `main` and the next release are the owner's call. Evidence: docs/research/evidence/checks-followups-2027-01-02.md.
- Docs published: website bec8b14f, wiki 50e5656. New behaviour is marked as arriving after 0.1.7; drop the 0.1.7 notes after the release.
- CI 53294998811 green before the web-only UI fixes were merged. Local Windows runs have known platform failures; CI is the authority.
- Owner allowed direct implementation alongside OpenCode workers on `omniroute/auto/pro-coding`. The route was slow (minutes per step). The UI worker's code was usable but its tests needed repair; the docs worker's output was discarded and rewritten. A worker started through the shared OpenCode service kept running after its session was stopped, so use `opencode run --standalone`.
- Skills on this machine: the 13 approved engineering skills, the graphify skill, EGM (project scope) and TokenEconomizer for OpenCode only, with its model side calls off. Claude Code 2.1.286 is too old for TokenEconomizer.
- OpenCode 2.7 loads the `devweft/*` provider block, including the no-training header (loopback stand-in). A full task through the real router is still open, on Linux.
- `site/scripts/check-links.mjs` fails on Windows because of its path handling.
- Known limit: a non-final check failure after an unreported exit also uses a worker attempt, so a task can end `failed` before its third check failure.

## 2027-01-02 (later): Windows machine, follow-ups (read first)

- Setup: Node 24.19, OpenSpec 2.2.0, Graphify 0.9.120, `gh` as saddam0509. No lease file; owner-directed session.
- Open changes architect-tiers, parallel-worker-guard, store-recovery-and-portability: owner chose to leave them open (macOS runs, ladder keys).
- Visual check done: docs/research/evidence/web-checks-visual-2027-01-02.md.
- Approved changes: `resume-after-checks-failed`, `checks-ui-fixes`, `acceptance-gate-gaps`.
- Owner decision for this machine: all implementation goes to OpenCode workers on `omniroute/auto/pro-coding` (`coding-free-fallback` is not configured here). Tasks are handed over in `WORKER-TASK.md`; the Agent Manager queue and watchdog are not used.
- Router worker on OpenCode 2.7: still to run.

## 2027-01-02: 0.1.7 — automatic checks + OpenCode 2.7 (read first)

- **0.1.7 is live:** tag v0.1.7 = `main` = f248e5e2, 5 assets, Linux binary checksum and `--version` verified; website (devweft.pages.dev) and wiki published; both changes archived. CI fix: worker-gate `docs-strings` checks only added lines (allow-list `*` prefixes).
- `task-acceptance-gate` done (3.1 AI review, 3.2 model report, 4.1 web, 4.2 TUI, 5.x docs, live E2E). `opencode-2-7-support` done. Both archive after the 0.1.7 website + wiki are published (docs rule).
- Open follow-ups: (1) a task blocked with `checks-failed` can only be Cancelled then Retried; a one-click resume would be kinder. (2) Verify a `devweft/*` router worker on OpenCode 2.7 (provider block from the config file). (3) Look at the web Settings card and Evidence tab in a real browser. (4) AI review only reaches models the built-in router can serve; with no router source it records `failed` (by design, documented).
- Workers: both OpenCode workers this round returned broken work (no tests, false DONE claims); web and most TUI code were rewritten by the architect. Keep workers on small, well-fenced tasks.

## 2027-01-01: 0.1.6 release, worker gate, acceptance gate (read first)

- **Release 0.1.6 is live** (2027-01-02): tag v0.1.6 = `main` = 17e71074, 5 assets, Linux binary checksum and `upgrade --check` verified. Website (`website` = cbdfc490, live at devweft.pages.dev) and wiki (19e9d84) published. `update-notifications` and `worker-gate` archived; `openspec validate --all --strict` 69/69. Known cosmetic issue in 0.1.6: the web banner prints `(you have X.)`; fixed on `dev` (baa10cf9).
- **worker-gate:** the CI job runs the real Chromium browser smoke and is green. Run the gate on a worker tree with `--worktree <dir>`; without it, the gate checks the main checkout.
- **task-acceptance-gate:** 1.1 detect, 1.2 store + API (migration 36) merged. 2.1/2.2 are merged (6e315923): the gate runs in the MCP `task_complete` path; the third failure blocks with `checks-failed`. Open item to verify: agent CLI MCP tool timeouts on long checks (design.md). Next: 2.3 `task_runs`, 3.x, 4.x UI (TUI: one line + expand key), 5.x docs (website + wiki, core rule).
- **Worker lessons:** a worker committed and merged into local `dev` (undone before push). The rule is now explicit in WORKER-PROCEDURE. Always run the gate on a worker's tree; workers skipped typecheck/lint and their reports. A migration needs the full suite: schema pins live in learning/ and packs/ tests.
- **Flaky under load:** G03 (continuous-drain e2e) and F05 (leadership handback) pass alone and on rerun.

## 2026-12-29 (evening): phone control (read first)

- `phone-control` applied on `dev` (9cf16874, 7f34c128); 11/13 tasks. Do not archive until 6.2 passes.
- Owner action: try it on a real phone per docs/operations/PHONE.md (Tailscale Serve, pair, install, passkey, notifications) and report.
- Accepted risk, recorded in ADR-046: `operate` can type into live agent sessions. A stolen cookie gives near host command execution until revoked.
- Not done: Graphify refresh; assertion binding to the merge target (accepted low).

## 2026-12-29: Linux re-check after the Windows work (read first)

- All suites green on Linux except one load-timing test that passes alone (details in PROJECT-STATUS). Live CLI smoke ok; no real worker run (OpenCode inactive).
- Fixed and archived `leftover-commit-hardening`: filter-driver guard and skill-copy exclusion in `commitLeftoverWork`.
- Also fixed and archived `leftover-commit-nits` (TUI merge skipped list; global `core.excludesFile`).
- Next: a real-worker Linux run once OpenCode/a runner is configured.

## 2026-12-28 (afternoon): Windows open items closed (read first)

- **Archived today:** `worker-memory-budget`, `graphify-empty-repo`, `watchdog-windows-lease` (plus `windows-e2e-fixes`, `overlay-secret-env` this morning). `tui-windows-truecolor` archived after green CI. `openspec validate --all --strict` 72/72.
- **Commits on `dev`:** 48107d2f (worker memory), e38305a8 (graphify), 70a9b4e3 (watchdog), 81814b1f (Windows run records + graph), 520958ea (TUI truecolor). `main` is fast-forwarded to `dev` at each checkpoint at the owner's request.
- **Lease on Windows:** `python scripts/ops/devweft_watchdog.py lease check` now works (no lease file on this machine).
- **Testing note:** shells started by Claude Code carry `NO_COLOR=1`; remove it (`Remove-Item Env:NO_COLOR`) before judging TUI colours.
- **Owner decision done:** auto-commit of leftover work approved and shipped (`commit-leftover-work`, archived; commit 5a07219c).
- **Scratch:** `D:\Temp\dw-verify` controller stopped; project `par` tasks are test tasks (td, te awaiting review; tb failed under the old rule).
- Left uncommitted on purpose: `.claude/settings.json`, `WINDOWS-TEST-PROMPT.md`.

## 2026-12-28: Windows takeover check (read first)

- **Lease note:** `devweft_watchdog.py lease check` cannot run on native Windows (`fcntl`); this session was owner-directed on the owner's Windows machine.
- **Commits on `dev`:** `77d40ae3` (CI boundary fix), `0151089c` + `8adf679b` (Windows openspec-init exclude paths + test), archive commit for `windows-e2e-fixes` and `overlay-secret-env`; `main` fast-forwarded to `dev` at the owner's request (main and dev kept level).
- **Evidence:** suites and live run recorded in PROJECT-STATUS 2026-12-28. Scratch homes: `D:\Temp\dw-verify` (project `par`, repo `D:\Temp\dw-par-repo`), `D:\Temp\dw-takeover-home`.
- **Open for Windows:** parallel workers need a host with ≥6.2 GB free RAM (or a configurable per-worker budget — would need an OpenSpec change); interactive TUI check: in PowerShell run `devweft tui --project <id>`; watchdog portability (ops). Owner-held: signed Windows binary (OA-9), npm (OA-11).
- **Open OpenSpec changes (not Windows):** website-v2-story 14/16, website-visual-review 16/18, website-guided-walkthroughs 7/8, store-recovery-and-portability 23/24, parallel-worker-guard 24/25, architect-tiers 65/67.
- Left uncommitted on purpose: `.claude/settings.json` (owner's local permissions), `WINDOWS-TEST-PROMPT.md`.

## 2026-12-27: OpenCode pointer fallback for symlink-refused installs (read first)

- **OpenSpec:** `opencode-plugin-pointer-fallback` proposed, applied, validated strict and archived (`openspec/changes/archive/2026-12-27-opencode-plugin-pointer-fallback`); main spec `agent-plugins` modified; `openspec validate --all --strict` 73/73.
- **Code:** `packages/devweft/src/agentplugins/install.ts` writes a pointer module re-exporting the pinned clone plugin via `file:///` URL when OpenCode symlink creation throws EPERM. `AgentPluginsFileSystem` gains `readFile`/`writeFile` (replacing `copyFile`); `serve.ts` binds `readFileSync`/`writeFileSync`; `egmreview/runner.ts` stub updated; catalogue text updated.
- **Tests:** `agentplugins.test.ts` 21/21 (pointer fallback, idempotent refresh, non-EPERM refusal, real temp home); typecheck 0; oxlint 0 on changed files.
- **Live verified:** pointer loads in OpenCode v2.4.4 (paths with spaces ok) and a hook runs (sessions/state files created, no missing-core error).
- **Git:** committed and pushed to `origin/dev` (913dabf1). Left uncommitted local files: `.claude/settings.json` edit and untracked `WINDOWS-TEST-PROMPT.md` (not part of this change).

# DevWeft — session handover

## 2026-12-27: symlink copy fallback and doctor checks (read first)

- **OpenSpec:** `windows-symlink-fallback-doctor-checks` proposed, applied, validated strict and archived (`openspec/changes/archive/2026-12-27-windows-symlink-fallback-doctor-checks`); main specs `agent-plugins` (+1 requirement) and `platform` (+2 requirements) updated; `openspec validate --all --strict` 73/73.
- **Code:** `packages/devweft/src/agentplugins/install.ts` copies the TokenEconomizer plugin file when OpenCode symlink creation throws `code === 'EPERM'`; other errors refuse and copy nothing. `AgentPluginsFileSystem.copyFile` added; `serve.ts` binds `copyFileSync`, `egmreview/runner.ts` adds a stub. `packages/devweft/src/execution/doctor-check.ts` adds `windows-dev-mode` (symlink probe in a temp folder, cleaned up, Developer Mode warning on EPERM) and `quality-tools` (`findOnPath` for `openspec` and `graphify`, real install hints), registered once from `execution/index.ts`.
- **Tests:** `agentplugins.test.ts` 20/20 (EPERM copy + non-EPERM refusal), `doctor-check.test.ts` 2/2, `platform/doctor.test.ts` 20/20; typecheck 0; boundaries ok; oxlint 0 on changed/new files (pre-existing error in `execution/index.ts` line 1597 remains); 3 `cli/doctor.test.ts` overlay ACL cases fail on this Windows host (known environment issue).
- **Live:** doctor on this Windows 11 host reports `quality-tools` ok and `windows-dev-mode` warn (EPERM; Developer Mode off).
- **Not verified:** a real OpenCode plugin install on a restricted Windows account; full test suite not rerun.
- **Git:** local `dev` created from `origin/dev` (`main` at 026ebc8d, same commit); committed and pushed to `origin/dev`; `main` untouched. Left uncommitted local files: `.claude/settings.json` edit and untracked `WINDOWS-TEST-PROMPT.md` (not part of this change).

## 2026-12-26: Windows 11 E2E run and fixes (read first)

- **Full suite:** devweft 4542 total, 4289 pass, 105 fail (environment-dependent), 148 skip; scripts 93/0/3; web 1001/0/5. Report: `docs/research/evidence/windows-test-suite-2026-12-26/REPORT.md`.
- **Run:** fresh source install on this Windows machine, scratch home `D:\Temp\dw-verify`, scratch repos `D:\Temp\dw-verify-repo` and `D:\Temp\dw-web-project` (web-created), `D:\Temp\dw-verify-repo2` (shim check). Real OpenCode worker on `omniroute/auto/pro-coding` via overlay `secretEnv` (key id in the scratch vault).
- **Passed:** controller start/stop/status, doctor, web UI register project (new folder), CLI project add + task plan, worker attempt → awaiting-review, web diff + Pass review, CLI integrate, web Merge into main, TUI non-TTY replay. Worker attempt 1 exited without `task_complete` (retryable by design); attempt 2 reached awaiting-review. MCP `devweft` tools connected in the worker.
- **OpenSpec:** `overlay-secret-env` delta spec added (strict now passes); new change `windows-e2e-fixes` (proposal, design in proposal, deltas for `cli`, `platform`, `web-ui`, tasks ticked) covers three bugs found live:
  1. vault key writes 60 s idle timeout (`cli/client.ts` + test) — Windows DPAPI first write took >10 s.
  2. Windows npm shim lookup: PATHEXT variants + `.cmd` via `cmd.exe` (`execution/quality-tools.ts`); verified live.
  3. one-click merge reports merged-but-skipped task instead of 409 (`cli/serve.ts`, `web/src/merge-step.tsx` + test); verified in Chrome.
  4. startup `opencode models` listing timeout raised from 10 s to 30 s (`listing/listing.ts` + test). OpenCode v2.4.4's background service took 23.5 s to initialize the workspace and connect MCP servers on the first call; later calls take <1 s.
  5. Windows NOTICE detection in `scripts/release.ts`: containment now uses `path.relative` (`isWithin()`), with a `third-party-transparency` delta spec.
  Also fixed the `serve.ts` `providerRow.name` typecheck error from `2c3b2270`.
- **Test-suite portability (tests only):** `fileURLToPath` for `REPO_ROOT` (16 files), store/knowledge-index close before `rmSync`, retry teardown while background graphify holds the repo, pid-matched `livedata.json` readiness, 45 s `startServe` wait, `join()` fake paths, CRLF normalisation, POSIX-only skips, `os.tmpdir()`.
- **Checks:** typecheck 0; oxlint 0 on changed files; targeted tests: client 9/9, quality-stack 4/4, serve-approve-merge 5/5, review-workflow 10/10; web:build ok; `openspec validate --all --strict` 73/73. Full suite on Windows recorded in the report above.
- **Not verified:** interactive Ink TUI in a TTY; the 30 s listing timeout has not been re-tested from a cold OpenCode service; Windows SEA/signing/npm remain owner-held; 105 environment-dependent test failures stay on a native Windows host.
- **Pushed:** `main` and `dev` (same commit) with the fixes.

## 2026-12-25 (late evening): branch model and repo settings (read first)

- **Integration branch is now `dev`** (renamed from `docs/foundation`). `main` = releases, `website` = site. Tooling (`devweft_lease_git`, watchdog, CI) uses `dev`; the installed `~/.local/bin/devweft-lease-git` was refreshed.
- **Ruleset** "Protect main, dev and website": no deletion, no force push. Direct non-force pushes still work.
- **Ruleset** "Pull requests into main and dev": outside changes need a pull request with green CI (check, typecheck, sea, isolation, watchdog, workflow-audit, CodeQL JS/TS) and the code owner's approval. The admin role bypasses it, so lease-holder pushes keep working. CODEOWNERS names the maintainer for every path.
- **Worktrees:** only the main checkout and `/home/sadi/Projects/DevWeft-worktrees/website-v3` (branch `website`). Backups: `branches-backup-2026-12-25.bundle` and `dirty-worktrees-2026-12-25/` in `/home/sadi/Projects/DevWeft-reports/`.
- **Security:** private reporting, Dependabot, CodeQL on; 0 open alerts. Secret-scanning generic patterns and validity checks need paid Secret Protection (left off).
- **Wiki:** clone `https://github.com/saddam0509/DevWeft.wiki.git` to edit.
- Owner-only still open: macOS/Windows real runs, signing (OA-9), npm (OA-11).

## 2026-12-25 (evening): 0.1.0 released (read first)

- `main` = 3d5fb4e6; `v0.1.0` tag at e4947709 (the tag predates the release-workflow permission fix; the release was created by a manual `release.yml` run with `tag=v0.1.0`, which builds the tag's code).
- Website: Cloudflare Pages project `devweft` builds `website` from `site/`; the Astro config uses base `/` when `CF_PAGES=1`.
- Next releases: tag `vX.Y.Z` on a commit that already has the fixed workflow. Owner-only still open: macOS/Windows real runs, signing (OA-9), npm (OA-11).

## 2026-12-25 (afternoon) handover: 0.1.0 release preparation (read first)

- **Lease:** Claude, epoch 25.
- **Done:** memory-pressure-gate integrated and archived; six OpenSpec changes archived; README release media (`docs/media/`, regenerate with `scripts/demo/capture-media.mjs`, `frames-to-gif.py`, `tui-capture.py` + `tui-render.mjs` against a home seeded by `scripts/demo/seed.ts`).
- **Media rule:** capture only the seeded demo home. The Agents and Connections pages show the capturing machine's real CLIs and gateways, so they are left out.
- **Next:** owner go/no-go for the first release: fast-forward `main` to `docs/foundation` (never force) and tag `v0.1.0`, which runs `.github/workflows/release.yml` (unsigned SEA binary, tarball, SBOM, SHA256SUMS). Then update the `website` branch (worktree `/home/sadi/Projects/DevWeft-worktrees/website-v3`, branch `website-v3-work` from `origin/website`) with current features and screenshots.
- **README website link** assumes GitHub Pages at `https://devweft.pages.dev/`; change it if the owner publishes elsewhere.

## 2026-12-25 (morning) handover: web UX pass and route sweep (read first)

- **Lease:** Grok held epoch 24 (05:44–06:10) while Claude was briefly unavailable, then handed back cleanly; Claude holds epoch 25. Grok reviewed W4 and W5 but integrated nothing.
- **Integrated today after the router archive:**
  - Dialogs: 3faa04e2 (WUX-19 footers), ff6a9aaf (WUX-24 New task essentials first).
  - Folder picker: 38a6e0a0 (WUX-34).
  - Phone: 1fe3baaa (WUX-22/23, attention first and two-line task rows).
  - Search and chips: c77a0535 (WUX-26 path breaks, WUX-19 chip font).
  - Errors: 8e11d622 (WUX-14, one page-level error while the controller is down).
  - Learn, tab bar, sweep: 0973948f (WUX-36 compact Learn, WUX-13 solid phone tab bar, 5.1 route sweep).
- **Sweep (5.1):** run `docs/research/evidence/critical-review-2026-12-23/web-after/sweep.mjs` with SWEEP_HOME, SWEEP_PROJECT and SWEEP_SHOTS, where SWEEP_SHOTS is outside the repo. Screenshots show local paths and token tails, so they never go in this public repo. The latest set is in `/home/sadi/Projects/DevWeft-reports/web-after-2026-12-25/`. The bootstrap link is one-time: restart the controller before a sweep if a browser already used it.
- **Workers:**
  - Integrated: ux-w3, ux-w4, ux-w6.
  - Integrated by me: ux-w2 stalled, so I finished WUX-24.
  - No change needed: ux-w5 (WUX-35 was already in).
  - All sessions are killed and archived; worktrees removed; branches kept (deletion is owner-only).
- **Open:**
  - web-premium-shell 1.3 (ui.tsx component set) and 1.4 (stylesheet rewrite, ≤10 font sizes): large, so do them myself or split carefully.
  - 4.4: WUX items are done except the broader WUX-19 button-variant consolidation (only the chip font is done).
  - agent-progress-board 1.4 palette; web-tui-ux-polish 3.2 (keyboard-only and reduced-motion pass).
  - Then the website and a clean Ubuntu install E2E.
- **Owner:** re-enter the bearer keys listed below and rotate the Cloudflare token.

## 2026-12-25 handover: free router live, workers on the router (read first)

- **Free router (free-model-router):** 9.1 and 9.2 done; 9.3 live acceptance is in progress; 9.4 (full suite, docs, archive) is next.
  - Commits this day: 9ffa67a3 (workers on `devweft/*`), 491a3b06 and 0a06ca84 (LMArena signals, CC-BY-4.0, owner exception recorded), bdf4a101 (vault check before OAuth), f3ab6708 (Setup "Free models"), 57efa47c (allow workers), bf3b4ddd (each source has its own key), dec7e401 (text-chat models only; more model-unavailable bodies), 1a91c8f9 (no-training header for workers without consent), 365b9eee (local sources: 5-minute header timeout).
  - Live: Kilo, OpenRouter and Ollama ready. The owner must re-enter the keys for Gemini, Groq, NVIDIA, Cloudflare (+ account id), Z.ai, Cohere and Mistral: all had been linked to the OpenRouter key, so they were unlinked. The owner should also rotate the Cloudflare token that was pasted into the account-id field.
- **Acceptance controller:** `DEVWEFT_HOME=/home/sadi/Projects/DevWeft-acceptance/home serve --port 38143`; router on 42107. Start it with `DEVWEFT_VAULT_PASSPHRASE` from `/home/sadi/Projects/DevWeft-acceptance/vault-passphrase.txt` (outside the repo, 600; never print it). Project `hello`: add-greeting is integrated (worker on devweft/auto → Ollama); add-readme is running on devweft/auto.
- **TUI for the owner:** Agent Manager terminal `devweft-tui` (`tui --project hello`).
- **Workers (Agent Manager, opencode, free route):**
  - ux-w1-tables: WUX-49/17.
  - ux-w2-newtask: WUX-24.
  - Worktrees are under `/home/sadi/Projects/DevWeft-worktrees/`.
  - docs-w3 was integrated (91c022c1) and its session archived.
  - Review each worker's diff and rerun the checks before integrating.
- **Later 2026-12-25:**
  - free-model-router and offline-model-integration archived. Since then: 3681fd57 training consent, f464bc15 local-last, 987744b2 WUX-49/17, cfe087d2 rail.
  - Owner keys are still needed: Gemini, Groq, NVIDIA, Cloudflare (+ account id), Z.ai, Cohere, Mistral, LLM7, Pollinations and SambaNova (all bearer-key).
  - Workers in flight: ux-w2-newtask (WUX-24), ux-w3-folderpicker (WUX-34), ux-w4-phone (WUX-22/23), ux-w5-palette (WUX-35). Several append to styles.css: merge by hand.
  - Mine next: WUX-19 dialog footers (primary is first in accounts ×2, models, vault, main.tsx:2609, shell.tsx:222; swap the DOM order), WUX-14 page-level error, WUX-26/36.
- **Next (older):** After the router work: web-premium-shell 1.3/1.4/4.2/5.1, agent-progress-board 1.4, offline-model-integration 1–2, the website, and a clean Ubuntu install E2E.

## 2026-12-24 (night) handover: TUI acceptance fixes, worker safety (read first)

- **TUI acceptance:** `docs/acceptance/RESULTS-TUI-2026-12.md` has 78 cases. Each fail or partial maps to its fixing commit or a by-design reason in "Fixes and re-verification". ACT-15 still needs a re-check with real OpenCode resume.
- **Worker-safety incident (pantry-planner-1-3, attempt 4):** the task "Run openspec validate" could not reach openspec in the L1 sandbox. The worker then downloaded get-pip, PyPI `openspec 0.1.0` (a look-alike, not OpenSpec) and npm. All of it landed in the sandbox's masked home and /tmp and was discarded. Audit: the owner's `~/.local/bin/openspec` (1.16.1, Nov 7) is unchanged; no new pip, npm, `.npmrc` or nvm global packages. The task was cancelled.
  - Fix cb017ee9: the worker prompt forbids installing or downloading software and asks the worker to name the missing tool instead. The template tasks.md no longer has the "run openspec validate" task (DevWeft validates it itself).
- **Also fixed:** TUI `R` retry is offered only for failed, rejected and cancelled tasks (80aacd4d); the server refuses a held task. Follow-ups start from the latest ai/integration (883a2833, deployed).
- **Fresh install (:42510, controller cb017ee):**
  - Merged into main: habit-streaks, tip-split and temp-convert.
  - pantry-planner: 1-1 is integrated. 1-2-r1-r1-r1 is running from base c4eeb77; review its tests: `python3 -m unittest` must find them. 1-3 is cancelled (it was the openspec task).
  - TUI N session on opencode: verified live (the reply arrived).
- **Later the same night:**
  - Request-changes follow-ups now merge in the rejected attempt's work, with the commit "Carry over the work of …" (b59e47d4, a7d425f0); a plain retry still starts fresh.
  - The worker prompt names the latest reviewer request as the change still to make (4bf43f8b). A worker had checked only the oldest request and finished with no change.
  - pantry-planner: started on the web, request-changes sent from both the TUI and the web, then integrated, and merged into main from the TUI (de0593b). That gives five journey projects merged into main.
  - Learn ACT-32 and ACT-34 verified live in the TUI; the web API shows the same progress.
  - Checks: full suite 4227/0/27 skip; test:e2e 27/0; openspec 75/0; web 900/0.
  - Archived tui-agents-command-center and orchestration-hardening.
  - In progress: a subagent is re-checking the 53 WEB-UX-REVIEW items against the live app, into `WEB-UX-RECHECK-2026-12-24.md`. Then fix what is still open (web-premium-shell 1.3, 1.4 and 4.2–5.1 remain).
- **Next (earlier list; pantry is done):**
  - Review pantry 1-2-r1-r1-r1 and merge pantry into main.
  - Read the full suite result (`scratchpad/full.tap`).
  - Run `test:e2e` and `openspec validate --all --strict`, then `graphify update .`.
  - Journeys 6 (web→TUI) and 7 (Learn).
  - Remaining web, sync and NEG cases.
  - Website only after all of that.
- **Owner-only (2026-12-24 evening):** OA-48 approved (bundle OpenSpec; add exact EXCEPTIONS.json entries when bundling). `~/.grok/config.toml` duplicate `[plugins]` removed with owner permission (backup `config.toml.bak-2026-12-24`; `grok -p` works). Real data root `~/.local/share/devweft` deleted on owner instruction (installed controller stopped first). Owner will answer the claude-code/agy trust prompts and add the OmniRoute key; re-test both after.

## 2026-12-24 (evening) handover: build order, conflict recovery, TUI journeys (read first)

- **Merged and archived:** `sequential-drafted-tasks` (drafted tasks depend on the previous one; a new branch merges reviewed dependency branches; new projects get a starter `.gitignore`) and `integration-conflict-redo` (conflict paths on the Reviews row, task page and TUI Needs-you; **Redo on latest** keeps the old tip as `task/…-conflict-<n>` and restarts from `ai/integration`; `conflict-reject`). OpenSpec 77/77.
- **Live fixes:** a separate Validate & Sync call kept the drafted objective/acceptance/order (ed64679f); the TUI Chat & spec is project-scoped (8b3ae3dc); chat POSTs get a 5-minute idle limit (8f53f529).
- **Checks:** full devweft suite 4192 pass / 0 fail / 27 skip (before the conflict-redo merge); conflict-redo targeted 528/0, web 896/0. `test:e2e` not rerun.
- **Fresh install (isolated home, :42510) journeys:** web existing project wordcount-cli: 1-1 and 1-2 passed and integrated from the web (tests OK on ai/integration). TUI new project tip-split and TUI existing project temp-convert: created/registered with P/o, chat → /brs → /spec → /tasks; temp-convert tasks verified chained with drafted objectives. habit-streaks-1-3 conflict was redone from the web, verified in git.
- **Next:** review/integrate the worker output for tip-split, temp-convert, wordcount 1-3..1-5; habit-streaks 1-4..1-8 predate chaining and will need redo after conflicts; exercise TUI `r` redo; merge into main per project; then run docs/acceptance/TEST-CASES-2026-12.md and record RESULTS.md. Website stays last.

## 2026-12-24 (later) handover: TUI rebuild + fresh-install journeys (read first)

Owner 14-point overnight mandate (2026-12-24): prototype-exact TUI, full web parity, real providers, fresh install, new + existing project journeys in web and TUI, web→TUI sync, then (only when everything is 100% and properly tested) the website. Owner: "Do not go for the website right now."

Merged and archived this session: tui-agents-command-center rebuild (F1–F5, Ponytail bar; task 5.2 live walk done by subagent, 7 bugs fixed — see docs/research/evidence/tui-agents-command-center/walk-2/), free-recipe-runner, draft-from-conversation (Draft OpenSpec asks the chat's route for requirements + small tasks with objective/acceptance; template fallback says why), task-base-integration (task branches start at ai/integration; review diff and saved diff measured from there), overview-kpis-per-project.
Live-found fixes (fresh install = shallow clone of pushed docs/foundation, isolated DEVWEFT_HOME, port 42510): BRS commits to ai/integration (no dirty-tree refusal), Needs-input only from agent text, TUI "Needs you" lists reviewed tasks (i integrate), free chat routes listed first, port-scoped session cookie, OpenCode 2.6 code mode (prompt tells workers `await tools.devweft.task_complete({})`), sandbox binds a /tmp source install's src tree so the worker MCP server starts — verified live: habit-streaks-1-2 reported via task_complete (no completed-without-report), chat Markdown duplicate keys (FR-4FR-4…), saved diff base.
Journeys: pantry-planner (web; exposed the main-based branch conflict, left as evidence). habit-streaks (web, fresh): idea → model chat → BRS → drafted spec with 8 tasks → free worker → fail 1-1 (pycache) / pass + integrate + merge 1-2 into main, 22 tests OK.
In flight: sequential-drafted-tasks (spec committed; opus subagent implementing in DevWeft-worktrees/sequential): drafted tasks chain dependencies, new branches merge reviewed deps, new projects get a starter .gitignore.
Next: review/merge that change; existing-project journey (web), TUI journeys (new + existing), web→TUI handoff; run docs/acceptance/TEST-CASES-2026-12.md into RESULTS.md; full suite + test:e2e; graphify update; then website.
Open findings: Fail asks no reason (Request changes in … menu is the note path); setup Done shows raw `ranked-default`; free-student.json vs bundled.ts wording; CLI `recipe plan` Runner row unlabeled; walk-2 list (no-catalogue task stays ready without reasons, offline-private pinned after crash, chat rename vs change slug, R retry shows agent auto, vault unlock missing in TUI, Device labels truncated).
Owner-only: OA-48 (BlueOak exception to bundle OpenSpec), claude-code/agy trust prompts, ~/.grok/config.toml duplicate key, OmniRoute key, real data root cleanup (~/.local/share/devweft — ask first).

## 2026-12-24 handover: web-only journey, one-click merge, chat workspace, consistency (read first)

Owner requests 2026-12-23/24: the web app must work on its own; one-click "Merge into main" (owner approved; ADR-028 amended 2026-12-23); a ChatGPT-style chat with a model picker, several chats, rename and delete; polished task Overview/Activity, Settings and Setup; one title style (the Settings gradient) and consistent headers, buttons and cards on every page; DevWeft logo for chat replies; a TUI check the owner can watch. Owner note: "use multiple subagents based on the task weight" (replaces the one-subagent rule).

Merged on docs/foundation (archived 2026-12-24): web-only-journey, one-click-merge (`POST /v1/projects/:id/merge-integration`, local human only; TUI key `M`), web-visual-polish, web-chat-manage, web-ui-consistency, web-session-terminal. Still open: web-chat-workspace (2.5: narrow widths 1024/390 not checked in Chrome).
Fixes found in review: tasks created by Validate & Sync now get an objective and acceptance criteria (they could never start before); Overview "Needs attention" counts the project's own tasks; pages left-aligned so titles line up; TUI help wider, Info status not repeated, chat paths shown as `./`.
Verified in Chrome on the isolated e2e home (habit-tracker): web merge button, chat send with markdown and code block, rename/delete, URL reopen, Setup tabs, Overview/Activity/Settings, light theme. TUI (tmux `-L dwlive` session `tui`, Ptyxis window): task run → approve → integrate → `M` merged into main.
Later 2026-12-24 (pushed, suite 4112/0): chat replies stream (`?stream=1` SSE; Stop; CLI/Anthropic adapters deliver one delta), idle plain shells stop after 60 min at their prompt (`session-idle-stopped`), plain shells left out of Agents at work, session page purpose line, chat fixed at 1024/400 px, standalone pages use h1. Archived: chat-streaming, idle-shell-stop, web-chat-workspace. Then: CLI chat replies stream (claude -p stream-json, opencode --format json parts, raw stdout for others; archived cli-chat-streaming), every web button has an explicit class (test guards it). Suite 4117/0, web 880/0. Then TUI polish: sessions show task/model/age and dim when finished, palette keys only where they work, queue-blocker/spec-linked events in words (TUI + web), Learn opened with L uses the workspace frame and Esc returns to the workspace. Suite 4119/0, web 881/0.
Known gaps: the three `habit-streaks-*` test tasks made before the fix have no objective; Setup's many unclassed buttons in older views use the catch-all style; page titles mix h1/h2 tags (look the same).
Owner-only: trust prompts for claude-code and agy (answer once from the web terminal); `~/.grok/config.toml` line 23 duplicate key; OmniRoute key.

## 2026-12-23 overnight handover: usability overhaul (read first)

Owner mandate (2026-12-23): hostile review, then fix everything so DevWeft replaces Agent Manager. Work goes to OpenCode workers; the architect reviews every module. Final check: a real end-to-end run in the owner's Chrome, web to TUI sync, then TUI to web. No MVP. Codex has no credits; Grok is first backup (watchdog config reordered).
Owner decisions: all CLIs (claude, codex, cursor, agy, opencode) may run as workers and architects; MIT/Apache UI libs are allowed (record in tech register); E2E uses free routes plus one tiny paid smoke per paid CLI; TUI style is lazygit/k9s.
Token rule (owner, repeated): at most one Claude build subagent at a time. Everything else is OpenCode workers via `scripts/ops/devweft_watchdog.py dispatch add <task> --slug --branch --worktree` (auto-launch and recovery).

Reviews (committed): docs/research/evidence/critical-review-2026-12-23/{PARITY,ORCHESTRATION,TUI,WEB-UX,WEB-FUNCTIONAL}-REVIEW.md. ADR-044 (live tmux sessions, accepted).

Done and pushed (docs/foundation): live sessions + watcher (74abeb1a), TUI workspace (88d1993a) + follow-ups (2f7a63c9: L opens Learn, batched keys), web premium shell (d1a3c104) + polish/tests waves, brand fonts (OA-47 approved, 08373dee), orchestration hardening (87b02d3a; hostile review fixed before merge), web live sync (b534e5c7), attempt socket path + refused-start budget (59f6e289), trust prompts = waiting (a89e3896).
Chrome + TUI E2E run: docs/research/evidence/critical-review-2026-12-23/e2e-chrome/README.md — full loop passed (web project/provider/task → free-route worker → review → integrate; TUI ↔ web sync both ways after fixes). GIF in the owner's Downloads.
Merged since: e2e UI fixes (54b5c8f6), agent progress board web + TUI (fc6853fe), recheck fixes (44e8eec6, 1137f685), web session terminal (d5c4b498 + fit fix). Owner design feedback memory: design-feedback-2026-12-23.
Paid-CLI smoke: Claude Code and Antigravity stop at their folder-trust prompt (owner answers once — now possible from the web terminal); Grok fails on the owner's ~/.grok/config.toml (duplicate key line 23); Codex has no credits; Cursor agent CLI not installed.
Next: branch-name OpenSpec change (S1 patch in scratchpad s1-branch-naming.patch); config PUT / vault unlock web callers; MCP injection for non-OpenCode CLIs; notifications (PAR-14); archive finished OpenSpec changes (agent-progress-board, web-session-terminal, live-agent-sessions, orchestration-hardening, …).

## 2026-12-22 (night) — live M01 passes; R-V10/R-V11 integrated
- **M01 passes live** on the installed build `1048684` (real OpenCode 2.6.6 via OmniRoute `coding-free-fallback`): project `m01` task `hello` ran, committed README.md in its checkout, reported `task_complete`, reviewed pass. Record: `docs/acceptance/RESULTS.md`.
- Integrated: R-V10 + runtime limit-pause fix (`fb92bd6`, full suite 3967/0); R-V11 overlay rescue for a 401 gateway (`9fdb765`, architect-finished). Live-found fixes: recipe attestation stamp (`8641b35`), OpenCode range <2.7.0 (`1048684`), `task review` needs `--verdict` (`c04fb9b`), paused-backup note (`3282176`).
- R-V06 taken over (worker killed/archived after two rounds): worktree `DevWeft-worktrees/r-v06c-first-run` carries its patch on current `docs/foundation`; a sonnet subagent fixes the SEA stamp (ESM `node:sea`, `git rev-parse`), restores the `--kind` default (custom with a base URL), and reverts out-of-scope cursor-agent changes. REVIEW `bd581fc8` claimed by me.
- R-V07 REVIEW `c0d49d9e` held on purpose: folds into my TUI pass. Deferred follow-up: `devweft model list` with no catalogue.
- Next: integrate R-V06, rerun the full suite, rebuild/reinstall, then the web app + TUI UI/UX pass (OpenSpec per pass, before/after screenshots). Website on hold (owner). Owner action: remove Groq from the OmniRoute combo.

## 2026-12-22 (afternoon) — worker reviews; provider failover repaired
- Integrated: R-V02 TUI palette under a real PTY (`0c83fe2`; incremental rendering removed, so R-V07 must cut idle CPU another way); R-V03 coverage map (`20fd7fa`; one invented citation removed; 12 gap waves proposed, not yet opened).
- In review/correction: R-V06 first-run CLI (five corrections sent: SEA commit stamp not working, `stop` safety, `--kind` default, loopback message, keep cursor-agent; REVIEW `bd581fc8` released until it reports). R-V05 recipe path (spec deltas invalid; told to fix the files). Running: R-V01, R-V04, R-V07.
- Provider outage root cause: OmniRoute `coding-free-fallback` had every target locked out except Groq qwen3.8-27b (free ITPM 7000, worker requests 30-60k → 413); the `model-failover` plugin ignored compaction failures and non-retried errors. Owner approved 2026-12-22: plugin fixed (compaction/step failures, per-request model record, per-session re-prompt, restore after 10-min cooldown; backups `*.bak-devweft-20261222`); workers may run on FreeLLMAPI/DSH/"(Free)" fallbacks; watchdog treats 413/429/quota as transient (`47f50a7`) and no longer counts a duplicate-refused nudge (`68e4ec1`); multi-claim finding (`d22121d`).
- Owner action open: remove Groq from the OmniRoute combo in the dashboard (API needs login; not done by me).
- Dispatch entries for R-V04 and R-V05 are `escalated` (recoveries spent on the outage): supervise them by hand; not owner items.
- Demo controllers 1651343 and 2704603 were stopped on owner request (12-22).

## 2026-12-22 (later) — acceptance run in progress
- Read PROJECT-STATUS "acceptance programme started" block first. Live install at `~/.local/opt/devweft`; controller started by `devweft start` (stop: SIGTERM the pid in `~/.local/share/devweft/livedata.json` until R-V06 adds `devweft stop`). Project `alpha` at `~/devweft-acceptance/alpha`, task `t1` stuck `ready` until R-V05 lands; `allowedRunners` was set by hand to `omniroute/coding-free-fallback` (revert after R-V05 if the fix makes it automatic).
- Next on each worker finish: review diff, rerun checks, integrate, rebuild SEA (`node scripts/sea.ts --node ~/.nvm/versions/node/v26.15.0/bin/node`), install as a new release + relink, re-run the affected scenarios, update docs/acceptance/RESULTS.md. Create R-V07 worktree from foundation after REVIEW R-V02 and `dispatch add` it.

## 2026-12-22 — Claude takes the lease (epoch 19); recheck of the 12-16..12-21 work
- Lease: handover from OpenCode backup `b0d52d27` after its hold expired; `architect` `92f67aac` epoch 19, instructions matched. Failover order unchanged (Claude → Codex → Grok → Gemini → OpenCode).
- Local branches fast-forwarded: `docs/foundation` @ `c8d4d7f`, `website` @ `db82df8` (worktree `DevWeft-worktrees/website-foundation`, was clean).
- Recheck: typecheck/lint/boundaries/OpenSpec 73/73 green; web 802/0, website 207/0, scripts 93/0; devweft 3941 pass / 2 fail. Note `npm test` chains packages with `&&`, so a devweft failure skips the later suites — run them separately when it fails.
- Failing: `cli/journey-e2e.test.ts` (parallel stand-in workers never both commit) and `cli/tui-learn-pty.test.ts` (PTY `open-palette` step, empty stdout). Deterministic here. Next step: open IMPL tasks for both, then archive the six complete OpenSpec changes (see PROJECT-STATUS).
- Moved local leftovers to `~/DevWeft-local-artifacts/2026-12-16/` (not deleted). Graph refreshed and committed.

## 2026-12-21 — gaps: provider/agent add, start from scratch, own templates
- Branch `task/gaps-providers-scratch-templates`; three OpenSpec changes archived (`cli-register-provider-agent`, `project-start-from-scratch`, `custom-task-templates`).
- User templates live in `<dataRoot>/task-templates.json` (`task-templates/user.ts`, re-exported by `task-templates/index.ts` because the boundary check forbids deeper imports). Bundled ids stay read-only (409).
- Stand-in E2E: `cli/journey-e2e.test.ts`, `cli/limit-fallback-e2e.test.ts`. Evidence: `docs/research/evidence/full-journey-2026-12-21/REPORT.md`.
- Open: look at the new web controls in a browser; real agent CLIs; Windows/macOS. `execution.test.ts` zombie test fails only in this sandbox. Graphify not installed.

## 2026-12-21 — owner answers: boundaries, pager label, Projects tab
- Change `openspec/changes/module-boundary-and-paging-labels/`. Boundary check now passes. Pager says "N of TOTAL items". First Projects tab is "All projects".
- Fixed: `logs -f resumes after controller restart` failed because the test slept a fixed 1.2 s before reading; now it waits up to 15 s for the first event. Open: ideation task-sync tests need a git identity in the sandbox.
- Later: Projects Tasks cell fixed at 760 px; fixed-sleep races fixed (cli, crash, tui app tests; ~70 `tick()` in `tui/app.test.ts` not audited). `devweft tui` in a real pty opened ~3000 sockets and took 15 s to quit; `createRefreshCoalescer` in `cli/tui.ts` fixed it. Idle redraw fixed: refusal events deduplicated in `serve.ts` and Ink `incrementalRendering` in the TUI (about 470 B/s idle; was 15-29 KB/s). Exit 4 came from the same storm. Not yet seen: TUI on a real terminal emulator, help frame. Same defect class closed for failing launches (start throws, socket bind fails, untrusted executable): one `attempt-refused` per lease, not one per second.
- Still open for the owner: walkthrough caption read (task 3.3), website-v2-story 0.1. Video tour 4.2 skipped.

## 2026-12-21 — website visual review
- Owner: fonts differ, items odd, padding, uneven divs, charts odd and inaccurate, screenshot text unreadable. OpenSpec `website-visual-review`.
- Root cause of the flat charts: `useMotionGate` observed the whole page wrapper at threshold 0.1; the pause CSS then forced `transform: none !important`. Threshold is now 0. Check this first if a chart looks flat again.
- Fonts: Geist and Geist Mono in `packages/website/public/fonts` (OFL-1.1). Buttons, inputs and code inherit.
- Charts: quota relay data in `QuotaRelay.tsx` (checkpoint x = 132 + fill × 3.4); graph geometry in `OrchestrationGraph.tsx`. Both pinned by `modules-m1m2.test.ts`.
- Second pass: the motion-gate CSS skips `.quota-fill` and `.quota-checkpoint` (they hold data). Text colour must be `--p-link`, never `--p-accent`. A contrast script reports false positives for `.brand-wordmark-weft` (gradient text) and the light `.shot-bar-*` (translucent bar).
- Web UI Projects table: cards from 721 to 1099 px (`packages/web/src/styles.css`).
- Controller: refusal dedupe also covers `checkout-failed`; tests in `serve.test.ts` and `serve-dispatch-untrusted-repeat.test.ts`.
- Local screenshots need Chromium with libs in `/tmp/libs`; not part of the repo.
- Open: Graphify not installed here; owner view on real devices.

## 2026-12-21 — solution audit and website walkthrough
- Owner asked for a full audit, real images and clear animated flows on the `website` branch. Report: `docs/research/evidence/solution-audit-2026-12-21/REPORT.md`.
- Built `GuidedWalkthrough` (data in `walkthrough-data.ts`, tests in `test/guided-walkthrough.test.ts`). If the Web UI layout changes, re-measure the ring rectangles and recapture the screenshots with `media/record/seed-demo.mjs`.
- Next: owner answers Q1–Q5 in the report; then fix the boundary violations (needs its own OpenSpec change).
- Open: Graphify not refreshed; task 3.3 of the change (owner reads captions); `mission-progress` still the 2026-12-16 capture.

## 2026-12-21 — CLI test for `architect status`
- Branch `docs/foundation` was at `657ce3a1` with a clean tree. Remaining active OpenSpec changes and their open tasks were listed (see PROJECT-STATUS).
- Picked the one open task needing no owner and no new behaviour: `architect-tiers` 6.5. Added `cli/architect.test.ts` (text, JSON, unknown weight/argument, invalid config) and ticked 6.5.
- Proof: new test 2/2, typecheck 0, oxlint clean on the file, `openspec validate --all --strict` 70/70.
- Next eligible: `offline-model-integration` is a bare proposal (3 unticked tasks, no checked behaviour list); it needs its spec/design reviewed before code. `web-tui-ux-polish` 3.2 needs Playwright. Others wait on the owner.
- Open: Graphify not refreshed (not installed here), no full suite run, Windows/macOS not run.

## 2026-12-20 — architect plan in the TUI and Web
- `GET /v1/architecture` (read scope): injected `ArchitectureSeam`, 501 unwired, 503 `architecture-unavailable` on throw, 401 without a token. Serve builds `{source, issues, weight, plan}` from `readArchitectureFile`, `config.allowedRunners` and `pausesFromStore`, fresh per request.
- TUI: `tui/architecture.ts` formats the plan; palette action `architect` opens a read-only overlay (`architectureOpen`/`architectureLines`/`architectureMessage`), Esc closes it. Wired in `cli/tui.ts` over the route.
- Web: `architecture-view.ts` + `architecture-panel.tsx` show the plan under Settings; mounted beside `RecoveryPanel` in `main.tsx`.
- Proof: `api/architecture-route.test.ts` (3), `tui/architecture.test.ts` (3), `web/test/architecture-view.test.ts` (2), TUI model/tui 75/75.
- OpenSpec: client-api/tui/web-ui deltas and tasks 12 added to `architect-tiers`; `--all --strict` 68/68.
- Open: per-task weight is not exposed in these views (standard weight shown), the panel was not viewed in a browser, Windows/macOS not run. Not committed yet.

## 2026-12-20 — the architect plan drives real dispatch
- `architect/failover.ts` gains pure `chooseArchitectModel(config, taskSignals, {now, availableModels, pauses})`: weight picks the ladder step, the active architect (primary, else first available backup) picks the tier, and null means no listed model.
- New `cli/architecture.ts` holds `readArchitectureFile` and `pausesFromStore`; `cli/architect.ts` and serve dispatch both use it.
- `ServeDispatcherOptions.architecture` is wired in `runServe` to read `<config>/architecture.json` per dispatch. An `architect`/`reviewer` task launches on the chosen model and records `architect-launch {tier, model, weight, step, onBackup, handbackAt}`. Refusals: `architecture-config-invalid` and `no-architect-model` (a missing candidate falls to the shared `no-candidate` refusal). Other roles unchanged.
- Hand-back is automatic by construction: pauses are read at each launch, so a passed pause no longer hides the primary. No timer or extra state.
- New proof: `architect/architect.test.ts` (choice, backup, return, no model), `cli/serve-dispatch.test.ts` (backup launch, primary after pause, no-model refusal), `cli/store-recovery.test.ts` (CLI import conflict refused then replaced with `--replace-conflicts`).
- Docs: ARCHITECT-TIERS "What the plan does to real work" and updated gaps; controller spec delta requirement with three scenarios; tasks 7.8 and section 11; README; status.
- Checks: typecheck 0; lint 0/0 on 827 files; architect 9/9; CLI store recovery 3/3; serve dispatch 5/5; controller 132/132; OpenSpec `--all --strict` 68/68.
- Open: separate architect process, Web/TUI plan view, owner Windows/macOS run, owner confirmation of ladder keys.

## 2026-12-19 — parallel worker guard
- New `src/workers/{scope,states,index}.ts`: declared file scope parsed from a task's in-scope text (paths, globs, Windows separators), overlap detection, deterministic admission, and worker-state classification where a provider limit beats a question.
- `controller.ts` phase 4 checks the scope guard against the live holder row before leasing; a wait stays `ready` and records one `scope-conflict` event. No path in scope means no change from today.
- `serve` records one `worker-needs-input` event per attempt for a real question; the disguised-limit path is unchanged.
- Owner corrections recorded: the controller stays the only launcher/stopper (the architect plans, reviews and requests stops); GPU bounds local-model choice only; parallel work saves time, not tokens by itself.
- Docs: `docs/operations/PARALLEL-WORKERS.md`, README, status. OpenSpec change `parallel-worker-guard` (proposal, design, continuous-scheduling/controller deltas, tasks).
- Checks: typecheck 0; lint 0/0 on 826 files; controller 132/132; workers 5/5 and scope guard 2/2; serve dispatch/lifecycle/device/recovery 15/15; OpenSpec 68/68 strict.
- Open: Web/TUI view of waits and questions, autonomous architect planner, automated checkpoint-first stop, VRAM admission for local models, owner Windows/macOS run.

## 2026-12-19 — architect tiers, provider stops and safe import
- New `src/architect/{profiles,tiers,failover,index}.ts`: per-provider limit detection with reset parsing (`resets 3:45pm`, `try again at …`, `resets Mon 12:00am`, `Resets in 143h57m55s`, days) and a `disguised` flag for purchase/wait offers; deterministic task-weight classification; a Claude-primary/Codex-backup/OpenCode-free architecture with light/standard/deep ladders; and `planArchitecture` with a recorded `handbackAt`.
- `serve`'s per-attempt `onOutput` runs the detector: one `provider-stop-detected` event per attempt, the matching accounts paused until the reset, and no pause when no reset is named. The attempt is not killed; existing lease/exit handling takes over.
- `devweft architect status [--weight] [--json]` reads `architecture.json`, `allowedRunners` and `limit_pauses` read-only. Invalid config is refused; unlisted models are never chosen.
- `store import` refuses a row that would replace existing data (table, key, differing columns) and skips identical rows; `--replace-conflicts` is the explicit opt-in. Refused import leaves no store.
- New `cli/serve-recovery-start.test.ts` boots the real serve against a damaged store and a verified snapshot; serve restores it and keeps the damaged file.
- Docs: `docs/operations/ARCHITECT-TIERS.md`, `docs/research/architect-tiers-provider-stops.md`, BACKUP-RESTORE, README. OpenSpec change `architect-tiers` (proposal, design, controller/provider-accounts/store deltas, tasks).
- Open: architect-agent launch, Web/TUI plan view, two follow-up CLI tests, owner confirmation of ladder keys, owner Windows/macOS run. Graphify is not installed here, so the graph was not refreshed.

## 2026-12-19 — store recovery, portability and platform CI
- New modules `store/recovery.ts` (list/prune snapshots, rehearse a migration on a copy, recover from the newest verified snapshot, read-only `checkStore` with evidence gaps, `compactStore`), `store/portable.ts` (JSON Lines export + manifest, transactional import that builds the current schema and lets restored rows win over seed rows) and `store/controller-lock.ts` (pid lock, live holder refused, stale lock replaced).
- Start-up fallback: `serve` uses `openStoreWithRecovery`; a damaged store is replaced by the newest verified snapshot with the damaged file kept, unless `DEVWEFT_AUTO_RECOVER=0`. Snapshot ledger table rejected (design D9) — verified files are authoritative.
- CLI: `backup snapshots|prune --keep|rehearse|recover --yes`, `store check|compact|export|import`, `serve` takes the controller lock, `doctor` gains a Recovery section. Read-scope `GET /v1/recovery` plus a Web panel (Settings), a TUI `recovery` overlay and the `store check` text. Restoring is CLI-only with the controller stopped by design.
- CI: Ubuntu isolation job installs bubblewrap and runs sandbox + store recovery suites + drill; macOS/Windows run the store backup/recovery/import suites. `npm run perf:gate` added (report-only until a budget is recorded).
- Docs: BACKUP-RESTORE (rehearsal/recover/prune/check/compact/export/import/lock), FIRST-10-MINUTES (protection section), MANUAL-TEST-GUIDE (§1 rows + cross-OS checks), README row.
- Checks: typecheck 0, lint 0/0 (754 files), store 167/167, targeted 25/25, TUI 275/275, Web 791 pass / 5 skip, `web:size` ok, OpenSpec 66/66 strict.
- Open: owner Windows/macOS run; Web panel not visually checked here; item 11 (signing) owner; item 12 (pack archive import) blocked by OA-32/ADR-043.

## 2026-12-19 — pre-migration store snapshot
- `openStore` now snapshots an existing file store before pending forward migrations, at `<store>.pre-migration-v<N>.db` with a `.sha256` sidecar (default home: `<data>/devweft.db.pre-migration-v25.db`). It reuses `createBackup` (`VACUUM INTO`, mode 0600, integrity check). A failed snapshot throws `StoreError` and no migration runs. One snapshot per source version: intact reused, damaged replaced. `:memory:` and fresh stores write none; `preMigrationSnapshot: false` opts out.
- Files: `packages/devweft/src/store/{backup,store,types,index,migrations.test}.ts`. `inspectStoreFile` now reports zero rows for a counted table an old schema lacks, so old and partial schemas can be snapshotted.
- OpenSpec: new change `store-pre-migration-snapshot` (proposal, design, store delta spec, tasks), strict valid; task 5.3 recorded here.
- Docs: `docs/operations/BACKUP-RESTORE.md` "Pre-migration snapshots" section plus updated upgrade steps.
- Checks: store tests 157 pass / 0 fail (~106 s), typecheck 0, lint 0/0 on changed files, `--all --strict` 65/65. Graphify not installed here (graph not refreshed). Windows not tested; Linux only.
- Pushed `9aac42ed` to `docs/foundation` and the chat branch. Not archived; waits for review.

## 2026-12-19 — pack-trust-boundaries 5.2/8.x
- Added regression test in `packages/devweft/src/packs/trust.test.ts` proving data reading needs no sandbox level; ticked 5.2, 8.1, 8.2, 8.3 in `openspec/changes/pack-trust-boundaries/tasks.md`.
- Validation: boundaries ok, typecheck 0, lint 0, targeted trust tests pass. OpenSpec CLI available (64/64 validate pass); full npm test has pre-existing unrelated failures.
- Remaining open items are blocked/deferred (OA-32, Playwright, owner acceptance, media tooling).

## 2026-12-19 — profile plan summary + apply error handling
- Improved the Web setup wizard profile step plan summary (packages/web/src/setup-view.ts): renders to-add/to-keep/missing/to-remove with measured sizes via formatBytes, shared-with labels, runtime status, peak temporary space, reused bytes and budget note, plus blockers. Mirrors the packs panel plan UI.
- Hardened apply error handling (packages/web/src/setup-wizard.tsx): doApplyProfile now checks res.ok, parses controller error messages, sets applied id only on success, reports added/removed/skipped counts; doPlanProfile uses safe JSON parsing.
- Validation: boundaries ok, typecheck 0, lint 0, web:test 787 pass/5 skip. OpenSpec CLI available (64/64 validate pass). npm test (full) recorded 14 pre-existing failures in unrelated spec-manager/sandbox suites; none in web/setup. Windows host and Playwright visual checks untested in this Linux sandbox.
- Task 7.1 recorded; 7.2 docs updated. install-profiles ready to archive after review.

## 2026-12-19 — TUI interactive packs view
- Wired the existing plain-text pack storage/profile renderers into an interactive TUI palette view: a new `packs` palette command opens a read-only overlay that fetches `GET /v1/packs` through a new `TuiPacksSource` seam (`runTuiPacks` converter in cli/tui.ts), renders `packStorageLines`, and closes on Esc. Added `packsOpen`/`packsInput`/`packsMessage` state, `setPacksOpen`/`setPacksInput`/`cancelPacks`, a `packs-cancel` action, and `TuiPacksSource`/`TuiPackStorageInput` exports.
- Checks: typecheck 0, lint 0, boundaries ok, targeted TUI tests pass (85). Web/TUI apply still goes through the CLI/Web panel; the overlay is read-only.

## 2026-12-19 — real-PTY TUI Learn check + regression test
- Ran the TUI Learn overlay in a real 70×160 PTY against a live `devweft serve` on a fresh home: palette `learn`, Tab into learning paths, down/down/up arrows to Data and SQL, Enter set the goal (`* data-and-sql` after Tab back), clean `q` exit 0.
- Confirmed persistence from the host: `GET /v1/learning/goal` returned `{"goal":{"pathId":"data-and-sql"}}`; a fresh TUI process opened Learn and showed `* data-and-sql` without pressing Enter. No progress, evidence or packs changed.
- Added PTY regression test `packages/devweft/src/cli/tui-learn-pty.test.ts` with helper `packages/devweft/test/helpers/pty-drive.py` (Python stdlib `pty`; test skips on Windows or when `python3` is missing). The test starts a real `serve`, drives the full key sequence, checks the API record and the reopened TUI marker; passes (19.4s). Windows host still untested.

## 2026-12-19 — TUI Learn wiring, durable goal record, Web browser check
- Goal selection now writes the real goal-only career-paths record: store migration 29 adds single-row `learning_path_goal` (`getLearningPathGoal`/`setLearningPathGoal`), `createCareerPaths` accepts a `goalRecord`, `createLearningPathService` wraps the catalogue + career goal, and `GET/POST /v1/learning/goal` (read/local scope, 404 unknown path) is bound in `serve.ts`. Selecting a path changes no mission progress, evidence, events, install state or packs.
- Web `LearningPathsPanel` reads `/v1/learning/goal` and POSTs the selection (no localStorage); reports goal errors honestly and updates the goal marker after remount from the server.
- TUI Learn overlay now loads `GET /v1/learning/paths` + goal, shows the catalogue with availability and `*` goal marker, Tab toggles chapter/learning-path focus, Enter on a path sets the goal through the same API; non-TTY `devweft tui --mission` prints the same path lines and marks the saved goal.
- Tests: `path-catalogue.test.ts` proves completed mission progress and evidence survive a path switch and the goal persists across a reopened store; API goal route tests; TUI overlay/model/CLI tests; Web view helper test. Targeted tests 69 pass + 12 instances tests; typecheck 0, lint 0, boundaries ok, web tests 787 pass / 0 fail, web build ok, `openspec validate learning-path-catalogue --strict` ok.
- Browser check: real `devweft serve` + built `packages/web/dist`, local Playwright Chromium (extracted system libs/fonts in sandbox): 5 path cards with honest labels, goal switch to Data and SQL updates the button and notice, API returns `{"goal":{"pathId":"data-and-sql"}}`, remount keeps the server goal, 390px width has no horizontal overflow, reduced motion disables the card animation, no console errors. Screenshots: `/tmp/lp-1280.png`, `/tmp/lp-390.png` (sandbox-only). Windows host still untested.

## 2026-12-19 — learning-path-catalogue implemented
- Five built-in paths over six shared packs/skills (`packages/devweft/src/learning/path-catalogue.ts`) with honest installed / missing locally / planned availability and goal-only selection.
- Read-only API `GET /v1/learning/paths` (serve-bound seam), CLI `devweft learn paths [--json]`, TUI plain-text `learningPathLines`, Web `LearningPathsPanel` under Learn.
- Verified: targeted tests 20 pass, web tests 786 pass / 0 fail, typecheck 0, lint 0, web build ok; live loopback `learn paths` exit 0 with 5 paths / 0 downloads. OpenSpec `learning-path-catalogue` tasks 1.1-3.2 ticked; all 64 strict valid.


## 2026-12-18 — sandbox verification, Web packs panel, website sync
- Verified source serve live in the sandbox: project + 3 tasks, hold/blocked, pack install/list, profile list, doctor profile line, non-TTY TUI (see `docs/research/evidence/sandbox-live-2026-12-18/REPORT.md`). Windows host and Playwright screenshots remain unverified (no browser binary).
- Added `packages/web/src/packs-panel.tsx` + animated CSS in the Learn area; fixed `web/test/packs-view.test.ts` to node:test.
- Updated `website` branch with the current foundation and a new animated `ScreenshotGallery`; pushed `docs/foundation`, `website`, and the chat branch.
- OpenSpec: `web-tui-ux-polish` valid; `learning-path-catalogue` proposed (5 paths) but not implemented yet.


## 2026-12-18 — Phase Q packs (storage lifecycle, trust boundaries, install profiles)
- Recorded owner decisions in `docs/operations/OWNER-ACTIONS.md` and accepted ADR-043.
- Implemented migrations 26–28 (schema 28) and the packs admission/lifecycle/trust/profiles modules with tests (`packs/*.test.ts`), API `/v1/packs*` routes and serve binding, CLI `pack` and `profile` commands, doctor install-profile section, TUI renderers and Web view-model, footprint harness + baseline.
- Live CLI run against source serve verified install/list/profile show/apply/edit flows.
- Checks: lint/typecheck/boundaries green; packs+store+learning 1146/1146; footprint+TUI 5/5; website 191 pass; OpenSpec 62/62 strict.
- Open: Web/TUI screens wiring + Playwright, trust prompt surfaces on Web/TUI, sandbox-floor dispatch wiring, R-Q06/R-Q07 deferred negative rows, archive import (OA-32 folder-only), full `npm run check` container limits. Changes remain active for review.


### 2026-12-18 — release-readiness fixes and live L0 run (freebuff chat branch)

- **Scope:** `freebuff/fae827f00fdd7c6d77e7c4dd` at base `1320cf91`; no commit, push or deploy. Plan/report in `docs/planning/PRODUCTION-READINESS-REVIEW-PLAN.md` and `docs/research/evidence/production-readiness-2026-12-18/` (new `FIXES.md`).
- **Fixed:** F1 token race (no unlink on `EEXIST`; race test); F4 lint 0/763 files; F5 lifecycle stop-seam 6/6 (deterministic `deviceProbe`, dispatcher shutdown in `finally`); F6 watchdog keeps `probe-ack-before-reset` over `notify-suppressed` (292/292); discovered agents seed at the host-available sandbox level (fixes L0-only hosts and the two `project-e2e` dispatch tests); docs/guides/website `task plan --change demo`; README learning/companions status; `cli.test.ts` sets its own Git identity (targeted 5/5 pass).
- **OpenSpec:** `release-readiness-fixes` added (strict valid); `tui-lifecycle-commands`, `cli-task-lifecycle-subcommands`, `gap-analysis-uncommitted` archived after ticking; `--all --strict` 63/63.
- **Checks:** lint 0, typecheck 0, targeted 41/41, website:test 191/0/2 skipped, web:build ok. Full `npm run check` first run: 3874 tests, 3817 pass, 11 fail, 46 skipped; 4 failures were the pre-fix discovered-level bug (re-run green after fix), 7 are container limits (no `bwrap`; process-group kill). No clean full-suite on this host.
- **Live run:** `serve --port 3000`, scratch home `/tmp/devweft-live`, project `demo` with tasks `t1`–`t3`, custom-cli L0 worker calling `task_complete` over the attempt socket; tasks reached `awaiting-review` (attempt 2 via `backup/fake-runner`), commits on `task/t1-t1`…`task/t3-t3`, `main` unchanged; `task review t1` → `reviewed`. TUI PTY: Review 2 · Done 1 · Pass 1/1. Web UI not visually verified (chat browser blocks localhost; preview host 421; no Playwright browser); API `/v1/tasks` matches TUI.
- **Next:** owner decisions on F2/F3/F9/F10/F11/F12 and the existing gates; optionally rerun full `npm run check` on a Linux host with `bwrap`.

### 2026-12-15 (afternoon) — OpenCode architect seat (epoch 18); R-J05a/R-J05d/e/f + R-P01c + R-P04b integrated

- **Lease:** epoch **18**, `b0d52d27` / `architect-backup-opencode` on `omniroute/auto/pro-reasoning` (footer verified; best-reasoning failover unused). Cooperative handover from Grok `f1c1843a` per owner order. Hold through **2026-12-22** stays active — do NOT `handback-ready`. Failover: Claude → Codex → Grok → Gemini → OpenCode (`architect-backup-opencode`, quota-exempt). Instructions digest `34fd75de…` acked; `lease check` → matched.
- **Independent recheck @ `446076d`:** `npm run check` 2615 pass / 0 fail / 29 skipped; `npm run typecheck` exit 0; `openspec validate --all --strict` 74/74; R-P04b focused 46/46 re-proven on foundation; merge `34a8f7d` verified well-formed (parents `7b719f7` + `267abc7`, in sync with origin, clean tree). No correction commits needed. R-P04b worker `3978aee0` killed → archived (worktree preserved until reconciled). R-J06 worker `6fb871d3` footer verified Coding Free Fallback OmniRoute.
- **Stray session closed:** `51bef185` (`freellmapi`, no shell, finished-but-alive pane) killed → archived after owner reported a second responding OpenCode session ("DevWeft EGM and TokenEconomizer" — no live AM row carries that name; all EGM/TE rows are dead+archived). Owner's manually stopped worker `c88a3f94` (R-J05a) confirmed dead+archived.
- **Integrated on `docs/foundation` (pushed):** R-J05d `64bbb13`, R-J05e `240df06`, R-J05f `13a5e95` (website:test 136/136, build green; modules built but unmounted — R-J06 next); R-P01c `7b719f7` (companions catalogue/probes, 30 tests); R-P04b `34a8f7d` (free-resource catalogue + fail-closed preflight, schema 20, secret-field refusal). `openspec validate --all --strict` 74/74. All workers killed → archived; REVIEWs `fcb25d60`, `da0bfb62`, `193aac89`, `939ce325`, `d6923697` finished.
- **Integrated, wave 2 (pushed):** R-J06 mount `4af4dd6`; R-J07 M9 Learn `a29265d` (website-v2-story 3.4 ticked; 4.1–4.3 media + §5 quality remain open); R-P01d companions loopback `775e5d6` (GET-only `/v1/design-companions*` via injected seam + CLI list/status/show; design-companions §3.1–3.4 launch/MCP remain); R-P02s learning-paths 1.1 loader `653294d` (missions 24/24); R-Q01b pack-manifest 1.1+1.2+1.4 `d4bd05f` (27/27). Workers killed → archived; REVIEWs `b83fd3d5`, `ebe4cd6c`, `f953b98b`, `44a881db`, `65845d8b` finished.
- **Integrated, wave 3 (pushed):** R-P03b research 2.1+2.2 `4f63dd9` (19/19); R-P02t learning checks 1.2 `399650f` (22/22); R-P04c catalogue verify 4.2 `3bbcf37`; R-P05a apartment fixtures 2.1 `b622e8f` (9/9; `index.ts` conflict kept both exports); R-Q01c pack semver 1.3 `06b4b3d` (39/39); R-P02u learning progress 1.3 `4fb5c41` (schema 21, QA-02/03; 3 store-test LATEST pins bumped mechanically); R-J08 media prep 4.1 `103b8de` (scripts 6/6, website:test 161/161, no media bytes); R-P04d catalogue first-run seeding `dad2c6d` (10/10; `store.ts` conflict resolved); R-P03c research hash store 3.1+3.2 `ce67fe8` (32/32). REVIEWs `1efe38f7`, `9b1147e1`, `ceee5d38`, `3d6bfb17`, `35c36e34`, `e05be045`, `2ac4a313`, `e4b74a3c`, `18e77eea` finished; workers killed → archived.
- **Watchdog spawn-verify fix (uncommitted in `scripts/ops/devweft_watchdog.py`):** `verify_worker_model` now treats transient spawn footers ("No provider selected…", "… (unavailable)") as non-verdicts and keeps polling to the settle timeout (still fail-closed after it); runtime checks unchanged. Root cause confirmed 3× (R-P04d/R-P03c/R-Q01c/R-P05a first launches). Watchdog restarted in terminal `7e1deca4` (was `a988d45d`); `run` refuses outside an AM terminal.
- **Integrated, wave 4 (pushed):** R-P03d research links 3.3 `fb33a9f` (24/24); R-P02v learning API 1.4 `3e0fdf8` (6/6; serve binding deferred to R-P06a); R-P05b apartment expenses 2.3 `71a5966` (23/23, total 28149); R-J09 website M4/M5 4.3 `a3c0467` (174/174, build green); R-P01e companions route gate 3.4 `3200dd8` (29/29; `api.ts` kind-union conflict kept both). REVIEWs `5d1f0e9b`, `cd1ef957`, `ac6da9c6`, `47381f7b`, `2750308c` finished; workers killed → archived. Watchdog spawn-verify transient rule extended to any `(unavailable)` label (R-P01e first launch read `qwen3… (unavailable)` at the 60s timeout); watchdog pid 3317733 in terminal `7e1deca4`.
- **Integrated, waves 5–6 (pushed):** R-P06a serve seam bindings `b59b51c` (9/9; both routes live, 501 preserved when unwired); R-P03e research admission 4.1 `783fecd` (32/32, leak-free denial, unknown-project search no longer creates a store); R-P01f companions manual 3.5 `2733373` (31/31 incl. seam-bind; tasks.md conflict kept both notes); R-Q01d pack resolver+lock 2.1+2.2 `049e5dd` (56/56; worker judged OA-32 not gating this pure slice); R-P02w learning presets 3.1 `237996c` (10/10, presentation-only); R-P03f research export 4.2 `e4b2b70` (42/42); R-P01g companions evidence 3.3 `7bf1f5c` (full check 2893 pass); R-P02x learning offline/quota 2.4 `0864915` (15/15); R-Q01e pack permissions 2.3 `89334ca` (66/66). REVIEWs `bd6a7132`, `dd706182`, `0e203747`, `fe1965df`, `c96c9b44`, `1220ab61`, `bd1407ea`, `5ab0b25c`, `680c7129` finished; workers killed → archived.
- **Next wave dispatched (watchdog auto-dispatch, max 8, base `89334ca`):** R-J10 website quality 5.1 `83e940d5`/`b52d80a2` (running); R-P02y learning interviews 2.1 `016ea000`/`8667a802`; R-P02z mentor contract 2.3 `34f2d974`/`6ac091dc`; R-P01h companions launch 3.1 `7b7a6993`/`9baafa85`; R-Q01f pack fixtures 3.1+3.2 `6b228c83`/`198c14c7`; R-J11 website quality 5.2 `81534af6`/`7ea71f5a`. Workers: `omniroute/coding-free-fallback` only.
- **Watchdog spawn-verify fixes (2026-12-15, `scripts/ops/devweft_watchdog.py` + tests, 289/289):** (1) separator-form footer `Coding Free Fallback OmniRoute · …` was compared raw and killed a correctly-routed worker at spawn (R-P03f `7e2b585e`, observed at +2s) — `_normalize_footer_label` drops the provider token only when the remainder is exactly `Coding Free Fallback` (wrong models keep full text; end-of-line form unchanged); (2) spawn-verify timeout `model_verify_timeout_s` 60→120 (R-P02w first launch still showed transient `qwen3… (unavailable)` at 60s; persistent transients still fail closed). Entries `ebcad10b`/`937d4a21` reset from false `escalated` and relaunched; watchdog pid 3445479 in terminal `7e1deca4`.
- **R-U05b:** already integrated before handover (merge `37346ee`, archived `2026-12-15-tui-mission-control-v2`); worktree clean, no staged polish. Nothing to do.
- **Integrated, wave 8 (pushed):** R-P02y learning interviews 2.1 `2d3dc49` (128/128); R-J11 website quality 5.2 `23de611` (7 pass / 1 gated skip, Lighthouse recorded unavailable — no new dep). REVIEWs `8667a802`/`7ea71f5a` finished; workers killed → archived. `openspec validate --all --strict` 74/74 re-proven.
- **Watchdog placement corrected (owner 2026-12-15):** the `%30` plain-bash run (pid 3677840, AM terminal `f0a01065` checks hijack) was stopped cleanly; the correct definition is a managed terminal nested under the OpenCode architect session (`run` gate = TMUX socket `/agentmgr`). That terminal (`devweft-watchdog-rerun`, created 15:22 under `b0d52d27`) had been manually killed by the owner (pid 3445479, no `stop` event). AM has no terminal-revive; owner then deleted all watchdog terminals. Fresh terminal `44f3ecbe` created nested under `b0d52d27`, watchdog pid 3729670 active. Unnecessary terminals removed: `f0a01065` closed, `a988d45d` `devweft-watchdog-v3` pane `%6` killed directly (AM close/delete refuse un-nested terminals; dead row remains in DB history only).
- **Phase P fence lifted by owner (2026-12-15):** "finish all the tasks that is pending … following the same approach" — the standing "Web UI + TUI accepted" build fence (R-K21 checklist still un-signed in evidence) no longer blocks dispatch. OA-27 story text, OA-32 pack freeze, OA-30/34, OA-29/31/35/36, OA-24 real-approval, website 4.2 media tooling remain owner gates; their changes' gated slices stay gated, everything else proceeds.
- **Wave 9 dispatched (base `23de611`, watchdog auto-dispatch):** R-J12 brand derivatives 5.1+5.2 `334ee11b`/`db2844ed` (worker `b5146ae8`); R-P02aa learning-paths 2.2 imports QA-04 `31c7af55`/`a66bea81` (worker `83039887`); R-P01i design-companions 3.2 MCP specialist gate `dd53ad95`/`a7933995`. Footers verified Coding Free Fallback OmniRoute. Remaining eligible queue after this wave: learning-paths 4.x/5.x (story fixtures gated on OA-27 ship decision only — build proceeds, ship waits), companions 4.1/4.2 UI/TUI, apartment 2.2/2.4/3.x, brand 6.1/6.2 architect tail, website 5.3 architect tail, free-resource/research archive tails (archive order: learning-paths first). R-Q02/R-Q03/R-Q05 builds wait on OA-32/OA-30/OA-34.
- **Integrated, wave 9 (pushed):** R-J12 brand derivatives 5.1+5.2 `79dbfc4` (targeted 6/6, strict valid, original PNG digest `39cbd985…` unchanged; measured clear-space/icon deviations documented in `docs/brand/PROVENANCE.md`); R-P02aa learning imports 2.2 `b6c2271` (imports 7/7, learning+knowledge 267/267, QA-04 zero-egress proven); R-P01i companions MCP 3.2 `b20aa71`→`54398cc` (81/81, per-task digest gate, no standing connection). Integration tree: typecheck 0, boundaries ok, `--all --strict` 74/74. REVIEWs `db2844ed`/`a66bea81`/`a7933995` finished; workers killed → archived. HEAD `54398cc`.
- **Wave 10 dispatched (base `54398cc`):** R-P01j companions web panel 4.1 `d9a2d7b0`/`708b71e3`; R-P01k companions TUI palette 4.2 `71b5d249`/`c1ddc721`; R-P05c apartment reference solution 2.2 `d93a0d61`/`70926d6f`. Note: learning-paths 4.1 fixtures already shipped via apartment 2.1 (R-P05a) — next learning slice is 4.2/4.3 content + 5.x surfaces, not a duplicate fixture build. Architect tails remaining: brand 6.1/6.2, website 5.3, free-resource 1.5/5.2 + research 1.5/5.1/5.2 (archive order learning-paths first), learning-paths 5.3.
- **Integrated, wave 10 (pushed):** R-P01k companions TUI palette 4.2 `2dd7014` (33/33 targeted, honest unknown fallback); R-P05c apartment reference 2.2 `8d2b11f` (12/12 new, 161/161 learning; AM-01/02/04/09-transition green; PWA client/hosted auth deviations honestly recorded, server-side role denial now in); R-P01j companions web panel 4.1 `61b3fff` (web:test 741/0, GET-only never launches, screenshots recorded; adjacent tasks.md ticks conflict resolved keeping both). REVIEWs `c1ddc721`/`70926d6f`/`708b71e3` finished; workers killed → archived. Integration: typecheck 0, boundaries ok, `--all --strict` 74/74. HEAD `61b3fff`. design-companions §3–§4 now complete (archive tail remains).
- **Wave 11 dispatched (base `61b3fff`):** R-P05d apartment export/restore 2.4 `82967014`/`55ebb9c3`; R-P02ab learning flagship content 4.2+4.3 `6f6be1df`/`44d63c8d` (reconcile 4.1 fixtures honestly, no rebuild); R-P02ac learning web surfaces 5.1 `5f8b0915`/`f34b2b1b`. Remaining eligible after wave 11: apartment 3.x acceptance/faults, learning-paths 5.2 TUI + 5.3 tail, learning-primitives 2.x (R-Q04 spec), brand 6.1/6.2 + website 5.3 + free-resource/research archive tails (architect). R-Q02/R-Q03/R-Q05 still wait OA-32/OA-30/OA-34.
- **Wave 11 spawn incident (recovered):** first learning-web launch `04dd9e78` escalated on spawn footer `qwen3:4b-instruct-2507-q4_K_M` (transient local-model default); session dead+archived by watchdog, task untouched, worktree clean. Architect recovered via supported `dispatch remove`+`add` (fresh entry) — relaunched healthy as `f59dfcc0`. No edits were made on the wrong model.
- **Integrated, wave 11 (pushed):** R-P02ab learning flagship content 4.1–4.3 `cfac319` (171/171 learning; fixtures reconciled from apartment 2.1, briefs/chapters/glossary shipped, zero-provider interview proof); R-P05d apartment export/restore 2.4 `74a7cb0` (166/166 learning; AM-07 round-trip green, corrupt refused, live store untouched); R-P02ac learning web 5.1 `ce437c0` (web:test 766/0, screenshots 14/14; interviews/mentor/imports honestly named-not-connected). REVIEWs `44d63c8d`/`55ebb9c3`/`f34b2b1b` finished; workers killed → archived. Integration: typecheck 0, boundaries ok, `--all --strict` 74/74. HEAD `ce437c0`. **Known gap flagged by R-P02ac:** production `devweft serve` never forwards `ServeOptions.missionPacksDir` (`cli/index.ts`) — CLI-booted serve loads no missions (404 enrol); UI shows this honestly. Fix dispatched as R-P02ad.
- **Wave 12 dispatched (base `ce437c0`):** R-P02ad serve missionPacksDir forwarding `cd2b81e1`/`1d073c32`; R-P02ae learning TUI mission view 5.2 `e83eab39`/`50eafd93`; R-P05e apartment acceptance suite 3.1 `0a7d9f1d`/`ccdef5c1`. Remaining eligible after wave 12: apartment 3.2/3.3, learning-paths 5.3 architect tail (then archive learning-paths first), learning-primitives 2.x build, brand 6.1/6.2 + website 5.3 + free-resource/research archive tails (architect). R-Q02/R-Q03/R-Q05 still wait OA-32/OA-30/OA-34.
- **Wave 12 spawn incident (recovered):** apartment-accept first launch `b5f5415f` escalated on settled spawn footer `qwen3:4b… (unavailable)`; dead+archived, task untouched, worktree clean. Recovered via `dispatch remove`+`add`, relaunched healthy as `155da390`. (Second transient local-default spawn this evening; watchdog settle+fail-closed behaved as designed.)
- **Integrated, wave 12 (pushed):** R-P02ad serve missionPacksDir forwarding `6b9d1de` (12/12 serve suites; CLI boot now materialises the flagship pack under `<data>/missions/…` first-boot-only, symlink root degrades to logged 404 — closes the R-P02ac gap); R-P05e apartment acceptance 3.1 `232762f` (8/8 + 184/184 learning; AM-01..05/07/10 pass, AM-06/AM-09 honestly FAILED → 3.2 scope, AM-08 not-evidenced, QA-13 forced-failure proven); R-P02ae learning TUI 5.2 `1c37f55` (264/264 TUI suites; architect corrected the flagged missionId ternary in `app.ts` to match the sibling handler; tasks.md 5.1/5.2 conflict resolved keeping closure note + tick). REVIEWs `1d073c32`/`ccdef5c1`/`50eafd93` finished; workers killed → archived. Integration: typecheck 0, boundaries ok, `--all --strict` 74/74. HEAD `1c37f55`.
- **Wave 13 dispatched (base `1c37f55`):** R-Q04a primitives loader/schemas 2.1 `8ec02d48`/`5a34ffee`; R-Q04b host-only execution seam 2.2 `726fbba5`/`7a9bb2b9`; R-Q04c instance store migration 2.3 `f6f316b3`/`dc09fb01`. Architect tails next (no worker needed): learning-paths 5.3 validate+check then archive (learning-paths archives first), brand 6.1/6.2, website 5.3, free-resource 1.5/5.2 + research 5.1/5.2 archive tails; apartment 3.2 fault simulations (owns AM-06/AM-09 fixes) + 3.3 gating verification also eligible. R-Q02/R-Q03/R-Q05 still wait OA-32/OA-30/OA-34.
- **Integrated, wave 13 (pushed):** R-Q04a primitives loader 2.1 `3d7435c` (203/203 learning); R-Q04c instance store 2.3 `1d071dd` (344/344 learning+store; migration 22 forward-only, schema pin 21→22 in four test files); R-Q04b host-only execution 2.2 `2fe63a6` + architect fix **`5007b40`** (merged barrel re-exported `ValidatorRefBody`/`ActionRefBody` twice — loader's validated `{ref}` pack bodies vs the seam's invented invocation shapes — TS2300 ×4. Correction: seam consumes loader bodies directly, check params/action input host-supplied via deps, action refs re-checked against `HOST_REVIEWED_ACTIONS` fail-closed, playground loader list single-source; tests moved to loader shapes + 2.1→2.2 composition test; 34/34, full check 3130 pass/0 fail/29 skipped). REVIEWs `5a34ffee`/`dc09fb01`/`7a9bb2b9` finished; workers killed → archived. HEAD `5007b40`.
- **Wave 14 dispatched (base `5007b40`):** R-P05f apartment fault simulations 3.2 `2c796a32`/`147db6aa` (owns AM-06 complaint-idempotency + AM-09 attachment-type fixes in the 2.2 service); R-Q04d assistance levels per-attempt 3.1 `39f4feaf`/`c4af367c`; R-Q04e mentor/persona wiring 3.2 `76003de3`/`74158b21`. Architect tail running: learning-paths 5.3 validate+check, then archive candidates (learning-paths archives first; 0.2 story text still gated OA-27 — archive carries the gate, build proceeds).
- **Integrated, wave 14 (pushed):** R-P05f apartment fault simulations 3.2 `4bc6bc7` (AM-06 complaint idempotency + AM-09 attachment policy now pass; AM-08 remains honestly not-evidenced); R-Q04e mentor/persona wiring 3.2 `231035f`; R-Q04d assistance levels 3.1 `5668201` + architect fix **`c3416f1`** (intermittent `assistance.test.ts` failure: `attemptHistory` attributed hint events by `Date.now()` ms, so a same-tick walkthrough served after attempt#1 was misattributed to it. Fix: `learning_attempts`/`learning_hint_events` share one strictly increasing per-store timestamp sequence (`learningNow` in `store.ts`, +1ms on ties, no schema change); attribution is now exact `<`. Verified 5/5 learning-glob runs 264/264 + store suite 148/148). Merge conflicts on adjacent tasks.md ticks resolved keeping both (3.1 + 3.2). REVIEWs `147db6aa`/`74158b21`/`c4af367c` finished; workers killed → archived. HEAD `c3416f1`.
- **Integrated, wave 15 (pushed):** R-P05g apartment external-action gating 3.3 `2ad8e39` (QA-09 decline-local-route + QA-10 authorised-branch/no-secrets, stubbed seams, zero network); R-Q04f locale overlays 3.3 `007cfb5` (AC-30 stable ids/progress, AC-15 offline + stale label); R-Q04g durability suite 3.4 `4fb6e44` (AC-13 remove+reinstall; five disruptions restore to same next eligible activity). Adjacent-tick conflict (3.3 vs 3.4) resolved keeping both. REVIEWs `d5a9a8df`/`defac109`/`9e845b6b` finished; workers killed → archived.
- **Archive batch 1 (pushed, `7c6ac5a`):** apartment §4 + primitives §4 evidence ticked (4.1/4.2/4.3; full check green @ `4fb6e44` 3222 tests 3193 pass/0 fail/29 skipped). Archived in mandated order: `learning-paths` → `apartment-maintenance-mission` → `learning-primitives-and-progress` (living `learning-paths` spec composed; Purpose written architect-side; **0.2 OA-27 story-text gate carried explicitly** — archive does not claim story approval). `learning-assessment-portfolio` stays open (unbuilt §2–§4).
- **Archive batch 2 + tails (pushed, `e5a0f5a`/`07d0349`/`b7b9683`):** brand 6.1/6.2 evidenced (strict valid; web 766/0, website 191/0, full check green; **repo lint red on 54 pre-existing errors**, untouched files — recorded, scoped lint clean after removing one unused `tmpdir` import in `durability.ts`); website 5.3 ticked (4.2 media remains behind asciinema/ffmpeg decision); free-resource 1.5/5.2 + research 1.5/5.1/5.2 ticked and both archived as spec changes (§2+ future-implementation tasks deliberately left unchecked — builds already landed via R-P04*/R-P03*). `design-companions` archived (all tasks ticked). Brand archive merge pushed three living requirements over the 500-char strict limit — split at living-spec level (tui/web-ui/website), semantics/scenarios preserved; `--all --strict` 70/70.
- **Wave 16 dispatched (base `b7b9683`):** R-Q10a assessment records/cap 2.1 `aa63a86d`/`24a72ed6` (QA-14); R-Q10b explain-back 2.2 `4076b150`/`0724aeb7`; R-Q10c contribution attribution 2.3 `a8676a9b`/`350497ee`. Remaining open changes after wave 16: assessment §3–§4 (same change), website-v2-story 4.2 (tooling), and the gated families (pack-*, install-profiles, learning-ai-engineering/career/collaboration/debug/playgrounds/retention/scales — spec-only or OA-gated; see MASTER-PROGRAMME).
- **Integrated, wave 16 (pushed):** R-Q10b explain-back 2.2 `94a2fcf` (8/8); R-Q10a assessment records 2.1 `7ad42ce` (migration 23 forward-only `learning_assessment_records`, cap `developing` without explain-back, evidence-free refused, QA-14 green; `LATEST_SCHEMA_VERSION` pins bumped mechanically; adjacent-tick conflict resolved as union); R-Q10c attribution 2.3 `5173672` (17/17; barrel + tasks conflicts resolved keeping both). Integration: typecheck 0, boundaries ok, learning glob 328/328, `--all --strict` 70/70. REVIEWs `0724aeb7`/`24a72ed6`/`350497ee` finished; workers killed → archived. One transient wrong-model spawn (`46523ed6`, qwen3 footer) recovered via dispatch remove/add → `b2a93384` healthy; no edits on wrong model. HEAD `5173672`.
- **Wave 17 dispatched (base `5173672`):** R-Q10d portfolio export/redaction 3.1 `a2712e93`/`6636dbc5` (QA-16); R-Q10e no-upload guarantee 3.2 `2b0dacf5`/`efca3d45` (QA-09); R-Q10f sign-off 3.3 `3a0ee163`/`675fc414`; R-Q10g restart/tamper 3.4 `da1061da`/`90665d17`. After §3: assessment §4 tails (architect) then archive `learning-assessment-portfolio` (last of the learning chain). Remaining open after that: website-v2-story 4.2 (tooling decision), spec-only learning siblings (ai-engineering, career, collaboration, debug-labs, playgrounds, retention, scales — check MASTER-PROGRAMME sequencing/gates before building) and OA-gated pack/install families.
- **Integrated, wave 17 (pushed):** R-Q10d portfolio export 3.1 `ffc3b3b` (12/12; QA-16 secret-block + per-item override recorded); R-Q10e no-upload 3.2 `0accb2c` (counting-refusing seam, QA-09; 3.1 export path verified free of network primitives at review — the guarantee is structural, not only test-proven); R-Q10g restart/tamper 3.4 `92dd3d9` (evidence-link restore, tamper flags record for revision, never re-grades); R-Q10f sign-off 3.3 `4dcd268` (separate record, cannot override a failing check or raise a level; evidence-free sign-off recorded explicitly, not silently refused). One transient wrong-model spawn (`3c027f16`) recovered via dispatch remove/add → `768983b0` healthy; no edits on wrong model. Full check green @ `4dcd268` (3290 tests, 3261 pass/0 fail/29 skipped, boundaries ok); `--all --strict` 70/70. REVIEWs `6636dbc5`/`efca3d45`/`90665d17`/`675fc414` finished; workers killed → archived. HEAD `4dcd268`.
- **Assessment §4 tails:** 4.1/4.2/4.3 ticked with evidence above; `learning-assessment-portfolio` archived last of the learning chain (its `learning-paths`/`apartment-maintenance-mission` predecessors already archived earlier this session).
- **Pack-manifest archived (pushed @ `fed1268`):** 4.2 archive-time gate ticked; R-Q01 code (manifest/resolve/semver/fixtures) was already integrated. §0.1–0.5 OA gates (OA-32 freeze, OA-36, OA-30/34, OA-29/31/35, OA-33) carried explicitly in the archived tasks — **R-Q02/R-Q03 builds wait on OA-32**.
- **Wave 18 dispatched (base `7be7e93`):** R-Q08a scales §2 — meta 2.1 `e84d7e84`/`363ef769`, PRIMM 2.2 `15419852`/`33260b28` (AC-22), workspace 2.3 `03337026`/`e15de830`; R-Q08c retention §2 — store 2.1 `65520d56`/`2e2a0931` (migration 24, AC-31), retrieval 2.2 `5c7a6dd6`/`d5520b4d`, export 2.3 `6671f8ce`/`14d22a64`. Genuinely owner-gated, not dispatched: R-Q02/R-Q03 (OA-32), install-profiles (R-Q02 + OA-30/34), R-Q06 (OA-29/31/35), R-Q07 (OA-36), R-Q09 (R-Q06 + publication). Wave 19 candidates after wave 18: scales §3 (3.1/3.2/3.3), retention §3 (3.1–3.4), debug §2, playgrounds §2 — subject to same gate check. `learning-playgrounds` worktree + its task branch are pre-existing leftovers — do not touch.
- **Integrated, wave 18 (pushed):** scales §2 — PRIMM 2.2 `b1338c7` (13/13, AC-22 ordering enforced by composition), meta 2.1 `3e9911c` (13/13; scale/estimate in migration-22 checkpoint JSON, **no new migration**; derivation never reads estimate), workspace 2.3 `0a946e3` + architect typecheck fix `e8159be` (6/6; test used nonexistent `workspaceSha256` — corrected to `copiedSha256` + defined-entry assert). Retention §2 — export 2.3 `53b28dc` (11/11, AC-31), store 2.1 `b506ebf` (**migration 24** `knowledge_entries`/`knowledge_index_rows`, pins bumped; 14/14 incl. migrations), retrieval 2.2 `e54ab77` (13/13; barrel conflict resolved keeping both). Learning glob 426/426, `--all --strict` 69/69. Two transient wrong-model spawns (attribution precedent; retrieval `ac1e8c01` qwen3 footer) recovered via dispatch remove/add → healthy `fa1e61eb`; no edits on wrong models. All wave-18 REVIEWs finished; workers killed → archived. HEAD `e54ab77`.
- **Wave 19 dispatched (base `e54ab77`):** scales §3 — fundamentals 3.1 `7bbe0cbe`/`03d877e2`, productivity 3.2 `ebde7661`/`bf8fcd7c`, floor 3.3 `adb46f52`/`afef0e24` (AC-19); retention §3 — weakness 3.1 `5fda78c0`/`ebe54a92` (AC-32), variation 3.2 `c71dd44c`/`0c6215d3`, glossary 3.3 `abf14665`/`814c0c8c` (AC-30), milestones 3.4 `cbb5ea1d`/`479538a6` (core derivation + seam; presentation tail reported honestly if open); debug §2.1 lifecycle `52890011`/`8ea093f0` (AC-24); playgrounds §2.1 loop `a6e07449`/`7b0c40f7`. Owner-gated families unchanged (OA-32 pack builds, OA-30/34 install-profiles, OA-29/31/35 R-Q06, OA-36 R-Q07, website 4.2 tooling).
- **Integrated, wave 19 (pushed @ `9d66294`):** scales §3 — fundamentals `a1a5f65` (9/9), productivity `b93d085` (8/8), floor `40188b2` (20/20, AC-19); retention §3 — glossary `765fee2` (9/9, AC-30), weakness `1c67882` (30/30, AC-32), variation `d4a4526` (10/10), milestones `9d66294` (9/9 core + web surface; worker reported **presentation tail honestly open**: no milestones HTTP route/serve wiring, no TUI in-overlay rows, full retention-flow screens unbuilt — 3.4 ticked on core evidence, tail recorded in tasks.md worker note; a later surfacing slice should close it); debug §2.1 `53eea5f` (9/9, AC-24); playgrounds §2.1 `fb0ce68` (9/9). Learning glob 539/539, `--all --strict` 69/69. One transient wrong-model spawn (milestones `3999c643` qwen3) recovered via dispatch remove/add → healthy `279212c6`; no edits on wrong models. All wave-19 workers killed → archived. Web-suite note: worktree runs without root `react-dom` link show ~35 pre-existing-looking web failures (missing package); milestones web tests pass/skip correctly in main checkout.
- **Wave 20 dispatched (base `9d66294`):** debug §2.2 hints `0cc618f6`/`e9934771`, §3.1–3.2 arch lab `25f6f56d`/`dc6e41e7`, §4.1–4.4 failure academy `be9aec82`/`de60d8f5`; playgrounds §2.2 PRIMM `674969dc`/`db02c07a`, §4.1–4.2 checker core `87c2baec`/`d7aa9c63` (§3 iframe serving deliberately separate); ai-engineering §2.1–2.2 brief/claims `a640b260`/`d7c880d6`, §2.3 injection `6fce03c0`/`78b2a4bd`; career §2.1–2.2 virtual company `c3f77376`/`3fe232b0`; collaboration §2.1–2.2 upstream/gate `cbe4e8f7`/`d7436848`. After wave 20: scales/retention §4 tails + archives, then debug §5, playgrounds §3/§5, ai §3–§5, career §3–§5, collab §3–§5. Owner-gated families unchanged.
- **Integrated, wave 20 (pushed @ `77fa0bb`):** debug hints `d429252` (8/8), failure academy `20b21ab` (14/14; reserved `dwfake_` fake wired into vault `SECRET_PATTERNS` + shared redactor as its own kind — spec-mandated, real-format refusal unweakened; vault/log suites 84/84), arch lab `4a00495` (15/15); playgrounds PRIMM `236d70e` (6/6), checker core `4fdc226` (12+9 checker/message tests; **4.1/4.2 left unticked honestly** — §3 iframe serving separate, checker+message core delivered); ai-engineering brief/claims `2184d69` (12/12), injection `ebfe748` (11/11); career virtual company `e99ccd5` (9/9); collab upstream/gate `c0557e7` + architect typecheck fix `f928acb` (15/15). Learning glob 641/641. **Full check @ `77fa0bb`: 3579 tests, 3550 pass, 0 fail, 29 skipped.** Three transient wrong-model spawns (arch `99a60567`, career `3767bee5`, +milestones earlier) recovered via dispatch remove/add; no edits on wrong models. All wave-20 workers killed → archived. **Owner 2026-12-16 runtime-failover edits** (`opencode.json` providers freellmapi/dsh enabled; watchdog `DISPATCH_FALLBACK_LABELS` runtime-accepted, spawn stays strict; regression tests added) committed architect-side as `95d0fb0`/`77fa0bb` (watchdog suite 292/292) — these were uncommitted owner working-tree changes found at the career merge, reviewed and test-verified before committing.
- **Next (no new proposal needed):** scales + retention §4 tails (full-check evidence above) then archives in mandated order (learning-paths/legal predecessors already archived → scales → retention); milestones surfacing tail (HTTP route/TUI rows/full screens); wave 21: debug §5, playgrounds §3+§5, ai §3–§5, career §3–§5, collab §3–§5.
- **Archived (2026-12-16, pushed after this entry):** `learning-scales-and-comprehension` and `learning-retention-and-knowledge` — §4.1/4.2 evidenced at the `77fa0bb` full check (3579 tests, 3550 pass, 0 fail); `openspec archive` applied +7/+8 requirements into living `learning-paths`; `openspec validate --all --strict` 67/67. Archive order honoured (learning-paths → primitives → assessment were previously archived; scales before retention per the parallel-sibling precedent).
- **Integrated, wave 21 (pushed):** ai MCP/model-choice `3b3db007`/`8db9b5c`, debug evidence/surfaces/OA-33 admission `48f8089`/`1025083`/`49784fa`, playground runtime+a11y+frame serving R-Q04g `ca7eb66`/`0feb2f5`/`f539218` (checks 3.1/3.2 ticked), ai-eng surfaces R-Q12b `1e4bcdb` (learn-view merge destructure fixed `ae226a8`), collab team/consent `8214a0e`, career founder/rehearsal/paths `d4614c4`, educator authoring/hidden validators `027f790`, specialist activities R-Q13b `1761e4b`. Full check @ `127743a`: 3821 tests, 3792 pass, 0 fail, 29 skipped.
- **Integrated (pushed @ `e448978`):** Focus Chat Mode (`tui-focus-chat-mode` OpenSpec change) — full-screen chat overlay in TUI with scrollable history, live logs, right-pane diff/files reserve. `c` key: first press focuses task (enter-focus), second opens chat. Enter submits to `conversation.sendNote` via R-I05 seam; Esc/Ctrl+C exits; j/k and arrows navigate; backspace/delete edit. Add chat state fields (`chatMode`, `chatTaskId`, `chatInput`, `chatScroll`) + 21 unit tests. Typecheck 0; boundaries ok; `openspec validate --all --strict` clean.
- **Archived 2026-12-16 (pushed @ `264bb50`):** `learning-debug-and-failure-labs` (+7), `learning-playgrounds` (+8), `learning-ai-engineering` (+8), `learning-career-and-specialist` (+8), `learning-collaboration-and-educator` (+7) into living `learning-paths`; `--all --strict` 62/62. Remaining open changes: `install-profiles`, `pack-storage-lifecycle`, `pack-trust-boundaries`, `website-v2-story` — all owner-gated (OA-32/30/34/29/35/36/27, media tooling).
- **Terminal audit (2026-12-16, owner-reported cross-session leak):** watchdog dispatch-add output was pasted into nested terminal `44f3ecbe` instead of the architect pane — contamination confirmed in that terminal only; dispatch entries correct, no worktree impact. Stale idle workers (`305c23c6` scales-fund, `e633d6d5` career-paths) killed → archived after ancestry verification; career IMPL settled by reviving `e633d6d5` to finish (REVIEW `6872cf89` finished, session archived). Task claim/finish via shell CLI is broken in this session (dead `AGENT_MANAGER_AGENT_PID=3642963`) — use MCP `task` actions.
- **Website real screenshots (pushed @ `348e6bd`):** nine 1920×1080 Playwright captures of the current build (loopback serve, disposable demo project `demo-apartment`, flagship mission enrolled + ch.1 verified via real API; Lightpanda unstyled captures rejected). `PRODUCT_ASSETS` updated (+taskDetail/learn/missionProgress); flagship mission honestly `available` in catalogue/Learn paths (browser demo remains labelled illustrative); Learn page shows real Learn/mission screenshots; TUI slot shows verbatim one-shot `tui --mission` capture (`tui-capture.ts`, recording still honestly Planned pending 4.2 tooling). Gates: website:test 191 pass/0 fail/2 skip, build ok, typecheck 0, boundaries ok, `--all --strict` 62/62. Demo serve killed, scratch cleaned. Publication itself remains owner-gated.
- **Next:** draft OA-32 `pack.json` freeze ADR for owner decision (unblocks R-Q02/R-Q03 → install-profiles/pack-storage-lifecycle/pack-trust-boundaries); repo-wide lint red on ~54 pre-existing errors (untouched web/TUI files) still needs its own task; interactive Ink TUI screenshot + 4.2 recording remain open. Milestones presentation tail recorded open in the archived retention tasks (HTTP route/serve wiring, TUI rows, full screens) — a later surfacing slice must close it.

- **Wave 21 candidates (dispatch next, gate-check OA-33 Groups A–D fences first):** debug §5 (evidence wiring + surfaces + admission), playgrounds §3 (Group A iframe serving/detection) + §5 (a11y/surfaces), ai-engineering §3 (MCP/model choice) + §4 (Arena) + §5, career §3 (founder) + §4 (specialist tracks, OA-33 handling) + §5 (rehearsal/paths), collaboration §3 (team projects) + §4 (educator) + §5 (consent/viva). Milestones surfacing tail can ride with retention presentation work.
- **Wave 21 dispatched (base `3421fe0`; OA-33/R-N19 verified integrated, no exceptions — admission/model cores only, no fetching/serving bytes):** debug §5.1 evidence `4358062b`/`1b40ad7a`, §5.2 surfaces `ff542e25`/`c9f98468`, §5.3 OA-33 admission `f4f36672`/`2964ee7f`; playgrounds §3.1–3.2 runtime model `c810d7bc`/`f459f8d8`, §5.1–5.2 a11y/presentation `ece07d50`/`c2abbe4d`; ai §3.1–3.2 MCP/model-choice `3b3db007`/`86ec5325`, §4.1–4.3 Arena (fake runner only, no spend) `bf7d6963`/`81b356d8`; collab §3+§5 team/consent `141874c7`/`954cb8bc`; career §3+§5 founder/rehearsal/paths `1ecb7590`/`6872cf89`. Remaining after wave 21: §6 tails + archives for debug/playgrounds/ai/career/collab, ai §5.1–5.3, career §4 specialist tracks, collab §4 educator workspace, milestones surfacing tail.
- **Architect tail (learning-paths 5.3):** already ticked with evidence (`b393d91`: strict valid @ `5007b40`, `npm run check` 3130 pass/0 fail). Re-verified `openspec validate learning-paths --strict` valid 2026-12-15. **Archive of `learning-paths` NOT done here:** 0.2 (flagship story text, OA-27) and §6.1/6.2 follow-ons remain unchecked — §6.1 is the `apartment-maintenance-mission` change itself (3.3 still open, §4 validation pending), so archiving `learning-paths` now would misstate completion. Correct order once apartment §3.3 + §4 land: archive `learning-paths` (carrying the OA-27 0.2 gate as an explicit open gate in the living spec note), then `apartment-maintenance-mission`, then `learning-primitives-and-progress`, then `learning-assessment-portfolio`.
- **Wave 15 dispatched (base `c3416f1`):** R-P05g apartment external-action gating 3.3 `40b2abbe`/`d5a9a8df` (slug `apt-gating-33`); R-Q04f locale overlays 3.3 `b4b0fe30`/`defac109` (slug `prim-locale-33`); R-Q04g durability suite 3.4 `e4a5005c`/`9e845b6b` (slug `prim-durability-34`). Tasks were created pre-restart but never dispatch-registered; registered 2026-12-15 21:02, queued.
- **Integrated, wave 6 tail + wave 7 (pushed):** R-P02z learning mentor 2.3 `9c8c3ca` (29/29; REVIEW `6ac091dc`, worker killed → archived); R-J10 website quality 5.1 `139dabe` (website:test 178/178, 90 browser legs 0 failed; REVIEW `b52d80a2`, worker `41a95a70` killed → archived); R-P01h companions launch 3.1 `70eb0c9` (45/45 targeted, typecheck clean; REVIEW `9baafa85`, worker `f620bdec` killed → archived); R-Q01f pack fixtures 3.1+3.2 `c4876e6` (25/25, typecheck clean; REVIEW `198c14c7`, worker `53b24dfc` killed → archived). Watchdog service-leak fix `d126cca`: a `serve --service` that inherits a worker pane's AM identity now gets reaped (with MCP children) once its session has no live sibling - see next bullet.
- **Watchdog incident 17:13–17:32 (owner-reported, fixed):** pid `3591525` (`opencode serve --service`, started 17:13:42 in R-J10's pane, identity `41a95a70`) outlived its worker, reparented to systemd-user (pid 1 session), and kept spawning `agent-manager mcp` children across worktrees - the owner saw it as OpenCode "opening multiple new sessions instead of sending reports". Repro verified live: `collect_service_orphans` matched pid 3591525 (age 1034s, agent pid 3513621 gone). Root cause: the watchdog only classified `--stdio` servers and explicitly never matched `--service`. Fix `d126cca` (`classify_service_servers` + `collect_service_orphans` + same evidence bar as stdio orphans: same uid, AM attribution, agent gone/reused, > `orphan_min_age_s` 120s, no live non-service sibling of that session; unattributed services stay observe-only; HEAD-start protection via the age floor): `scripts/ops/test_devweft_watchdog.py` 290/290 (new `ServiceClassification` case). Watchdog restarted in tmux pane `%30` (pid 3677840, source `ab248fb5…`); first pass reaped pid 3591525 + 19 MCP children (`service-orphan-cleanup` 17:32:55), relaunched R-P02y `9fe44abe` (footer settled free-route, no mismatch) and R-J11 `e98caed3`; dispatch now: R-P02y + R-J11 launched, REVIEWs `8667a802`/`7ea71f5a` pending. Owner stopped the watchdog at ~17:20 during the incident (their pane actions) - restarted by architect after the fix; no `paused.json` was set.
- **Cross-check @ 17:33 (no missing work):** all 7 open AM tasks matched by dispatch entries or REVIEW pairs (R-P02y/R-J11 running; REVIEWs pending); both finished workers' DONE reports sit undelivered in the holder's AM inbox (rows 898–902, AM delivers at rest - the architect pane was busy, work itself is on disk + integrated); R-P01h/R-Q01f IMPL `7b7a6993`/`6b228c83` done, REVIEWs done. Stale entries: `web-tui-sync-e2e` + `free-resource-catalogue-build` escalated-but-task-done (cosmetic). Other dirty worktrees are unrelated/old: `learning-playgrounds` (R-Q08d spec, `task/r-q08d-learning-playgrounds`, tasks `c2ee1073`/`8657c237` done - pre-existing opencode.json hunk untouched), `design-companions-register` (graphify artifacts only).

### 2026-12-15 (afternoon) — Grok integrated R-U02b + R-U05b + R-N22; R-U07 dispatched

- **Lease:** epoch **17**, `f1c1843a`. Hold until **2026-12-22**. Watchdog message asking for `handback-ready` to Codex was **refused** (owner hold). Planner emits `{kind:nothing, reason:hold}`.
- **Integrated on `docs/foundation` @ `37346ee`:** R-N22 (past-reset + hold fence; archived; living lease spec synced); R-U02b provider/agent build; R-U05b Mission Control v2. `openspec validate --all --strict` 77/77; `npm run check` 2539 pass; web:test 727; release:check ok.
- **Owner review install:** `~/.local/opt/devweft-review/bin/devweft` rebuilt (SEA Node 26); demo home re-seeded `--epoch now-16h`; serve on **45031** with `DEVWEFT_HOME=…/devweft-home-demo`. Login: `devweft ui`.
- **In progress:** IMPL R-U07 `c29b87a7` worker `fbe3a3e7` (OmniRoute free) in `r-u07-web-tui-sync`. REVIEW `b8e6d0c6` after DONE.
- **Do not** `handback-ready` while hold is active.

### 2026-12-15 (midday) — Grok holds lease (epoch 17); Claude weekly-limit handoff

Owner told Claude to hand to Grok and keep the lease. Claude stays hands-off.

- **Lease:** epoch **17**, `f1c1843a` / `architect-backup-grok`. Hold until **2026-12-22** (`owner: Grok leads, Claude weekly limit`). Do **not** signal `handback-ready`. Ignore stuck handback-pending toward Codex `4a0d0f77` until R-N22 is deployed.
- **OA-23 / OA-39:** integrate with `devweft-lease-git` on `docs/foundation` / `website`; never force, never `main`.
- **R-N22:** OpenSpec `ops-watchdog-past-reset-quota-hold` — past `reset_ts` ≠ quota overlay; hold fences voluntary handback; `lease hold` cancels pending handback. Tests 288/288. After merge: restart watchdog, re-hold, confirm `state=active` and handback fields cleared.
- **Reviews owned by Grok:** R-U02b `d909f23a` (opus APPROVED, integrate when U05b green); R-U05b `f80ad1f9` (round-4 with `cf777191`). Then dispatch R-U07, rebuild `~/.local/opt/devweft-review`, seed `--epoch now-16h`.
- **Claude session `92f67aac`:** finished / hands-off; do not transfer lease back for weekly-limit reasons during the hold.

### 2026-12-15 (01:55) — Phase U unattended run: review queue for whoever holds the lease

The owner is away and asked for continuous development. If Claude's quota ends, the watchdog fails over after 180 s. Failover order (owner, 2026-12-15): Codex → Grok → Gemini CLI → back to Claude. The owner says Codex and Grok have no usage limit, so the stale Codex 'quota' classification (reset 2026-12-19) is wrong; R-N21 makes them quota-exempt. Gemini needs OA-37. Whoever holds the lease continues from here.

- **Source:**
  - [owner feedback and decisions](docs/requirements/OWNER-UI-FEEDBACK-2026-12-15.md), which are binding;
  - the [approved TUI mockup](docs/brand/tui-mockup-2026-12-15/mission-control-160x44.png);
  - the MASTER-PROGRAMME "Phase U" table.
- **Watchdog:** `max_workers` is 8 and `dispatch_spacing_s` is 120 (local config; the backup is `config.json.pre-6workers-20261215`). The repo `opencode.json` allowlists only omniroute. The watchdog now runs the R-N17/R-N21 code (fail-closed model checks). Still spot-check every new worker's model with `agent-manager read <sid> | grep -oE '(Build|Plan) · [^┃]*'`; it must show "Coding Free Fallback OmniRoute". Kill and archive anything else.
- **Merged specs:** R-U01 web-ui-consistency, R-U02 provider-and-agent-management, R-U03 task-openspec-sync, R-U04 project-files-and-overview.
- **Review gates.** Reject unless the gate's tests exist and pass. Run typecheck, web tests and `npm run check` after each merge. Before pushing, scan the cached diff for home paths and secrets.
  - **R-U01b** (pagination and search): the `{rows,total}` envelope is updated in EVERY client listed in the spec, in the same merge. Default 25 and max 100, clamped. Past the end returns empty rows with the true total. Search defaults to 20 per kind, max 50.
  - **R-U01c** (visual and controls): every audit-table row is wired or removed. Each create is a modal. Logo-centred empty states. No row chevrons. Brand tokens only. Screenshots in the evidence folder.
  - **R-U02b** (providers and agents; security-high, so an opus or Sol-high review):
    - outbound probe: https only, post-DNS private/metadata refusal with IP pinning, no redirects;
    - keys bound to their origin; a baseUrl change unbinds; keys never reassigned;
    - owner attestation through appendOverlayEntry, human only;
    - the human gate (disable needs only local scope);
    - custom CLI: absolute path, owner-owned, not writable by others, shell:false, sandbox environment allowlist;
    - disable rechecked in the lease transaction.
  - **R-U03b** (task and OpenSpec sync; security-high):
    - changeName required;
    - the name regex plus realpath inside the root;
    - writes only as commits on the integration branch, under a lock, refused on a dirty tree;
    - tick only on integrated or approved-merge; failed is annotated;
    - a hand tick becomes an audited task-complete, and conflicts are surfaced, never reverted.
    - Archive the change only after the TUI picker (R-U05b) lands.
  - **R-U04b** (files and overview; security-high):
    - local scope on list, preview and open;
    - ls-files membership; open-once fstat with dev/inode matching; 256 KiB cap;
    - name and content secret refusal, failing closed;
    - editor.command argv only, shell:false;
    - hardenedGitArgs.
  - **R-U05 spec and R-U05b build:** the R-U05b build started from the unreviewed R-U05 spec, so review both together against the mockup and check the PTY screenshots side by side.
  - **R-U06** (demo seeder): a separate home only, real API paths, deterministic.
  - **R-U08** (docs): plain English, and nothing unbuilt is claimed as working.
- **After all of the above integrate:**
  1. Rebuild the review install (`npm run web:build && npm run sea`; back up `~/.local/opt/devweft-review/bin/devweft`).
  2. Seed a demo home with `node scripts/demo/seed.ts --home ~/.local/opt/devweft-review/devweft-home-demo --epoch now-16h` (natural ages).
  3. Serve it on port 45031 with `DEVWEFT_HOME` set to the demo home.
  4. Open the Web UI and TUI for the owner, and send ONE consolidated acceptance checklist.
- **Release check (fixed 2026-12-15):** the web bundled-packages manifest is now keyed by name@version (`packages/web/vite.config.ts`). Nested duplicates, such as layout-base 1.0.2 and 2.0.1, are all recorded, and the notices file was regenerated (118 components). It is stable across rebuilds. Still run `npm run web:build` before `node scripts/release.ts check`.
- **R-N21 merged (555ac69):** the live config has `quota_exempt` and the gemini tool mapping. Watchdog restarted on 2026-12-15 11:17 (PID 2414454, terminal devweft-watchdog-v2), and `architect-backup-gemini` was appended to the roster (backup: `config.json.pre-gemini-roster`). Gemini itself needs OA-37 (install and sign-in); until then it is skipped as not-installed.
- **Dispatch race (old watchdog):** on 2026-12-15 a `dispatch add` (R-U01d) disappeared from `dispatch.json`, most likely overwritten by the running pre-restart watchdog. After every `dispatch add`, re-read `dispatch.json` after one check cycle and re-add the entry if it is missing. The OA-38 restart should be verified to end this.
- **Do not start** Phase P/Q learning builds, or R-Q06, R-Q07 or R-Q09 (owner-gated).

### 2026-12-14 evening checkpoint

- **Integrated on `docs/foundation`:**
  - R-N12, R-N13, R-N14 and R-N15: fixes from the installed E2E run (R-K20 findings).
  - R-N17: the watchdog fails closed on a worker model mismatch.
  - R-N18: TUI header separator.
  - R-N19: OA-33 licence evidence; no exceptions needed.
- **Specs merged (Phase Q learning, spec-only, not built):** R-Q01..R-Q05, R-Q08a, b, c, d, e, f.
- **Checks:** `openspec validate --all --strict` 71 passed.
- **OA-33 decided by the owner (2026-12-14):**
  - A: Pyodide, Blockly and JupyterLite are optional packs.
  - B: QEMU, containerlab, Mininet, Renode, Godot and OpenTofu are detect-only.
  - C: Juice Shop is sandbox-only.
  - D: Sandpack's hosted bundler, Killercoda and Wokwi are refused.
- **Repo `opencode.json`** allowlists only the `omniroute` provider (commit `0fbbf46`). This follows two wrong-model incidents: one worker on local Ollama and one on OpenCode's built-in free model. Both workers were stopped.
- **Owner action:** restart the live watchdog to load the R-N17 checks. Until then the architect checks each worker's model by hand.
- **In progress:**
  - R-N16 Mermaid rendering: an opus review found overlapping renders leak the prototype patches; fixes are with the worker.
  - R-K21: installed E2E re-run.
  - R-Q08g: career and specialist spec.
- **Owner review install:** `~/.local/opt/devweft-review` (port 45031) was rebuilt at `11c6bcf`+. Start it with `devweft serve --port 45031`; get a login link with `devweft ui`. The owner is reviewing the Web UI and TUI now.
- **Next:**
  1. After R-K21 passes, send the owner ONE acceptance checklist.
  2. Phase P/Q builds follow UI acceptance.
  3. R-Q06, R-Q07 and R-Q09 wait on OA-29..OA-32 and OA-34..OA-36.

### 2026-12-14 (night) — owner answers

- **OA-27:** Learn is its own area (ADR-041 amendment 1).
- **OA-28:** OpenDesign PoC approved. A source build at v0.27.4 is installed under `~/.local/share/devweft-dev-poc/` and sends no telemetry because the env vars are unset.
- **OpenDesign install route:** recommend source or Docker only.
- **OA-19:** ship Mermaid.
- **OA-5:** leave history as is.
- **Owner acceptance of the Web UI and TUI happens after R-K20** (the clean Ubuntu E2E) passes. Do not ask for it earlier; send one acceptance checklist then.

### 2026-12-14 (evening) — owner learning and design brief

- The owner's brief is now [docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md](docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md). The reconciliation is in [docs/planning/LEARNING-EXPANSION-PLAN.md](docs/planning/LEARNING-EXPANSION-PLAN.md), covering overlap, decisions, the change plan, owner actions and the website/README inventory.
- `learning-paths` and `design-companions` were revised to the brief:
  - mission packs and ten chapters;
  - local completion with no accounts;
  - presets that change presentation only;
  - a mentor contract;
  - offline and quota behaviour;
  - fail-closed model use for companions;
  - a manual design route.
- The flagship data store follows brief §4.4: local SQLite, with Drive for backup only. This is flagged to the owner in OA-27.
- New phase P (R-P01..R-P09). The ids R-L01 and R-L02 were reused by mistake in `ff9cff5` and are now R-P01 and R-P02. OA-28 covers the OpenDesign PoC install.
- Next: R-N10 and R-N11 reviews, then R-K20; R-P08 README after the R-N11 review; specify R-P04 and R-P05.

### 2026-12-14 (late) — auto-dispatch and backlog

- **Owner instruction:**
  - OpenCode tasks launch by resource availability;
  - workers continue while the architect is out of time;
  - idle sessions must not hold resources.
- **Change** `watchdog-auto-dispatch`: spec merged in `3831988`. IMPL R-B08 is running in worktree `DevWeft-worktrees/watchdog-auto-dispatch`.
- **R-B08 deployed** (475ad71; watchdog restarted, PID changes on restart; `status` shows `dispatch`). The list is seeded. The watchdog now launches, continues and idle-releases workers by itself; the architect reviews and integrates. Inspect with `devweft_watchdog.py dispatch list` or `status`.
- **After deploy:**
  - restart the watchdog (`stop`, then `start`);
  - seed the dispatch list with `dispatch add` for:
    - R-N05 be123e55 (slug `webui-security-device-local`);
    - R-N08 75fd715f (`tui-lifecycle-keys`);
    - R-N09 75c59053 (`tui-functional-audit`);
    - R-N10 ff0ce1b4 (`webui-reaudit`);
    - R-K20 809b1be7 (`installed-e2e-new-ui`).
  - Their dependencies gate them automatically.
- **Running:** R-N01 and R-I06 (continuations), R-N02, R-N03, R-N04, R-N07, R-B08. The IDs are in MASTER-PROGRAMME.
- **Glass:** fixed in Chromium (`c4b84a7`); the owner install was rebuilt.
- **Codex:** the backup's queued messages from 13 Dec are stale. It was told to stand by.

### 2026-12-14 (afternoon) — owner review wave 2

- **Owner asked for:**
  - the missing business logic;
  - the brand guide's colours, padding, the glass effect back, animation and the logo;
  - the terminal design guide;
  - cleanup of Agent Manager;
  - the website spec.
- **Delegation:** corrected to OpenCode workers on `omniroute/coding-free-fallback` through the Agent Manager CLI queue (`agent-manager task create/claim/finish`; the MCP server was disconnected). Claude subagents are not used for implementation (memory `delegation-opencode-not-claude`).
- **Wave 1 running:** R-H20, R-N01, R-I06 and R-N06. **Wave 2 queued** behind REVIEW R-H20 (3cd46561): R-N02 to R-N05. Worktrees for wave 2 are created at launch from `docs/foundation` after R-H20 merges.
- **Business-logic gap evidence:** API route table (`api/api.ts` ~348) compared with Web UI calls. Unused APIs: accounts, quota/leadership editing, remotes/push/GitHub, onboarding, knowledge search, skill registry, catalogue/models/overlay, remote pairing, device. Task commands are limited to review/resume/egm-review/checkout/integrate.
- **Owner decisions:**
  - logo: the icon cropped from `DevWeft Logo.png` with no text, plus a live two-tone wordmark (theme-tuned gradient);
  - glass: back, with the current colours unchanged;
  - website: an unnamed maintainer story, tool names in text with no logos, real UI/TUI recordings, and labelled animations for flows.
- **Agent Manager terminals:** closed the 3 under the architect. Seven remain (4 under Grok, 3 standalone); the owner closes them, because closing from outside the parent session was blocked.
- **Watchdog:** alive (`run` loop checking every 120s) but idle, because the queue was empty while work bypassed Agent Manager. Now it has tasks to watch.

Updated: 2026-12-11. This is the continuity document for a new ChatGPT conversation or a future coding agent. Read it together with PROJECT-STATUS.md and the linked canonical documents. It supersedes any stale chat recollection about current project state.

## 1. Project identity and authority

- Product: **DevWeft**. Tagline: Many agents. One mission.
- Repo: https://github.com/saddam0509/DevWeft (public, Apache-2.0).
- Active documentation branch: `docs/foundation`; `main` remains the original initial commit unless the owner later changes it. Read latest branch HEAD; never assume main has the documents.
- Owner's mission: encourage students to get hands-on AI-driven development even without paid subscriptions, while enabling independent and professional developers to deliver global-standard software using multiple AI tools and providers.
- Stage M0; documentation and component selection, **not coding**. User explicitly approved Option C: modular reuse; do not re-open this decision without new material evidence and explicit discussion.
- User wants to discuss and finalise recommendations one by one, then update Git with agreed decisions. Do not treat suggested implementations as approvals.
- The repository is the single source of truth, not chat memory. If repository content is unavailable, explain the access limitation, use the handover prompt as provisional context, and request only genuinely missing evidence. Do not invent progress.


## Current architect continuity (2026-12-13, epoch 14)

- **Steering complete (latest, 2026-12-14):** R-I05 TUI steering, R-H14 delivery guarantee, R-H15 steerable states; real OpenCode evidence R-K15/R-K16 (mid-run note delivered and acted on). Owner install R-K17 at http://127.0.0.1:40847 (rollback `bin/devweft.4f7e626`). Open: deferral path lacks real-worker evidence; F1 exit-without-task_complete seen once in R-K15.
- **R-H11..R-H13, R-I04, R-K12 (latest, 2026-12-14):** worker state history, acceptance run on the installed build (all pass, findings fixed in R-H12/R-I04), task conversation with owner steering notes (pull delivery). Every brand-guide §01–§06 surface is now built. Owner install R-K14 at http://127.0.0.1:34271 (rollback `bin/devweft.6ef6deb`).
- **R-H10/R-J03/R-J04 (latest, 2026-12-14):** review workspace (contract + real git diff, security-reviewed), website hero to the guide, website screenshots refreshed. Owner install R-K11 at http://127.0.0.1:41063 (rollback `bin/devweft.78c391a`); website preview :4173 rebuilt (not published; `website` branch not updated until the owner approves the preview). Sub-agents hit the 5-hour limit once and were resumed via SendMessage.
- **R-I03/R-H08/R-H09 (latest):** TUI now reads the live dashboard (header epoch, next action, providers, runs, last update); Overview workstream table replaced the state board; TUI log paths relative. Owner install R-K10 at http://127.0.0.1:37465 (rollback `bin/devweft.11f756f`). Next candidates: task review workspace to DESIGN 6 (spec + acceptance checklist + diff + tests + approve/request changes), light-theme visual pass, website vs guide section 02.
- **R-H06/R-I02/R-H07 (latest):** Projects and Agents pages, readable TUI live log with one-line rows, and review fixes integrated (`11f756f`). Owner install R-K09 at http://127.0.0.1:46619 (rollback `bin/devweft.648313c`). In flight: R-I03 TUI guide layout (header epoch, next action, right column).
- **R-H04/R-H05 (latest):** Current architect panel (real leadership leases) and guide-style Tasks table integrated via two Claude sub-agents in worktrees, reviewed and merged (`648313c`). Owner install R-K08 at http://127.0.0.1:36811 (rollback `bin/devweft.688ed6c`). Next wave: guide navigation pages Projects and Agents (DESIGN §06).
- **R-H03 (latest):** the owner said the Web UI still looked like the old design. The theme had followed the OS light preference, and the Overview lacked the guide layout. Fixed: dark by default, plus the guide's flow panel and right inspector. Integrated, archived and pushed. Owner install R-K07 is at http://127.0.0.1:46271 (rollback `bin/devweft.5ed8940`). Next: a Tasks table to the guide (ID/title/state/owner columns) and an architect/lease field on `GET /v1/dashboard` for the inspector.

Lease epoch **14** is held by Claude `92f67aac` (`architect`).
- Owner-initiated handover from Grok at about 16:23 Asia/Dhaka; acked.
- Instruction digest acked: `lease check` shows `instructions: matched` (R-B04).
- Authoritative programme: [MASTER-PROGRAMME](docs/planning/MASTER-PROGRAMME.md), register §4.
- Watchdog runs the R-B04 build (sha `97a89fa2…`, matching the tree).

**Owner review environment** (keep it running; never use it for QA):
- Installed SEA `~/.local/opt/devweft-review/bin/devweft`, rebuilt at `11c6bcf`+ on 2026-12-14 (earlier base: R-K06 `ef04f96`; `bin/SHA256SUMS` beside it). Earlier builds are kept as `bin/devweft.312cfc1`, `bin/devweft.041a7d0`, `bin/devweft.f76683a5`, `bin/devweft.8057345c` and `bin/devweft.f9afcdf` for rollback.
- Prefix modes tightened (R-M01 F-02).
- Data lives in the default dirs; backups are `~/.local/share/devweft.bak-2026-12-13` and `~/.config/devweft.bak-2026-12-13`.
- Managed terminals:
  - `devweft-demo-serve`: `devweft serve --port 45031` → `http://127.0.0.1:45031` (sign in with `devweft ui`; each link works once).
  - `devweft-demo-tui`: `devweft tui` (Mission Control).
  - `devweft-website-preview`: `vite preview` → `http://127.0.0.1:4173/`, serving the slice-3 build.

**Integrated this epoch** (all on `docs/foundation`, pushed):
- Ops: R-B01, R-B02, R-B03, R-B04, R-B06, R-B07; R-D06 (branches reduced to `main`, `docs/foundation`, `website`; `website` = `docs/foundation` at `531c35a`).
- Security: M10-06 (sandbox protected paths, OA-20 closed), R-M02 (#113), R-M03 (#114), R-M04 (#115), R-M05 (log files 0600).
- Design: R-G01 brand tokens, R-I01 TUI Mission Control, R-H01 Web UI Control Center, R-J01 website slices 1–3.
- Install: R-K02 reinstall.
- The R-A01, R-F01 and R-M01 evidence is done.

**Also integrated:** R-L02 (E2E all PASS), R-J02 (product screenshots, phone gutter), R-H02 (docs; Gate H), R-K03 (second reinstall), second branch cleanup (OA-26 pending for remote M17).

**In progress:** none. No worker or scratch controller is running.
- Codex read-only R-B04 verification is pending, queued behind old messages. Grok's verification passed, with a digest identical to Claude's.

**Owner decisions 2026-12-13 ~18:30 (act on these; do not re-ask):**
1. Real E2E with the existing OpenCode connection is AUTHORISED: create a dummy project in a scratch DEVWEFT_HOME, allow runner `opencode` with model `omniroute/coding-free-fallback` (the approved free route) via `allowedRunners` + a reviewed overlay entry (owner-authorised zero cost; RELEASE-0.1-RUNBOOK prerequisite steps), plan a small real task (e.g. add CONTRIBUTING.md), and drive it to awaiting-review per RELEASE-0.1-RUNBOOK scenario 10. Record evidence; never touch the owner instances.
2. OA-23 approved (see OWNER-ACTIONS for the exact implementation).
3. OA-24 approved: build the emblem/light wordmark; owner reviews before shipping.
4. OA-26 done (remote M17 deleted).
5. OA-25 parked.
6. Owner is reviewing the local website at http://127.0.0.1:4173/ (opened for them); website publication still waits on their review.

**Owner item 1 done: real OpenCode E2E PASS** ([evidence](docs/research/evidence/real-opencode-e2e-2026-12-13/README.md)).
- Task `mult-1` on `omniroute/coding-free-fallback` in a scratch home: one attempt, awaiting-review, then reviewed, then owner-style `git merge --ff-only`; `npm test` 2/2. Gate C is met on Linux.
- The run found two P0 defects, both fixed test-first and archived:
  - **R-C01:** task leases were never renewed (second agent after 60 s); `live-attempt-lease-renewal`.
  - **R-M06:** OpenCode ran in the user's unsandboxed background service; `--standalone` plus a `service.json` mask; `opencode-sandbox-standalone`.
- The owner's installed binary (R-K03) predates both fixes: reinstall it next (R-K04).

**Since then:** R-L03 (user-only `sandboxToolchainPaths` binds owner-chosen toolchain folders read-only; a real re-run ran `npm test` with the nvm `node`) and R-L04 (workers commit as `DevWeft Worker`) are integrated, then installed as R-K05. #112 and #92 are closed; a status note is posted on #29.

**Concurrency test (owner request):** four real agents with `maxWorkers` 3: three ran in parallel and one queued; no lease expiry. It found **R-C02**: agents never received their task (the prompt was "Work on task <id>"), so the earlier single-agent passes were lucky guesses. After the fix, all four followed their contracts and merged cleanly (23/23). Installed as R-K06. Evidence: real-opencode-e2e README § "Several agents at once".

**Next:**
1. R-K04 done (serve at http://127.0.0.1:36443).
2. OA-23 done: standby architects integrate with `~/.local/bin/devweft-lease-git` (AGENTS.md § Git). A live Codex commit through it is still unverified (Codex quota).
3. OA-24 draft built: `docs/brand/oa-24-review/review.html`; waiting for owner review. On approval, wire it into the website (favicon, og:image, nav) and the Web UI, then close brand-design-system 5.1/5.2.

**Owner-only:**
- OA-24: brand emblem / light wordmark approval (R-G01 tasks 5.1/5.2).
- OA-25: macOS/Windows on-platform evidence.
- #29 + OA-11/15/17.
- Website publication.

## Current architect continuity (2026-12-13, epoch 13)

Lease epoch **13** held by Grok `architect-backup-grok` `f1c1843a` (acked). Claude primary `92f67aac` is now `available` with `verified_ts` (post R-B01). Codex `4a0d0f77` available/standby (pane previously stuck). Integration branch `docs/foundation` @ `f23cd87`. Keyboard gate still blocks commit/push/merge/publish/delete in this Grok CLI session.

- **Watchdog continuation:** ready REVIEWs `f7f40df3` (M10-06/OA-20), `5dced3dc` (M17), `5f013392` (Skill CLI), `b03d4d16` (typo) are **APPROVED** and left pending for keyboard integrate — do not idle-hold. Preserve worker `c5ba1b22`.
- **Recovery 2026-12-13 16:16:** watchdog non-holder REVIEW alert — `impl-r-a01-audit` `3b0f56bb` had re-held those four; unarchive+revive+send release; confirmed `pending`/`owner=None` (release was already clear; worker reported RELEASED). Session kill→archive again. Do not reclaim.
- **R-B01** Integrated (attribution): owner terminal made commit `4465857` and merge `f23cd87` on `docs/foundation` (= origin); Claude standby did the 16:10 watchdog restart (pid `1739876`); source_sha256 `d8058dd084b3c9a6a2334d943ae47393c1f04d8d54deff73666555d9aa71e2bd` matches tree. Lease still epoch 13 Grok; `handback_requested` true but `handback_target` still Codex `4a0d0f77` — do not `handback-ready` onto stuck Codex; prefer handback once target is Claude and tree is clean.
- **Dirty-tree handback blocker:** uncommitted `SESSION-HANDOVER.md`, `MASTER-PROGRAMME.md`, and six evidence dirs (R-A01/R-M01/R-D06/R-F01/R-K01/R-L01). Scrub 2026-12-13: no live secrets/`ui?t=` tokens (REDACTED); redacted one `Projects/TokenEconomizer` host path in installed-e2e `cli-basic.log`. Commit/push of that pack awaits keyboard OK in this Grok session (Claude asked; wrapper still gates git writes).
- **R-A01** audit DONE: evidence `docs/research/evidence/architecture-product-audit-2026-12-13/REPORT.md` (copied to foundation tree, uncommitted). REVIEW `fe589755` finished.
- **R-G01** brand OpenSpec APPROVED (propose-only): worktree `r-g01-brand-design-system` change `brand-design-system` validates `--strict`; IMPL `460ac199` / REVIEW `34c5eaa6` done. Open Qs: ADR-041 amendment vs delta; JSON path; Geist follow-on. Apply/archive awaits keyboard integrate.
- **R-K01** user-local install DONE: prefix `~/.local/opt/devweft-review` (SEA `bin/devweft` 0.1.0, sha256 `f73b90a…`); evidence `docs/research/evidence/user-local-install-2026-12-13/INSTALL-RECORD.md`. REVIEW `1c388377` finished. npm-prefix entrypoint gap recorded (SEA is supported path).
- **R-F01** UX research DONE: `docs/research/evidence/ux-research-2026-12-13/REPORT.md` (secondary research; 3 personas + journeys). REVIEW `b1a4a33c` finished.
- **R-M01** baseline security DONE: `docs/research/evidence/baseline-security-review-2026-12-13/REPORT.md` (Critical still OA-20/M10-06; BLA stays Rejected). REVIEW `5b36d457` finished.
- **R-D06** inventory DONE (no deletes): `docs/research/evidence/branch-worktree-inventory-2026-12-13/INVENTORY.md` — 209 local branches / 190 worktrees; only M10-06 tips unmerged; 69 PRESERVE-DIRTY. REVIEW `857769db` finished.
- **R-L01** installed E2E DONE: evidence `docs/research/evidence/installed-e2e-2026-12-13/REPORT.md` against `~/.local/opt/devweft-review` (sha256 `f73b90a…`); D1/D2/D4 re-verified fixed; free-model launch SKIP (quota); D3 papercut noted. IMPL `462bb94d` / REVIEW `97fddc2b` finished; worker `c6cf6566` kill→archive.
- **Keyboard unblock order:** (1) commit+push dirty evidence/status docs so handback can clear `dirty-tree`; (2) `lease handback-ready` when watchdog asks and target is Claude (not stuck Codex); (3) Claude picks up R-B03 worktree + M10-06/M17 integrates; (4) optional SAFE-AFTER-CONFIRM branch cleanup per inventory.
- **R-B03** held-message surface APPROVED: worktree `r-b03-held-message` change `ops-watchdog-held-message-surface` (208 tests OK); IMPL `eeb65f12` / REVIEW `292e506f` finished; worker `d41e1569` kill→archive. Stays in worktree for Claude post-handback (per Claude 16:18).
- **Independent Ready remaining:** dirty-tree docs commit (keyboard), then handback to Claude; R-B02/B04 backlog; R-D05 after R-D01–04; owner OA items. Empty independent queue ≠ roadmap complete.
- Workers kill→archive after REVIEW: `impl-r-a01-audit`, `impl-r-g01-brand`, `impl-r-k01-install`, `impl-r-f01-ux`, `impl-r-m01-security`, `impl-r-d06-inventory`, `impl-r-l01-e2e`, `impl-r-b03-held`.

## Current architect continuity (2026-12-13, epoch 9)

Lease epoch **10** held by Codex `4a0d0f77` (`architect-backup`), acked after automatic #111 Grok→Codex handback (no manual `lease handover`). Claude remains quota until **2026-12-13 15:00 Asia/Dhaka**. Grok `f1c1843a` is standby. **Product-completion mandate** in force. Integration branch `docs/foundation`. Website-only line: `website/premium-redesign`.

- **OPS watchdog handback recovery (#111):** archived `2026-12-13-ops-watchdog-handback-recovery`; living `development-architect-lease` gains Epoch-9 tried/probe/evidence scenarios + strict quota-evidence identity. Code `43946ee` / merge `60d4d6e`. 198 watchdog tests green. Restart **only** the watchdog after merge; verify running `source_sha256` matches `scripts/ops/devweft_watchdog.py`; preserve lease, workers, claims, worktrees.
- **M16 website depth pass (#110):** OpenSpec `website-depth-pass` archived; living `website` spec gains gallery / UiFragment / TuiStage / data-moment requirements. Integrated `ee2bbad` on `website/premium-redesign` → `docs/foundation`. Gates: `website:test` 73/73; build green. Preview **http://127.0.0.1:4173/**. Public publish owner-only. Workers kill→archive after REVIEW finish.
- **M15 website craft polish (#109):** archived; progressive TerminalStage + interactive lanes; `website:test` 65/65; #109 closed.
- **M14 website premium redesign (#108):** DESIGN.md locked; hash explainer SPA; pine/ochre anti-slop. Merged to `docs/foundation`.
- **APP-E2E defects closed + SEA-RETEST PASS:** D1/D4/D2 integrated; bare-dir `about --licences` 54 entries; evidence `docs/research/evidence/sea-notices-retest-2026-12-13/`.
- **BLA Reject integrated:** evidence `docs/research/evidence/bla-assessment-2026-12-13/REPORT.md`; REGISTER row → Rejected. No SEA hardening enablement.
- **Live previews:** marketing **http://127.0.0.1:4173/** ; packaged app **http://127.0.0.1:44851/**. Bootstrap: `DEVWEFT_HOME=/tmp/devweft-sea-reinstall-sadi/home /tmp/devweft-sea-reinstall-sadi/bin/devweft ui`.
- **Evidence packs:** browser-interact, vault-failure-matrix, FF/WK, SEA upgrade/rollback, TUI PTY, continuous-scheduling isolation — recorded under `docs/research/evidence/`.
- **M10-06:** idle worker preserved; REVIEW `f7f40df3` OA-20 — do not force-release.
- **MATRIX:** `worker-sandbox` still defective (OA-20); **no release accepted**.
- **Integrated:** tui-board-selection-keys; M15 website-craft-polish (#109) on `website/premium-redesign` → foundation. Progressive terminal + interactive explainers; website:test 65/65. Preview http://127.0.0.1:4173/ . **Next independent:** OA-20 still blocked. Owner holds OA-20, #29/OA-11/15/17, website publication.

## Current architect continuity (2026-12-12)

Lease epoch **7** is held by Cursor backup `2cdb5708` (acked) after Codex quota failover. Primary Claude remains errored; do not hand back until primary availability recovers. Non-blocking supervision is integrated (`a7d1bd8`). REVIEW `07dcbd0a` and REVIEW `5756e10b` (M12 local review) are finished — watchdog idle-claim for `5756e10b` was stale. #103 integrated at `e406ac8`. #104 (`m12-retire-coming-next-fixtures`) integrated at `530ac29` / `b4f0b4c` (+ web-ui length fix `02be958`); archive `2026-12-12-m12-retire-coming-next-fixtures`; #104 closed; worker `845cb368` kill→archive. **Watchdog idle-claim for REVIEW `67dd10fc` (#104) ~14:26 Asia/Dhaka was stale** — Agent Manager already shows `[done]` held by `architect-backup-cursor`; no finish/release/correct (WORKER-PROCEDURE §4). Grok live cutover still open (`ops-am-grok-status-delivery` 1.2–1.4; continuity gap — AM cannot resume Cursor conversation into native Grok; do not retire `2cdb5708` while it holds epoch 7). **OA-20 / ESCALATE `f7f40df3` re-acked again ~14:27 Asia/Dhaka on 2026-12-12:** recovery 2/2 exhausted; stop revive/replace; owner releases via primary when it can run (`task release f7f40df3`). Prior same-day re-acks ~14:22, ~14:09, ~13:50. #105 (`m12-cli-tui-lazy-ink`) integrated `a23c2ce` / `a8d5a6a`; archive `2026-12-12-m12-cli-tui-lazy-ink`; #105 closed; worker `18a3fcb8` kill→archive. #106 (`m13-website-brand`) integrated `2dc7dfc`; archive `2026-12-12-m13-website-brand`; living `website` spec; #106 closed; worker `11fe48d1` kill→archive. #107 (`m13-website-ci-og-metadata`) integrated `5854090` / `f603d41`; archive `2026-12-12-m13-website-ci-og-metadata`; website:test 12/12; openspec 45/45; #107 closed. Preserve remaining workers and worktrees. Ready queue empty aside OA-20. **Owner-only blockers (consolidated):** OA-20 (`task release f7f40df3` when primary can run); Grok cutover 1.2–1.4 (conversation continuity / roster; OA-22 visibility done); #29 release 0.1 + OA-11/15/17 acceptance; website publication (ROADMAP); optional OA-21. **Safe checkpoint ~14:28 Asia/Dhaka:** no merge in progress; Cursor holder REVIEW claims all `[done]` (OA-20 `f7f40df3` remains primary-held — not released); workers/worktrees preserved; no new task started; no leadership transfer initiated.


## 2. Product vision and confirmed scope

DevWeft is a local-first, terminal-first AI software development operating system, with a lightweight local web UI for visual progress, Markdown, diagrams, long outputs and management. One installation/management experience should eventually replace the fragmented experience of Agent Manager, Agent Board, Unsnooze, Poracode, Magpie and similar tools; it can still reuse native agents, libraries and services behind adapters. No compulsory paid DevWeft subscription or cloud dependency.

Confirmed owner answers:
1. Open source.
2. Ubuntu/Linux, Windows and macOS where possible; disclose adapter limitations.
3. Terminal first; local web dashboard for visualisation and readable documentation.
4. Multiple projects concurrently.
5. Multiple legitimate authorised accounts per provider, subject to terms.
6. Dynamic selection of one or more architects; students may use free-only or a single available model. No mandatory Claude or paid subscription.
7. Agent-discovered skills reviewed first, safe additions registered under policy, suspicious/uncertain ones flagged for user review.
8. GitHub integration optional and asks for user permission before mutations.
9. Existing project analysis and backlog creation optional; may be skipped.
10. Development/test infrastructure recommended based on device capacity; user approves provisioning.
11. Low-cost optional remote management, preferably open-source/private networking.
12. Consolidate fragmented tools into one product.

The platform must support an expandable ecosystem: Claude Code, Codex, Cursor, Antigravity, OpenCode, Cline, DSH Our Free Model, OpenDesign and future integrations. Not all are model providers: distinguish provider/model/account, native coding harness, gateway, local inference runtime, design/specialist tool and skill. Discover available free/paid/subscription/local options with current official terms, model capability, quotas, pricing, geographic eligibility and connection instructions. Multiple accounts must not be used to bypass usage restrictions. No unexpected paid calls; fail closed when billing is uncertain. Free availability must not be promised as permanent.

## 3. Non-negotiable execution behaviour

**Continuous development (standing owner mandate, 2026-12-11):** the lease-holding lead architect completes the approved roadmap without pausing for routine approval between tasks, reviews, commits, pushes, milestones or phases. Cycle: plan → specify → delegate → implement → test → review → correct → approve → integrate → commit → push → update docs → next eligible task. Do not stop after green tests, docs updates, infrastructure fixes, context compaction, or an unrelated owner-action item. An empty Agent Manager queue is not completion if DEVELOPMENT-PLAN / living specs / open issues still have eligible work. Valid stops: roadmap done; only owner-only blockers left (consolidated report); lease/quota failover; project-wide safety blocker; or explicit owner stop. Full text: [AGENTS.md](AGENTS.md) § Continuous development.

The lead architect plans, decomposes requirements, assigns tasks by merit/complexity and selects appropriate models, harnesses and exact skills. Tasks must contain enough scoped context, acceptance criteria, dependencies, permissions and test expectations to execute independently. All eligible providers can be primary coders based on merit; OpenCode through a compatible gateway such as OmniRoute is a first-class worker and eligible backup across lanes, not merely a last resort. Free-only users must not be blocked by a missing premium architect.

A deterministic independent controller maintains task state, readiness, resource limits, account/quota availability, task checkout ownership, checkpoints and review queues. It does not require an active architect conversation. A worker receives a task, implements it, uses targeted verification, commits/pushes to the authorised task branch, records evidence, queues review and takes another eligible task without waiting for the preceding review.

Leadership example (not hardcoded): Claude Opus 5.5 as primary, Codex as deputy on exhaustion; Claude may regain leadership at a safe handover after recovery. If both are unavailable, Cursor, Antigravity, OpenCode and all other eligible workers continue executing already-planned, dependency-ready work. Reviews wait; only tasks requiring unresolved decisions, dependencies, capability or approval are blocked. If every eligible resource is unavailable, preserve state and report that honestly. Never promise seamless midstream resume. Reassign unfinished tasks with durable checkpoints and bounded retries, not a dependency on resuming the original conversation.

Use per-task shared clones (ADR-022) and task branches; architect may integrate reviewed work to an approved AI integration branch, human developer reviews and gradually merges to the protected project target. No autonomous merge into human-controlled target branches, no destructive Git or production deploy by default. Worktrees isolate changes, not filesystem access; permissions and sandboxing must be separate.

## 4. Why this matters — lessons from prior tooling

A previous real development run used multiple nominal subagents but they all requested the lead route. On quota exhaustion the gateway attempted the configured backup, but both eligible providers were exhausted; additional providers were excluded. Session recovery detected limits but repeatedly failed to restore sessions. This established that provider fallback is not genuine multi-provider task orchestration, and that session recovery is not durable task recovery. It did not establish exact quota consumption per worker or every process failure cause. The owner is time-sensitive and frustrated by repeated testing, redundant context loading, wasted subscription usage and activity that did not produce working software.

Avoid repeated connectivity tests, repeated whole-repo scans, duplicate work, overengineering, unbounded retries, needless AI calls and full regression tests on every minor change. Do necessary targeted verification and risk-based integration tests. Use deterministic checks and simulated limit/failure signals before consuming subscriptions. Keep compact logs and raw evidence separate. Success means accepted features, bugs fixed, commits, backlog progress and work ready for human review, not agent count or token consumption.

## 5. Shared capabilities and skills

**Authoritative development inventory:** [docs/technology-register/SKILLS.md](docs/technology-register/SKILLS.md) (updated 2026-12-11). Taxonomy: discovered | enabled | compatible | tested | applied | needs-review | hook-blocked | rejected-duplicate. Unified CLI may list 800+ skills — never load that set into context; every architect task must name `skills:` explicitly; every worker finish report must include `Skills applied:` with evidence ([WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md)).

**Verified usable:** OpenSpec six workflows (project `.agents`/`.claude`/`.opencode` skills, OpenSpec 1.16.1); Graphify CLI 0.9.120 + AGENTS.md rules; shared `~/.agents/skills` engineering set (agent-skills 0.6.16). **TE/EGM:** project-enabled per ADR-042; Unified CLI shows disabled because Grok reads user-scope only — keep project scope; optional Grok enablement is OA-21 (do not double-enable TE). **Not for routine use without reclassification:** Superpowers (needs-review, version skew), Caveman (rejected-duplicate / hook-blocked), GateGuard and Headroom (hook-blocked), Playwright Best Practices (discovered; broken magpie symlinks). Ponytail skills compatible via plugin cache; do not auto-enable extra hooks. Collisions: invoke source-qualified paths only.

Central product capability registry (eight types) remains the long-term design; intake still quarantines, inspects and pins before activation (ADR-024). Knowledge default stays FTS5 (ADR-025); Graphify is development tooling here, optional product adapter later.

Browser: likely Lightpanda (lightweight DOM/JS tasks), Chromium/full Playwright for visual/responsive/E2E tests and fallback where needed; optional Firefox, Playwright CLI, Agent Browser, Appium/mobile if relevant. Crawl4AI for research, not a substitute for E2E tests. Hardware recommendations via LLMFit/LLMRun and local deployment candidates ODS, Ollama, llama.cpp/LM Studio; user approves heavy installation. Consider RAM/CPU/GPU/VRAM/disk, model quantisation and context overhead. BitDecoding optional GPU inference, not hosted subscription savings.

Optional design and education: OpenDesign, Unslop, Benji Taylor skills, Anime.js, GSAP (licence review), HyperFrames, Breakscale system simulation, Dyad/student app-building reference, AppFlowy visual workspace reference. Learning mode should explain architecture/code/errors and let learners participate; student/free-first, developer, professional and local/private modes are optional presets, not capability paywalls. Optional private remote management: Tailscale/Headscale/WireGuard/FRP/Cloudflare Tunnel subject to terms/cost and authentication; do not expose local terminal publicly.

## 6. Approved foundation strategy and source findings

**Integration-first, 2026-12-09 ([ADR-038](docs/decisions/ADR-038-INTEGRATION-FIRST.md)) amends the execution boundary below:** workers start through `ExecutionBackend` (`process` adapter over agent CLIs in `SandboxBackend`; opt-in `agent-manager` adapter labelled `runner-native`); Ordewell is deferred; OmniRoute is the first gateway adapter. Evidence: [INTEGRATION-MATRIX](docs/architecture/INTEGRATION-MATRIX.md).

Option C: maximum practical source/component reuse with a DevWeft-owned modular architecture; no wholesale application fork and no rewrite everything. One authoritative controller and scheduler, not several competing state machines. Ordewell is the first candidate for substantial application/task/UI reuse; Claw Orchestrator for native engine execution; Gas Town for capacity scheduling/recovery patterns; Agetor for quota, discovery and recovery patterns. These are **candidates**, not approved dependencies. Agent Orchestrator, OpenWorker, Omnigent, Paperclip are alternative/reference candidates. See [FOUNDATION-EVALUATION.md](docs/research/FOUNDATION-EVALUATION.md) for exact selected source links, observed strengths and gaps. No applications executed or complete source audits performed. The register contains 92 rows (30 owner-supplied + 62 earlier); all remain candidates. Do not repeat completed discovery.

**Execution boundary approved 2026-12-08 ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md), option B).** DevWeft owns the controller. Ordewell's runner layer is reused as a pinned library behind a DevWeft worker interface; import-graph analysis showed `StructuredRunner`, `OrdewellMcpServer`, runner accounts and limit readers do not load Ordewell's orchestrator/planner/supervisor. Gate test passed locally (547/547 upstream runner contract tests plus a DevWeft standalone `task_complete` test, [evidence](docs/research/evidence/ordewell-standalone.test.ts)). Rejected: extending Ordewell's orchestrator (planner-centric, de facto fork), driving its daemon (two schedulers), Claw `SessionManager` (loads its own orchestrator/swarm), combining both. Claw, Gas Town, Agetor remain references. Risks: Ordewell single maintainer and daily releases (pin, wrap), Node.js worker runtime constrains DW-ADR-009, real binaries/macOS/Windows not yet run.

**Provider gateway approved 2026-12-08 ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)).** Gateway is optional and replaceable behind a DevWeft contract; default none (OpenCode native providers + Ordewell runner accounts). Magpie (MIT, Go) is the first adapter, API-key/local providers only; never subscription pooling, same-provider account failover or warm-up. Free Claude Code optional sidecar (AGPL, unmodified). OmniRoute not used at runtime; catalogue reference only. Magpie gate test 15/15 (Anthropic tool-call translation both ways, streaming included); spend limits, unknown prices, subscription detection and non-Linux runtime untested. Free Claude Code licence AGPL-3.0-only; Task Master MIT + Commons Clause; GSAP custom; Dyad mixed Apache/FSL; ODS Portal separate; AppFlowy and Lightpanda AGPL. Check exact pinned sources, component boundaries and terms. No restricted upstream code copied. Core language, DB, UI framework, plugin/IPC protocol, sandbox, OS matrix, gateway, knowledge backend, browser and remote networking all pending final approval.

## 7. Read these documents in order

1. [PROJECT-STATUS.md](PROJECT-STATUS.md) — current stage and next decision.
2. [AGENTS.md](AGENTS.md) — agent work rules.
3. [README.md](README.md) and [Vision](docs/product/VISION.md) — product identity.
4. [PRD](docs/requirements/PRD.md) — DW-001 through DW-025.
5. [Decision register](docs/decisions/README.md), [approved ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) [approved ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md), [approved ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md), [approved ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md) and [approved ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md), [approved ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md), [approved ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md), [approved ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md), [approved ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md), [approved ADR-022](docs/decisions/ADR-022-WORKER-ISOLATION.md), [accepted ADR-036 OpenSpec workflow](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md); ratified [ADR-023](docs/decisions/ADR-023-OS-SUPPORT-MATRIX.md), [ADR-024](docs/decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md), [ADR-025](docs/decisions/ADR-025-KNOWLEDGE-BACKEND.md), [ADR-026](docs/decisions/ADR-026-BROWSER-MANAGER.md), [ADR-027](docs/decisions/ADR-027-REMOTE-ACCESS.md), [ADR-028](docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md).
6. [Architecture](docs/architecture/ARCHITECTURE.md) and [Execution](docs/architecture/EXECUTION.md).
7. [Technology register](docs/technology-register/REGISTER.md) — full resources and URLs, including all 30 latest entries.
8. [Evaluation methodology](docs/research/EVALUATION.md) and [Foundation source evaluation](docs/research/FOUNDATION-EVALUATION.md).
9. [Skills/security](docs/security/SKILLS-AND-SECURITY.md), [Security](SECURITY.md), [Roadmap](ROADMAP.md), [Contributing](CONTRIBUTING.md).

## 8. Exact next conversation task

### Leadership transferred to Codex (2026-12-11 ~22:46 UTC) — Cursor STANDBY

Repair complete: `lease handover --to` now writes a real holder ID. Live transfer succeeded — epoch **6**, holder `4a0d0f77` (`architect-backup`), `acked_epoch` 6. Cursor `2cdb5708` is **standby**; do not resume product work or outdated queue instructions. Leave Grok migration / AM status-detect / failover redesign to Codex. Preserve workers.

**Lease (current):**
- Epoch **6**, holder `4a0d0f77` (`architect-backup`), role backup, state `active`, `acked_epoch` 6 (ack at 2026-12-11T16:46:30Z).
- History `handover` event has non-null `to: 4a0d0f77`.
- Watchdog: mode `active`. Open findings: `non-holder-review-claim:f7f40df3:92f67aac` (OA-20); do not revive primary.

**Integration baseline:**
- Branch `docs/foundation` @ lease-handover fix (`294d899`+) + living `development-architect-lease`; archive `2026-12-11-ops-lease-handover-holder-id`.
- Active OpenSpec: `m12-01-setup-deeplink-skiplink/` (#102).

**Active workers / sessions (PRESERVE — do not kill/archive):**
| Session | Id | Tool | Path / branch | Status |
|---|---|---|---|---|
| `impl-m12-01-deeplink` | `b85cd73c` | opencode | `/home/sadi/Projects/DevWeft-worktrees/m12-01-setup-deeplink` @ `task/m12-01-setup-deeplink` | **finished**, `running=true` — IMPL done; uncommitted work in worktree |
| `impl-m10-06-protected-exec-paths` | `c5ba1b22` | opencode | `/home/sadi/Projects/DevWeft-worktrees/m10-06-protected-exec-paths` @ `task/m10-06-protected-exec-paths` | **idle**, `running=true` — preserve; claim stuck OA-20 |
| `architect-backup` | `4a0d0f77` | codex | `/home/sadi/Projects/DevWeft` | **idle**, `running=true` — standby / intended takeover |
| `architect` (primary) | `92f67aac` | claude | `/home/sadi/Projects/DevWeft` | **errored**, `running=true` — weekly quota; **do not kill/delete/revive** (OA-20) |
| `architect-backup-cursor` | `2cdb5708` | cursor | `/home/sadi/Projects/DevWeft` | **idle**, this session — handover prepared; lease not released here |
| `grok-status-probe` | `439adb6c` | grok | `/tmp/devweft-grok-probe.rTXBbP` | idle, running — disposable probe; not product work |

**Task claims:**
| Task | Id | State | Holder | Notes |
|---|---|---|---|---|
| IMPL M12-01 (#102) | `fe2fb6c6` | **done** | `impl-m12-01-deeplink` | Worker finished; all tasks.md boxes ticked |
| REVIEW M12-01 (#102) | `a385d94d` | **pending** | (unclaimed) | Next architect action after lease ack |
| IMPL M10-06 (#92) | `46c929a0` | done | `impl-m10-06-protected-exec-paths` | |
| REVIEW M10-06 (#92) | `f7f40df3` | **in_progress** | `architect` (`92f67aac`) | **OA-20** — only primary can `task release`; recovery 2/2 exhausted; ESCALATE re-acked |

**Completed reviews (this Cursor epoch, already integrated):** REVIEW M10-02…05, M11-01…04 (all done under `architect-backup-cursor`). **Pending review:** M12-01 only (eligible). M10-06 blocked until OA-20.

**Uncommitted changes (do not stash — shared stash hazard):**
1. **M12-01 worktree** (`e108e71` base): dirty, +361/−20 across 11 files — `openspec/.../tasks.md`; `packages/web/src/` `dashboard-view.tsx`, `main.tsx`, `setup-model.ts`, `setup-wizard.tsx`, `shell.tsx`, `styles.css`, `tokeneconomizer-view.ts`; tests `a11y-m11-02`, `setup-model`, `tokeneconomizer-view`. Architect expanded allow-list to include `dashboard-view.tsx` (TE callback pass-through). Worker reported: nothing committed/pushed/archived; reclassified dashboard edit as allowed-file expansion.
2. **M10-06 worktree** (`7250371`): uncommitted `packages/devweft/src/sandbox/sandbox.test.ts` (+53) — pre-review evidence note; leave until OA-20 / REVIEW M10-06.
3. **Integration tree** `docs/foundation`: clean at handover write time (this SESSION-HANDOVER edit is the checkpoint commit).

**Outstanding technical issues:**
- OA-20 / REVIEW `f7f40df3`: primary holds claim; quota reset ~Dec 13 15:00 Asia/Dhaka; when primary can run: `agent-manager task release f7f40df3`. Do not revive/replace loops.
- Watchdog may keep notifying ESCALATE for `f7f40df3` — ack only; no further recovery attempts.
- Worktree tests often need root `node_modules` symlink into the worktree.
- GitHub MCP `issue_write` previously showed interactive form for closing #101 — prefer `gh issue close` when that happens.
- Cursor activation delivery: AM `send` rest-detect misses Unified CLI placeholder (`Build anything` vs Cursor `Plan, search, build anything`); workaround already in watchdog (`DIRECT_TYPE_TOOLS` / `am_type` via systemd-run). See memory/topic Agent Manager + Watchdog Cursor delivery.

**Pending / queued owner instructions (not started this session):**
1. **Agent Manager status-detection fix** — upstream/local AM rest-detect for Unified CLI / Grok (`Build anything` placeholder) so queued `send` delivers without type workaround; owner/tooling change, not DevWeft product code unless scoped as ops OpenSpec. Evidence: AM binary regex near `cursor-agent`; docs in architect memory / failover evidence.
2. **Cursor → Grok migration** — replace or retarget `architect-backup-cursor` roster/failover path to Grok Build (PATH `cursor-agent` already symlinks to Grok `agent-host`); requires owner + ADR-040/roster/config review; probe session `439adb6c` exists. Do not rewrite lease or AM roster mid-handover.
3. Owner-gated product: OA-20, OA-21 (optional Unified CLI TE/EGM user-scope), #29 release 0.1 + OA-11/15/17 acceptance runs. Do not block Wave 12 on these.

**Exact next actions for Codex (`4a0d0f77`):**
1. Confirm `python3 scripts/ops/devweft_watchdog.py lease check` — if still epoch 5 / Cursor holder, stay standby until lease transfers; if transferred to you, `lease ack` then proceed.
2. Read this file, PROJECT-STATUS.md, OWNER-ACTIONS.md, ARCHITECT-HANDOVER.md; `git status` / worktree list / `openspec list`.
3. **Preserve** OpenCode workers `b85cd73c` and `c5ba1b22` (and do not kill primary `92f67aac`).
4. Claim REVIEW `a385d94d` only while lease holder; review M12-01 worktree diffs vs `openspec/changes/m12-01-setup-deeplink-skiplink/`; run targeted web tests + `openspec validate m12-01-setup-deeplink-skiplink --strict`; archive OpenSpec in the worktree; commit on `task/m12-01-setup-deeplink`; `git merge --no-ff` into `docs/foundation`; re-run `npm run check` / `openspec validate --all --strict`; finish REVIEW; close #102; then kill→archive worker `b85cd73c`.
5. Do **not** revive M10-06 / primary for OA-20; continue eligible Wave 12+ roadmap after M12-01.
6. Leave AM status-detection fix and Cursor→Grok migration as recorded pending instructions — escalate to owner or schedule after product review if they require global tool/settings changes.
7. Resume continuous mandate only after lease check succeeds for Codex.

**Handover author:** Cursor backup `2cdb5708`, epoch 5, productive work stopped after this docs checkpoint.


## 9. Continuity procedure

Start any new chat by opening the actual repository branch and these documents. Check latest commit and changes since this handover. Use confirmed requirements and approved ADRs as authority, not unsupported memory. At each decision checkpoint write status, evidence, owner approval, open issues and exact next action into Git; preserve history and update handover. Report any inability to read/write or verify Git. Avoid copying personal account details, customer project code, or sensitive operational logs into this public repository. 

### 2026-12-12 non-blocking scheduling and recovery checkpoint

Epoch 6 remains acknowledged. M12-01 is integrated and #102 closed. Priority recovery passed 131 watchdog tests. Continue with native Grok migration under OA-22 while preserving the existing Cursor session until the replacement is verified. The non-blocking policy is in AGENTS.md and WORKER-PROCEDURE. OpenSpec `ops-nonblocking-development` is validated. Sequence its changes to shared watchdog files after native Grok compatibility. OA-20 remains owner-tracked.

### 2026-12-18 production-pilot checkpoint

Production-pilot findings F3, F9 (unsigned tag release path), F10, F11 and F12 are implemented with evidence in `docs/research/evidence/production-readiness-2026-12-18/PILOT-FIXES.md`; F2 closed by owner decision (open L1 egress, ADR-022 reaffirmed). OpenSpec `production-pilot-readiness` is the change. Remaining work is owner-only: signing keys (OA-9), npm publication decision, RPO/RTO confirmation, acceptance scenarios (OA-11/OA-15/OA-17) and pack freeze (OA-32).

### 2026-12-19 install-profiles Web setup profile step (task 3.1)

- Implemented Web setup wizard profile step (five profiles, Essential default, skippable/resumable, approval before mutation).
- Checks: typecheck clean, lint clean, web tests 787 pass / 5 skip.
- Remaining: Playwright visual checks unrunnable in sandbox; install-profiles 7.1/7.2 validation + docs finalisation.

### 2026-12-20 architect-plan per-task weight (change: architect-plan-per-task-weight)

- OpenSpec change created and valid: `architect-plan-per-task-weight`.
- API validates `?weight=` (400 on unknown); serve seam builds for requested weight; TUI seam passes it through.
- TUI: palette token selection plus interactive `w` cycling in the overlay; Web panel has a weight selector.
- Checks: devweft typecheck clean; 5/5 architecture-route, 4/4 TUI architecture, 3/3 Web architecture-view pass.
- Remaining: archive the change after review; run `openspec validate --all --strict`.

### 2026-12-20 UX audit R&D batch (branch feat/ux-audit-rnd-ideation)

- Continued Gemini's 9-todo plan: todos 6-8 implemented (project open, onboarding/`devweft start`, TUI mouse, AI idea chat -> BRS -> OpenSpec, quality stack/readiness), todo 9 partially verified live on Windows via API.
- Checks: typecheck, web build, `openspec validate --all --strict` (76/76), targeted tests pass (see PROJECT-STATUS.md).
- Next: run interactive PTY + Chromium checks on Windows and install OpenSpec CLI to verify draft validation + sync; tick remaining tasks (project-open 1.4, guided 1.4, tui-mouse 1.4, ideation 1.6, default 1.4), then archive the six changes after review.

### 2026-12-20 live Windows E2E verification

- Interactive TUI (PTY) and Web UI flows verified live with disposable repo + mock loopback model; fixes: start wait 30 s, Windows openspec.cmd shell resolution, register modal portal out of topbar, Start from an idea opens Idea & Spec, catalogue model picker, honest sync status and commit hint, TUI empty-task quick-start hints.
- Remaining for review: commit the uncommitted UX worktree changes, review, then archive the six OpenSpec changes and run `openspec validate --all --strict`.

### 2026-12-20 task sync fix

- Validate & Sync Tasks now creates or links controller tasks for `tasks.md` items, updates linked task titles, and returns `tasks.created` / `tasks.updated`; `specSync` commits checkbox changes from task status. Focused test in `ideation.test.ts` covers all three steps.
- Freshly linked changes with matching checkboxes now report `sync.status: "linked"` (not `noop`), with a message and counts; the focused test asserts this first result.
- Live Chromium recheck confirmed the Web status line and 3 linked controller tasks; wording now omits zero updated counts and says checkboxes already matched.
