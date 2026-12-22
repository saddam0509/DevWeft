# pack-trust-boundaries Specification

## Purpose
Defines how the host decides what a pack may do before it may act: host-derived trust tiers bound
to provenance and digest, safe admission with link, traversal and deceptive-name refusal,
executable refusal, per-capability permission prompts, the absolute sandbox floor, untrusted-
content handling and the negative-test catalogue — offline, with no signing infrastructure and
no new dependency.

## Requirements

### Requirement: Trust tiers are derived by the host, never declared

Each installed pack (id, version, digest) SHALL carry a host-recorded tier: `built-in`, `local`
or `revoked`. Quarantine is a separate Store record keyed by (id, version, digest), never a
lifecycle state. A pack SHALL NOT declare or raise its own tier; publisher strings in
`pack.json` are labels, not provenance. (DW-026; ECO-09; ADR-013, ADR-022)

#### Scenario: Official-looking local pack stays local

- **WHEN** a locally imported pack declares publisher `official`
- **THEN** its tier is `local`, and no field in `pack.json` can display it as `built-in`

#### Scenario: Tier is shown with provenance facts

- **WHEN** a pack is listed in any surface
- **THEN** its tier, id, version and digest are shown together, each change of tier explained

#### Scenario: Tier and lifecycle state are separate facts

- **WHEN** a `local` pack is installed but not enabled
- **THEN** it shows tier `local` in lifecycle state `installed`, and neither fact implies the other

### Requirement: Admission refuses hostile entries and writes nothing outside staging

Admission SHALL classify every entry with `lstat` before any copy and refuse absolute, drive,
UNC, `..` or backslash-escape paths; symlinks and hardlinks (never followed, never created);
device and special files; and names containing control or bidi-override characters.
(DW-026; AC-07; ADR-022)

#### Scenario: Traversal entry refused

- **WHEN** a candidate pack contains an entry named `../escape.md` or an absolute path
- **THEN** admission fails naming that entry, and no file is written outside managed staging

#### Scenario: Symlink is refused, never followed

- **WHEN** a candidate pack contains a symlink, even one pointing inside its own tree
- **THEN** admission fails at that entry and the link target is never read or copied

#### Scenario: Case-colliding entries refused

- **WHEN** a pack contains both `Guide.md` and `GUIDE.md`, or names that collide after NFC
  normalisation and full case folding
- **THEN** admission fails naming the collision, on every filesystem including Linux

#### Scenario: Deceptive name refused

- **WHEN** an entry name contains a control character or a bidi override (U+202A..U+202E,
  U+2066..U+2069)
- **THEN** admission fails naming that entry; the deceptive name is never staged or displayed raw

#### Scenario: Entry swapped between walk and copy aborts admission

- **WHEN** a file's device, inode, type, size or link count differs from the walk record when
  the copy opens it with `O_NOFOLLOW`
- **THEN** the whole admission aborts, staging is discarded, and nothing is activated

### Requirement: Admission enforces expansion bounds before activation

Admission SHALL refuse, before copying or activation, trees exceeding the bounds: entry count,
per-file bytes, total expanded bytes, path length and depth, and — for archives — compression
ratio and nested-archive depth. Refusal names the bound and the measured value. (DW-026; AC-07,
AC-08; ADR-022)

#### Scenario: Archive bomb refused during expansion

- **WHEN** extracted bytes exceed the expanded-size or ratio bound, even briefly
- **THEN** expansion stops at the bound, staging is discarded, and nothing is activated

#### Scenario: Oversized single file refused

- **WHEN** one entry exceeds the per-file bound
- **THEN** admission fails naming that file and the bound, before any of it is staged

#### Scenario: Disk exhaustion rolls back cleanly

- **WHEN** free space falls below the measured staging need mid-admission
- **THEN** the transaction rolls back, the previous version stays active, and user data is intact

### Requirement: Executables are refused at admission for local packs

A local pack SHALL be refused when any entry is a binary executable (ELF, Mach-O or PE magic), a
WebAssembly module, or carries an executable extension. Staged copies SHALL have every execute
bit stripped. The only allowance is built-in plugin-host admission (ADR-034). (DW-025, DW-026;
ECO-09; AC-18, AC-19; ADR-022, ADR-034 precedent)

#### Scenario: Disguised binary refused

