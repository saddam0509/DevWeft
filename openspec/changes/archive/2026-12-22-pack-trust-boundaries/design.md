# Design

## Context

See proposal.md for motivation. Facts this design builds on (verified 2026-12-14):

- R-Q01 (`pack-manifest-and-compatibility`) froze `pack.json`: closed `permissionsRequested`
  (`network`, `shell`, `externalWrite`, `modelUse: none|eligible-only`), pack-relative path
  bounds (≤ 512 chars, no `..`, no absolute),≤ 256 KiB manifest,≤ 256-entry arrays, and the
  author-facts/host-metadata separation. This change consumes that contract; it adds no manifest
  fields.
- R-Q02 (`pack-storage-lifecycle`) froze storage: digest computed at install and recorded in
  `pack_installations`/`pack_references`/`pack_operations` (never in `pack.json`), staged copy
  with `lstat` classification rejecting hardlinks, device/special files and **all symlinks,
  never followed**, case-collision checks, `realpath` containment before activation, atomic
  rename commit. Archive import is deferred until OA-32 fixes a container; R-Q02's D6 requires
  any later container to plug into the same pipeline (measure → plan → stage → verify → commit)
  with bounded extraction. This change owns the *entry policy* that pipeline enforces, so folder
  staging now and archive extraction later share one rule set.
- `SandboxBackend` (`packages/devweft/src/sandbox/index.ts`, ADR-022) offers L0/L1/L2 probed
  honestly: L0 always (labelled "reduced isolation"), L1 = bubblewrap/Seatbelt where available,
  L2 sealed available exactly when L1 is; native Windows offers L0 only. Its established
  fail-closed pattern (refuse symlinked protected paths via `lstatSync` only, never follow) is
  the house style for link refusal here.
- Plugin admission already exists and is not reused as a widening path: Kind 2 processes run
  only behind `plugin-host`/`plugin-intake` (approval, digest gate, `verifyBeforeStart`,
  `revokePlugin`) — this boundary refuses pack-carried executables instead of routing them there.
- There is no JSON-Schema library and no archive library in `packages/devweft`; validation is
  hand-rolled fail-closed (ADR-031/ADR-034 precedents; R-Q01 D9). No new dependency (ADR-028).

## Goals / Non-Goals

**Goals:** one admission entry policy (folder now, archive later) that refuses hostile entries
before anything is staged outside managed roots; host-recorded trust tiers, a separate
quarantine record and revocation bound to the installer-computed digest; executable refusal by
content classification; per-capability prompts (dependencies included) with digest-scoped
grants; an absolute sandbox floor under every host-reviewed runner/validator a pack references;
and a deterministic negative-test catalogue covering every brief §6.3 threat or deferring it by
name.

**Non-Goals:** signing, TUF/Sigstore, key custody, registry metadata and revocation feeds
(OA-29/OA-31/OA-35, R-Q06); the archive container format (OA-32 — this spec fixes only the entry
policy an extraction must obey); runtime packaging and numeric disk budgets (OA-30/OA-34);
third-party runtimes (OA-33); content licences (OA-36); the learning runtime, rendering and
runner mechanics (R-Q04 — this change gates *whether* they may run, not how they work);
publishing (R-Q07).

## Decisions

### D1. Trust tiers are host records on (id, version, digest), never manifest fields

One forward-only Store migration extends R-Q02's pack tables (ADR-017): the tier lives on the
installation row — `trust_tier ∈ {built-in, local, revoked}` — plus provenance facts recorded
by the host (`source_kind: bundled|folder`, `source_label`, `recorded_at`). The digest it
binds to is R-Q02's installer-computed digest, never read from `pack.json` (R-Q01 D8), so a
tier can never be self-asserted or transplanted onto different bytes.

- `built-in`: assigned only to packs bundled with a core release (digest recorded at release
  time). The only tier whose executables may enter existing plugin-host admission (D4).
- `local`: assigned to every user-imported folder pack, whatever its publisher string claims.
- `revoked`: assigned by an explicit, controller-mediated operator action (revocation is a
  decision, not an inference); referenced runners/validators blocked, learner records
  readable (spec). Registry-fed revocation arrives with R-Q06/OA-31; no feed format is
  decided here.

**Tiers vs lifecycle states.** Tier and lifecycle are orthogonal facts. Lifecycle is exactly
R-Q02's five states (`available`/`installed`/`active`/`disabled`/`removable`); tier says where
the bytes came from and whether execution is blocked. A `local` pack can be `installed`,
`active` or `disabled`; a `revoked` pack keeps whatever lifecycle state it had and simply
cannot execute while revoked. **Quarantine is not a tier and not a sixth lifecycle state**: it
is a separate Store record (`pack_quarantine`) keyed by (id, version, digest) with reason and
timestamps. An integrity failure discards staging and lists no pack (R-Q02's rolled-back
behaviour); re-importing the same digest stays refused while the record exists and succeeds
only after the user explicitly clears it. The working version's row, tier and state are
untouched throughout.

