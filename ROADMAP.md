# Roadmap

Proposed sequence, not committed dates or approved implementation scope. Release cuts (0.1–1.0) and gates are proposed in [ADR-028](docs/decisions/ADR-028-RELEASES-GATES-BRANCH-POLICY.md).

| Phase | Deliverable | Exit criteria |
|---|---|---|
| M0 | Product baseline, requirements, tech register, licence/security review, source-level selection | Approved architecture and one minimal foundation; explicit gaps and dependency choices |
| M1 | Local CLI/controller, durable project/task state, isolated execution | Restart-safe queue and real task committed in an isolated task checkout |
| M2 | Dynamic architecture and independent multi-provider workers, provider catalogue, quota and recovery | Actual cross-provider dispatch, lead takeover, work continues without architects, no-spend mode |
| M3 | Capability registry, skill security, selective context, token optimisation | Secure skill discovery and task assignment, project standards, compact evidence |
| M4 | Git approval workflow, test environment and browser adapters | Real task tests and evidence, safe browser fallback, human merge boundary |
| M5 | Local web workspace, Markdown, task boards, agent/provider views | Live trustworthy execution and review visibility; local authentication controls |
| M6 | Hardware-aware local inference, guided education and cross-platform packaging | Student free-only workflow, documented OS matrix and installation permissions |
| M7 | Optional remote access, community plugins, release and specialist tools | Authenticated remote management, documented public interfaces and security policy |

Cross-platform design, security and cost controls begin at M0; release sequencing may change after component evaluation. Avoid broad infrastructure detours: first usable milestone must demonstrate real development outcomes.
