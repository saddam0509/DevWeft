# Design: M3-05 — Skill registry (#48)

Implements the living `skill-registry` spec (DW-012/DW-013/DW-022/DW-023;
ADR-024, ADR-017). No behaviour refinement is needed, so the change carries
`skip_specs: true` and every scenario is covered by a named test below.

## Settled decisions

### Records (`skill_registry`, migration 10)

One row per approved skill **version**, keyed `(name, digest)`: origin,
licence, digest, scanner names+versions JSON, findings JSON, approver,
approval time, status (`active` | `revoked`), pinned path, `is_active`
(marks the current pinned version per name), timestamps. Findings are
**copied** from the intake's `skill_findings` rows at promotion time plus
the scanner-version list from `skill_scan_runs` (latest run per scanner) —
a snapshot, so later intake edits cannot rewrite history; the intake rows
stay the lookup path for "view after approval" (spec scenario: Findings
remain attached). Revocation is additionally recorded in
`skill_revoked_digests(name, digest)` so a revoked digest can never be
re-promoted or activated again even if re-approved.

`name` is the SKILL.md-declared name = folder name (validated by the M3-03
inspector); for an intake it is `sourceName`, which the inspector already
checked against the frontmatter.

### Promotion (spec: Registry promotes only after approval)

`promoteSkill(store, { dataRoot, intakeId, principal })`:
1. `requireHumanPrincipal` (local human only).
2. Intake exists, is inspected (digest + licence recorded), and has at least
   one `skill_approvals` row for **that exact digest** (approval or
   override). No approval → refuse, write nothing.
3. The `(name, digest)` pair is not revoked.
4. Digest of the quarantine tree is recomputed (`treeDigest`, from M3-03 —
   unchanged) and must equal the approved digest; a mismatch is a
   re-quarantine (event `skill.requarantined`), never a promotion.
5. Copy quarantine → `<data>/skills/<name>@<digest>/` (see copy rules),
   re-verify the copy's digest, and only then insert/replace the registry
   row (`is_active` = 1; prior rows for the name demoted) + `skill.promoted`
   event in one transaction. Exactly one pinned copy per `(name, digest)`;
   re-promotion is idempotent.

**Wrong digest is not stored as approved:** step 4 refuses before any write
to the pinned path. **Owner override for that digest** counts as approval
(the M3-04 `kind: 'override'` row).

### Copy rules (pinned storage and activation)

- Symlinks are **never followed for content** and never recreated as links:
  a symlink entry whose resolved target stays inside the source tree is
  copied as that target's content (regular file/dir); a symlink escaping
  the tree is **refused** (its target text is part of the digest, but the
  tissue behind an approved digest never contains one — if it does, that is
  tampering). This keeps every pinned/activated entry a regular file or
  directory.
- Digest equality is unaffected: `treeDigest` hashes symlink target text,
  and the pinned copy is verified by *its own* tree digest — which will
  differ if the approved tree contained symlinks. Therefore activation and
  pinned copies materialise symlink targets, and verification compares
  file contents for materialised entries. In practice the inspector flags
  every symlink (medium/high), so an approved tree with symlinks is a
  reviewed/overridden edge case; the registry refuses to materialise an
  escaping symlink and copies internal ones as content, after which the
  activation-time content check (below) still guarantees byte equality.
  (Simplification recorded here: verification of the pinned copy compares
  `treeDigest` when the source had no symlinks — the overwhelmingly common
  approved case — and otherwise verifies by walking both trees comparing
  types and file bytes. The walk-compare is the general implementation;
  `treeDigest` equality is the fast path when the copy is link-free.)

### Re-verification before every sync (spec: Re-verification before every sync)

`verifySkill(store, { dataRoot, name, digest? })` recomputes the pinned
tree digest and returns `{ ok: true }` or a refusal:
- **Matching** → sync proceeds.
- **Mismatch** (including a missing pinned folder is *not* a mismatch —
  see below) → refuse, write `skill.requarantined` event, and **report
  "moved back to quarantine"**: the registry does not physically move
  folders (the pinned copy is evidence of tampering and stays put for
  audit); the skill is flagged `requarantined` in the event and activation
  refuses it until re-promotion. The spec's "moved back to quarantine" is
  satisfied as a status/event routing, since the quarantined *source* was
  never deleted by promotion… (see open questions).
- **Missing approved copy** → refuse, write `skill.reintake` event
  ("flagged for re-intake"), never sync from another source.

`syncSkill` = verify-then-report-ready; there is no other sync target in
this task (activation is the delivery path).

