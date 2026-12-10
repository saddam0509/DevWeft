# Design: M7-02 plugin intake core (part A)

Implements the living spec `openspec/specs/plugin-intake/spec.md` (DW-012;
ADR-024; ADR-034). Settled mechanics below; no requirement changes
(`skip_specs: true`).

## Shared contracts (verbatim from the living spec / ADR-034)

- `devweft-plugin.json` manifest: `{ name, version, licence, port, protocol,
  entry, capabilities: { paths, origins, maxMemoryMb, maxTimeMs } }`; Kind 2
  (process) when `kind` is absent, Kind 1 (`'manifest'`, data only) otherwise.
- Plugin states: `quarantined | approved | running | stopped | failed |
  revoked` (host states `approved | running | stopped | failed` plus the
  intake `quarantined`/`revoked`).
- Approval shows declared capabilities before confirmation; approval is
  local-scope only via `admit()` (DW-022); on approval the tree digest is
  pinned and recomputed before each start; a Kind 2 plugin implements
  exactly one port; no automatic updates — an upgrade is a full re-intake;
  revocation by a local-scope principal stops the plugin permanently.

## Decisions

- **Reuse or migrate.** `skill_intakes` cannot hold plugin records as-is:
  `source_name` must be the quarantine folder basename (the inspector
  validates `SKILL.md` name against it), a plugin needs its manifest
  `name` + `port` recoverable, and intake listings must separate kinds.
  Migration 12 (renumbered at integration; M7-03 took 11) therefore adds one column: `kind TEXT NOT NULL DEFAULT
  'skill'` on `skill_intakes`, exposed as `kind` on `StoredSkillIntake`
  (default `'skill'` for legacy rows). Findings, approvals and scan runs are
  reused unchanged; the registry rows (`skill_registry`,
  `skill_revoked_digests`) are reused for the durable
  approved/revoked-per-port record under the plugin name. `promoteSkill` /
  activation / sync are never called for plugins (skills-only paths; the
  plugin runs from its quarantine copy).

- **Shared-path generalisation (minimal, optional params).**
  - `landSkill`: optional `kind` (`'skill'` default) stored on the intake
    row; event kind unchanged (`skill.quarantined`).
  - `inspectIntake`: optional `findings` override — when supplied, those
    findings are stored instead of the built-in inspector's (the plugin
    inspector owns plugin-specific checks; the deskewed SKILL.md findings
    would be noise). Digest/licence/status advance exactly as before.
  - `decideIntake`: optional `eventKind` (default `'skill.blocked'`) and
    optional `actor` — plugin policy passes `'plugin.blocked'`.
  - `approveSkill`: optional `eventKind` (default `'skill.approved'`) and
    optional `approvalKind` (overrides the one-click/review pick). Plugin
    approval passes `'plugin.approved'` + `'plugin'`; the one-click
    derivation stays for skills.
  - `overrideSkill`/`rejectSkill`/`verdictFor` are not reused for plugins:
    plugin approval is a single local confirmation (no override path in the
    living spec).

- **Plugin inspection (structural, in `plugins/intake.ts`).**
  `inspectPluginIntake` runs the shared `inspectIntake` seam with findings
  produced by a plugin inspector over the quarantined tree: manifest
  presence/JSON/schema/protocol/port checks, licence from the manifest
  (unknown licence → medium finding, stays quarantined pending review),
  cross-field inconsistencies between manifest `entry`/declared paths and
  the tree (entry script missing; declared read path that is a file exists
  but is not readable — relative paths never auto-resolve), and the
  generic inventory (binary files, oversize, escaping symlinks, lifecycle
  hooks) reused from the built-in inspector's file inventory but without
  the SKILL.md checks. The tree digest is `treeDigest()` from the skills
  module, identical to the skill path.

- **Approval description.** `describeForApproval(store, dataRoot, intakeId)`
  returns the manifest as landed (name, version, licence, port, protocol,
  entry, declared paths, origins, `maxMemoryMb`, `maxTimeMs`, digest, risk,
  licence) plus `warnings` and a rendered `text`. On Windows the text
  carries the reduced-isolation label (ADR-034/DW-012). When
  `capabilities.origins.length > 0` the description **states that DevWeft
  cannot restrict network to those origins and the plugin gets full network
  access**, and `approvePlugin` refuses unless `acknowledgeFullNetwork:
  true` is passed — with no state change (no approval row, status
  untouched).

- **Approval.** `approvePlugin(store, input)` requires a local human
  principal (`requireHumanPrincipal` — the module-level equivalent of the
  `admit()` local-scope gate the API enforces in part B), a valid
  inspected manifest, and no other active plugin on the same port. It
  delegates the approval row + status to `approveSkill`, then pins the
  digest on the returned manifest (`{ ...manifest, digest }`) and records
  the registry row (name + digest, `pinnedPath` = quarantine path,
  `intakeId`). Kind 1 (`'manifest'`) plugins are approvable/registrable but
  never startable (host behaviour unchanged).

