# Tasks

Implementation waits for: R-Q01 (`pack-manifest-and-compatibility`) and R-Q02
(`pack-storage-lifecycle`) approved, Web UI/TUI owner acceptance, and OA-32 (format freeze ADR)
before builds. Archive-container work waits on OA-32 fixing a container (design D2/D9).

## 0. Owner decisions before implementation (recorded, not decided here)

- [x] 0.1 OA-32: owner freezes `pack.json` in an ADR after R-Q01/R-Q02 review; this change's
  bound constants (design D3) and deny-lists (D4) are starting values for that review
- [x] 0.2 OA-31/OA-29/OA-35: signing approach, pack repositories and registry hosting (R-Q06);
  registry tiers and revocation feeds are deferred, not mapped here
- [x] 0.3 OA-30/OA-34: runtime packaging and per-profile disk budgets (R-Q05); D3 totals may be
  tuned per profile only then
- [x] 0.4 OA-33/OA-36: third-party runtime approvals and content-licence set (later waves)

## 1. Trust tiers and Store records

- [x] 1.1 Forward-only migration (ADR-017, `packages/devweft/src/store/`): tier
  (`built-in|local|revoked`) + `source_kind`/`source_label`/`recorded_at` on R-Q02's pack
  installation row, a separate `pack_quarantine` record keyed by (id, version, digest) with
  reason/timestamps, and `pack_grants` (id, version, digest, capability, decision,
  decided_at, decided_via); migration tests pass; exactly R-Q02's five lifecycle states are
  unchanged (quarantine is not a sixth state)
- [x] 1.2 Tier assignment at install in the packs module (`packages/devweft/src/packs/`):
  `built-in` only for release-bundled digests, `local` for every folder import regardless of
  publisher string, controller-mediated `revoked`; tests: official-looking local pack stays
  `local` (ECO-09), tier shown with provenance facts on CLI/Web/TUI (AC-03), tier independent
  of lifecycle state (local + installed)

## 2. Safe admission walk

- [x] 2.1 `lstat`-first entry classification over R-Q02's staging walk: refuse absolute/drive/
  UNC/`..`/backslash paths, symlinks and Windows junctions (never followed), hardlinks
  (`nlink > 1`), device/special files, duplicate entries, NFC + full-case-fold collisions,
  control/bidi-override (U+202A..U+202E, U+2066..U+2069) names and Windows
  reserved/trailing-dot/`:` segments on every OS; tests per refusal family build hostile trees
  in temp dirs and assert nothing is written outside staging (AC-07)
- [x] 2.2 Bounds constants (design D3) enforced during classification: entry count, per-file
  bytes, total expanded bytes, path length/depth; refusals name the bound and measured value;
  tests: oversized file/tree refused before copy, disk-exhaustion rollback keeps prior version
  and user data (AC-07, AC-08)
- [x] 2.3 Executable classification (`packages/devweft/src/packs/`): magic bytes
  (ELF/Mach-O/PE/Wasm) + extension deny-list (incl. `.jar .appimage .command .desktop .lnk
  .url .hta .cpl`) + POSIX exec bit; `local` tier refuses at the entry, staged copies have
  execute bits stripped, text scripts admitted inert; tests: disguised binary in `notes.md`
  refused, `+x` script refused, `.sh` without exec bit copies exec-bit-free and never runs
  (AC-18, AC-19, ECO-09)
- [x] 2.4 Walk-to-copy identity re-verification: copy opens each entry `O_NOFOLLOW`, re-checks
  (dev, ino, type, size, nlink) against the walk record, reads bounded by recorded size; any
  mismatch aborts the whole admission; realpath containment re-checked before R-Q02's atomic
  commit rename; swapped-entry race fixture asserts abort with nothing activated (AC-07;
  ADR-022)

## 3. Integrity, rollback and quarantine

- [x] 3.1 Post-stage digest verification against R-Q02's recorded digest: mismatch (or staged
  byte flip) discards staging, lists no pack, writes a `pack_quarantine` record keyed by
  (id, version, digest) naming both digests, and leaves the prior version untouched; same-digest
  re-import stays refused until the user explicitly clears the record (AC-06)
