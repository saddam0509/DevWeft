# Proposal

## Why

DevWeft packs (§3 of the ecosystem brief) need a safe local lifecycle before any registry exists: a professional must be able to install only the learning content they choose, see what it costs in disk space, and remove it again without ever losing their own projects, progress or evidence (brief §4, ECO-01, ECO-02, ECO-05). This change specifies that lifecycle locally — install, remove, clean and local import — on the existing store and data roots, with no network, no publishing and no new dependency.

## What Changes

- **Pack state model.** Five durable user-facing states — `available`, `installed`, `active`, `disabled`, `removable` — owned by the controller through the existing Store. Illegal transitions are refused with the reason.
- **Staged, verified install.** Local import from a folder (`pack.json`, JSON only — never YAML, owner decision 2026-12-14; archive import deferred until OA-32) is measured, previewed with disk sizes, approved, staged, verified and atomically committed. The pack digest is computed by this lifecycle and recorded in the Store and lock record — never in `pack.json`. The same id/version/digest is one shared immutable copy with references, never duplicated.
- **Reference-aware remove and clean.** Removal refuses packs that other packs depend on or that active learning work pins. `clean` previews reclaimable bytes as a dry run by default; only the explicit `clean --apply` deletes, and then only unreferenced content inside managed roots — never user work or evidence.
- **Measured storage accounting.** Sizes are measured on disk, unknown sizes are shown as unknown (never zero), reused bytes are counted once, and insufficient disk fails before any mutation.
- **Storage views.** The Web UI and the TUI show per-pack state and size plus managed totals (packages, staging, cache), distinguishing safe-to-reclaim content from user-owned state that pack tools never delete.
- **`devweft pack` CLI verbs.** `list`, `install --from <path>`, `remove`, `clean` (dry-run default; `clean --apply` applies). `list` reads the Store read-only through the controller and never writes; every mutating verb goes through the single-writer controller.

No network download, registry, signing, publishing or install profiles are introduced here; those wait on the owner decisions listed under Sequencing.

## Capabilities

### New Capabilities

- `pack-storage-lifecycle`: local pack install/import/remove/clean, the five-state lifecycle, reference-aware cleanup, measured disk accounting, and the storage views and CLI verbs that expose it.

### Modified Capabilities

- None. This change adds behaviour inside the existing Store, platform data roots, CLI, Web UI and TUI without changing their existing requirements.

## Impact

- **Future code (not this spec task):** a new packs module under `packages/devweft/src/` (import, staging, lifecycle), Store tables via a forward-only migration, `packages/devweft/src/cli/pack.ts`, a storage view in `packages/web/src/`, and a pack view in `packages/devweft/src/tui/`. Pack content itself belongs to R-Q01's manifest contract and later content changes.
- **No new dependency** (ADR-028): the existing SQLite Store (ADR-017), the existing platform data roots (ADR-032) and the existing fail-closed JSON validation pattern are reused. Manifests are JSON (`pack.json`), never YAML.
- **No network by default, no paid services, no publishing** (ADR-021). Remote fetch, registry metadata and signing are later changes.
- **Sequencing:** builds start after the Web UI and TUI are owner-accepted and after R-Q01 (`pack-manifest-and-compatibility`) is approved, per the expansion plan §3a.

## Traceability

- **PRD:** DW-026 (interactive learning paths: packs are how missions/courses reach the learner), DW-025 (packaged specialist integrations use the same lifecycle).
- **ADRs:** ADR-013 (one controller/store authority, modular reuse), ADR-021 (no unexpected paid or network use; unknown fails closed), ADR-022 (bounded, isolated handling of untrusted pack files), ADR-028 (no new dependency without owner review; validation gates), ADR-041 (Web UI/TUI surfaces). Relies on ADR-017 (Store port) and ADR-032 (data roots).
- **Brief:** §4 (local package management and storage governance), §10.1 (storage manager), §10.4 (illustrative CLI); ids ECO-01, ECO-02, ECO-04, ECO-05, ECO-08, ECO-11; acceptance AC-01, AC-03, AC-04, AC-07, AC-08, AC-09, AC-10, AC-13, AC-14, AC-15.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** first-run clean install and restart reconciliation (an interrupted install must reconcile without corrupting the previous version).
- **Programme:** R-Q02 (depends on R-Q01), Phase Q.

## Sequencing and approvals

- **Owner approval required before the dependent builds, not before this spec:** OA-32 (freeze the `pack.json` format in an ADR) gates R-Q02 builds. OA-29 (pack repositories), OA-31 (signing), OA-35 (registry hosting) gate later remote work; OA-30 (runtime packaging) and OA-34 (disk budgets per profile) gate R-Q05; OA-36 (content licences) gates published content. This change decides none of them.
- Spec-only now; implementation after Web UI/TUI acceptance (expansion plan §3a).

## Out of scope

- The `pack.json` schema itself, compatibility ranges and dependency resolution (R-Q01).
- Trust, review states, signing, revocation and quarantine behaviour (R-Q03, gated on OA-31).
- Registry discovery, remote download, updates and publishing (OA-29, OA-35; later Phase Q changes).
- Installation profiles and numeric disk budgets (R-Q05; OA-30, OA-34).
- Learning runtime behaviour, missions and progress semantics (R-Q04 and Phase P changes); this change only guarantees their data is never stored inside removable pack directories.
- Archive import (deferred until OA-32 fixes a container; no container or digest sidecar is assumed from R-Q01) and export/import bundles for sharing installed packs (brief §5.3, later wave) — `install --from` here covers importing a local source folder only, not a locked bundle with provenance checks.
