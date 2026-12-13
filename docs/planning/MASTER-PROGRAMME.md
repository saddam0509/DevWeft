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

## 3. Completion gates (mandate §26)

Verdicts are updated only with evidence links. `open` = not yet evidenced.

| Gate | Scope | Verdict | Evidence |
|---|---|---|---|
| A | Dev operational reliability | open — handback deadlock found 2026-12-13 (R-B01) | §4 |
| B | Repository integrity (3 branches, workers archived) | open — 202 local branches, 183 worktrees at 2026-12-13 | — |
| C | Core product functionality | open — `worker-sandbox` defective (OA-20) per capability matrix | `docs/research/evidence/` |
| D | Brand and UX | open — supplied brand not yet applied; website uses M14 pine/ochre direction | — |
| E | Local installed product | open — only isolated installs under /tmp exist | SESSION-HANDOVER |
| F | End-to-end acceptance | open | — |
| G | Security | partial — BLA assessed: Rejected (`docs/research/evidence/bla-assessment-2026-12-13/REPORT.md`); baseline review pending | — |
| H | Docs and release readiness | open | — |

## 4. Master task register

Lifecycle: `Backlog → Ready → In Progress → Review → Integrated → Verified → Done`; `Blocked` carries blocker, owner action and next step. Agent Manager is the execution queue; this table is the durable record and is reconciled at every handover.

| Id | Title | WS | Pri | Depends | State | Next action |
|---|---|---|---|---|---|---|
| R-E01 | Persist mandate as this programme + register | E | P0 | — | Integrated | keep current at each handover |
| R-B01 | Watchdog: probe-ack recovery requires the stale quota banner still on screen (sig None never verifies) → permanent handback deadlock (observed 2026-12-13 15:03–15:16 Dhaka; manual handover used) | B | P0 | — | Integrated | owner commit `4465857` + merge `f23cd87`; Claude restarted watchdog 16:10 (pid 1739876, sha `d8058dd0…`); Claude `available`+verified_ts |
| R-B02 | Watchdog: a recovered primary that is `working` (woken by the owner) is never probed | B | P1 | R-B01 | Backlog | decide in R-B01 design |
| R-B03 | Agent Manager held messages to Codex while its UI was in transcript view; watchdog reported nothing | B | P2 | — | Review | APPROVED in `r-b03-held-message` (OpenSpec `ops-watchdog-held-message-surface`, 208 tests OK); keyboard commit/merge + watchdog restart |
| R-B04 | Activation protocol: instruction revision acknowledgement for Claude/Codex/Grok (MM-02) | B | P0 | R-B01 | Backlog | spec + verify on all three runtimes |
| R-D01 | REVIEW M10-06 `f7f40df3` (claim held by Claude, no longer stale) | D | P0 | — | Review | review preserved diff; platform-limited claims |
| R-D02 | REVIEW M17 website premium vibe `5dced3dc` | J | P1 | — | Review | review; reconcile with supplied brand (R-G01) |
| R-D03 | REVIEW Skill CLI consent decision result `5f013392` | C | P1 | — | Review | review + integrate |
| R-D04 | REVIEW rejection notice typo `b03d4d16` | H | P2 | — | Review | review + integrate |
| R-D05 | Reconcile 8 finished/idle OpenCode sessions (kill → archive after their reviews) | D | P0 | R-D01–04 | Ready | per WORKER-PROCEDURE |
| R-D06 | Branch/worktree inventory and safe cleanup to 3 permanent branches; create `website` from `website/premium-redesign` | D | P1 | R-D02 | Review | inventory accepted (`branch-worktree-inventory-2026-12-13/INVENTORY.md`); deletes still owner/Claude after confirm; rename to `website` pending |
| R-A01 | Independent architecture/product/requirements audit | A | P1 | — | Review | evidence `architecture-product-audit-2026-12-13/REPORT.md` accepted (epoch 13); commit when keyboard allows |
| R-F01 | UX research + personas/journeys | F | P1 | — | Review | evidence `ux-research-2026-12-13/REPORT.md` accepted (epoch 13); commit when keyboard allows |
| R-G01 | OpenSpec: adopt supplied brand as single design system (tokens for web, website, TUI; logo derivatives) | G | P0 | — | Review | change `brand-design-system` APPROVED propose-only; apply/archive pending keyboard integrate |
| R-K01 | Real user-local install (~/.local) + review instances | K | P0 | — | Verified | `~/.local/opt/devweft-review` SEA install + INSTALL-RECORD accepted (epoch 13); commit evidence when keyboard allows |
| R-L01 | Human-style E2E on installed product | L | P1 | R-K01 | Verified | evidence `installed-e2e-2026-12-13/REPORT.md` accepted (epoch 13); D1/D2/D4 fixed in binary; D3 papercut noted; commit when keyboard allows |
| R-M01 | Baseline security review | M | P1 | — | Review | evidence `baseline-security-review-2026-12-13/REPORT.md` accepted (epoch 13); Critical remains OA-20; commit when keyboard allows |

## 5. Owner-only items (consolidated)

Publication of the website, public tags/releases, changes to `main`, spending or paid fallback, provider authentication changes, OmniRoute/DSH changes, personal acceptance (#29, OA-11, OA-15, OA-17). Tracked in [OWNER-ACTIONS](../operations/OWNER-ACTIONS.md). They block only their own dependants.
