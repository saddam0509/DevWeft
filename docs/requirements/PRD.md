# Product requirements (initial baseline)

Version 0.1 | 2026-12-07 | Confirmed requirements below reflect owner decisions; detailed acceptance thresholds and release priorities are proposed.

| ID | Requirement | Acceptance direction |
|---|---|---|
| DW-001 | Open-source unified product | Apache-2.0 project; one management experience; transparent third-party terms |
| DW-002 | Ubuntu/Linux, Windows and macOS where supported | Document per-adapter support; Windows native or explicitly labelled WSL2; no false compatibility claims |
| DW-003 | Terminal-first with local web UI | CLI/TUI plus local dashboard, readable Markdown, long outputs, diagrams, diffs and live progress |
| DW-004 | Multi-project concurrency | Isolated project state and shared global resource/allowance scheduler |
| DW-005 | Extensible providers and coding harnesses | Discover existing installations; add adapters without changing core; free/paid/local catalogue; guided setup |
| DW-006 | Multiple authorised accounts | Explicit account selection, secure credential isolation and policy-compliant usage; no rate-limit evasion |
| DW-007 | Dynamic single or multiple architects | User-defined eligible models or automatic selection; no Claude requirement; free-only/single-model operation |
| DW-008 | Merit-based assignment | Architect specifies skills, requirements and candidate capabilities; scheduler uses availability, dependencies and hardware; any suitable model can code |
| DW-009 | Independent execution and review | Workers have isolated contexts and continue planned work while architects unavailable; completed tasks queue for review |
| DW-010 | Durable recovery and leadership handover | Resume task from checkpoints with same or different harness; bounded retries; safe leadership transfer on quota exhaustion and reset |
| DW-011 | OpenCode and gateway fallback | Eligible as primary worker and backup across roles; no claims of guaranteed fallback when all resources unavailable |
| DW-012 | Central evolving capabilities library | Discover, quarantine, scan, licence-review, pin and register safe skills; flag uncertainty for humans; sync agent-specific paths |
| DW-013 | Context and token efficiency | Task-specific context, shared indexes, output compression with raw evidence, no duplicate tasks or routine model calls |
| DW-014 | Git and Git hosting optional | User approves connection and mutation scopes; several Git accounts across GitHub, GitLab, Gitea/Forgejo, Bitbucket and self-hosted Git; isolated task checkouts, task branches, commits and pushes; pull requests to a branch the user chooses; human-approved target merges; optional per-project automatic review and integration into an AI integration branch, off by default |
| DW-015 | Optional repository onboarding | User can skip analysis and backlog generation, import existing specs/issues or manually define work |
| DW-016 | Device-aware infrastructure | Detect CPU, RAM, GPU/VRAM, disk and tools; recommend environment and concurrency; ask before installing databases/containers/emulators/models |
| DW-017 | Browser and test evidence | Lightweight browser for supported DOM tasks; full Chromium/Playwright for visual and E2E checks; fallback and reproducible artefacts |
| DW-018 | Local model recommendations | Fit estimates, runtime compatibility, quantisation/context overhead and tool capability; installation with approval |
| DW-019 | Optional remote access | Private authenticated low-cost access preferred; no public dashboard exposure by default |
| DW-020 | Replace management tools | Consolidate routing, session recovery, agent boards, skills, browser and orchestration management; reuse underlying native agents/libraries |
| DW-021 | Student accessibility | Free-first discovery and optional learning explanations, architecture visualisation, guided Git and debugging |
| DW-022 | Professional quality | Standards, architecture review, targeted testing, security gates proportional to task risk, audit trail |
| DW-023 | Cost and privacy | No unexpected spend; free-only/no-spend policy; no private source transfer to unapproved providers; redact credentials |
| DW-024 | Observability and control | Actual task progress, worker/harness/account/model identity, errors, quotas, review queue, pause/resume and stalled-work detection |
| DW-025 | Design and specialist integrations | Optional design, research, media, architecture simulation, and security tool adapters; capability-based activation; design companions detected, never installed, with a manual route and fail-closed model use ([brief §6](LEARNING-DESIGN-PRODUCT-EXPERIENCE.md)) |
| DW-026 | Interactive learning paths | Real-life missions (discovery, research, planning, OpenSpec, design, architecture, git, build with free providers, test, run or deploy, operate) checked on the learner's real artefacts; local completion without accounts; Learn/Build/Engineer presets that change presentation only; mentor that guides without taking over ([brief §3–§4](LEARNING-DESIGN-PRODUCT-EXPERIENCE.md)) |

## Personas and onboarding

Choose project(s), work mode (guided or autonomous), permissions, cost policy and eligible providers. Discover installed CLIs, recommend additional free/paid/local options with verified availability and terms. Select single or multiple architects dynamically. Optional project scan; import existing backlog or add tasks manually. Recommend hardware-aware concurrency and test infrastructure; do not silently install dependencies. Show available capabilities and missing requirements before execution.

## Explicit constraints

No compulsory paid platform, no mandatory provider, no global injection of every skill, no direct autonomous merge into human-controlled target branches, no production deploy or destructive action without approval. Automatic review and integration are allowed only into a separate AI integration branch of a project where the user turned them on. Multi-account support must respect each service's terms. A no-spend policy must fail closed on uncertain billing. If all eligible models are unavailable or no tasks are actionable, preserve state and report the real blocker.

## Open decisions

Release scope and ordering; core language; database implementation; plugin protocol; supported providers per OS; public catalogue update and trust model; sandboxing and isolation; remote access choice; exact approval defaults (integration is manual by default, ADR-028). See decision log.

## Amendments

- 2027-01-02 (owner decision): DW-014 widened from "Git and GitHub optional" to other Git hosts, several Git accounts and a user-chosen pull request target. See OpenSpec change `git-accounts-and-hosts` and the amendments to ADR-028 and ADR-041.
