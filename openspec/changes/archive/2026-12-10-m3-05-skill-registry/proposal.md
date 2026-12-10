# Proposal: M3-05 — Skill registry (#48)

## What & why

M3-03 (intake) and M3-04 (decisions) landed: a received skill is quarantined,
inspected, scanned, classified and approved/overridden/rejected. Approval
currently ends at a `skill_approvals` row — nothing pins the approved tree,
nothing re-verifies it, and nothing delivers it into a task checkout. This
change implements the already-approved living capability
`openspec/specs/skill-registry/spec.md`: the registry that promotes an
approved digest into pinned storage, re-verifies it before every sync and
activation, copies only selected approved skills into per-task checkouts,
and supports revocation and rollback. Everything is local-only (ADR-017
single writer, ADR-024 digest pinning): the running controller is the only
store writer and every registry write requires a human `local` principal.

## Scope

- Store (migration 10, ADR-017): `skill_registry` (one row per skill name +
  digest: origin, licence, scanner names+versions, findings, approver,
  approval time, active/revoked status, pinned path), `skill_revoked_digests`
  (revocation survives re-promotion), `skill_agent_paths` (per-agent/platform
  skill-path verification state). Accessors on the `Store` port.
- `skills/registry.ts`: promote (quarantine → `<data>/skills/<name>@<digest>`
  only with a recorded approval/override for that exact digest; symlinks
  never followed for content; owner-only permissions; post-copy digest
  re-verification), `verify`/`sync` (recompute before every sync; mismatch
  refuses, records `skill.requarantined` and moves the skill back to
  quarantine reporting; missing copy flags re-intake with `skill.reintake`
  and never syncs from another source), `activate(taskId, skillIds, …)`
  (copies only selected approved skills into the task checkout at the
  agent-specific path; refuses unapproved/revoked/mismatched/blocked and
  reports each refusal explicitly), `revoke`, `rollback`.
- `skillPathsFor(agentId, platform)`: agent skill paths reported with
  `verified`/`unverified` labels; unverified is the default.
- Controller surface: read routes + local-scope write routes in
  `api/api.ts`; a `handleSkillRegistryCommand` method in `cli/serve.ts`
  (own method, `requireHumanPrincipal` before any write, `SkillRegistry`
  over the controller store and `<data>` root); `devweft skill registry …`
  subcommands in `cli/skill.ts` via `LoopbackClient` only.

## Out of scope

- No change to M3-03 intake or M3-04 decision behaviour.
- No wiring of activation into the dispatch path (serve/execution) — the
  registry exposes `activate()`; dispatch integration is a later task.
- No tested agent-path catalogue: paths ship unverified (DW-012/DW-013).
- No delta spec: the living spec already states every behaviour; mechanics
  live in `design.md` (`skip_specs: true`).

## Traceability

- PRD ids (as cited in the living spec): DW-012, DW-013, DW-022, DW-023.
- ADRs: ADR-024 (skill intake, digest pinning), ADR-017 (single writer,
  store port), ADR-021 (no unexpected paid calls; credentials).
- GitHub issue: #48.
- EXECUTION.md scenarios: none named for M3-05 in the current execution
  plan; behaviour is traced through the living `skill-registry` spec
  scenarios (each mapped to a test in `tasks.md`).

## Owner approval

None required: no new dependency (Node built-ins only), no ADR change, no
spend, no install, no GitHub settings.