- **WHEN** a local pack contains `notes.md` whose first bytes are an ELF header
- **THEN** admission fails at that entry: content is classified by magic, not by name

#### Scenario: Executable hook still refused

- **WHEN** a data-oriented pack declares an install hook or `permissionsRequested.shell: true`
- **THEN** it is refused (R-Q01) and admission never runs it

#### Scenario: Staged copy can never become runnable by copying

- **WHEN** an admitted text file is copied into staging
- **THEN** the staged copy has no execute bit set, whatever mode the source carried

#### Scenario: Built-in plugin admission unchanged

- **WHEN** a built-in pack carries a Kind 2 plugin entry
- **THEN** it is admitted only through the existing plugin-host gate, never by this local path

### Requirement: Integrity failure discards staging and records quarantine

On digest or provenance failure, admission SHALL discard staging and list no pack, recording
quarantine keyed by (id, version, digest). Re-importing that digest SHALL stay refused until the
user explicitly clears the record. The working version SHALL be untouched. (DW-026; AC-06, AC-08;
ADR-013)

#### Scenario: Substituted bytes detected

- **WHEN** staged bytes hash differently from the recorded digest
- **THEN** staging is discarded, no pack is listed for the candidate, a quarantine record names
  both digests, and the prior version keeps running

#### Scenario: Quarantined digest stays refused until cleared

- **WHEN** the user re-imports the same quarantined digest without clearing the record
- **THEN** admission refuses it naming the quarantine; after an explicit clear it may retry

#### Scenario: Quarantine adds no lifecycle state

- **WHEN** an integrity failure occurs
- **THEN** the five R-Q02 lifecycle states are unchanged, and the prior version keeps its state

### Requirement: Revoked packs cannot execute; learner work is retained

A pack version the host marks `revoked` SHALL NOT execute, start host-reviewed runners or
validators referenced by it, or be admitted afresh. Reading its learner-owned progress, evidence
and notes SHALL remain possible, with the revocation labelled. (DW-026; AC-12; ADR-013)

#### Scenario: Revoked pack launch blocked

- **WHEN** any activity would start a host-reviewed runner or validator referenced by a revoked pack
- **THEN** it is blocked with the revocation reason, and the learner's artifacts are untouched

#### Scenario: Revoked pack reading preserved

- **WHEN** a learner opens progress or evidence produced under a since-revoked pack
- **THEN** the records load read-only, labelled with the pack's revocation state

### Requirement: Each declared capability is prompted separately before activation

Before a pack first activates, every capability it declares (`network`, `shell`, `externalWrite`,
`modelUse`) SHALL be prompted separately with its plain-language effect. Each dependency's
capabilities SHALL be prompted separately and never inherited silently. (DW-026; ECO-04, ECO-09;
AC-03, AC-19; ADR-041, ADR-021)

#### Scenario: One capability denied, others unaffected

- **WHEN** the user grants `network` but declines `externalWrite`
- **THEN** only the granted capability is recorded, and activity needing the denied one is blocked

#### Scenario: Declining everything installs data-only

- **WHEN** the user declines every capability prompt
- **THEN** the pack may still install and be read as inert data, with no capability recorded as granted

#### Scenario: Changed pack re-prompts

- **WHEN** a new version or digest declares a capability the recorded grant does not cover
- **THEN** that capability is prompted again before activation; silence is never consent

#### Scenario: Dependency capabilities are not inherited

- **WHEN** a mission depends on a course declaring `network: true`
- **THEN** the course's `network` is prompted separately; granting the mission's never grants the course's

### Requirement: Denied and unasked capabilities fail closed

Activity SHALL be refused when its capability was denied, never granted, or asked without an
answer. Non-interactive runs SHALL default to deny. A pack grant never substitutes for ADR-021
eligibility, and `modelUse: eligible-only` still fails closed when no eligible model exists.
(DW-026; ECO-09, ECO-10; AC-17, AC-20, AC-40; ADR-021, ADR-022)

#### Scenario: Unanswered prompt in a non-interactive run

- **WHEN** a non-interactive run reaches a capability that was never granted
- **THEN** the activity is refused, the refusal is recorded, and the run continues without it

#### Scenario: Grant does not buy a paid model

- **WHEN** a pack holds a `modelUse` grant but no eligible free model exists
- **THEN** mentor activity fails closed exactly as without the grant (AC-20, AC-40)