Registry tiers from brief §6.1 (official / reviewed community / community / private) are
**deferred, not mapped**: inventing their names now would collide with R-Q06's namespace and key
decisions (OA-29/OA-31). When they land they are additive tier values recorded by the host from
authenticated registry metadata bound to the digest — the same binding rule, more values.

### D2. One admission walk, `lstat` first, links never followed

Admission classifies the candidate tree before copying anything, reusing R-Q02 D4's walk and the
sandbox's `lstatSync`-only discipline:

1. Walk with `lstat` per entry; record type, size, relative path. An entry that is a symlink,
   (on Windows) a junction/reparse point, a hardlink (`nlink > 1` for regular files), or a
   device/FIFO/socket/special file fails admission naming that entry.
2. Normalise each relative path and refuse: absolute paths, drive letters, UNC prefixes, any
   `..` segment, backslash separators, `:`-bearing segments (ADS/portability), segments with a
   trailing dot or space, and Windows reserved names (`CON`, `PRN`, `AUX`, `NUL`, `COM1`–`COM9`,
   `LPT1`–`LPT9`) — on every OS, so a pack admitted on Linux cannot become a Windows escape.
   Refuse any name containing a control character (U+0000–U+001F, U+007F) or a bidi override
   (U+202A–U+202E, U+2066–U+2069): deceptive names are never staged, displayed raw or allowed
   to spoof extensions in listings.
3. Collision-check names after NFC normalisation plus full case folding (`toUpperCase`/
   `toLowerCase` round-trip, so `ß`/`SS`-class folds are caught, not just `toLowerCase`
   equality) over the full relative path set; any collision fails (the default APFS and NTFS
   filesystems are case-insensitive and Unicode-normalising; Linux-only tolerance would just
   defer the failure). The NFC-folded form is also what gets staged, so the stored name is
   unique by construction.
4. Only then copy into host-created staging (R-Q02). The walk recorded `(dev, ino, type,
   size, nlink)` per entry; the copy opens each entry with `O_NOFOLLOW`, re-`fstat`s the open
   descriptor and requires all five to match the walk record, bounding every read by the
   recorded size — a swapped, grown or relinked entry aborts the whole admission and staging
   is discarded (the walk-to-copy race is closed by identity, not by re-walking). Containment
   is still re-checked with `realpath` immediately before the atomic commit rename (ADR-022).
   Staging directories are created by the host, never extracted from the candidate.

When OA-32 fixes a container, extraction feeds this same walk from an in-memory entry list:
entries are classified before any byte is written, written only into staging, and the D3 bounds
apply during expansion (below). No second extraction policy is written later.

### D3. Bounds are one constants block; archive expansion is bounded while it runs

Starting values (reviewer-tightenable under OA-32, one place, like R-Q01 D6):

| Bound | Value | Notes |
|---|---|---|
| Entries (files + dirs) | ≤ 4 096 | counted during the walk |
| Single file | ≤ 64 MiB | by `lstat` size, before copy |
| Total expanded size | ≤ 512 MiB | also R-Q02's peak-staging estimate for the free-space preflight |
| Path length | ≤ 512 chars | aligns with R-Q01 path bound |
| Depth | ≤ 16 directory levels | |
| Archive compression ratio | ≤ 100 : 1 | expansion aborts the moment it is exceeded |
| Nested archive depth | ≤ 2 | deeper nesting refused (archives inside packs are otherwise inert data, never recursively extracted) |

Folder import enforces the first five during classification (nothing copied yet). Archive
extraction additionally enforces ratio and nesting **incrementally**: a counting writer aborts
as soon as any bound is crossed, staging is discarded, and the journal records `rolled-back`
(R-Q02). Bounds are checked before activation, never trusted from declared sizes (R-Q01 D8).

### D4. Executables are classified by content, refused for `local` tier

Classification runs on every regular file during the walk (first ≤ 4 KiB read):

- **Binary magic:** ELF (`7f 45 4c 46`), Mach-O (incl. fat `cafebabe`), PE (`MZ` with `PE\0\0`
  offset), WebAssembly (`00 61 73 6d`) → executable.
