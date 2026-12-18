# Tasks

Implementation waits for: R-Q01 `pack-manifest-and-compatibility` approved (the `pack.json` contract this consumes), Web UI/TUI owner acceptance, and OA-32 (format freeze ADR) before builds. All sizes measured; no budget numbers invented before OA-34.

## 0. Owner decisions before implementation

- [x] 0.1 OA-32: `pack.json` format frozen in an ADR after R-Q01 review; archive container fixed there before any archive import (design D6; R-Q01 defines neither a container nor a digest sidecar)
- [x] 0.2 OA-34/OA-30 noted as later (R-Q05): no numeric disk budgets or profile logic in this change

## 1. Store and layout

- [x] 1.1 Forward-only migration: `pack_installations`, `pack_references`, `pack_operations` journal via the Store port (`packages/devweft/src/store/`); migration tests pass, and restart reconciliation is report-only within `<cache>/pack-staging/` — it never touches `<data>/packs/` or user data
- [x] 1.2 Managed layout under existing data roots: `<data>/packs/<id>/<version>-<digest12>/` read-only copies (digest recorded in the Store/lock record, never in `pack.json`; no sidecar), `<cache>/pack-staging/<tx>/` (`packages/devweft/src/platform/` reuse, `packages/devweft/src/packs/`); owner-only roots honoured, no fifth root, path tests per OS

## 2. Lifecycle core

- [x] 2.1 Five-state model (`available`/`installed`/`active`/`disabled`/`removable` derived) with transition guards and reasons (`packages/devweft/src/packs/`); state-machine tests incl. illegal transitions
- [x] 2.2 Measure/plan/stage/verify/commit install transaction: R-Q02 computes the digest (never read from `pack.json`) and records it in `pack_installations` + lock record; verification compares a freshly computed digest against that recorded value; `realpath` containment, case-collision and bound checks, free-space preflight, atomic rename + DB commit, rollback on failure; crash/concurrency/disk-full tests, zero network
- [x] 2.3 Reference counting: one copy per id/version/digest, dependent-pack and pin references, idempotent re-install, conflicting-digest refusal; sharing tests (two referrers, remove-one-keeps-content)
- [x] 2.4 Reference-aware `remove` and dry-run-first `clean` (apply only via explicit `clean --apply`): blocker naming, managed-root re-verification before each delete, applied=reclaimed-bytes reporting; tests prove user work/evidence/projects never selected, pinned/referenced excluded, bare `clean` deletes nothing

## 3. Local import

- [x] 3.1 `install --from <folder>` with `pack.json` (JSON only; `pack.yaml` refused by name), through R-Q01's fail-closed validator port; staging copy rejects hardlinks, device/special files and all symlinks (never followed, `lstat` classification); folder-import tests incl. traversal/hardlink/device/symlink/case-collision/oversize negatives (brief §6.2, AC-07)
- [ ] 3.2 (deferred: OA-32 froze folder-only import; archive container stays deferred to a later change) Archive import deferred until OA-32 fixes a container (no container or sidecar assumed from R-Q01): only then plug into the same staging pipeline, with bounded-extraction tests before enabling

## 4. Surfaces

- [x] 4.1 CLI `packages/devweft/src/cli/pack.ts`: `list` (Store read-only through controller, never writes, `--json`), `install --from <path>` with plan+approval, `remove <id>`, `clean [--dry-run]` (dry-run default) and `clean --apply`; every mutating verb via the single-writer controller; `storage` totals; CLI tests incl. decline-changes-nothing, no-network list, and bare `clean` deleting nothing
- [ ] 4.2 (view-model + test added in `packages/web/src/packs-view.ts`; not yet wired into a screen and Playwright checks not run in this VM) Web UI storage view (`packages/web/src/`): per-pack state/size, managed totals, confirm-after-preview for remove/clean, empty state; view-model tests + Playwright checks at 1440/390, keyboard-only, reduced motion
- [x] 4.3 TUI pack/storage view (`packages/devweft/src/tui/`): same figures in plain text, wide/standard/narrow and non-TTY tests

## 5. Verification and docs

- [ ] 5.1 (partial: lint/typecheck/boundaries/packs+store+learning tests/website tests passed; full `npm run check` blocked by container sandbox limits) `openspec validate pack-storage-lifecycle --strict`, `openspec validate --all --strict`, `npm run check`; record results here
- [ ] 5.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (lead architect at integration)

## Workflow follow-up

- Archive the change after review; then `openspec validate --all --strict` must be clean.
- OA-29..OA-36 remain open owner decisions for later Phase Q changes; they do not block this spec.