- **One port per plugin.** `validateManifest` already enforces a single
  `port` ∈ the four ports. A second Kind 2 plugin on an occupied port is
  refused at approval (`PORT_OCCUPIED`) until the incumbent is revoked.

- **Upgrade = full re-intake.** `landPlugin` always creates a new intake
  row (`origin` recorded); approving the new digest supersedes the old
  registry row for that name (new active). `importPlugin` in the
  skills sense does not exist here: no approved record is ever mutated by
  landing, and re-intake of a tampered tree re-enters quarantine.

- **Re-verification before start.** `verifyBeforeStart(store, input)`
  recomputes `treeDigest` over the quarantined tree and compares with the
  pinned digest. Match → `{ ok: true }`. Mismatch → the intake status
  returns to `quarantined`, a `plugin.requarantined` event is appended, and
  `{ ok: false }` is returned; `startApprovedPlugin` then refuses
  (`DIGEST_MISMATCH`) without touching the host. Revoked digests
  (`isSkillDigestRevoked`) refuse with `REVOKED`; unknown/unapproved refuse
  with `NOT_APPROVED`.

- **Start.** `startApprovedPlugin(store, host, input)` = `verifyBeforeStart`
  + host start with the pinned manifest (digest attached, so the host's
  L0 opt-in check binds to the approval pin). One approved plugin per port
  is enforced at approval; the host's `byPort` map replaces an incumbent on
  a fresh start (M7-01 behaviour, unchanged).

- **Revocation.** `revokePlugin` requires a local human, stops the running
  plugin through the host when one is registered (`host.stopPlugin` — a new
  additive method on `PluginHost`, implemented in `host.ts`; the running
  instance is reached via the host's internal map, never a stored handle),
  marks the registry row revoked + records the revocation permanently
  (`skill_revoked_digests`), sets the intake status `revoked`, and appends
  `plugin.revoked` with name, digest, revoker, and time. A later start is
  refused (`REVOKED`) even if the same tree is re-landed — the digest stays
  revoked.

- **Errors.** `PluginIntakeError extends Error` with a `code`:
  `MANIFEST_INVALID | NOT_INSPECTED | NOT_APPROVED | REVOKED |
  DIGEST_MISMATCH | PORT_OCCUPIED | FULL_NETWORK_NOT_ACKNOWLEDGED |
  UNKNOWN_INTAKE`. Manifest validation failures at landing roll back the
  quarantine copy (no intake row).

- **Platforms.** Path copy/digest reuse the skills machinery (win32 mode
  handling identical). The approval description shows the reduced-isolation
  label on `win32` (ADR-034); all other flows are platform-neutral.

## Scenario → test map (living spec, `openspec/specs/plugin-intake/spec.md`)

| Living scenario | Test in `plugins/intake.test.ts` |
| --- | --- |
| New plugin lands in quarantine unexecuted | 'new plugin lands in quarantine unexecuted' |
| Unknown licence goes to human review | 'unknown licence stays quarantined for human review' |
| Approver sees capabilities before approving | 'approval description shows declared capabilities before approval' |
| Remote principal cannot approve | 'remote principal cannot approve a plugin' |
| Local principal approves | 'local principal approves and the digest is pinned' |
| Digest mismatch before start re-quarantines | 'digest mismatch before start re-quarantines and refuses start' |
| Matching digest starts | 'matching digest starts the plugin through the host' |
| Manifest claiming two ports is refused | 'manifest claiming two ports is refused at landing' |
| Upgrade triggers re-intake | 'upgrade is a full re-intake and does not inherit approval' |
| Revoked plugin cannot start | 'revoked plugin cannot start and stops via the host' |

Plus: full-network acknowledgement gate (mandatory warning), one approved
plugin per port, unapproved start refusal, invalid-manifest rollback,
inspected-but-high-risk refusal, and skills-smoke regression (a skill
landed via `kind` default still approves through `approveSkill`).

## Architect review (2026-12-10)

Reviewed part A (the intake core). It reuses the shared skill intake path through optional parameters, and every existing skills test still passes. Approval names the full-network acknowledgement whenever a plugin declares origins, an upgrade is always a new intake, and revocation stops the plugin through `host.stopPlugin`. The first review found a security gap: plugin rows in `skill_intakes` could be approved through skill operations. The correction makes each side refuse the other's rows (`WRONG_INTAKE_KIND`, no state change), and start requires a `plugin`-kind approval. Disabling the guard makes 4 isolation tests fail. Merged docs/foundation: M7-03 had taken migration 11, so this change's column migration was renumbered to 12. Reran: `tsc` 0 errors; `npm run check` 1379 pass / 0 fail / 4 skipped; `openspec validate --strict` valid. Part B (API routes, serve handlers, `devweft plugin` CLI) follows as M7-02b.