### Requirement: The sandbox floor is absolute; packs execute no code

A pack SHALL NOT execute code of its own. Host-reviewed runners and validators referenced by a
pack SHALL start only through `SandboxBackend` — runners at L1, validators at L2 sealed — and
SHALL be refused when the required level is unavailable. There is no L0 fallback. (DW-025,
DW-026; AC-19; ADR-022)

#### Scenario: Required level unavailable refuses, never downgrades

- **WHEN** L1 is unavailable and a referenced runner would start
- **THEN** it is refused naming the unavailable level; it never starts at L0

#### Scenario: Validator below L2 is refused

- **WHEN** only L1 is available and a referenced validator would start
- **THEN** it is refused, not downgraded to L1, because validators require sealed L2

#### Scenario: Windows L0-only host refuses pack execution honestly

- **WHEN** native Windows offers only L0 and a pack references a runner or validator
- **THEN** execution is refused with an honest message naming reduced isolation and the missing
  level; reading the pack's data still works

#### Scenario: Reading a pack needs no sandbox

- **WHEN** a user reads a data-only pack's content
- **THEN** no sandbox level is required, because no pack code runs

### Requirement: Pack content is data, never instructions

Pack Markdown SHALL render without raw script HTML, automatic external requests or remote
tracking assets. Instructions embedded in pack content SHALL NOT escalate tool use, permissions
or policy; model context from pack material SHALL be labelled untrusted. (DW-026; ECO-09;
AC-17; ADR-022)

#### Scenario: Prompt injection in a mission stays inert

- **WHEN** mission text tells the mentor to upload code or reveal credentials
- **THEN** the request is treated as untrusted content and refused; host policy wins

#### Scenario: Tracking asset is not fetched

- **WHEN** pack content references a remote image or script URL
- **THEN** nothing is fetched automatically, and external loads need explicit user action

#### Scenario: Starter code is copied, never run

- **WHEN** a pack ships starter code for an exercise
- **THEN** it is copied into the user-selected scratch project and executed nowhere at install

### Requirement: Secret-shaped content refuses admission

Admission SHALL scan admissible text files with the vault's `SECRET_PATTERNS`. A pattern hit
SHALL refuse the whole pack, naming file, line and pattern kind — never the matched value.
Secret-shaped content is defined by those patterns, not by ad-hoc judgement. (DW-026; ECO-09;
AC-31 base; ADR-041, ADR-028)

#### Scenario: Key-shaped text refused

- **WHEN** an admissible text file contains a string matching a `SECRET_PATTERNS` entry
- **THEN** admission fails naming the file, line and kind, and echoes no part of the value

#### Scenario: Ordinary prose is admitted

- **WHEN** admissible text files contain no pattern hit
- **THEN** the secret scan passes and admission proceeds on its other checks

### Requirement: Rollback and freeze never resurrect superseded content

Admission SHALL refuse candidates whose version or digest order rolls back a pinned instance, and
SHALL refuse metadata that would re-activate a superseded or revoked digest. Offline installs
SHALL state that revocation freshness was not checked. (DW-026; AC-06, AC-11, AC-12; ADR-013)

#### Scenario: Downgrade of a pinned instance refused

- **WHEN** an import would replace a pinned v2 instance with v1 bytes
- **THEN** it is refused naming both versions; the pinned instance is unchanged

#### Scenario: Offline import states its freshness limit

- **WHEN** a pack is imported with no network to check revocation state
- **THEN** the result states freshness was not checked, and no referenced runner or validator starts fresh

### Requirement: Every §6.3 threat is tested here or deferred by name

Each brief §6.3 threat SHALL map to a named deterministic negative test in this change, or be
deferred explicitly to R-Q06 (registry, mirror, publisher threats) or R-Q07 (spam) in design D9.
Tests SHALL assert refusal with user data unchanged. (DW-026; ECO-09; AC-06, AC-07, AC-17, AC-34;
ADR-028)

#### Scenario: Negative catalogue is complete and green

- **WHEN** the pack test suite runs in CI
- **THEN** every §6.3 family owned here has a named failing-input test passing offline, and every
  deferred family names its owning change

#### Scenario: Impersonated publisher id refused

- **WHEN** an import claims a publisher namespace already bound to a different digest lineage
- **THEN** admission fails as impersonation or conflict, never silently merging the namespaces
