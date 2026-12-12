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
| Project setup and durable tasks | CLI, web and TUI foundations integrated. Wave 12 adds onboarding deep-link and keyboard bypass. | Install the packaged build and verify project registration, creation, dependency ordering, restart and continued operation on a disposable repository. |
| Agent execution and scheduling | Process and Agent Manager adapters, candidate scheduling and quota views integrated. | Verify real free-provider execution through review, failure recovery, measurable resource use and supported-platform boundaries. |
| Leadership and watchdog | Cooperative Cursor-to-Codex transfer observed at epoch 6. | Verify ordered recovery, explicit handback, activation delivery, all-unavailable recovery and native Grok compatibility under ADR-040. |
| Skills, plugins and evidence | Registry, policy, EGM and TokenEconomizer integrated. | Audit real workflows for consent, correct scope, evidence, and no duplicate hooks. Keep the approved plugin inventory authoritative. |
| Review, Git and browser | Review controls, protected merge boundary and browser evidence paths implemented. | Run installed end-to-end review and evidence workflows. Resolve M10-06 claim separately in OA-20. |
| Providers, keys and onboarding | Vault, provider discovery, recipes and roles web surfaces integrated. | Exercise locked vault, bad credentials, provider outages and first-run flows. Verify coverage against approved APIs. |
| Web and TUI | Wave 11 learning, accessibility and task templates plus mission-control UI/TUI. | Audit supported capabilities and verify actual interactions, resize, keyboard, desktop/mobile, errors and accessibility. |
| Packaging and release | SEA and platform gates exist. | Verify intended Ubuntu install, launch, upgrade and rollback, then capture real screenshots and demonstrations. Record macOS/Windows evidence and limits separately. |
| Website and brand | M13 marketing package (`@devweft/website`) integrated with original SVG brand assets; archived OpenSpec `m13-website-brand`, living `website` spec, and CI gates for `website:test` / `website:build` plus OG/Twitter metadata (M13b). | Owner publication to a free static host and installed visual checks of the published site. |
| Repository and documentation | README, first-run guide, ADRs, contribution and security guidance exist. | Refresh from the installed product, verify links and commands, document support and owner-only release blockers. |

Product acceptance requires actual installed CLI, terminal and graphical workflows, security and licence gates, and a tested production website build. Use the existing planning and OpenSpec records for task-level evidence. The owner retains release promotion, external publication, protected-branch changes and spending decisions.
