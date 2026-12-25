# Roadmap

Sequence approved for development on 2026-12-09 under the integration-first strategy ([ADR-038](docs/decisions/ADR-038-INTEGRATION-FIRST.md)); not committed dates. Task-level plan and epic backlog: [DEVELOPMENT-PLAN](docs/planning/DEVELOPMENT-PLAN.md). Release cuts (0.1–1.0) and gates are decided in [ADR-028](docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md).

| Phase | Deliverable | Exit criteria |
|---|---|---|
| M0 | Product baseline, requirements, tech register, licence/security review, source-level selection, 32 living specs (historical M0 count at completion, 2026-12-09; current living-spec total verified at HEAD `60ad0ae`: `openspec validate --all --strict` = 46 passed, 0 failed — IMPL-AUDIT-07), [integration matrix](docs/architecture/INTEGRATION-MATRIX.md) | **Complete 2026-12-09** |
| M1 | Local CLI/controller, durable project/task state, isolated execution through the `process` adapter over existing agent CLIs | Restart-safe queue and real task committed in an isolated task checkout |
| M2 | Dynamic architecture and independent multi-provider workers, provider catalogue, quota and recovery, OmniRoute gateway and opt-in Agent Manager adapters | Actual cross-provider dispatch, lead takeover, work continues without architects, no-spend mode |
| M3 | Capability registry, skill security, selective context, token optimisation | Secure skill discovery and task assignment, project standards, compact evidence |
| M4 | Git approval workflow, test environment and browser adapters | Real task tests and evidence, safe browser fallback, human merge boundary |
| M5 | Local web workspace, Markdown, task boards, agent/provider views | Live trustworthy execution and review visibility; local authentication controls |
| M6 | Hardware-aware local inference, guided education and cross-platform packaging | Student free-only workflow, documented OS matrix and installation permissions |
| M7 | Optional remote access, community plugins, release and specialist tools | Authenticated remote management, documented public interfaces and security policy |

Cross-platform design, security and cost controls begin at M0; release sequencing may change after component evaluation. Avoid broad infrastructure detours: first usable milestone must demonstrate real development outcomes.

## Completion matrix

| Capability | Current evidence and interface | Release acceptance still required |
|---|---|---|
| Project setup and durable tasks | Verified on the 0.1.0 packaged binary (2026-12-25): fresh install, project register/create, dependency ordering, restart persistence, upgrade and rollback. | Same checks on real macOS and Windows machines. |
| Agent execution and scheduling | Real free-model task on the packaged binary: planned → running → awaiting review → integrated. Built-in free router (17 sources, Kilo after consent); workers sized to the device and held under memory pressure. | Real-hardware evidence for macOS memory pressure and Windows commit charge. |
| Leadership and watchdog | Claude → Codex → Grok failover with handback (ADR-040); lease and instruction-digest checks before every authoritative action. | Keep exercising handover on real quota stops. |
| Skills, plugins and evidence | Registry, policy, EGM and TokenEconomizer integrated. | Audit real workflows for consent, scope and no duplicate hooks; the approved plugin inventory stays authoritative. |
| Review, Git and browser | Diff review, integrate, redo on latest and one-click merge into main (local human only, ADR-028 amended). | Owner hands-on review of the walkthrough. |
| Providers, keys and onboarding | Vault, provider discovery, free router, accounts and setup in web, TUI and CLI. | Owner re-entry of keys that were unlinked on 2026-12-25. |
| Web and TUI | Web shell with shared components (`ui.ts`), task page, live sessions; lazygit-style TUI (F1–F5). Route sweep 104 shots and keyboard/reduced-motion sweep 52 pages clean. | Owner visual sign-off. |
| Packaging and release | **0.1.0 released** (2026-12-25): unsigned Linux x64 SEA binary, tarball, SBOM, SHA256SUMS on GitHub Releases; download and checksum verified. | Code signing (OA-9), npm (OA-11), macOS/Windows binaries. |
| Website and brand | Astro + Starlight site on the `website` branch, live at https://devweft.pages.dev/ (Cloudflare Pages) with current screenshots and the web tour video. | Optional custom domain. |
| Repository and documentation | README with tour GIF, video and screenshots; install, status and interface docs match 0.1.0; wiki refreshed. | Keep in step with each release. |

Product acceptance requires actual installed CLI, terminal and graphical workflows, security and licence gates, and a tested production website build. Use the existing planning and OpenSpec records for task-level evidence. The owner retains release promotion, external publication, protected-branch changes and spending decisions.
