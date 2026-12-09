# Design

## Context

See proposal.md for motivation. This design implements ADR-024 (DW-012) on the accepted store
(ADR-017) and isolation (ADR-022) decisions, using the tables and archive folders already named in
TECHNICAL-ARCHITECTURE.md §3. Source evidence for the inspector behaviour is the skill intake gate
(code lines cited inline): treeDigest at L13, frontmatter parsing at L31, inspect at L39, with risk
class selection at L78; checks at L96-L121 cover digest stability, each finding type, metadata
validation failures, no code execution, and post-approval tamper detection.

## Goals / Non-Goals

**Goals:** quarantine outside every agent skill path; a built-in inspector that never executes skill
code; optional scanners behind one port; a risk policy with per-digest owner override; digest
pinning with re-verification; copy-only per-task activation; revocation and rollback.

**Non-Goals:** discovery sources or marketplaces; choosing which skills a task needs (the task
contract's `skills` field, capability `task-lifecycle`); installing SkillSpector (install remains
parked); a DevWeft-written pattern scanner beyond structural checks (ADR-024 alternative D).

## Decisions

**D1 — Built-in inspector is the always-on gate; external scanners are optional adapters.**
Rationale (ADR-024): the inspector runs on every OS with zero installs, and evidence shows it
detects structure (symlink escape, executables, binaries, install scripts, lifecycle hooks, size
caps, manifest rules) without executing code. Alternatives considered: make SkillSpector mandatory
(rejected — Python/native toolchain on every machine, Windows WDAC failures, LLM-stage cost);
write a full DevWeft pattern scanner (rejected for now — duplicates SkillSpector's maintained
rules). Trade-off: prompt injection in plain prose is not reliably detected by structure checks.

**D2 — Tree digest format.** The digest is SHA-256 over lines joined by `\n` in sorted order:
`L <path> <link-target>` for symlinks, `D <path>` for directories, and
`F <path> <exec-bit 0|1> <content-sha256>` for files (gate L13-L29). Entries are read with `lstat`
(symlinks never followed); the executable bit is `mode & 0o111`. Inspector walk skips symlink
targets except to record escapes (gate L43-L64). Alternatives: a tar-style archive hash (rejected —
serialisation differences across OSes make it less portable); follow-symlink hashing (rejected —
evidence mutant shows it loses retarget detection).

**D3 — Finding ids and severity mapping.** Inspector findings reuse the gate codes:
`symlink-escape` (high), `symlink` (medium), `oversize-file` / `oversize-total` (high), `binary`
(high), `executable` (medium), `install-script` (high), `lifecycle-<hook>` / `unparsable-package-json`
(high), `no-skill-manifest` / `invalid-name` / `invalid-description` (high), `pre-approved-tools`
(medium), plus licence `unknown` requiring review (gate L39-L77, mirrored by the checks at L108-L118).
Risk: any high → high; else any medium → medium; else low (gate L78).

**D4 — Size caps.** Single-file cap 1 MiB and total cap 10 MiB, mirroring the gate constants
(`MAX_FILE = 1 << 20`, `MAX_TOTAL = 10 << 20`, gate L9). These are inspection caps, not storage
policy; the concrete numbers need lead-architect confirmation (see Open Questions).

**D5 — Owned contracts, verbatim (proposal §Shared contracts):**

- `SkillScanner.scan(path) -> { scanner, version, completed: boolean, findings: [{ id, severity: high|medium|low|info, file?, line?, message }] }`. An incomplete scan never counts as clean.
- `SkillRegistry.activate(taskId, skillIds) -> copied paths`. It refuses any skill whose digest does not match its approval.
- Event kinds `skill.quarantined`, `skill.approved`, `skill.blocked`, `skill.overridden`, `skill.revoked` and `skill.requarantined`, written to the `events` table.

**D6 — SkillSpector runs sealed, no LLM.** The adapter invokes `scan --no-llm --format json
--fail-on-incomplete` through the consumed `SandboxBackend.run(spec, 'L2')` contract (ADR-022 L2:
no network, workspace read-only, no home). With no network, SC4 uses its offline list; the optional
LLM stage is out of this change and, if ever enabled, must pass ADR-021 eligibility like any model
call. Findings land in `skill_findings` with the same row shape as inspector findings (D3).

**D7 — Consumption by name only (no restatement).** `redact()`, `log()`, `Config.get()`,
`Platform.paths()` come from `config-platform-logging`; `SandboxBackend.run(spec, 'L2')` from
`worker-execution-sandbox`; approval admission via `admit()` with the `local` scope from
`client-api-admission` (approval is local-only per ADR-018/ADR-027); task skill selection from
capability `task-lifecycle` (task contract). This change owns only the D5 contracts above.

**D8 — Data model (ADR-017 Store port; `node:sqlite`, `STRICT`, WAL, forward-only migrations).**

`skills` — one row per pinned skill digest:

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | surrogate key |
| `project_id` | INTEGER NOT NULL REFERENCES projects(id) | project scope on every row |
| `name` | TEXT NOT NULL | validated against parent folder |
| `origin` | TEXT NOT NULL | source recorded at intake |
| `licence` | TEXT NOT NULL | detected id or `unknown` |
| `digest` | TEXT NOT NULL | tree digest (D2), unique per name |
| `status` | TEXT NOT NULL | `quarantined` \| `blocked` \| `approved` \| `revoked` |
| `created_at` | TEXT NOT NULL | ISO-8601 UTC |

Keys: `UNIQUE(name, digest)`; index on `(project_id, name)`; `CHECK (status IN (...))`.
Pinned copy lives at `<data>/skills/<name>@<digest>/` (TECHNICAL-ARCHITECTURE.md §3).

