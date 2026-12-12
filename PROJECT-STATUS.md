# DevWeft — project status

Updated: 2026-12-10 | Stage: releases 0.3–0.4 development (M3–M7), automatic architect failover live

**Latest (2026-12-12, Cursor backup epoch 7):**
- **Lease:** epoch **7**, holder `2cdb5708` (`architect-backup-cursor`), acked. Failover from Codex (`4a0d0f77`) on quota. Primary `92f67aac` still errored; `handback_requested=true` — do **not** hand back until primary is available.
- **Integrated:** `ops-nonblocking-development` → `a7d1bd8` (162 watchdog tests; 45 strict specs). Durable continuation wake-ups, gated roadmap evidence, alert-only cleanup candidates.
- **Integrated:** M12 local review workflow TUI+web (`cb17435`/`b7d001d`; archive `2026-12-12-m12-review-workflow`). 69 TUI + 8 web review tests green; protected merge stays fenced.
- **In review:** native Grok tertiary cutover (`07dcbd0a`; code already on foundation at `568e91c`/`95b73cd`; live roster cutover remains).
- **Owner:** OA-20 (M10-06 claim); OA-22 resolved (native Grok enabled). Continuous mandate continues.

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
