# Proposal

## Why

Phase Q needs the trust boundary before any pack can be installed, activated or run: R-Q01 froze
what a pack *declares* and R-Q02 froze how its bytes are *stored*, but neither decides what the
host may *trust*. Brief §6 requires that community packs are hostile inputs until validated — a
signature proves provenance, not safety; review, permission and execution eligibility are distinct
checks. This change specifies the host-derived trust tiers, safe admission (the entry policy later
applied to archive extraction), per-capability permission prompts, executable refusal, the
per-pack sandbox floor and the negative-test catalogue, so R-Q04 (runtime) and R-Q06 (registry)
build on one frozen boundary instead of inventing their own. Owner decisions: manifests are JSON
(`pack.json`), never YAML (2026-12-14); no new dependency; no network by default; no publishing.

## What Changes

- **Host-derived trust tiers.** Each installed pack id/version/digest carries a tier recorded by
  the host in the Store — `built-in` (bundled with a core release), `local` (imported from a local
  folder by the user) or `revoked` (execution blocked, learner work retained) — orthogonal to
  R-Q02's five lifecycle states. Quarantine is a separate Store record keyed by
  (id, version, digest), not a lifecycle state. A pack can never declare or raise its own tier,
  however official its publisher string looks. Registry tiers (official / reviewed community /
  community / private) arrive with R-Q06 under OA-29/OA-31/OA-35 and are not decided here.
- **Safe admission, link-free and bounded.** The admission walk (folder staging now; archive
  extraction when OA-32 fixes a container) rejects absolute/drive/UNC paths, `..` and backslash
  traversal, symlinks and hardlinks (never followed, never created), device/special files,
  duplicate and case-colliding entries (NFC + full case folding), deceptive control/bidi names
  and Windows reserved names; the copy re-verifies each entry's identity under `O_NOFOLLOW`
  before reading. Oversized trees — entry count, per-file and total expanded size, path
  length/depth, compression ratio — are refused before anything is written outside managed
  staging or activated.
- **Executables refused unless admitted elsewhere.** Binary executables (ELF/Mach-O/PE magic,
  executable extensions incl. `.jar`/`.appimage`, `.wasm`, any POSIX exec bit) are refused at
  admission for local packs, and staged copies have execute bits stripped. The only allowance
  is the existing plugin-host admission (ADR-034) for built-in packs, which this change does
  not widen. Scripts ship as inert content, never run on install.
- **A permission prompt per declared capability.** Before activation, each capability a pack —
  and each of its dependencies, separately, never inherited — declares (`network`, `shell`,
  `externalWrite`, `modelUse` — R-Q01's closed set) is prompted with its plain-language effect;
  grants are recorded per id/version/digest, denial blocks that capability, and
  non-interactive runs default to deny. A grant never substitutes for ADR-021 eligibility.
- **Absolute sandbox floor; packs execute no code.** A pack carries no runnable code of its own.
  Host-reviewed runners and validators it references start only through `SandboxBackend` —
  runners at L1, validators at L2 sealed — and are refused when the required level is
  unavailable. There is no L0 fallback: on L0-only hosts (native Windows) referenced activity
  is refused with an honest reduced-isolation message. Reading data needs no sandbox.
- **Content is data, never instructions.** Markdown renders safely (no raw script HTML, no
  automatic external requests); embedded prompt instructions cannot escalate tools or policy;
  starter code is copied into a user-selected scratch only.
- **Negative-test catalogue.** Every brief §6.3 threat maps to a named deterministic negative
  test asserting refusal with user data unchanged, or is deferred by name: registry, mirror and
  publisher-compromise threats to R-Q06, malicious-submission spam to R-Q07. Secret-shaped
  content is defined by the vault's existing `SECRET_PATTERNS` scan.

Out of scope (later changes): signing/TUF/Sigstore and key custody (OA-31, R-Q06), registry
repositories and hosting (OA-29/OA-35), the archive container format (OA-32), runtime packaging
and disk budgets (OA-30/OA-34), third-party runtimes such as Pyodide (OA-33), content licences
(OA-36), the learning runtime itself (R-Q04) and publishing (R-Q07).

## Capabilities

### New Capabilities
- `pack-trust-boundaries`: host-derived trust tiers bound to provenance, the safe-admission entry
  policy, executable refusal, per-capability permission prompts, the per-pack sandbox floor,
  untrusted-content handling, honest offline freshness and the negative-test catalogue.

### Modified Capabilities
- (none) — this change gates R-Q02's `installed → active` transition and R-Q01's declared
  permissions, but changes no existing requirement text.

## Impact

- **Code (later apply):** admission/trust logic in R-Q01/R-Q02's new `packs/` module
  (`packages/devweft/src/packs/`), a forward-only Store migration recording tiers and grants,
  permission prompts over the existing CLI/Web/TUI confirmation surfaces (ADR-041), and the
  sandbox floor check in the controller before any runner starts (ADR-022 `SandboxBackend` port
  reused unchanged). No new dependency (ADR-028): Node built-ins only.
- **Traceability:** PRD DW-025 (capability-based activation) and DW-026 (learning packs);
  ADRs ADR-013 (single controller authority), ADR-021 (free-only, unknown fails closed),
  ADR-022 (worker isolation), ADR-028 (no unreviewed dependency; validation gates), ADR-041
  (confirm-after-preview surfaces). Brief ids: ECO-04, ECO-09, ECO-10, ECO-11; EDU-09 (prompt
  injection); AC-03, AC-06, AC-07, AC-12, AC-15, AC-16, AC-17, AC-18, AC-19, AC-20, AC-34,
  AC-35, AC-40.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** none yet (new capability); the sandbox
  scenario (all processes start only through `SandboxBackend`) is exercised by the floor check.
- **Owner approval:** none required for this spec. OA-29..OA-36 gate the later builds named above
  and are recorded as open decisions in design.md, not decided here.