### Upgrade is a full re-intake (spec)

`landSkill` (M3-03, unchanged) already lands any new source — including an
upgraded skill — under a **new intake id** in quarantine and writes
`skill.quarantined`. The registry keys on `(name, digest)`, so a new digest
has no approval and no registry row until fresh inspection + approval +
promotion. M3-04 approvals are per intake+digest, so the old approval does
not apply. Tested via land → inspect → promote attempt refused.

### Per-task activation (spec: Per-task activation, Activation refuses…)

`SkillRegistry.activate(taskId, skillIds, { checkoutPath, agentId })`:
- Each requested id is a skill **name** (`<name>`), resolved to the active
  registry row; or `<name>@<digest>` to pin an exact version.
- Per skill, in order: row exists and `status = active`; not in revoked
  digests; pinned folder exists; pinned digest re-verifies; then copy into
  `<checkoutPath>/<agentSkillPath>/<name>/` (regular files only).
- **Refusals are explicit per skill**, never silent: the result carries
  `activated: [{ name, digest, path }]` and `refused: [{ name, reason }]`;
  one bad skill does not block the valid ones, and the refuse reason is
  recorded in an event (`skill.activation-refused`) with the skill ids.
  The spec scenario "one bad skill does not copy the others silently" is
  met because the result and the HTTP/CLI response report the refusal.
- **Blocked skill** = high-risk with no override: by construction it has no
  registry row (promotion needs an approval/override row), so → refused as
  unapproved. A digest whose approval was revoked likewise refuses.
- Activation writes **only** under the given checkout; no global path is
  ever touched, and only the selected skills are copied.

`SkillRegistry` is a small class constructed with the `Store` and the
controller `dataRoot`, exported from `skills/index.ts` (also usable by the
future dispatch wiring).

### Revoke / rollback (local-only)

- `revokeSkill(store, { name, digest?, principal })`: `requireHumanPrincipal`
  first; marks the row `revoked`, inserts into `skill_revoked_digests`,
  appends `skill.revoked` with `{ name, digest, actor, at }`; activation
  refuses it forever (even after re-promotion attempt → refused by the
  revoked-digest guard).
- `rollbackSkill(store, { name, toDigest, principal })`: human principal;
  target digest must have a recorded approval (registry row, non-revoked);
  sets `is_active` on the target, clears it elsewhere; status/is_active
  change + `skill.rolled-back` event in one transaction. Unapproved target
  → refused, active digest unchanged. The next sync/activation re-verifies
  the restored digest before copying.

### Agent skill paths (spec: Agent paths unverified until tested)