- **Executable extension (deny-list):** `.exe .dll .so .dylib .com .scr .msi .deb .rpm .pkg
  .elf .bat .cmd .ps1 .vbs .wsf .reg .jar .appimage .command .desktop .lnk .url .hta .cpl` —
  the Windows set is the exec-bit analogue where no exec bit exists; `.jar`/`.appimage` cover
  the runnable-archive hole, `.desktop`/`.command`/`.lnk`/`.url`/`.hta`/`.cpl` cover the
  launch-by-opening-a-file hole on each OS.
- **POSIX execute bit:** any set exec bit on a regular file.

For `local` tier, any hit refuses admission at that entry (spec), and every staged copy has
all execute bits stripped regardless — defence in depth, so even an admitted text file can
never become runnable merely by being copied (spec). The single allowance: `built-in` packs
carrying an entry point enter the existing `plugin-host`/`plugin-intake` admission unchanged
(ADR-034) — this change adds no new executable path beside it.

Text scripts (`.sh`, `.py`, `.js`, `.ts`, … with no exec bit and no binary magic) are admitted
as **inert content**: copied as starter code into the user-selected scratch only (brief §6.1),
never executed during install, activation or rendering — consistent with D6, packs execute no
code of their own, so starter code runs only if the *learner* runs it in their own scratch,
outside pack machinery. A `pack.json` `entrypoint` naming a script changes nothing: data packs
have no install hooks (R-Q01 D5, AC-18), and a shebang line is content, not a grant.

### D5. Permission prompts are per capability, grants are digest-scoped records

Activation gate, after admission and before the pack becomes `active` (R-Q02 D1 transitions):
for each capability the manifest declares true in `permissionsRequested` (R-Q01's closed set —
`network`, `shell`, `externalWrite`, `modelUse: eligible-only`), prompt separately with the
capability's plain-language effect (reuse ADR-041's confirm-after-preview surfaces: CLI prompt,
Web/TUI confirm; never a renderer filesystem call). Record each answer in a `pack_grants`
table: `(pack_id, pack_version, pack_digest, capability, decision ∈ {granted, denied},
decided_at, decided_via)`. The gate walks the resolved dependency graph (R-Q01): each
dependency's declared capabilities are prompted separately, under that dependency's own
(id, version, digest) scope — a grant for a mission never inherits to its course, and vice
versa (spec). Rules:

- Scope is the digest: new bytes (version or digest change) re-prompt any capability not already
  granted for that exact digest. Grants never transfer across digests.
- No answer = no grant: non-interactive runs default to deny and record `denied` for the run;
  declining everything still allows data-only install/read (spec).
- Grants gate *capability*, never *eligibility*: at run time ADR-021's deterministic eligibility
  still decides model/provider use; a `modelUse` grant with no eligible free model fails closed
  in free-only mode exactly as R-Q01's spec already requires (AC-20/AC-40).
- `network`/`shell`/`externalWrite` grants enable only the scoped sandbox spec (D6) and
  controller checks (ADR-013/ADR-022); they are never shell strings, argv is built by the host.

### D6. Sandbox floor is absolute: packs execute no code of their own

A pack **SHALL NOT execute code** (learning-primitives contract): pack content is data, and any
runnable behaviour a pack references must be a **host-reviewed runner or validator** — built-in
operations or approved deterministic exercise runners governed elsewhere (brief §3.1, §6.1),
admitted through the existing capability/plugin contracts, never code carried by the pack.
Those start only through `SandboxBackend`, at an absolute floor:

| Activity | Required level | Unavailable → |
|---|---|---|
| Read/render data | none (no pack code exists to run) | n/a |
| Host-reviewed runner referenced by a pack | L1 | **refused**, naming L1 |
| Host-reviewed validator referenced by a pack | L2 sealed | **refused**, naming L2 |
| Anything on an L0-only host (native Windows) | — | **refused** with an honest reduced-isolation message (AC-19) |

There is **no L0 fallback and no silent downgrade**: when the required level is unavailable
(probe via `SandboxBackend.levels()`, one source of truth — `LevelInfo.available`/`reason`),
the activity is refused with the reason. A pack may not request below the floor, and a
higher-level request is honoured only where that level probe passes. This is stricter than
`plugin-host`'s Windows L0 by design: plugins are maintainer-approved Kind-2 processes, while
packs are untrusted by default (ECO-09) — on native Windows, referenced runners and validators
simply do not run until opt-in WSL2 isolation exists, and the message says so honestly
(ADR-022, ADR-023).

### D7. Content handling hooks (render/run separation is R-Q04's, the contract is this spec's)

