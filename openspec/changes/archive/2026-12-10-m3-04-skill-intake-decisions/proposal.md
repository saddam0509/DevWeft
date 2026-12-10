# Proposal

## Why

M3-03 landed the deterministic core (quarantine landing, built-in inspection, licence detection, tree digest, migration 7) but deliberately deferred every *decision*: external scanners behind the port, sealed execution, the incomplete-scan rule, final risk classification, and the approval/override/review policy (DW-012, DW-022, DW-023; ADR-024). Without this layer a quarantined skill can never be classified, blocked, approved, or overridden — the intake lifecycle stops at "inspected". This change implements exactly the deferred requirements in the living `skill-intake` spec, so the lifecycle can proceed to the M3-05 registry.

## What Changes

- **External scanners behind the port** (`packages/devweft/src/skills/scanners.ts`): JSON and SARIF output normalise into the single `skill_findings` row shape (scanner name/version, severity, code, file, line, message); a missing optional scanner completes the intake on built-in findings alone. Scan runs are recorded in migration-7 `skill_scan_runs`.
- **Sealed scanner execution** (`packages/devweft/src/skills/sealed-scanner.ts`): the SkillSpector adapter runs `scan --no-llm --format json --fail-on-incomplete` via `SandboxBackend.run(spec, 'L2')` with network disabled and no provider credentials in the environment. The real L2 backend is unavailable today, so an unavailable/crashed/timed-out run is recorded **incomplete — never clean**; no scanner process is ever executed outside the sandbox call, and tests use a stub `SandboxBackend`.
- **Risk classification** (`packages/devweft/src/skills/decisions.ts`): final risk is computed across *all* findings (built-in + external scanners): high when any high finding exists, else medium when any medium exists, else low. The unknown-licence medium finding already forces at least medium. Intake status advances to `blocked` (high), `review` (medium), or `approved`-eligible (low) per policy.
- **Decision policy + events**: high is blocked with a `skill.blocked` event; a per-digest owner override (non-empty reason recorded) writes an approval row + `skill.overridden` event and applies to that digest only; medium goes to human review (reject leaves it unapproved; approve writes an approval row + `skill.approved` event); low with known licence and completed scans is one-click approvable; low with unknown licence follows the review path; low with an incomplete scan is not approved as clean. Verdicts are labelled "no findings by <scanners, versions> on <date>" — never "safe".
- **Local-only approval/override**: serve routes are `local`-scoped through `admit()` and then `requireHumanPrincipal(principal)` server-side; remote/agent/architect principals are refused before any write. Read routes use `read` scope.
- **CLI**: new `devweft skill` commands (`list|show|approve|override|reject`) over `LoopbackClient` only — the CLI never opens the store. `landSkill`/`inspectIntake` are wired behind the same controller (intake creation via API) so the lifecycle is drivable end to end.
- No migration: migration 7 already carries every column this layer needs. No requirement text changes: the living spec is implemented as written, so this change declares `skip_specs: true`.

## Capabilities

### New Capabilities
<!-- none: behaviour already specified by the living skill-intake spec -->

### Modified Capabilities
<!-- none: no requirement text changes -->

## Traceability

- PRD ids (cited in `openspec/specs/skill-intake/spec.md`): DW-012 (external scanners, sealed execution, high/medium/low policy, never-labelled-safe), DW-022 (incomplete-scan rule, risk classification, local-only approval/override), DW-023 (sealed L2 execution, no model call, local-only). This change covers the M3-04 deferred scenarios listed in design.md "Scenario coverage".
- ADRs: ADR-024 (skill intake and scanning — port, normalisation, policy, wording), ADR-022 (worker isolation — `SandboxBackend.run(spec, 'L2')`, no network), ADR-017 (single writer — only `devweft serve` opens the store; CLI is a loopback client), ADR-018 (loopback API scopes — `local` for mutations, `read` for reads).
- GitHub issue: #44.
- EXECUTION.md scenarios affected: the skill intake lifecycle (discover -> quarantine -> validate/scan -> classify -> block/review/approve) in `docs/security/SKILLS-AND-SECURITY.md`; no EXECUTION.md text changes in this task.

## Out of scope

- Skill registry, pinned storage, activation/sync to agent paths, re-verification (M3-05, migration 10).
- A real L2 sealed backend implementation and a real SkillSpector installation (no installs, no paid calls; the adapter is exercised against a stub sandbox in tests and records incomplete honestly when L2 is unavailable).
- Remote catalogues/URL fetching, scanner auto-discovery beyond the explicit adapter construction, LLM scanner stages.
- Web UI for skill review (TUI/UI surfaces come later; the API + CLI carry the policy).

## Impact

- Affected code: `packages/devweft/src/skills/` gains scanner normalisation, sealed adapter, and decision policy; `packages/devweft/src/api/api.ts` gains read-scoped skill routes and local-scoped write routes; `packages/devweft/src/cli/serve.ts` gains the skill handler (small, separate functions); `packages/devweft/src/cli/skill.ts` is new; `packages/devweft/src/cli/index.ts` wires `devweft skill`. Store: accessors only if a missing accessor is unavoidable — none expected.
- Dependencies: none added (Node 24 built-ins only). Owner approval required: none (no new dependency, ADR change, spend, install, or GitHub settings change).
