# DevWeft master programme (owner mandate, 2026-12-13)

Status: **authoritative remaining programme**. Issued by the owner on 2026-12-13 as the "Master project recovery, architecture, design, development and acceptance mandate". Every architect (Claude, Codex, native Grok) inherits it at activation. It extends [DEVELOPMENT-PLAN](DEVELOPMENT-PLAN.md) and the [ROADMAP](../../ROADMAP.md) completion matrix; it does not replace OpenSpec, ADRs or [OWNER-ACTIONS](../operations/OWNER-ACTIONS.md).

Cycle: **Reconcile → Prioritise → Delegate → Implement → Review → Integrate → Test → Correct → Retest → Archive → Reconcile.** An empty queue, a finished worker, green tests, a report, a running preview or another architect's quota is never a reason to stop. Valid stops: all authorised work verified, or every remaining item has a documented external blocker (see AGENTS.md § Continuous development).

Status words are not interchangeable: **implemented → integrated → tested → independently verified → accepted (owner) → released (owner)**.

## 1. Requirements (mandate ids)

| Id | Requirement | Mandate § |
|---|---|---|
| MM-01 | One version-controlled common architect instruction system, AGENTS.md as entry point; provider files reference it, never contradict it | 3 |
| MM-02 | Activation protocol verified on Claude, Codex and native Grok: lease+epoch → common instructions → handover → plan/register → pending work → workers → actionable/blocked → acknowledge instruction revision → resume. Survives handover, compaction, restart, suspend, quota, instruction change | 3.1 |
| MM-03 | Watchdog availability: priority Claude > Codex > Grok (Cursor retired); real quota detection, reset parsing, persisted deadline, no probes before a known reset, bounded probes for unknown deadlines, verified handback at a safe checkpoint; zero-token routine monitoring | 4.1–4.2 |
| MM-04 | Resolve every defect in mandate §4.3 with regression tests; deploy (restart watchdog only), verify running source checksum vs integrated source, observe real recovery | 4.3–4.5 |
| MM-05 | Continuous development enforced; blocked work blocks only dependants; unchanged blockers not re-notified | 5 |
| MM-06 | Product-level equivalents in DevWeft itself (work-conserving scheduler, blocker isolation, durable progress, ownership, auto-continuation, safe recovery, bounded retries, quota-aware execution, safe leadership, verified completion, worker lifecycle reconciliation) as acceptance requirements with our real failures as regression scenarios | 6 |
| MM-07 | Worker lifecycle: report → review → integrate → verify → finish → evidence → kill → archive → worktree/branch reconcile → next task; automatic, not memory-dependent (dev infra and product) | 7, 7.2 |
| MM-08 | M10-06 (#92/#97, worker `c5ba1b22`, REVIEW `f7f40df3`, OA-20) reviewed, platform-limited claims only, integrated or explicitly blocked | 7.1 |
| MM-09 | Exactly three permanent branches: `main`, `docs/foundation`, `website`; inventory, safe deletion of integrated temp branches, branch lifecycle policy, website sync process | 8 |
| MM-10 | Independent architecture, product-experience and requirements audit with per-capability classification | 9 |
| MM-11 | This consolidated plan and a master task register with lifecycle `Backlog → Ready → In Progress → Review → Integrated → Verified → Done` (+ explicit Blocked) | 10–11 |
| MM-12 | Supplied brand ([DESIGN.md](../../DESIGN.md), [brand-guide.html](../../brand-guide.html), `DevWeft Logo.png`) reconciled into one design system with shared tokens for website, Web UI and TUI; derivative logo assets (honest SVG adaptation) | 12 |
| MM-13 | UX research with sources, personas and journeys | 13 |
| MM-14 | Web UI Control Center redesign (IA, dashboard, task/workflow views, agents, chat only if backed by real contracts, real-data charts, WCAG 2.2 AA, performance) | 14 |
| MM-15 | TUI Mission Control (layouts by size, verified states, archive separation, palette, colour/no-colour, real PTY tests) | 15 |
| MM-16 | Marketing website redesign on the brand, real product captures, meaningful motion, reduced motion, static-host ready, local preview `devweft-website-preview` on loopback | 16 |
| MM-17 | Real user-local install on the owner's Ubuntu laptop (not /tmp, not source), TUI terminal + Web UI + website open for the owner, install record with commands/URLs/upgrade/rollback | 17 |
| MM-18 | Human-style E2E (installed product, Playwright, PTY, real free-provider runs, operational fault scenarios, cross-interface consistency); defects tracked and retested | 18 |
| MM-19 | Baseline security review; BLA assessment and decision | 19 |
| MM-20 | Documentation, release runbooks and owner-only decision list current; deliverable index | 22–27 |

## 2. Workstreams

| WS | Scope | Requirements | Depends on | Worker role |
|---|---|---|---|---|
| A | Audit and architecture review | MM-10 | — | OpenCode auditors; Claude reviews |
| B | Dev-infra reliability (watchdog, activation, continuity) | MM-01–05, MM-07 dev | — | Claude (small ops fixes) + OpenCode |
| C | Product orchestration reliability | MM-06, MM-07 product | A | OpenCode IMPL |
| D | Worker and Git reconciliation | MM-08, MM-09 | — | Claude + OpenCode inventory |
| E | Planning and register | MM-11 | — | Claude |
| F | UX research | MM-13 | — | OpenCode research |
| G | Shared brand/design system | MM-12 | F (light) | OpenCode IMPL |
| H | Web UI | MM-14 | G | OpenCode IMPL |
| I | TUI/CLI | MM-15 | G | OpenCode IMPL |
| J | Website | MM-16 | G | OpenCode IMPL |
| K | Packaging and local install | MM-17 | C, H, I (rebuild per integration) | OpenCode + Claude |
| L | E2E QA | MM-18 | K | OpenCode QA |
| M | Security and BLA | MM-19 | L baseline | OpenCode; Claude review |
| N | Docs and release readiness | MM-20 | all | OpenCode docs |
| P | Learning and design expansion (owner brief 2026-12-14) | DW-025, DW-026 | H, I accepted (build); specs now | OpenCode IMPL; Claude specs and review |
| Q | Modular packs and community ecosystem (owner brief 2026-12-14, [ecosystem brief](../requirements/MODULAR-LEARNING-COMMUNITY-ECOSYSTEM.md)) | DW-025, DW-026 | H, I accepted (build); OA-29..OA-36 for registry, signing, hosting, licences; specs now | OpenCode IMPL; Claude specs and review |

## 3. Completion gates (mandate §26)

Verdicts are updated only with evidence links. `open` = not yet evidenced.

| Gate | Scope | Verdict | Evidence |
|---|---|---|---|
| A | Dev operational reliability | met on Linux for the Claude-led cycle; partial overall — R-B05 (Codex/Grok cannot commit without the owner's keyboard) waits on OA-23 | R-B01–R-B04 rows; watchdog sha matches tree; R-B04 digest matched by Claude and Grok |
| B | Repository integrity (3 branches, workers archived) | met locally (`docs/foundation`, `website` + the one active task branch); remote has one extra superseded branch pending OA-26; only the architects and the active worker are unarchived | `docs/research/evidence/branch-cleanup-2026-12-13/README.md` (second pass) |
| C | Core product functionality | met on Linux — four real OpenCode agents ran concurrently on the free route (3 parallel, 1 queued), each implemented its own task contract, and all four merged cleanly (23/23 tests). The run found R-C02 (agents never received their task); the earlier single-agent passes were lucky guesses and are corrected in the evidence. Also fixed: R-C01, R-M06, R-L03, R-L04. macOS/Windows: OA-25 (parked) | `real-opencode-e2e-2026-12-13/README.md` |
| D | Brand and UX | met except the vector emblem / light wordmark (OA-24): brand tokens projected to web, website, TUI with parity tests; Control Center, Mission Control and website redesigned | R-G01, R-H01, R-I01, R-J01 rows; R-J02 screenshot refresh in progress |
| E | Local installed product | met on Linux: user-local SEA rebuilt from integrated code, checksum beside it, prefix modes tightened, rollback kept | `user-local-install-2026-12-13/INSTALL-RECORD.md` §8 |
| F | End-to-end acceptance | met for the automated human-style run on Linux (all PASS); owner-run acceptance (#29 + OA-11/15/17) outstanding | `installed-e2e-rerun-2026-12-13/REPORT.md` |
| G | Security | met on Linux: baseline review done; F-01–F-04 fixed; #113/#114/#115 closed; BLA rejected; macOS/Windows evidence is OA-25 | `baseline-security-review-2026-12-13/REPORT.md`; R-M02–R-M05 |
| H | Docs and release readiness | met for repository docs on Linux (README, First 10 Minutes, manual test guide re-verified against the build); release tagging, website publication and owner acceptance runs are owner-only | `docs-accuracy-2026-12-13/REPORT.md` |

## 4. Master task register

Lifecycle: `Backlog → Ready → In Progress → Review → Integrated → Verified → Done`; `Blocked` carries blocker, owner action and next step. Agent Manager is the execution queue; this table is the durable record and is reconciled at every handover.

| Id | Title | WS | Pri | Depends | State | Next action |
|---|---|---|---|---|---|---|
| R-E01 | Persist mandate as this programme + register | E | P0 | — | Integrated | keep current at each handover |
| R-B01 | Watchdog: probe-ack recovery required the stale quota banner on screen, and the holder was never verified → handback deadlock and bounce (live 2026-12-13 15:03–16:10) | B | P0 | — | Verified | merged `f23cd87` (sig-None + holder epoch-ack); live: Claude verified 16:12 and kept epoch 14 without bounce; archived |
| R-B02 | Watchdog: a recovered primary that is `working` was never probed | B | P1 | R-B01 | Integrated | queued probe at rest + sustained-working backstop; 219 OK; archived; watchdog restarted 17:20, running sha `d97f6a9f…` matches tree; live queued-probe delivery still to be observed |
| R-B03 | Agent Manager held messages (e.g. Codex transcript view) were invisible to the watchdog | B | P2 | — | Integrated | `ops-watchdog-held-message-surface` merged + archived; 212 tests; watchdog restarted, running sha `989fce30…` |
| R-B04 | Activation protocol: instruction revision acknowledgement for Claude/Codex/Grok (MM-02) | B | P0 | R-B01 | Integrated | `instructions digest` + `lease ack --instructions`; register §4 excluded from digest (architect amendment); 226 OK; watchdog restarted (sha `97a89fa2…`); Claude acked `f385d565…` → matched; Grok verified read-only (exit 3 naming the holder; digest identical to Claude's). Codex verification deferred: its pane sits in transcript view, which interrupts queued messages, and its weekly limit is below 25%; the protocol makes Codex ack on its next activation |
| R-D01 | REVIEW M10-06 `f7f40df3` | D | P0 | — | Integrated | F1/F2 fixed (`968bbd0`), merged `1654d92`, archived; check 1940 pass / 0 fail; Linux-verified only; PR #97 open for macOS/Windows CI (OA-25) |
| R-D02 | REVIEW M17 website premium vibe `5dced3dc` | J | P1 | — | Done | superseded by owner brand (Geist, new palette); preserved unmerged as `f240e20` on `task/m17-website-premium-vibe` for R-G01 reuse; worker archived |
| R-D03 | Skill CLI consent decision result `5f013392` | C | P1 | — | Integrated | merged + archived `skill-cli-decision-result`; skill tests 23/23, web 360/0, typecheck, boundaries |
| R-D04 | Rejection notice typo `b03d4d16` | H | P2 | — | Integrated | merged `3004ec4` |
| R-D05 | Reconcile finished/idle OpenCode sessions | D | P0 | — | Done | 7 workers kill→archive (work verified integrated or preserved); 7 empty groups deleted; kept `c5ba1b22` (M10-06 correction) |
| R-D06 | Branch/worktree cleanup to 3 permanent branches | D | P1 | — | Verified | `main`, `docs/foundation`, `website` (created from foundation 1c559a8); ~190 merged branches/worktrees removed; evidence `branch-cleanup-2026-12-13/` |
| R-A01 | Independent architecture/product/requirements audit | A | P1 | — | Done | evidence committed (3cae5a1); its §6 recommendations are all register rows now Integrated |
| R-F01 | UX research + personas/journeys | F | P1 | — | Done | evidence committed (eff202c); fed R-G01/R-H01/R-I01/R-J01 |
| R-G01 | Brand design system: one token source for web, website, TUI | G | P0 | — | Integrated | merged `e9d3c39` (brand.tokens.json + parity tests; web 366/0, website 77/0, TUI 76/0); change stays open for logo derivatives 5.1/5.2 (owner-approved emblem) |
| R-K01 | Real user-local install (~/.local) + review instances | K | P0 | — | Verified | SEA at `~/.local/opt/devweft-review/bin/devweft`, on PATH via `~/.local/bin/devweft`; owner instance on default data dir (backup `~/.local/share/devweft.bak-2026-12-13`); controller `127.0.0.1:46559`; rebuild after next integrations |
| R-L01 | Human-style E2E on installed product | L | P1 | R-K01 | Verified | evidence `installed-e2e-2026-12-13/REPORT.md` accepted (epoch 13); D1/D2/D4 fixed in binary; D3 papercut noted; commit when keyboard allows |
| R-M01 | Baseline security review | M | P1 | — | Done | evidence committed (3cae5a1); F-01 → M10-06 (R-D01), F-02/F-04 fixed on the prefix (INSTALL-RECORD §8.1), F-03 → R-M05; macOS/Windows evidence is OA-25 |
| R-M02 | Sandbox F3: OpenCode snapshot git config in writable data dir → host code execution | M | P0 | R-D01 | Integrated | #113 closed; private per-attempt XDG_DATA_HOME (verified vs OpenCode 2.4.4); archived `sandbox-private-agent-data` (`8e21457`); check 2084 pass / 0 fail; Linux-only (OA-25) |
| R-M03 | Sandbox F4: host git on agent worktrees runs agent-controlled fsmonitor/hooks | M | P0 | — | Integrated | #114 closed; merged + archived `host-git-hardening` (`c1dd90c`); check 2057 pass / 0 fail; 7 regression tests incl. unhardened control |
| R-B05 | Agent CLIs that gate commit/merge on the keyboard (Grok, Codex) cannot integrate as lease holders; owner had to commit by hand 3 times on 2026-12-13 | B | P0 | — | Integrated | OA-23 approved; AGENTS.md standing authority; `devweft-lease-git` helper (lease + matched instructions required; refuses main, force, extra refspecs, amend/squash, foreign dirs; 10 unit tests, in CI) installed in `~/.local/bin`; one Codex rule for its absolute path (`codex execpolicy check`: helper allow, raw git push prompts); plain prefix rules rejected (they allowed `--force` and `main`); a live Codex commit is unverified (Codex quota) |
| R-B06 | "L1 sandbox dies with its parent" failed when run alone | C | P1 | — | Integrated | root cause: launcher import built from process.cwd(); test-only fix, product already passes --die-with-parent; 5/5 isolated runs pass |
| R-H01 | Web UI Control Center redesign (MM-14) | H | P0 | R-G01 | Integrated | grouped IA, honest Overview (real counts; architect fix: missing state beside counts = 0), flat surfaces, 2x2 phone tiles; web 378/0, check 2109/0; archived; gaps: series/lease/chat contracts, agent-bound states not producible via CLI |
| R-H03 | Overview layout to the brand guide; dark by default | H | P0 | R-H01 | Integrated | owner review 2026-12-13: UI looked unchanged (OS light preference won; single-column Overview). Dark default, eyebrow/title, real-count Plan→Implement→Review→Verified flow, right inspector; web 380/0, check 2130/0; archived `webui-overview-guide-layout`; architect/lease panel waits for a dashboard API field |
| R-H04 | Overview Current architect panel | H | P0 | R-H03 | Integrated | GET /v1/dashboard `architects` from stored leadership leases (holder, epoch, expiry, live); inspector panel re-derives expiry; sub-agent worker, architect-reviewed; web 384/0, check 2132/0 |
| R-H05 | Tasks table to the brand guide | H | P0 | R-H03 | Integrated | ID/Title/State/Owner/Attempt/Updated, one-line rows; task list adds lease `owner`; search matches owner (architect fix); sub-agent worker |
| R-H06 | Projects and Agents pages (guide navigation) | H | P0 | R-H05 | Integrated | 15 sections; Projects (path, branch, task totals, Switch), Agents (architect lease, running workers from /v1/supervision, incidents); sub-agent; architect fixes: epoch-ms types + test |
| R-H07 | Review fixes from real-data screenshots | H | P0 | R-H06, R-I02 | Integrated | Projects Registered dropped numeric createdAt (pre-existing parser bug); clean exits filtered from incidents; TUI log paths relative to checkout; check 2141/0 |
| R-H08 | Overview workstream table (guide) | H | P0 | R-H07 | Integrated | 8 most recent tasks of the selected project, View all; state board and thread overlay removed; panel names its project, eyebrow says tiles span all projects; web 388/0 |
| R-H09 | TUI log paths relative for every task | I | P0 | R-I03 | Integrated | real data showed absolute paths (checkout root read; only first task probed); layout fallback <root>/<project>/<task> |
| R-H10 | Review workspace: task contract and real diff | H | P0 | R-H09 | Integrated | task-get carries the contract; diff from the task branch via a hardened git seam (path-escape, branch checks, argv, timeout, 512 KiB cap). Architect review found the seam skipped the hardened diff mode (planted textconv/external driver ran; over-buffer diff lost) — fixed with real-git tests |
| R-H11 | Worker state history timeline (guide §05) | H | P1 | R-H10 | Integrated | GET /v1/history + Agents-page SVG timeline; gaps shown as Unknown. Architect fixes: newest kept under the limit, stuck Loading on same-window click, full-width chart, label contrast |
| R-K12 | Installed-build acceptance (Playwright + PTY) | K | P0 | R-K11 | Integrated | W1–W8, T1–T3 pass; 6 low findings → R-H12, R-I04 |
| R-H12 | Web acceptance polish (eyebrows, palette reach, task sheet) | H | P1 | R-K12 | Integrated | architect fix: hyphenated states still repeated in the timeline |
| R-I04 | TUI/CLI acceptance polish (per-task next action, failed count, draft label) | I | P1 | R-K12 | Integrated | draft/ready mismatch was scheduler timing only; architect fixes: checkpointed ≠ running, draft wording |
| R-H13 | Task-scoped conversation with owner steering notes (guide §05) | H | P1 | R-H12 | Integrated | pull delivery via the worker MCP socket (task.notes), checkpoint pendingNotes, notes in the next attempt prompt; security tests (scope, origin, size, cross-task, redaction). Architect fixes: prompt wiring, delivery marked only after start and only for notes in the prompt, log scrolls to newest |
| R-I05 | TUI task conversation and steering (n key) | I | P1 | R-H13 | Integrated | architect PTY check against the test home |
| R-K15 | Real OpenCode steering E2E | K | P0 | R-H13 | Integrated | pre-launch note PASS; mid-run note not delivered (worker never polled) → R-H14 |
| R-H14 | Owner notes guaranteed before completion | H | P0 | R-K15 | Integrated | task_complete defers on undelivered notes; prompt tells worker to poll; retries carry all notes. Architect fix: only the live lease holder takes notes |
| R-K16 | Real mid-run steering rerun | K | P0 | R-H14 | Integrated | PASS: worker polled task.notes, README line in diff. Deferral path unit-tested only |
| R-H15 | Steer only while a worker can still run | H | P1 | R-K16 | Integrated | awaiting-review notes were accepted but undeliverable; allow-list in API, web, TUI |
| R-H16 | Shell and navigation to the guide mock (owner rejection) | H | P0 | — | Integrated | 8 areas + tabs, quiet top bar, guide density; architect fixes: muted in-app eyebrow, 24px title, tabs above eyebrow |
| R-H17 | Overview to the guide mock | H | P0 | — | Integrated | 3 tiles, dependency flow, plain table, continuous rail with real data; architect: rail re-tuned for the new top bar, merge conflict resolved |
| R-H18 | Approvals, Tasks, Providers, Keys, Logs in the guide language | H | P0 | R-H16 | Integrated | Approvals/Providers/Keys tables, legend removed, logs follow-scroll bug fixed |
| R-H19 | Agents, Roles, Projects, Knowledge, Settings in the guide language; consistent eyebrows/tabs | H | P0 | R-H16 | Integrated | AREA / TAB eyebrows, roles table + inline editor, setup tables, ~/ paths; architect fixed gp-/gb- class collision after merge |
| R-H20 | Web UI brand polish: logo icon + wordmark, glass back (owner 2026-12-14), DESIGN §03 status colours, spacing, motion | H | P0 | — | Integrated (6936337, d649e80) | IMPL aa61b7c2 / REVIEW 3cd46561 closed; owner install rebuilt |
| R-N01 | Task lifecycle controls: cancel, hold, pause, retry, request changes, edit, delete (controller + API + Web) | H | P0 | — | Integrated | IMPL f7d3b67e / REVIEW a1570e64; new terminal status `cancelled` |
| R-I06 | TUI Mission Control to the terminal design guide (tree, views 1–8, inspector, wordmark) | I | P0 | — | Integrated | IMPL 5707ae25 / REVIEW 8e17d6f3 |
| R-N06 | Functional audit of every Web UI control (report only) | H | P0 | — | Integrated (c58f5c6) | defects feed R-N07 |
| R-N02 | Web accounts + architect leadership (unused /v1/accounts, /v1/quota, leadership APIs) | H | P1 | R-H20 | Integrated | IMPL d779820e / REVIEW 77fbf167 |
| R-N03 | Web project detail: Git remote/GitHub, push, onboarding, remove (unused APIs) | H | P1 | R-H20 | Integrated | IMPL 3afd77be / REVIEW 2a7d4812 |
| R-N04 | Web knowledge search, skill registry lifecycle, model catalogue/overlay (unused APIs) | H | P1 | R-H20 | Integrated | IMPL cb7cb84c / REVIEW 9cf3d62b |
| R-N05 | Web Settings › Security (remote pairing), Device, local model recommendations (unused APIs) | H | P1 | R-H20 | Integrated | IMPL be123e55 / REVIEW 8f79d299 |
| R-N07 | Fix R-N06 audit defects: target sizes, focus return, tablist, 390 clipping, bottom bar, stale fetches | H | P0 | R-H20 | Integrated | IMPL 48d49907 / REVIEW d5ac8b54 |
| R-B08 | Watchdog auto-dispatch: resource-gated OpenCode launch, continuation, idle release (owner 2026-12-14) | A | P0 | — | Integrated and deployed (475ad71; watchdog restarted) | IMPL 9c326d1a / REVIEW f4b0c42b closed; dispatch list seeded with R-N05, R-N08..R-N10, R-K20 and the running R-N01/R-N03/R-N04/R-N07 |
| R-N08 | TUI lifecycle keys (cancel, hold, pause, retry, request changes) | I | P1 | R-N01, R-I06 | Integrated | IMPL 75fd715f / REVIEW 4d96c3ed |
| R-N09 | TUI functional audit, report only | I | P1 | R-I06 | Integrated | IMPL 75c59053 / REVIEW 6462c441 |
| R-N10 | Web UI re-audit after wave 2 + API coverage, report only | H | P1 | R-N01..R-N05, R-N07 | Integrated (`ad945cd`) | IMPL ff0ce1b4; 17 of 20 earlier defects fixed, RD-01..RD-07 → R-N12 |
| R-K20 | Clean Ubuntu install + E2E with new Web UI and TUI (evidence) | K | P0 | R-N09, R-N10, R-N11, R-N12 | Integrated (`fd20b87`); findings F1–F8 → R-N13..R-N15 | IMPL 809b1be7 / REVIEW b8a20310 |
| R-N13 | R-K20 runtime fixes: MCP binary and npm inside L1, overlay file precedence, leadership lease churn (`rk20-runtime-fixes`) | K | P0 | R-K20 | Integrated | IMPL f2599d47 / REVIEW b774c8c4 |
| R-N14 | R-K20 UI fixes: leadership table overlap, empty knowledge search, Save as draft (`rk20-ui-fixes`) | H | P1 | R-K20 | Integrated | IMPL b8bc20a5 / REVIEW b84bda35 |
| R-N15 | Integrate merges reviewed work into ai/integration (`integrate-merges-ai-integration`, F3) | C | P0 | R-K20 | Integrated | IMPL a358a5fc / REVIEW 54dafd8c |
| R-N16 | Render Mermaid diagrams in the Web UI: strict mode, sanitised SVG, lazy load (`mermaid-rendering`) | H | P1 | OA-19 (done) | Integrated (2 opus security rounds; spec archived) | IMPL d78ef683 / REVIEW aca8746d |
| R-N17 | Watchdog verifies a spawned worker's model and fails closed; no duplicate live sessions per task (`watchdog-model-verify`) | K | P0 | none | Integrated | IMPL 4934b534 / REVIEW fc0653af; incident 2026-12-14 21:10 (session on local Ollama, killed) |
| R-N18 | TUI header separator between counters and project (cosmetic) | H | P3 | none | Integrated | IMPL 92fe00ec / REVIEW 7f5c9a2b |
| R-N19 | Verify OA-33 learning-tool licences; register groups A–D | Q | P2 | OA-33 (decided) | Integrated (no exceptions needed) | IMPL 8f0f18f0 / REVIEW 60c16ce8 |
| R-N20 | Fix: Web UI shows integration merge SHA (R-K21 F3) | N | P1 | R-K21 | Integrated | IMPL f57d9f5c |
| R-N21 | Watchdog: Gemini 4th backup; Codex/Grok quota-exempt; cycle back to Claude | N | P1 | OA-37 for live Gemini | Integrated (live roster entry after OA-37/OA-38) | IMPL fb18d26b |
| R-K21 | Short installed E2E re-run of the R-K20 findings, then owner acceptance checklist | K | P0 | R-N13, R-N14, R-N15 | Integrated (all pass except F3 Web-UI merge SHA → R-N20) | owner accepts after this (decision 2026-12-14) |
| R-J05 | Website v2 story-first spec (`website-v2-story`), implementation gated on Web UI + TUI acceptance | J | P0 | R-H20..R-I06 accepted | Integrated through R-J05a/d/e/f (`21a131f`/`64bbb13`/`240df06`/`13a5e95`); modules built unmounted — R-J06 mounting in flight | owner decisions 2026-12-14: unnamed maintainer story, tool names in text, real UI/TUI recordings + labelled animations |
| R-N11 | Fix TUI functional-audit defects (`tui-audit-fixes`, D-1..D-14) | I | P0 | R-N09 | Integrated (`95aeefa`) | IMPL 69b40a8d; D-1..D-14 fixed, checks 2259 pass |
| R-N12 | Fix Web UI re-audit findings (`webui-reaudit-fixes`, RD-01..RD-07, WD-01, WD-17/18, WD-19) | H | P1 | R-N10 | Integrated (R-N12 merge) | IMPL b342cbb7 / REVIEW 999ee1fc |
| R-P01 | Design companions: OpenDesign (default), Excalidraw, Penpot, Open CoDesign, Pencil.dev (may be paid), Mermaid built in; OpenPencil/Pencil Project/Doop candidates (`design-companions`) | P | P1 | Web UI + TUI accepted; OA-28 for the OpenDesign PoC | Integrated through R-P01c (`7b719f7`): catalogue, read-only probes, owner-run guidance; R-P01d loopback wiring queued (`a73c8edf`) | [plan](LEARNING-EXPANSION-PLAN.md); R-P01c REVIEW 939ce325; slice 3.x/4.x tasks remain open |
| R-P02 | Mission core: packs, chapter evidence, local completion, research, mentor, presets, offline; flagship `apartment-maintenance-001` (`learning-paths`) | P | P1 | Web UI + TUI accepted; OA-27 | Spec merged (revised to owner brief) | [plan](LEARNING-EXPANSION-PLAN.md) |
| R-P03 | Project research artefacts: imports with source/date/verification (`project-research-artifacts`) | P | P1 | R-P02 | Spec merged | brief LX-04, DX-05; IMPL 226f9ebf |
| R-P04 | Free resource catalogue and cost preflight (`free-resource-catalogue`) | P | P1 | spec: none; build: UI accepted | Build integrated through R-P04b (`34a8f7d`): seeds, fail-closed preflight, opt-in refresh; R-P04c read-only views queued (`c0e361cf`) | brief §7 FR-01..FR-06; R-P04b REVIEW d6923697; 4.2 live E2E still open |
| R-P05 | Flagship vertical slice: reference solution, AM-01..AM-10, restore test (`apartment-maintenance-mission`) | P | P1 | R-P02 | Spec merged | brief §4.5; IMPL 3a020065 |
| R-P06 | Assessment rubric and redacted portfolio export (`learning-assessment-portfolio`) | P | P2 | R-P02, R-P05 | Spec merged | brief LX-14, §8.3; IMPL 5e92c6e0 |
| R-P07 | Website Learn/Missions chapter and browser-only apartment demo (amend `website-v2-story`) | P | P1 | R-J05 gate | Spec amended (M9 in `website-v2-story`) | brief §10 WEB-01..WEB-08 |
| R-P08 | README redesign on `docs/foundation` (docs only) | P | P1 | R-N10, R-N11 reviews | Integrated | brief §11; IMPL c98eec25 |
| R-P09 | Bring-your-own-problem, simulations, then tracks: MCP + AI, hosting + networking, testing + CI, security | P | P2 | R-P05 pilot | Later | brief §5, LX-12/13/16/18 |
| R-Q01 | Pack manifest (`pack.json`), compatibility and lock record (`pack-manifest-and-compatibility`) | Q | P1 | none (spec); OA-32 to freeze | Spec merged | brief §3; IMPL 776a06aa |
| R-Q02 | Pack storage lifecycle: install/remove/clean, reference-aware cleanup, local import, storage view (`pack-storage-lifecycle`) | Q | P1 | R-Q01 | Spec merged | brief §4; IMPL 4e49d89a |
| R-Q03 | Pack trust boundaries: trust tiers, safe archive extraction, permission prompts, negative tests (`pack-trust-boundaries`) | Q | P0 | R-Q01 | Spec merged | brief §6; IMPL 8853905d |
| R-Q04 | Learning primitives, instance lifecycle and assistance levels; amends `learning-paths` (`learning-primitives-and-progress`) | Q | P1 | R-P02 spec | Spec merged | brief §7; IMPL 4592bf80 |
| R-Q05 | Install profiles (Essential/Student/Professional/Educator/Custom) and Essential footprint baseline (`install-profiles`) | Q | P2 | R-Q02; OA-30, OA-34 | Spec merged (build waits on OA-30, OA-34) | brief §2, §4.3; IMPL ef11aa3a |
| R-Q06 | Registry discovery, signed updates, offline `.dwpack` bundles, private registries | Q | P2 | R-Q03; OA-29, OA-31, OA-35 | Blocked on owner | brief §5 |
| R-Q07 | Authoring kit, Community Studio, publishing governance | Q | P2 | R-Q06; OA-36 | Blocked on owner | brief §9 |
| R-Q08 | Further learning areas (EDU-01..26: playgrounds, debug labs, virtual workplace, team, educator, retention, career, localisation) | Q | P3 | R-Q04, R-P05 pilot; OA-33 | Later | brief §8 |
| R-Q08a | Spec: challenges/labs/missions scales, PRIMM comprehension, CS fundamentals, productivity (`learning-scales-and-comprehension`) | Q | P2 | R-Q04 | Spec merged | EDU-02/06/12/13; IMPL 0154208b |
| R-Q08b | Spec: Debug Lab, Architecture Lab, Failure Academy in disposable sandboxes (`learning-debug-and-failure-labs`) | Q | P2 | R-Q03, R-Q04 | Spec merged | EDU-05/07/08; IMPL 63c138a0 |
| R-Q08c | Spec: personal knowledge base, spaced practice, multilingual/accessible, milestones (`learning-retention-and-knowledge`) | Q | P2 | R-Q04 | Spec merged | EDU-18/19/22/23; IMPL 4a7d8328 |
| R-Q08d | Spec: playgrounds with Pyodide/Blockly/JupyterLite as optional packs (`learning-playgrounds`) | Q | P2 | R-Q04, R-N19 | Spec merged | EDU-03/06; OA-33 group A; IMPL c2ee1073 (replaced 156c6af1: worker switched to a non-approved model, stopped) |
| R-Q08e | Spec: learning-ai-engineering | Q | P3 | R-Q04 | Spec merged | IMPL ac5b926b |
| R-Q08f | Spec: learning-collaboration-and-educator | Q | P3 | R-Q04 | Spec merged | IMPL 67a483c1 |
| R-Q08g | Spec: learning-career-and-specialist | Q | P3 | R-Q04 | Spec merged | IMPL 25aba46e |
| R-Q09 | Community hub website section and README ecosystem update | Q | P2 | R-Q06; website publication (owner) | Later | brief §10 |
| R-H02 | Docs accuracy pass for Gate H (README, FIRST-10-MINUTES, MANUAL-TEST-GUIDE match the redesigned build; commands re-run) | H | P1 | R-J02 | Integrated | 18 statements corrected; 61 shown commands re-run on a scratch home, 5 not run (quota); links resolve; Linux-verified-only claims; evidence `docs-accuracy-2026-12-13/REPORT.md` |
| R-I01 | TUI Mission Control (MM-15) | I | P0 | R-G01 | Integrated | merged + archived `tui-mission-control`; TUI 86/0, check 2091 pass / 0 fail; PTY 140x40/100x30/70x24; follow-ups: lease/branch header seam (no controller field), running/review/archived states not producible via CLI for PTY |
| R-I02 | TUI readable live log and one-line rows | I | P0 | R-I01 | Integrated | formatAgentLogLine over real OpenCode 2.4.4 event shapes (test added by architect); one-line task rows; guide 3-pane layout/epoch header/next action = R-I03 |
| R-I03 | TUI reads the live dashboard; guide header epoch, next action, providers | I | P0 | R-I02 | Integrated | TUI had never called GET /v1/dashboard (fixtures only); 404 keeps fixtures; known gap: a failed all-projects list still stamps last update (old fallback path) |
| R-J01 | Website redesign on the brand (MM-16) | J | P1 | R-G01 | Integrated | slices 1–3 merged (copy, rhythm, motion, honest Platforms, one Audiences panel, footer); website 77/0, build ok; change archived; product screenshots on How it works predate R-H01 — refresh after R-L02 |
| R-J03 | Website hero, flow panel and nav to the guide | J | P1 | R-J01 | Integrated | centred heavy hero, accent line, eyebrow, glow, Goal>Plan>Execute>Verify, two-tone wordmark; architect visual fixes (one-line headline, sans buttons, phone flow column); website 78/0 |
| R-J04 | Product screenshots from the guide UI and real agent runs | J | P1 | R-J03, R-H10 | Integrated | Overview, Tasks, palette recaptured; captions honest; evidence product-screens-refresh-2026-12-14 |
| R-J02 | Refresh website product screenshots from the Control Center build; 390 Overview gutter | J | P1 | R-H01, R-L02 | Integrated | six product PNGs recaptured from the Control Center build on seeded data, captions true, Settings cropped above the home path; phone gutter --space-3 + safe area; web 379/0, website 77/0, check 2122/0; archived |; first launch f4619898 came up on local Ollama Qwen3 4B despite the model argument — stopped before any edit or claim, archived; always verify the footer model line after spawning |
| R-K02 | Rebuild SEA from integrated revision, reinstall to ~/.local/opt/devweft-review, restart owner instances | K | P0 | R-H01, R-I01, R-J01, R-M02, R-M03 | Integrated | SEA `8057345c…` from 807f3f0 installed atomically (old kept as `devweft.f9afcdf`); serve :35169 + TUI restarted on it; INSTALL-RECORD §8 |
| R-K03 | Second reinstall with R-M05, R-J02, R-H02 | K | P1 | R-H02 | Integrated | SEA `f76683a5…` from 908568d; checksum OK; serve restarted on 127.0.0.1:42825; INSTALL-RECORD §9 |
| R-L02 | Human-style E2E on reinstalled product (Playwright installed Web UI + website, PTY TUI) | L | P0 | R-K02 | Integrated | all PASS on SEA `8057345c…` (Web UI 22 rows + Control Center a–g, website 8×2, TUI PTY 140/100/70, security); TUI cursor regression fixed; row 22 model run SKIP (quota); traces withheld (tokens); evidence `installed-e2e-rerun-2026-12-13/` (127fc25) |
| R-M04 | Leak guard fails open when git fails (#115) | M | P1 | R-M03 | Integrated | scanned/unavailable result; completion refuses on unavailable; base commit recorded at checkout (existing column), merge-base fallback for legacy rows; check 2121/0; archived |
| R-M05 | Log files created owner-only 0600 (R-M01 F-03) | M | P1 | R-M01 | Integrated | logger creates controller and worker logs `0600`; test fails before the fix under umask 0002; check 2122/0; archived `log-files-owner-only` |
| R-C01 | Task leases never renewed: live attempt re-leased after 60 s | C | P0 | — | Integrated | dispatcher renews live, unstalled attempts' leases; the real 1 s tick loop now runs `supervise()`; tests failed before the fix; archived `live-attempt-lease-renewal`; commits `c9344b3`, `914cb31`; real run: one attempt, no lease-expiry |
| R-M06 | OpenCode ran outside the sandbox (background service) | M | P0 | — | Integrated | `--standalone` always passed; `service.json` masked read-only at L1/L2, fail-closed; real-bubblewrap test failed `SERVICE-LEAKED` before the fix; check 2124/0; archived `opencode-sandbox-standalone`; commit `b44cd92` |
| R-L03 | Project tools under home (nvm node) invisible inside L1; agent used an unrelated bundled node | L | P1 | — | Integrated | user-only `sandboxToolchainPaths` bound read-only at L1/L2, fail-closed validation; doctor suggestions; real-bubblewrap + doctor tests; check 2127/0; archived `sandbox-toolchain-paths`; real re-run `sub-1`: `npm test` 3/3 with the nvm node |
| R-L04 | Worker has no git identity inside the sandbox (home hides ~/.gitconfig); agent improvised `-c user.name` | L | P2 | R-L03 | Integrated | task attempts get GIT_AUTHOR_*/GIT_COMMITTER_* = DevWeft Worker <worker@devweft.invalid>, account env may override; test failed before the fix; check 2128/0; archived `worker-git-identity` |
| R-C02 | Agents never received their task contract (prompt was only 'Work on task <id>'); they guessed from branch names | C | P0 | — | Integrated | `buildTaskPrompt` passed by serve (objective, acceptance, scope, tests, task_complete step; 64 KiB cap); dispatch test failed before the fix; check 2130/0; archived `worker-task-prompt`; concurrent real re-run: 4/4 agents followed their contracts, merged cleanly, 23/23 |
| R-B07 | Flaky TUI test "renders bounded events"; refused transition shown as `? → ?` | I | P2 | R-I01 | Integrated | bounded output wait (20/20, 5/5); serve.ts refusal now carries from/to; archived `transition-refused-states` |

### Phase U — UI completion from owner review 2026-12-15 ([feedback](../requirements/OWNER-UI-FEEDBACK-2026-12-15.md))

| Id | Item | Phase | Pri | Depends | Status | Task |
|----|------|-------|-----|---------|--------|------|
| R-U01 | Spec: web-ui-consistency | U | P1 | owner feedback 2026-12-15 | Archived (web-ui-consistency) | IMPL 628bdcc6 |
| R-U01B | Build: web-ui-pagination-search | U | P1 | R-U01 | Integrated | IMPL bf8a5302 |
| R-U01C | Build: web-ui-visual-controls | U | P1 | R-U01 | Integrated (3.8 registry Activate modal follow-up) | IMPL 5dd3b1ed |
| R-U01d | Build: finish web-ui-consistency (3.8 Activate modal, 3.12/3.15 paging, 6.3 smoke) | U | P2 | REVIEW R-U01b | Integrated | IMPL 0965ca38 |
| R-U02 | Spec: provider-and-agent-management | U | P1 | owner feedback 2026-12-15 | Spec merged | IMPL 4cb27c53 |
| R-U02b | Build: provider-and-agent-management (API, CLI, Web) | U | P1 | R-U02 | Integrated | IMPL 7354acd8 / REVIEW d909f23a |
| R-U03 | Spec: task-openspec-sync | U | P1 | owner feedback 2026-12-15 | Spec merged | IMPL 01a1ac4e |
| R-U03b | Build: task-openspec-sync (backend, CLI, Web; TUI part with R-U05) | U | P1 | R-U03 | Integrated (TUI picker 4.2 with R-U05b; archive after) | IMPL 41bc83b2 |
| R-U04 | Spec: project-files-and-overview | U | P1 | owner feedback 2026-12-15 | Spec merged | IMPL 2219b30b |
| R-U04b | Build: project-files-and-overview (API, Web, shared model) | U | P1 | R-U04 | Integrated (TUI files pane with R-U05b; archive after) | IMPL c80093f1 |
| R-U06 | Demo workspace seeder (UF-11) | U | P1 | none | Integrated (spec archived) | IMPL b5af5785 |
| R-U05 | Spec: tui-mission-control-v2 (owner-approved mockup a44d176) | U | P1 | mockup approved 2026-12-15 | Spec merged | IMPL 840171dc |
| R-U05b | Build: tui-mission-control-v2 (depends on R-U05 IMPL; reviewed with spec) | U | P1 | R-U05 IMPL | Integrated | IMPL 945dfbdb |
| R-U08 | Docs: how tasks, projects and OpenSpec work (UF-12) | U | P2 | none | Integrated | IMPL 3072db76 |
| R-U07 | Verify: Web UI ⇄ TUI sync end-to-end (owner: synced properly) | U | P1 | REVIEW of R-U01b/U01c/U02b/U03b/U04b/U05b | Integrated (`f229726`) | IMPL c29b87a7 / REVIEW b8e6d0c6; 7/7 e2e + evidence |


## 5. Owner-only items (consolidated)

Publication of the website, public tags/releases, changes to `main`, spending or paid fallback, provider authentication changes, OmniRoute/DSH changes, personal acceptance (#29, OA-11, OA-15, OA-17); architect commit-confirmation policy (OA-23); brand emblem (OA-24); macOS/Windows on-platform evidence (OA-25); deleting the superseded remote M17 branch (OA-26). Tracked in [OWNER-ACTIONS](../operations/OWNER-ACTIONS.md). They block only their own dependants.
