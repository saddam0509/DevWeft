# DevWeft — project status

Updated: 2026-12-07 | Stage: M0, product foundation and technology selection

**Current decision:** Option C is approved by the product owner. DevWeft will be a modular, open-source platform that maximises practical reuse of existing components, rather than a full fork of another application or a ground-up rewrite. No particular execution foundation, gateway, language or dependency is approved yet.

## Planning sequence

| Step | Status | Evidence / next action |
|---|---|---|
| Product vision and initial requirements | Documented | [Vision](docs/product/VISION.md), [PRD](docs/requirements/PRD.md); detailed module acceptance criteria still pending |
| Technology discovery | Initial baseline complete | [Register](docs/technology-register/REGISTER.md): 30 latest owner-supplied resources and 62 earlier candidates/references |
| Foundation reuse strategy | Approved | [ADR-013](docs/decisions/ADR-013-MODULAR-REUSE.md) |
| 1. Master technology evaluation | In progress | [Selected source findings](docs/research/FOUNDATION-EVALUATION.md); next: execution boundary and gateway selection, then remaining core subsystems |
| 2. Final technical architecture | Pending | Decide core runtime, persistence, UI, protocols, OS and integration boundaries after evaluation |
| 3. Detailed functional specifications | Pending | Modules, journeys, data, APIs, permissions, failure states, acceptance criteria |
| 4. OpenSpec | Pending | Initialise DevWeft's own specification workflow after approval |
| 5. Development planning | Pending | Milestones, epics, task dependencies, GitHub issues and approved branch strategy |
| 6. Development | Not started | Deliver a minimal real-task workflow, then use DevWeft to develop itself when capable |

## Next decision — continue Point 1, not Point 2

Compare the practical ways of reusing Ordewell's task/application components and Claw Orchestrator's native execution components under **one** DevWeft-owned control plane. Clarify which reusable interfaces and code boundaries exist, how much coupling a combined approach introduces, and whether one candidate alone is sufficient with extensions. Use the previously inspected source paths in FOUNDATION-EVALUATION.md as a starting point, then inspect only missing evidence. Compare Magpie, OmniRoute and Free Claude Code for the provider gateway, separating native CLI subscription usage from API routing. Confirm canonical URLs and licences before selection. Present alternatives, consequences and a recommendation for owner approval. Then address the remaining subsystems systematically, without reinstalling/testing everything.

## Repository rules

Repository: https://github.com/saddam0509/DevWeft
Documentation working branch: `docs/foundation`. Default branch: `main`. Initial documentation commit: `2d6b1587a30059123787754eea45dabb622e829f`.

Read the branch HEAD (not main) at the start of each new session. Confirm it before writing. Keep main untouched until human approval; do not assume branch protection is configured. Do not create development branches, issues or install dependencies until the relevant stage is approved. Record each approved decision in Git and update this status and the handover at meaningful checkpoints.

## Known limitations

The research is selective source inspection and documentation review, not a complete audit of all repositories, security certification, compatibility test or runtime benchmark. The register is a candidate inventory, not a dependency lockfile. No application has been implemented. Exact source versions, integration costs, OS support and provider terms remain to be resolved. No private customer data, account details or logs are included in the public repository.
