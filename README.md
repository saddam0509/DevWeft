# DevWeft

**Many agents. One mission.**

An open-source, AI-powered development platform that brings agents, models, skills and tools together to help everyone learn, build and deliver software without boundaries.

> Status: M1 development (walking skeleton, release 0.1) started 2026-12-09 under an integration-first architecture: DevWeft governs existing tools (OpenCode and other agent CLIs, Agent Manager, OmniRoute, OpenSpec, Graphify) and builds only the missing pieces ([ADR-038](docs/decisions/ADR-038-INTEGRATION-FIRST.md)). No executable release yet.

## Vision

A local-first, terminal-first software development operating system for students, independent developers and professional teams. Use available free, paid, subscription and local AI capabilities through one management experience. Keep development moving even when individual agents or architects become unavailable.

## Planned capabilities

- Dynamic architect-led planning, model and skill selection, and independent workers.
- Persistent multi-project scheduling, quota-aware failover and task recovery.
- Free and paid provider discovery, hardware-aware local model recommendations.
- Shared, security-reviewed skill library and project knowledge.
- Isolated per-task Git checkouts in an OS sandbox, targeted tests, browser verification and human-controlled integration.
- Terminal UI and local web workspace for Markdown, progress, evidence and agent management.
- Optional educational guidance, remote management and development environment provisioning.

## Documentation

- [Current project status and next decision](PROJECT-STATUS.md)
- [Session handover for new chats and agents](SESSION-HANDOVER.md)
- [Selected foundation source evaluation](docs/research/FOUNDATION-EVALUATION.md)
- [Approved modular reuse strategy (ADR-013)](docs/decisions/ADR-013-MODULAR-REUSE.md)

- [Product vision and principles](docs/product/VISION.md)
- [Product requirements](docs/requirements/PRD.md)
- [Proposed architecture](docs/architecture/ARCHITECTURE.md)
- [Task execution and acceptance](docs/architecture/EXECUTION.md)
- [Skills and security](docs/security/SKILLS-AND-SECURITY.md)
- [Technology register](docs/technology-register/REGISTER.md)
- [Research and selection methodology](docs/research/EVALUATION.md)
- [Decision log](docs/decisions/README.md)
- [Roadmap](ROADMAP.md)
- [Agent instructions](AGENTS.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

DevWeft is Apache-2.0 licensed. Third-party components remain subject to their respective licences and provider terms.
