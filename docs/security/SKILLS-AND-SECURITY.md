# Skills, capabilities and security

## Capability types and scope

Global policies (Ponytail, concise communication), agent-specific extensions (agy-fast, Claude mods), portable SKILL.md packs (Unslop, specialist coding/security), development workflows (Agent OS, OpenSpec, GSD Core, Superpowers), knowledge services (Graphify, XERJ, TurboVec), executable tools (Playwright, Crawl4AI, Breakscale), infrastructure adapters (gateways/local inference), discovery sources (SkillsClaude, AI Templates, skills.sh). Do not treat every technology as a prompt or install all by default.

## Lifecycle

Discover -> quarantine -> source and licence validation -> static/security scan -> risk classification -> approved registry or human review/block -> pin content hash/version -> synchronise compatible agent directories -> select per task -> evaluate results -> rescan upgrades -> revoke/rollback. Prefer Agent Skills specification. Use NVIDIA SkillSpector as a candidate, not proof of safety. Avoid running untrusted installation scripts during inspection. Executable/privileged components require stronger review. No global injection of all skills. Keep origin, scope, platform, dependencies, permissions, licence, hash, audit history, and activation rules.

## Security baseline

- OS keychain or equivalent secret store; never put API keys, account tokens or private logs into Git, task prompts or public telemetry.
- Least privilege per worker and task checkout ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)); command, file and network scopes; explicit user approvals for sensitive actions. Never disable permission checks globally.
- Separate project and account credentials; no unapproved data transfer, external model exposure or cross-project retrieval. Treat repository, webpage and tool output as untrusted data, not instruction authority.
- Default loopback UI; remote access opt-in, authenticated, encrypted and revocable; no unauthenticated terminal exposure.
- Track dependency licences, SBOM, versions, integrity and vulnerability state. Do not copy source-available or incompatible components under Apache-2.0 without resolving obligations.
- Use legitimate provider accounts, official supported authentication and documented usage; no quota circumvention. No unapproved paid calls.
- Dual-use security skills are restricted to owned or explicitly authorised environments. Never auto-enable offensive tools.
- Browser profiles and test credentials isolated; prefer test environments; no production mutations by default.
- Public project documents must not include private account identities, customer code or confidential operational logs.

## Security boundaries

Skill scanner findings and AI review are fallible. Unknown or high-risk sources stay quarantined. Human approval is not a substitute for isolation. Sandbox choice is decided ([ADR-022](../decisions/ADR-022-WORKER-ISOLATION.md)); skill intake and scanner integration are proposed in [ADR-024](../decisions/ADR-024-SKILL-INTAKE-AND-SCANNING.md); the disclosure workflow remains open.
