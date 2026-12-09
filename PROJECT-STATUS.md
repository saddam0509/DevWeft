# DevWeft — project status

Updated: 2026-12-09 | Stage: M0, product foundation and technology selection

**Current decisions:** Option C (modular reuse, [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md)) and the execution boundary ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md)) are approved. DevWeft owns the controller; Ordewell's runner layer (`StructuredRunner`, runner manifests, task-tool MCP server, accounts, limit readers) is reused as a pinned library behind a DevWeft worker interface. Claw Orchestrator, Gas Town and Agetor are references only. Provider gateway approved ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)): optional, default none (OpenCode native providers); Magpie first adapter, API-key/local only. Core language/runtime approved ([ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)): strict TypeScript on Node.js 24 LTS+, one supervised process. Durable store approved ([ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md)): `node:sqlite` behind a Store port. IPC/adapter protocol approved ([ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)): loopback HTTP/JSON + SSE, MCP for agents and tools. Local web UI approved ([ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md)): React 19 + Vite + TypeScript, selected Ordewell components adapted. Terminal interface approved ([ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md)): plain CLI commands plus Ink 8 TUI with bounded views; SEA embeds Node 26 LTS (ADR-016 amended). Provider catalogue, eligibility and accounts approved ([ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)): models.dev snapshot + live listing + reviewed overlay; unknown price = paid; per-project training consent; no same-provider account failover; keychain secrets (access method open). Worker isolation approved ([ADR-022](docs/decisions/ADR-022-WORKER-ISOLATION.md)): per-task shared clones, whole-process bubblewrap/Seatbelt sandbox, sealed runs, Windows labelled reduced isolation. **Ratified 2026-12-08** ("Ratify all"; recorded while the owner was away): OS support matrix ([ADR-023](docs/decisions/ADR-023-OS-SUPPORT-MATRIX.md)), skill intake ([ADR-024](docs/decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md)), knowledge backend ([ADR-025](docs/decisions/ADR-025-KNOWLEDGE-BACKEND.md)), browser manager ([ADR-026](docs/decisions/ADR-026-BROWSER-MANAGER.md)), remote access ([ADR-027](docs/decisions/ADR-027-REMOTE-ACCESS.md)), releases, gates and branch policy ([ADR-028](docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md)). Point 1 is complete.

## Planning sequence

| Step | Status | Evidence / next action |
|---|---|---|
| Product vision and initial requirements | Documented | [Vision](docs/product/VISION.md), [PRD](docs/requirements/PRD.md); detailed module acceptance criteria still pending |
| Technology discovery | Initial baseline complete | [Register](docs/technology-register/REGISTER.md): 30 latest owner-supplied resources and 62 earlier candidates/references |
| Foundation reuse strategy | Approved | [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) |
| 1. Master technology evaluation | Complete | Execution boundary ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md)) and provider gateway ([ADR-015](docs/decisions/ADR-015-PROVIDER-GATEWAY.md)) approved with gate tests; core language/runtime ([ADR-016](docs/decisions/ADR-016-CORE-LANGUAGE-RUNTIME.md)) and durable store ([ADR-017](docs/decisions/ADR-017-DURABLE-STORE.md)) and IPC/adapter protocol ([ADR-018](docs/decisions/ADR-018-IPC-ADAPTER-PROTOCOL.md)) web UI ([ADR-019](docs/decisions/ADR-019-WEB-UI-FRAMEWORK.md)) and terminal interface ([ADR-020](docs/decisions/ADR-020-TUI-AND-CLI.md)) and provider catalogue/eligibility/accounts ([ADR-021](docs/decisions/ADR-021-PROVIDER-CATALOGUE-ELIGIBILITY-ACCOUNTS.md)) and worker isolation ([ADR-022](docs/decisions/ADR-022-WORKER-ISOLATION.md)) approved; ADR-023–028 (OS matrix, skill intake, knowledge, browser, remote access, releases/gates/branch policy) ratified 2026-12-08 |
| 2. Final technical architecture | Complete | [TECHNICAL-ARCHITECTURE.md](docs/architecture/TECHNICAL-ARCHITECTURE.md) final 2026-12-08: topology, modules and ports, data, flows, trust zones, packaging; §7 closed by source layout ([ADR-029](docs/decisions/ADR-029-SOURCE-LAYOUT.md)), Ordewell consumption ([ADR-030](docs/decisions/ADR-030-ORDEWELL-CONSUMPTION.md)), configuration ([ADR-031](docs/decisions/ADR-031-CONFIGURATION.md)), data roots ([ADR-032](docs/decisions/ADR-032-DATA-ROOTS.md)), logging ([ADR-033](docs/decisions/ADR-033-LOGGING.md)), plugin interface ([ADR-034](docs/decisions/ADR-034-PLUGIN-INTERFACE.md)) and telemetry ([ADR-035](docs/decisions/ADR-035-TELEMETRY.md)); 034–035 taken on the owner's delegation |
| 3. Detailed functional specifications | Next | Written as OpenSpec changes (`openspec/changes/`, archived into `openspec/specs/`): modules, journeys, data, APIs, permissions, failure states, acceptance criteria |
| 4. OpenSpec | Complete (moved ahead of Point 3, 2026-12-09) | [ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md): OpenSpec 1.16.1, `spec-driven` schema, Claude Code and OpenCode integrations, mandatory for all feature and architecture work |
| 5. Development planning | Pending | Milestones, epics, task dependencies, GitHub issues and approved branch strategy |
| 6. Development | Not started | Deliver a minimal real-task workflow, then use DevWeft to develop itself when capable |

## Next — Point 3 detailed functional specifications

**Workflow (2026-12-09, [ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md)):** every feature, behaviour or architectural change goes through OpenSpec: propose, approve, apply, validate (`openspec validate --strict`), review, archive. Claude is lead architect and reviewer; Agent Manager runs OpenCode workers (owner's OmniRoute/DSH free routing) in separate worktrees on `docs/spec-<change>` or `task/<id>-<slug>` branches. Rules: [AGENTS.md](AGENTS.md), [openspec/config.yaml](openspec/config.yaml).

**Next:** write the Point 3 functional specs (modules, journeys, data, APIs, permissions, failure states, acceptance criteria) from [TECHNICAL-ARCHITECTURE.md](docs/architecture/TECHNICAL-ARCHITECTURE.md) and ADR-013 to ADR-035. On 2026-12-08 the owner said: "From now on, go for your recommandation for the remaining tasks." Design choices are therefore taken on recommendation and recorded as Accepted ADRs; installs, paid calls, account and GitHub settings actions stay parked. Do not repeat Point 1 or Point 2 research.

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
