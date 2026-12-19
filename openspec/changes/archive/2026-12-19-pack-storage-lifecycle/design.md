# Design

## Context

This change specifies the local pack lifecycle from the ecosystem brief §4 ([MODULAR-LEARNING-COMMUNITY-ECOSYSTEM](../../../docs/requirements/MODULAR-LEARNING-COMMUNITY-ECOSYSTEM.md)), reconciled in [LEARNING-EXPANSION-PLAN](../../../docs/planning/LEARNING-EXPANSION-PLAN.md) §3a (programme row R-Q02, depends on R-Q01). The `pack.json` schema, compatibility rules and dependency resolution belong to R-Q01; trust states, signing and quarantine belong to R-Q03. This design owns only storage: where pack bytes live, how lifecycle state is stored, and how install/remove/clean stay safe.

Existing facts this design builds on (verified in the codebase, 2026-12-14):

- Data roots are resolved per platform by `packages/devweft/src/platform/roots.ts` (ADR-032): `config`, `data`, `logs`, `cache` under `DEVWEFT_HOME`/XDG/Application Support/AppData, created owner-only. There is no `state/` or `packages/` root today; the brief's §4.2 tree is illustrative, not a migration instruction.
- Durable state lives in the SQLite Store behind its port (ADR-017, `packages/devweft/src/store/`): WAL, single writer, forward-only migrations. The controller is the only writer.
- There is **no JSON-schema validator library** in `packages/devweft` (only `ink` and `react`). Existing validation is hand-rolled and fail-closed: `config/schema.ts` declares key specs and **generates** the published JSON Schema document so they cannot drift, and `plugins/manifest.ts` rejects unknown fields before any use. R-Q01 must follow that pattern; this change adds no dependency (ADR-028).
- CLI verbs live in `packages/devweft/src/cli/<verb>.ts`; the Web UI is React over loopback HTTP/JSON+SSE (ADR-018/019); the TUI is Ink (ADR-020). Renderers never touch the filesystem directly.

## Goals / Non-Goals

**Goals:** a five-state local lifecycle with measured disk accounting; staged, atomic, idempotent install from a local folder (archive import deferred until OA-32, D6); reference-aware remove and dry-run-first clean that can never delete user work or evidence; storage views and `devweft pack` CLI verbs over the same controller contract.

**Non-Goals:** the `pack.json` schema and resolver (R-Q01); trust/review/signing/revocation (R-Q03, OA-31); remote fetch, registry cache refresh and updates (OA-29, OA-35); install profiles and numeric disk budgets (R-Q05, OA-30, OA-34); learning runtime and progress semantics (R-Q04/Phase P). Those are listed as open questions, not decided here.

## Decisions

### D1. Five visible states, three stored

Stored states (Store rows): `installed`, `active`, `disabled`. Derived visible states: `available` (known from a local source or, later, a catalogue, but no installed copy) and `removable` (stored `installed`/`disabled` with reference count zero and no pin). Deriving `removable` keeps the label always true: a pack stops being removable the moment anything references it, with no state row to forget to update.

| Stored | Visible | Meaning |
|---|---|---|
| — | `available` | No installed copy on this machine |
| `installed` | `installed` | Verified copy present, not enabled, still referenced or not yet offered for removal |
| `active` | `active` | Enabled/in use by the learning runtime |
| `disabled` | `disabled` | Installed but not enabled |
| `installed`/`disabled`, refs = 0, unpinned | `removable` | Eligible for `remove` |

Transitions: `available → installed` (install/import), `installed → active` (enable, checked by R-Q01/R-Q03 contracts), `active → disabled`, `disabled → active`, `installed|disabled → removed` (remove, refs = 0 only). Anything else is refused with the current state and the blocking reason. `removed` deletes the row and the directory together (D4).

### D2. Layout under the existing data root

Pack bytes are **data**, not config and not cache: they must survive cache cleanup and be deletable without touching config.

```text
<data>/packs/<publisher>.<name>/<version>-<digest12>/   immutable installed copy (read-only; digest12 is a derived label)
<cache>/pack-staging/<transaction-id>/                  staging copies, disposable
```

Learner state (progress, evidence, notes) stays wherever Phase P puts it — never inside `packs/`, so `remove` cannot reach it by construction. Projects stay in user project paths. Roots come from `resolvePaths()`; nothing adds a fifth root or moves `DEVWEFT_HOME` contents.

### D3. Store tables, single writer, journal

One forward-only migration adds two tables (ADR-017):

