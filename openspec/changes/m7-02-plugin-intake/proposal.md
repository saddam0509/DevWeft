# Proposal: M7-02 plugin intake core (part A)

## Why

ADR-034 and the living `plugin-intake` spec require every plugin to arrive
through the skill-intake path — quarantine, inventory, licence check,
tree-digest pinning, local-scope approval, and revocation — but M7-01
delivered only the host core accepting an already-approved manifest. Without
intake, no plugin can be approved, pinned, re-verified before start, or
revoked. This change implements the intake core module (part A of M7-02);
the loopback API routes, serve handlers, and CLI are a later task (M7-02b).

## What Changes

- New `packages/devweft/src/plugins/intake.ts`: `landPlugin` (quarantine via
  the shared skill landing path, manifest validation, tree digest),
  `describeForApproval` (declared paths, origins, limits, port, and the
  mandatory full-network warning when origins are declared),
  `approvePlugin` (local human principal only; `acknowledgeFullNetwork: true`
  required when the manifest declares origins; one approved plugin per port;
  digest pinned on the manifest), `verifyBeforeStart` (re-hash; mismatch
  returns the intake to quarantine and refuses start), `revokePlugin` (stops
  via the host, record revoked), and `startApprovedPlugin` (verified start
  through the host).
- An upgrade is a full re-intake: `landPlugin` never mutates an approved
  record, and a new digest does not inherit the prior approval (DW-012;
  ADR-024; ADR-034).
- The shared skill path is generalised minimally with optional parameters
  (`landSkill` kind, `inspectIntake` findings seam, `decideIntake`
  event-kind + actor options, `approveSkill` event-kind + kind override);
  every existing skills test keeps passing unchanged in behaviour.
- Store migration 12 adds `kind TEXT NOT NULL DEFAULT 'skill'` to
  `skill_intakes` (and exposes `kind` on the stored row type): plugin records
  reuse `skill_intakes`/`skill_findings`/`skill_approvals`/`skill_registry`
  with `kind = 'plugin'`; existing rows default to `'skill'`.
- Plugin approval records are written through the skill registry rows under
  the plugin name (name + digest), so revocation is durable
  (`skill_revoked_digests`) and one-port-per-plugin is enforced against
  active entries. The API/CLI surface is unchanged.

## Capabilities

### Modified Capabilities

- (none — the behaviour is already specified in the living spec
  `openspec/specs/plugin-intake/spec.md`; `skip_specs: true`. Every
  living-spec scenario is mapped to a named test in `design.md`.)

## Traceability

- PRD: DW-005 (extensible providers and harnesses), DW-012 (evolving
  capabilities library), DW-022 (professional quality), DW-023 (cost and
  privacy — never-labelled-safe verdicts, redacted output).
- ADRs: ADR-034 (plugin interface), ADR-024 (skill intake — shared path),
  ADR-017 (durable store — single writer; the controller runs intake),
  ADR-018 (admission — local-scope-only approval), ADR-022 (worker
  isolation / sandbox levels), ADR-033 (logging/redactor).
- GitHub issue: #61.
- EXECUTION.md scenarios: none (no EXECUTION.md rows name plugin intake).

## Out of scope

Part B (M7-02b): loopback API routes, serve handlers, and CLI commands for
plugin intake/approval/start/revoke. Pinning a plugin tree into
`<data>/plugins/` (approved plugins run from their quarantine copy, exactly
as skills run from theirs until promoted). External scanner runs for
plugins (the built-in inspector findings are recorded; external scanners
stay a skills surface). Any change to `api/`, `cli/`, or serve wiring.

## Owner approval required

None: no new dependency (Node 24 built-ins only), no ADR change, no spend,
no install, no GitHub settings change. Application development was
authorised 2026-12-09 (ADR-038).
