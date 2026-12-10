# Proposal

## Why

DevWeft needs a central skill capability library where every new or upgraded skill is quarantined, inspected without executing its code, validated against the Agent Skills rules, and pinned by a tree digest before any registration or activation (DW-012, ADR-024). The living `skill-intake` spec is approved but has no implementation; this change lands the deterministic core (quarantine landing, built-in inspection, licence detection, tree digest, migration 7) that M3-04 decisions and M3-05 registry build on.

## What Changes

- New `packages/devweft/src/skills/` module: bounded quarantine landing (`<data>/quarantine/<intake-id>/`), a read-only inspector (Agent Skills validation, file inventory, licence detection, tree digest), and persistence of intakes/findings through the Store port. Skill content is read as bytes/text only — never executed, imported, or evaluated.
- Store migration 7 (`skill_intakes`, `skill_findings`, `skill_scan_runs`, `skill_approvals`) with accessors and types. Scan-run and approval rows/types are defined now for M3-04; no scanner, risk-policy, approval, CLI, or API behaviour is added.
- Types only for the deferred M3-04 surface: `SkillScannerPort`/`ScanOutcome` (completed flag, normalised findings) and approval/override record shapes, so M3-04 needs no migration or contract change.
- No requirement changes: the living spec is implemented as written, so this change declares `skip_specs: true` and adds no delta.

## Capabilities

### New Capabilities
<!-- none: behaviour already specified by the living skill-intake spec -->

### Modified Capabilities
<!-- none: no requirement text changes -->

## Traceability

- PRD ids (cited in `openspec/specs/skill-intake/spec.md`): DW-012, DW-022 (this change covers the DW-012/DW-022 scenarios listed in design.md "Scenario coverage"; DW-023 sealed-scanner scenarios are M3-04).
- ADRs: ADR-024 (skill intake and scanning), ADR-017 (durable store, single writer), ADR-022 (worker isolation; scanner execution is M3-04).
- GitHub issue: #41.
- EXECUTION.md scenarios affected: the skill intake lifecycle (discover -> quarantine -> validate/scan -> pin digest -> review) in `docs/security/SKILLS-AND-SECURITY.md`; no EXECUTION.md text changes in this task.

## Out of scope

- External scanner port behaviour, sealed scanner execution, incomplete-scan rule, overall risk classification, approval/owner-override policy (M3-04; types and tables only here).
- Skill registry, pinned storage, activation/sync to agent paths, re-verification (M3-05, migration 10).
- CLI commands and loopback API endpoints (a later task wires `landSkill`/`inspectIntake` behind `admit()`; the single-writer rule still applies).
- Fetching skills from remote catalogues or URLs (no network in this module).

## Impact

- Affected code: new `packages/devweft/src/skills/` module; `packages/devweft/src/store/` gains migration 7 and skill accessors. No changes to CLI, API, serve wiring, or existing store behaviour.
- Dependencies: none added (Node 24 built-ins only). Owner approval required: none (no new dependency, ADR change, spend, install, or GitHub settings change).