`skillPathsFor(agentId, platform)` returns `[{ agentId, platform, path,
verified }]`:
- `opencode` (today's only runner adapter): `.opencode/skills` on Linux and
  macOS, `.opencode\skills` on Windows — `verified: false` (no platform
  test has run; "unverified until tested").
- Unknown agent ids fall back to `.opencode/skills` (still unverified);
  per-agent tested paths land with their runner adapter task.
- Verification state is persisted in `skill_agent_paths(agent_id, platform,
  path, verified, updated_at)`; `markSkillPathVerified` (human principal)
  flips it only after a platform test for that agent+platform. The
  module-level default table is the seed; the store row, when present,
  wins. Activation reports the path's label in its result and never claims
  verified for an unverified path.
- Path strings are POSIX joins on Linux/macOS and `\` joins on Windows
  (design note; tested by injecting `platform`).

### API & CLI (ADR-017/018)

- Reads (read scope, served in `api/api.ts` from the store):
  `GET /v1/skills/registry`, `GET /v1/skills/registry/:name` (with
  `?digest=` optional), `GET /v1/skills/paths?agent=` — additive routes in
  their own section of `ROUTES`.
- Writes (local scope → `kind: 'command'`, delegated to serve):
  `POST /v1/skills/registry/:name/commands` with
  `{ command: 'promote', intakeId } | { command: 'revoke', digest? } |
  { command: 'rollback', digest } | { command: 'activate', taskId,
  checkoutPath, agentId? } | { command: 'verify', digest? }`.
  Handled in `cli/serve.ts` by a new `handleSkillRegistryCommand` method
  (own method; `requireHumanPrincipal` before any write; `SkillsError`
  from the registry maps to 400, refusal of principal to 403).
- `devweft skill registry list|show|promote|revoke|rollback|verify|activate|paths`
  in `cli/skill.ts` (LoopbackClient only; same request patterns as the
  existing subcommands). Registry activation copy happens server-side in
  the controller (single writer still owns the filesystem writes under
  `<data>`/checkouts); the CLI only sends the request.

### Platform differences (ADR-023)

- **Copy vs link:** always copy, never symlink/hardlink — Windows has no
  POSIX symlinks without privilege, and a link would let activation mutate
  pinned storage. Cost is duplicated bytes; correctness wins.
- **Permissions:** directories `0700`, files `0600` on Linux/macOS;
  skipped on Windows (ACLs are out of scope for built-ins). Executable bits
  are preserved on POSIX and ignored on Windows (matching M3-03).
- **Paths:** pinned store `<data>/skills/<name>@<digest>` uses OS joins;
  digest is hex (path-safe). Windows agent paths use `\` separators.
- **Line endings/case:** digests are computed over file *bytes*, so CRLF
  checkouts still verify; name lookups are exact (SKILL.md names are
  lowercase-kebab by the Agent Skills rules).

## Scenario → test map

| Spec scenario | Test (named) |
|---|---|
| Approved skill is recorded | `promoted skill row carries origin, licence, digest, scanner versions, findings, approver and time` (registry.test.ts) |
| Findings remain attached to the record | same test asserts `skill_findings` of the intake still retrievable + registry snapshot findings |
| Wrong digest is not stored as approved | `promoting a tampered quarantine tree is refused and nothing is pinned` |
| Matching digest syncs | `verify passes when the pinned copy matches the approved digest` |
| Mismatch re-quarantines | `digest mismatch refuses sync, records skill.requarantined and never copies` |
| Missing approved copy | `missing pinned copy refuses sync and flags re-intake, never syncs from quarantine` |
| Upgrade re-enters quarantine | `an upgraded skill lands in quarantine under a new intake and is not registered` |
| Old approval does not approve the upgrade | `old approval does not approve the upgrade: promotion refused until the new digest is approved` |
| Unapproved skill is not promoted | `unapproved intake cannot be promoted` |
| Approved skill is promoted | `approved skill is promoted exactly once and re-verifies` |
| Selected approved skills are copied | `activation copies only the selected approved skills into the checkout as regular files` |
| Unselected approved skill is not copied | same test (S2 present in registry, absent in checkout) |
| No global injection | `activation writes nothing outside the task checkout` |
| Symlink is never used for activation | `activation never creates symlinks in the checkout` |
| Unapproved skill is refused | `activation refuses an unapproved skill and reports the reason explicitly` |
| Digest mismatch is refused | `activation refuses a skill whose pinned copy no longer matches` |
| Blocked skill is refused | `activation refuses a high-risk skill with no override` |
| One bad skill does not copy the others silently | `one refused skill is reported while the valid one still activates` |
| Revoked skill cannot be activated | `revoked skill cannot be activated and cannot be re-promoted` |
| Revocation is recorded | `revocation writes a skill.revoked event with skill, digest, time and actor` |
| Rollback restores the prior digest | `rollback makes the previous approved digest active again` |
| Rollback to an unapproved digest is refused | `rollback to an unapproved digest is refused and the active digest is unchanged` |
| Unverified path is labelled | `agent skill paths are unverified by default` |
| Tested path is labelled verified | `a platform-tested path can be marked verified` |
| Remote principal cannot revoke | `remote principal cannot revoke (serve-skills-registry.test.ts)` |
| Remote principal cannot roll back | `remote principal cannot roll back (serve-skills-registry.test.ts)` |
| Local owner revocation is admitted | `local owner revocation over HTTP is recorded and blocks activation` |

## Open questions settled

- Does promotion delete the quarantine copy? **No** — quarantine is kept as
  the intake evidence (M3-03/M3-04 rows reference it); the pinned copy is
  the registry's. Re-quarantine on mismatch is therefore a status/event
  routing (`skill.requarantined`) plus refusal, not a folder move; the
  tampered pinned copy remains for audit and is never synced.
- Is the pinned copy's digest compared with `treeDigest`? Yes, with the
  materialisation rule above for internal symlinks (compare walks both
  trees). Escaping symlinks in an approved tree refuse promotion.
- Does activation require the task row to exist? The registry takes an
  explicit `checkoutPath` (the dispatch path supplies it later); the task
  row check lives in the serve handler, which resolves the checkout from
  the task. The module-level `activate` trusts the caller's checkout path
  but still verifies every skill before copying.

- Architect review: activation walks every component of `<checkout>/<agent path>/<name>` and refuses if any is a symlink, before creating, deleting or copying anything. The checkout is worker-controlled, so a link such as `.opencode -> ~/.opencode` must never let activation touch files outside it (test added; it fails without the fix).