Admission guarantees the invariants R-Q04 rendering must keep: content is classified data
(markdown/images/questions may render; starter code is copied, never run at install; embedded
instructions are labelled untrusted in model context, host policy wins — spec). This change does
not write the renderer: it fixes the contract now so R-Q04's safe-rendering work (sanitised
markdown, no raw script HTML, no automatic remote loads, explicit external-link handling, CSP)
has normative requirements to implement against, and negative tests (D9) ready to reuse.

### D8. Rollback, freeze and offline freshness

- **Rollback:** admission refuses a candidate that would replace a pinned instance with an older
  version or a superseded digest (R-Q01 lock pin, R-Q02 references), naming both sides. A
  `revoked` digest is refused afresh even if re-imported byte-identical.
- **Freeze:** without an authenticated metadata stream (OA-31 pending) there is nothing to freeze
  against; the local analogue is digest pinning — activation re-computes the digest and compares
  it with the recorded value (R-Q02 D4.4), and any mismatch discards staging and writes the
  quarantine record (D1). When R-Q06 adds signed metadata, rollback/freeze protection
  (monotonic counters/expiry per brief §6.2) binds in the same place.
- **Offline freshness:** local folder import cannot check revocation state; the result states so
  (spec), and D5 grants for a freshly imported pack never enable executable activity in the same
  session without the floor check passing — data reading is unaffected, mirroring brief §5.3.

### D9. Negative-test catalogue: every §6.3 threat tested here or deferred by name

Deterministic, offline, `node:test` fixtures beside the packs module (house style). Each owned
family builds a minimal hostile tree in a temp dir and asserts refusal + unchanged user data.
Brief §6.3 lists 17 threats; the local threat families are owned here, the rest are deferred
to the change that owns their surface — nothing is silently dropped:

| Brief §6.3 threat | Disposition |
|---|---|
| Hostile archive | **Here** (once OA-32 lands): D2 entry policy + D3 bounds over the container; folder equivalents tested now — `../`, absolute, drive, symlink-in-tree, hardlink, device file, case/NFC twin, reserved name, bidi/control name |
| Corrupted mirror | **R-Q06**: mirror integrity is a registry property; locally, the digest check (D8) covers substituted bytes |
| Unsigned substituted update | **R-Q06** for registry updates (OA-31 signing); **here** for the local analogue — staged-byte-flip fixture, quarantine record, no pack listed |
| Rollback / frozen metadata | **R-Q06** for signed-metadata freeze/rollback protection; **here** for local pin/rollback refusals (D8) |
| Compromised publisher | **R-Q06**: namespace/key-compromise handling is registry governance; **here**: a local pack can never raise its own tier, whatever its publisher string claims |
| Prompt injection | **Here**: injection text in mission markdown stays inert, labelled untrusted (spec) |
| Hidden tracking pixel | **Here**: remote-asset markdown asserts no automatic fetch (render contract, R-Q04 implements) |
| Malicious exercise runner | **Here**: a pack carries no code to run (D6); referenced-runner-below-floor fixture asserts refusal |
| Secret leakage | **Here**: `SECRET_PATTERNS` scan of admissible text (D4a); a hit refuses the whole pack naming file/line/kind, never the value |
| Package-ID impersonation | **Here** (local): namespace already bound to a different digest lineage refuses; registry-level impersonation **R-Q06** |
| Untrusted dependency | **Here**: dependency capabilities prompted separately, never inherited (D5); unresolved graph refuses per R-Q01 |
| Filesystem race | **Here**: entry swapped between walk and copy aborts on dev/ino/type/size/nlink mismatch under `O_NOFOLLOW` (D2.4) |
| Disk exhaustion | **Here**: bounds + free-space preflight fixtures (D3) |
| Duplicate execution after crash | **Here with R-Q02**: kill mid-admission → journal reconcile, no partial activation, no double-run |
| Active project overwritten | **Here**: admission writes only inside managed staging/packs roots; traversal fixtures assert no outside write |
| Student assessment leakage | **Here** (boundary): pack requesting learner-scope paths beyond its grant refused; assessment-mode policy itself is Phase P (`learning-assessment-portfolio`) |
| Malicious submission / AI-generated spam | **R-Q07**: submission pipelines, CI authoring checks and publish gates are the authoring change's surface (AC-34) |

Fixtures live with the apply phase; archive-only rows activate when OA-32's container lands
and are recorded as pending in tasks.md, not silently dropped.

### D4a. Secret-shaped content is defined by the vault's patterns