`skill_findings` — inspector and scanner output, one row per finding:

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `skill_id` | INTEGER NOT NULL REFERENCES skills(id) | owner row |
| `scanner` | TEXT NOT NULL | `inspector` or adapter name |
| `version` | TEXT | scanner version; null for inspector |
| `severity` | TEXT NOT NULL | `high` \| `medium` \| `low` \| `info` |
| `code` | TEXT NOT NULL | e.g. `symlink-escape`, `lifecycle-postinstall` |
| `file` | TEXT | relative path, if applicable |
| `line` | INTEGER | if applicable |
| `message` | TEXT NOT NULL | human-readable detail |

Keys: index on `(skill_id, severity)`; index on `(skill_id, scanner)`.

`skill_approvals` — one row per human decision on a digest:

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `skill_id` | INTEGER NOT NULL REFERENCES skills(id) | |
| `digest` | TEXT NOT NULL | decision binds this exact digest |
| `kind` | TEXT NOT NULL | `approved` \| `overridden` \| `revoked` \| `rolled-back` |
| `approver` | TEXT NOT NULL | local principal identity |
| `reason` | TEXT | required for `overridden` (non-empty enforced) |
| `scan_summary` | TEXT | scanners + versions the verdict rests on |
| `created_at` | TEXT NOT NULL | ISO-8601 UTC |

Keys: index on `(skill_id, digest)`; `UNIQUE(skill_id, digest, kind)` is NOT used — multiple
decisions per digest are a valid history (approve then revoke), so ordering is by `id`/`created_at`.

Rules: `events` rows use the D5 kinds with the skill id and digest in the payload. Credentials
are never stored (ADR-017). Skill rows are project-scoped; the pooled library (DW-012 central
library across projects) is handled by recording the owning project at intake — see Open Questions.

**D9 — Activation is copy-only into the task checkout.** `SkillRegistry.activate` copies (never
symlinks) the pinned `<data>/skills/<name>@<digest>/` tree into the agent-specific path inside the
selected task's checkout, only for skills in the task contract. Before copying, it re-verifies the
digest (D2) against `skill_approvals`; a mismatch routes the skill to re-quarantine and refuses
activation. No global path is ever written.

**D10 — Platform behaviour (ADR-023).** Data roots come from `Platform.paths()` (consumed, D7):
`<data>/quarantine/` and `<data>/skills/` resolve per OS (XDG on Linux, `~/Library/Application
Support/DevWeft/Data` on macOS, `%LOCALAPPDATA%\DevWeft\Data` on Windows; `DEVWEFT_HOME` overrides
all four roots). Differences: the executable bit is POSIX-only — on Windows the digest records
exec-bit 0 for all files and `executable` medium findings rely on extension checks plus manual
review (ADR-024 lists Windows exec-bit semantics as not verified); L2 sealing on Windows is
labelled reduced isolation (ADR-022) until the opt-in WSL2 setup is used; line endings in
`SKILL.md` frontmatter are tolerated either way (gate L32 accepts `\r?\n`).

## Risks / Trade-offs

- [False negatives for prose prompt injection] → structural inspection cannot see semantics; isolation (ADR-022) and approval remain the real boundary (ADR-024 consequences). SkillSpector's pattern rules narrow the gap when installed.
- [SkillSpector not installed on some machines] → Scanner adapter is optional and its install stays parked; intake still completes on inspector findings alone (spec scenario: no external scanner installed).
- [SARIF mapping unproven] → ADR-024 marks SARIF mapping not verified; JSON is the adapter's primary format, SARIF normalisation is specified but the mapping needs a fixture test before M3.
- [Windows exec-bit absence] → digest and findings degrade to extension-based checks on Windows; labelled unverified per D10 rather than silently weaker.
- [Digest mismatch after approval] → re-quarantine on mismatch is the designed response; users lose the pinned copy until re-intake, which is preferable to syncing tampered content.

## Migration Plan

Not applicable: M0 is documentation only, no code or data exists yet. The implementing change is a
later M3 change. Rollback of that future change = revert its commits; tables are created by
forward-only migrations tracked with `PRAGMA user_version` (ADR-017).

## Open Questions

- **Q1 Project scope vs central library.** TECHNICAL-ARCHITECTURE.md §3 requires `project_id` on
  every project-scoped row, but DW-012 describes one central library shared by the scheduler across
  projects. Is `skills.project_id` the owning project at intake (shared read), or is the library
  global with project_id nullable? Needs a lead-architect decision before M3 so the store schema
  (D8) is settled.
- **Q2 Size caps.** Are the gate's 1 MiB per-file / 10 MiB total caps (D4) the product caps, or
  policy values the owner should set in Config? Configurable per project, or fixed?
- **Q3 Licence detection method.** How is a licence detected (LICENSE file parsing, frontmatter,
  filename heuristics)? ADR-024 lists licence-detection accuracy as not verified; unknown always
  routes to review, but the detector's coverage affects how often that happens.
- **Q4 SARIF normalisation details.** Which SARIF fields map to `skill_findings` columns (rule id
  → `code`, level → `severity`, location → `file`/`line`)? Needs a small fixture before M3.
- **Q5 Windows executable detection.** With no exec bit, which extensions count as executable for
  the medium finding, and is a manual-review flag needed instead on Windows (see D10)?
- **Q6 ADR-021 eligibility for a future LLM scanner stage.** If SkillSpector's LLM stage is ever
  enabled, which models pass eligibility and who pays — only raised here because the sealed
  `--no-llm` adapter (D6) deliberately avoids the question for this change.