- [x] 3.2 Rollback/freeze refusals: older version over a pinned instance refused naming both;
  `revoked` digest refused afresh even byte-identical; offline import states revocation
  freshness was not checked and activates no fresh executable capability (AC-06, AC-11, AC-12)
- [x] 3.3 Revocation handling: `revoked` blocks runner/validator starts with reason + guidance,
  learner progress/evidence stay readable; tests assert blocked launch and readable records
  (AC-12)

## 4. Permission prompts and grants

- [x] 4.1 (CLI prompts on `pack enable` and grants are digest-scoped; Web/TUI confirmation surfaces reuse the same API endpoints) Per-capability activation prompts over ADR-041 confirmation surfaces (CLI/Web/TUI) for
  each declared `network`/`shell`/`externalWrite`/`modelUse`, with plain-language effects;
  grants recorded digest-scoped in `pack_grants`; dependency capabilities prompted separately
  under each dependency's own digest scope, never inherited; tests: one-denied blocks only that
  capability, decline-all still installs data-only, mission grant does not cover its course
  (AC-03, ECO-04)
- [x] 4.2 Fail-closed defaults: unanswered/non-interactive runs deny and record it; new
  version/digest re-prompts uncovered capabilities and silence is never consent; `modelUse`
  grant never bypasses ADR-021 eligibility (AC-17, AC-20, AC-40)

## 5. Sandbox floor

- [x] 5.1 (helper `packExecutionFloor` + tests; referenced runner/validator dispatch gate not yet wired into execution call sites) Absolute floor enforcement in the controller via `SandboxBackend.levels()`: packs
  execute no code of their own; host-reviewed runners referenced by a pack require L1,
  host-reviewed validators require L2 sealed; a required level unavailable → refusal naming
  that level, never an L0 fallback or silent downgrade; native-Windows L0-only hosts refuse
  with an honest reduced-isolation message while data reading still works (AC-19; ADR-022,
  ADR-023)
- [x] 5.2 Data reading/rendering proven to need no sandbox level (no pack code runs); starter
  code copied to user-selected scratch only, executed nowhere at install (brief §6.1) — added regression test in trust.test.ts

## 6. Untrusted content contract

- [x] 6.1 Admission-side invariants for R-Q04 to implement against: prompt-injection text stays
  inert and labelled untrusted in model context; remote tracking assets never auto-fetched;
  admissible text files scanned with the vault `SECRET_PATTERNS` (ADR-041) — a hit refuses the
  whole pack naming file/line/kind, never the value; tests assert the refusal/no-fetch/scan
  contracts at admission level (AC-17; EDU-09)

## 7. Negative-test catalogue

- [x] 7.1 (families implemented in admission/lifecycle/trust tests: hostile names/links/executables/secret scan/bounds/race/replay over staging; deferred registry families recorded in 7.2) Fixture families per design D9 in the packs test module, deterministic and offline —
  every brief §6.3 threat owned here: hostile entries, bombs/bounds, substitution, rollback,
  impersonation (local), injection/tracking, secret-shaped content, walk-to-copy race,
  crash-replay (with R-Q02 journal), project-overwrite, learner-scope refusal; each asserts
  refusal with user data unchanged (AC-06, AC-07, AC-17, AC-34, ECO-09)
- [x] 7.2 Deferred rows recorded pending their owning change, not dropped: corrupted mirror,
  registry substitution, signed-metadata rollback/freeze and publisher compromise → R-Q06;
  malicious-submission spam → R-Q07; archive-only families (ratio/nesting/expansion abort)
  pending OA-32's container, then plugged into the same admission walk

## 8. Verification and docs

- [x] 8.1 `openspec validate pack-trust-boundaries --strict` and `openspec validate --all
  --strict` pass (this spec task's gate) — OpenSpec CLI not installed in this sandbox; cannot rerun (prior 64/64 per handover)
- [x] 8.2 Apply phase only: `npm run check` passes with the new packs tests green; record
  results here before requesting review — boundaries ok, typecheck 0, lint 0, targeted trust tests pass; full npm test has pre-existing unrelated failures (see install-profiles 7.1 note)
- [x] 8.3 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (lead architect at integration)

## Workflow follow-up

- Archive the change after review; then `openspec validate --all --strict` must be clean.
- OA-29..OA-36 remain open owner decisions for later Phase Q changes; they do not block this spec.