- `pack_installations(id, version, digest, state, measured_bytes, created_at, updated_at)` — unique on (id, version, digest). `digest` is computed by R-Q02 at install and recorded here and in the R-Q01 lock record; it is never present in `pack.json`.
- `pack_references(pack_id, pack_version, pack_digest, referrer_kind, referrer_id, pinned)` — referrer is another pack (dependency) or a learning instance/project pin from R-Q04. Reference count is `COUNT(*)` here; there is no cached counter to drift.

The pack digest is **never in `pack.json`** (R-Q01): R-Q02 computes it at install and records it in `pack_installations.digest` and in the lock record R-Q01 defines. No sidecar digest file is assumed or created (the `<version>-<digest12>` directory name is a derived storage label only). Verification always compares a freshly computed digest against this recorded value.

All transitions run in the controller process inside Store transactions, serialized per pack id. Install/import/clean each write a journal row (`pack_operations`) before touching the filesystem: `planned → staging → verified → committed | rolled-back`. Startup reconciliation is **report-only, limited to the `<cache>/pack-staging/` subtree**: it replays incomplete journals and reports problems (a committed DB row whose directory is missing is an operator-visible failure, never silently "installed"; an orphan staging tree is reported for `clean --dry-run`, or deleted only inside that staging subtree). It never touches `<data>/packs/` or any user data. The previous working version is never touched until the new copy commits, so an interrupted update leaves the old version active (AC-09).

**Alternative rejected:** filesystem-as-truth with a sidecar index. Two writers (copy process + DB) race; the journal makes the DB the authority and the filesystem reconcilable.

### D4. Install/import transaction

1. **Measure and stage-copy.** Walk the source folder, rejecting absolute/`..` paths, case-colliding entries on case-insensitive filesystems, files over the R-Q01 bounds, and — for the staging copy itself (brief §6.2) — hardlinks, device/special files and **all symlinks, never followed**, even links pointing inside the tree. Every entry is classified with `lstat` before any copy. Compute the digest (R-Q02 computes it; it is never read from `pack.json`) and the measured expanded bytes. Declared sizes in `pack.json` are never trusted for accounting.
2. **Plan.** Show id/version/digest, measured expanded bytes, bytes already present (shared copy reused, D5), net new bytes, peak staging bytes (= expanded bytes), free space now and after, and every reference this install would add. Unknown external-tool/kernel requirements are shown as estimates, never bundled silently (full tool plans belong to R-Q01/R-Q05). Refuse before any mutation if free space < peak.
3. **Approve.** The user confirms the exact plan (CLI prompt or UI confirm). No approval, no mutation — the same posture as ADR-041's reviewed-overlay confirmation.
4. **Stage and verify.** Copy into `<cache>/pack-staging/<tx>/` under the D4.1 entry rules, then validate `pack.json` through R-Q01's fail-closed validator, and verify the staged tree's freshly computed digest matches the recorded digest in `pack_installations` and the lock record (D3; the digest is never in `pack.json` and no sidecar is assumed). Re-check containment with `realpath` before activation. Any failure deletes staging, records `rolled-back`, and changes nothing else.
5. **Commit.** Atomic `rename` of the staged tree into `packs/…`, then the Store transaction inserting the installation row and references. If the rename succeeds but the process dies before the DB commit, the directory has no Store row and is never visible as installed; report-only startup reconciliation (D3) surfaces it as an unreferenced orphan for an explicit `clean --apply` — it is not auto-adopted and not auto-deleted from `packs/`.
6. **Idempotence.** Installing the same id/version/digest that is already installed is a no-op success reporting the existing copy and zero new bytes (AC-10). A different digest for the same id/version is a conflict shown to the user, never an overwrite.

### D5. Sharing and reference counting

One immutable directory per (id, version, digest). Two missions needing the same Git course share that directory; each adds a `pack_references` row (AC-04). `remove` decrements only the caller's reference; bytes are deleted when the count reaches zero and the pack is not pinned. No hardlinks from the shared store into writable project folders (brief §4.2): learner copies are regular copies, so editing a project file can never corrupt shared pack content.

### D6. Local import sources: folder only; archive import deferred until OA-32