"Secret-shaped" is not left to judgement: admissible text files are scanned with the existing
vault leak guard's `SECRET_PATTERNS` (`packages/devweft/src/vault/leak-guard.ts`, ADR-041 D2 —
`openai-key`, `google-api-key`, `github-token`, `slack-token` shapes) via the same matching
discipline as `scanDiffText`. A hit refuses the **whole pack** at admission, naming file, line
and pattern kind — never the matched value (spec). What is **not** scanned: binary-classified
files (already refused by D4) and files above the text-scan size — oversized "text" is refused
by D3 bounds instead. This is a leak-shape gate, not a general exfiltration proof: a pack can
still contain secrets in shapes no pattern knows, which is exactly why packs are untrusted
data (ECO-09) and why credentials never enter pack content in the first place (ADR-041).

### D10. No new dependency; reuse, don't parallel-build

Admission reuses R-Q02's staging/journal/containment, R-Q01's validator and bound constants
style, the sandbox module's `lstat` discipline and `levels()` probe, and ADR-041 confirmation
surfaces. Node built-ins only (`node:fs` `lstat`/`realpath`, `node:crypto` digests already used
by R-Q02). Any future archive/TUF/Sigstore library is a separate owner-approved change
(OA-31/OA-32, ADR-028).

## Platform differences (ADR-023)

- **Case collisions:** enforced on all OSes (APFS/NTFS defaults), not only where the host
  filesystem is insensitive — a pack must be portable.
- **Reserved names, trailing dot/space, `:` segments:** refused on all OSes for the same reason.
- **Exec bit:** POSIX only; Windows relies on the extension deny-list (D4). Junctions/reparse
  points surface via `lstat` like symlinks and are refused identically.
- **Sandbox floor:** Linux/macOS L1/L2 as probed; native Windows L0-only → referenced runners
  and validators refused with an honest reduced-isolation message (D6). No L0 fallback, no
  silent downgrade anywhere (ADR-022).

## Risks / Trade-offs

- [Extension deny-list gaps (novel installers, `.app` bundles)] → Magic-byte classification is
  the primary gate; extensions are defence-in-depth. `.app` directories contain Mach-O inside,
  which the walk still classifies per file.
- [Exec-bit refusal rejects legitimate course scripts authors ship with `+x`] → Fail-closed and
  trivially fixed by the author (clear the bit); starter code still copies and students can run
  it themselves in their scratch. Revisit only with R-Q04 runner evidence.
- [Case-fold refusal on Linux angers authors with `README.md`+`readme.txt` trees] → Both files
  fold to different names (`readme.md` ≠ `readme.txt`); true twins are genuinely ambiguous on
  two of three platforms, so refusing everywhere is the honest rule.
- [Bounds too tight for media-heavy packs] → One constants block (D3) for OA-32 review to tune;
  per-file/total split lets datasets be separate packs instead of one giant pack (brief §4.2).
- [Quarantine on any digest mismatch may alarm users after benign copies] → The recorded digest
  is computed from the staged copy itself (R-Q02), so mismatch means real divergence; staging is
  discarded, no pack is listed, the message names both digests and the remedy (clear the
  quarantine record, then re-import), and the prior version keeps working.
- [Permission prompts become click-through fatigue] → Per-capability but digest-scoped and
  remembered; only *new* capabilities on *new* bytes prompt again (D5).

## Migration Plan

Spec-only task. Apply phase: one forward-only migration (ADR-017) adding the tier assignment
and `pack_grants`; no packs exist yet, so no backfill. Rolling back the code leaves the columns
dormant and `packs/` inert (R-Q02 precedent). Archive-container families (D9) stay pending until
OA-32.

## Open Questions (owner decisions — not decided here)

- **OA-32:** freeze `pack.json` and any archive container in an ADR; the D3 numbers and D4 lists
  are proposed starting values for that review. Archive negative fixtures wait on the container.
- **OA-31:** signing approach, trust root and key custody (TUF/Sigstore) — gates any
  registry-fed tier, provenance signature or revocation feed (R-Q06). This spec's tiers are
  local/host-derived only and decide none of it.
- **OA-29 / OA-35:** pack repositories, organisation and registry hosting — gate R-Q06's
  official/reviewed/community/private tiers and metadata binding.
- **OA-30 / OA-34:** runtime packaging and per-profile disk budgets — affect how large the D3
  total bound may grow per profile (R-Q05); not decided here.
- **OA-33:** third-party runtimes (Pyodide etc.) a lab pack may later *require* — each is a
  separately approved install, never admitted as pack-carried executable content under D4.
- **OA-36:** content licences — the tier/licence display separation (R-Q01) stands regardless;
  licence sets change only which strings validate.
- Reviewer-tightening candidates (not owner decisions): the exact D3 numbers, whether `.reg`
  stays on the deny-list, and grant-record retention after pack removal (proposed: grants die
  with the installation row; re-import re-prompts).
