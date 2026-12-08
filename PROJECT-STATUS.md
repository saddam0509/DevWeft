# DevWeft — project status

Updated: 2026-12-08 | Stage: M0, product foundation and technology selection

**Current decisions:** Option C (modular reuse, [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md)) and the execution boundary ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md)) are approved. DevWeft owns the controller; Ordewell's runner layer (`StructuredRunner`, runner manifests, task-tool MCP server, accounts, limit readers) is reused as a pinned library behind a DevWeft worker interface. Claw Orchestrator, Gas Town and Agetor are references only. Gateway, core language, database, UI and remaining subsystems are not yet approved.

## Planning sequence

| Step | Status | Evidence / next action |
|---|---|---|
| Product vision and initial requirements | Documented | [Vision](docs/product/VISION.md), [PRD](docs/requirements/PRD.md); detailed module acceptance criteria still pending |
| Technology discovery | Initial baseline complete | [Register](docs/technology-register/REGISTER.md): 30 latest owner-supplied resources and 62 earlier candidates/references |
| Foundation reuse strategy | Approved | [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) |
| 1. Master technology evaluation | In progress | Execution boundary approved ([ADR-014](docs/decisions/ADR-014-EXECUTION-BOUNDARY.md), gate test passed); next: provider gateway, then remaining core subsystems |
| 2. Final technical architecture | Pending | Decide core runtime, persistence, UI, protocols, OS and integration boundaries after evaluation |
| 3. Detailed functional specifications | Pending | Modules, journeys, data, APIs, permissions, failure states, acceptance criteria |
| 4. OpenSpec | Pending | Initialise DevWeft's own specification workflow after approval |
| 5. Development planning | Pending | Milestones, epics, task dependencies, GitHub issues and approved branch strategy |
| 6. Development | Not started | Deliver a minimal real-task workflow, then use DevWeft to develop itself when capable |

## Next decision — continue Point 1, not Point 2

**Provider gateway (DW-ADR-010).** Compare Magpie, OmniRoute and Free Claude Code at source level, separating native CLI subscription usage (handled by Ordewell runner accounts under ADR-014) from API routing for OpenCode and other API-key harnesses. Check what Ordewell already provides (`ProviderRegistry`, `ProviderRouting`, `apiProviders`, per-runner key routes) before adding a gateway. Confirm canonical URLs, licences (Free Claude Code is AGPL-3.0-only), legal authentication, free tiers, no-spend behaviour, streaming/tool support and OS. Present alternatives and a recommendation. Then: core language/runtime given the Node worker layer (DW-ADR-009), durable store, UI, and remaining subsystems one at a time. Do not repeat the execution-boundary research.

## Repository rules

Repository: https://github.com/saddam0509/DevWeft
Documentation working branch: `docs/foundation`. Default branch: `main`. Initial documentation commit: `2d6b1587a30059123787754eea45dabb622e829f`.

Read the branch HEAD (not main) at the start of each new session. Confirm it before writing. Keep main untouched until human approval; do not assume branch protection is configured. Do not create development branches, issues or install dependencies until the relevant stage is approved. Record each approved decision in Git and update this status and the handover at meaningful checkpoints.

## Known limitations

The research is selective source inspection and documentation review, not a complete audit of all repositories, security certification, compatibility test or runtime benchmark. The register is a candidate inventory, not a dependency lockfile. No application has been implemented. Exact source versions, integration costs, OS support and provider terms remain to be resolved. No private customer data, account details or logs are included in the public repository.