`devweft pack install --from <path>` accepts a folder containing `pack.json`. Archive import is **deferred until OA-32**: this change defines no container (the brief's `.dwpack` is illustrative only), assumes none is defined by R-Q01, and adds no extraction code or dependency for it (ADR-028). When OA-32 later fixes a container, import must plug into the same pipeline (measure → plan → stage → verify → commit) with bounded extraction, traversal/link/bomb rejection, and verify-before-activation (AC-07), landing only in staging, never extracted in place.

### D7. Remove and clean

- **`remove <id>`** (D1 transitions): refuses when the pack is `active`, when its reference count is > 0, or when a learning instance pins it — listing every blocker by name. On success it removes the reference, and deletes the directory only at count zero. User data is unreachable by construction (D2); the command prints what it will delete and how many bytes before doing it.
- **`clean`** defaults to a dry run (`--dry-run`); applying requires the explicit `clean --apply` flag after the preview (no bare non-dry-run form). Candidates, each with measured bytes: packs in `removable` state the user selects, orphan staging trees (D3), and pack-download cache entries. `clean` never selects: referenced/pinned packs, anything under the data root outside `packs/` and the pack staging/cache subtrees, project paths, or paths that fail the `realpath`-inside-managed-root check. Deletion verifies the managed root again immediately before each `rm` (symlink-race defence, ADR-022). Windows file locks make a delete fail loudly and leave the row for retry — never a silent skip (ADR-023).

### D8. Measured accounting, honest unknowns

`list` and both storage views show, per pack: state, measured bytes, version and digest prefix. Totals distinguish: installed packs (each digest counted once), staging, cache, and "not measured by pack tools" (core, projects, external toolchains — shown as separate estimates or not at all, never folded into pack totals). A size that cannot be measured is displayed as `unknown`, never `0` (brief §4.1/§4.3; ADR-021's unknown-is-not-zero posture). Reclaimed bytes are measured before deletion and reported after; the dry-run figure and the applied figure must match or the difference is explained.

### D9. Surfaces over one contract

- **CLI:** `devweft pack list [--json]`, `install --from <path> [--yes]`, `remove <id>`, `clean [--dry-run]` (dry-run default; `clean --apply` applies), plus `pack storage` totals in the same output family. `list` reads the Store read-only through the controller and never writes; every mutating verb (`install`, `remove`, `clean --apply`) goes through the single-writer controller. Read-only verbs never create roots or refresh metadata.
- **Web UI:** a storage view (Control Center area) listing packs with state/size and the totals from D8, with confirm-after-preview for remove/clean — ADR-041. It reads and mutates only through the loopback controller API (ADR-018); no renderer filesystem access.
- **TUI:** a plain-text pack/storage list with the same figures; works non-TTY, no colour required (ADR-020).

### D10. Validation reuses the existing pattern

R-Q01 owns the `pack.json` schema. This change consumes it through a port and adds no validator: the hand-rolled, fail-unknown-fields pattern of `plugins/manifest.ts` plus the generated-schema-document approach of `config/schema.ts` (schema doc and runtime validator generated from one declaration, tested against each other). Lifecycle code additionally enforces containment, size bounds and digest equality itself, so a permissive manifest can never widen storage behaviour.

## Risks / Trade-offs

- [Crash between rename and DB commit leaves an orphan directory] → journal + report-only startup reconciliation limited to `<cache>/pack-staging/` (D3); orphans reported by `clean --dry-run`, never auto-activated, never auto-deleted from `<data>/packs/`.
- [Windows locks block deletion of an in-use pack] → delete fails loudly, row remains, retry after the consumer closes; state stays visible (D7).
- [Case-insensitive filesystems (default APFS/NTFS) collide two pack entries] → case-folded duplicate check during measure (D4); Linux-only assumptions forbidden (ADR-023).
- [Archive import deferred until OA-32] → folder import ships the full safety pipeline first; no container is assumed from R-Q01, and a later container plugs into the same staging path (D6).
- [Digest computation cost on large packs] → computed once at install by R-Q02 and recorded in `pack_installations` and the lock record (never in `pack.json`); activation verification compares a freshly computed digest against that recorded value (R-Q03 may strengthen this).

## Migration Plan

No packs exist yet, so there is no user data to migrate. The Store migration is forward-only and additive (ADR-017); rolling back the code leaves the two tables dormant and `packs/` inert. Existing `DEVWEFT_HOME` layouts are untouched — `packs/` and `pack-staging/` are new subdirectories created on first use under the existing owner-only roots (ADR-032).

## Open Questions

- **OA-32** freeze of the `pack.json` format in an ADR after R-Q01 review — gates the build, not this spec. Archive import is deferred until OA-32 fixes a container (D6); R-Q01 is not assumed to define one or a digest sidecar.
- **OA-34** numeric disk budgets per profile and **OA-30** runtime packaging — R-Q05; this spec shows measured bytes and free space, and enforces no invented limits.
- **OA-29 / OA-31 / OA-35** pack repositories, signing/trust updates and registry hosting — later changes (R-Q03, R-Q06); nothing here fetches, verifies signatures or publishes.
- **OA-33 / OA-36** third-party learning installs and content licences — later changes; local import treats every pack as untrusted data regardless (ADR-022).
