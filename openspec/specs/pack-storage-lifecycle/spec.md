# pack-storage-lifecycle Specification

## Purpose
Governs where locally installed pack bytes live and how they are installed, shared, removed and cleaned: a five-state controller-owned lifecycle, staged atomic local import, reference-aware deletion that never touches user work or evidence, measured disk accounting, and the storage views and CLI verbs that expose it — all offline, with no registry and no new dependency.

## Requirements

### Requirement: Five controller-owned lifecycle states

The system SHALL expose exactly the states `available`, `installed`, `active`, `disabled` and `removable` per pack id/version/digest, owned by the controller through the existing Store. Illegal transitions SHALL be refused with the current state and the reason. (DW-026; ADR-013)

#### Scenario: Legal install transition

- **WHEN** a user installs a verified pack that is not present
- **THEN** it appears as `installed`, and enabling it moves it to `active`

#### Scenario: Illegal removal refused

- **WHEN** a user removes a pack whose state is `active`
- **THEN** the removal is refused, naming the state `active`, and the pack is unchanged

#### Scenario: Disabled pack re-enabled

- **WHEN** a user enables a `disabled` pack
- **THEN** it becomes `active` with no bytes copied or deleted

### Requirement: Install is staged, verified and atomic

The system SHALL install by measuring, planning, staging, verifying and atomically committing, so a failure, cancellation or crash never leaves a partly installed runnable copy and never alters the previous version. (DW-026; ADR-013, ADR-022)

#### Scenario: Successful install

- **WHEN** a user approves the install plan for a valid local pack
- **THEN** the pack is committed once, listed with its measured size, and no staging copy remains

#### Scenario: Verification failure rolls back

- **WHEN** the staged pack's freshly computed digest does not match the digest recorded in the Store and lock record (the digest is computed by this lifecycle and is never in `pack.json`)
- **THEN** staging is discarded, the previous version (if any) stays active, and no new pack is listed

#### Scenario: Crash during install reconciles

- **WHEN** DevWeft stops mid-install and restarts
- **THEN** the incomplete operation is reconciled: no duplicate activation, no runnable partial pack, and the orphan is reported by `clean --dry-run`

#### Scenario: Insufficient disk stops before mutation

- **WHEN** free space is less than the measured peak staging requirement
- **THEN** install is refused before any file is written, stating the measured need and the free space

### Requirement: Identical packs are shared once, by reference

The system SHALL store one immutable copy per pack id, version and digest and count references from dependent packs and pinned learning work. Installing an identical copy SHALL reuse it and add only a reference, never a second copy. (DW-026; ADR-013)

#### Scenario: Two missions share one course

- **WHEN** two installed missions both depend on the same exact pack version
- **THEN** one immutable copy exists with two references and its bytes counted once

#### Scenario: Re-install is idempotent

- **WHEN** a user installs a pack id/version/digest already installed
- **THEN** the result is success reporting the existing copy and zero new bytes, with no extra copy

#### Scenario: Conflicting digest is not overwritten

- **WHEN** a local pack has the same id and version as an installed one but a different digest
- **THEN** the install stops as a conflict for the user to resolve; the installed copy is unchanged

### Requirement: Local import is folder-based, JSON only and contained

`devweft pack install --from <path>` SHALL import a local folder containing a valid `pack.json` (JSON only, never YAML) and stage a copy before verification. During that staging copy it SHALL reject path traversal, hardlinks, device and special files, and symlinks (never following them), plus case-colliding entries and oversized trees, writing nothing outside managed staging. (DW-026; ADR-022, ADR-028; brief §6.2)

#### Scenario: Folder import succeeds

- **WHEN** the user imports a folder whose `pack.json` passes the R-Q01 contract
- **THEN** its contents are measured, shown in the plan, and committed as one immutable copy

#### Scenario: YAML manifest refused

- **WHEN** the imported folder contains `pack.yaml` instead of `pack.json`
- **THEN** the import is refused with a message naming `pack.json`, and nothing is installed

#### Scenario: Escaping entry refused

- **WHEN** an imported file resolves outside the staging tree via `..` or a symlink
- **THEN** the import fails with that reason and no file is written outside staging

#### Scenario: Special file in source refused during staging

- **WHEN** the source folder contains a hardlink, a device or special file, or a symlink (including one pointing inside the tree)
- **THEN** the staging copy is rejected with that reason, the link is never followed, and nothing is installed

### Requirement: Remove never deletes user work or evidence

`pack remove` SHALL delete only the immutable pack copy when its reference count is zero and it is unpinned. It SHALL refuse active, referenced or pinned packs by naming each blocker, and SHALL never delete projects, progress, notes or evidence. (DW-026, DW-025; ADR-013)

#### Scenario: Referenced pack removal refused

- **WHEN** a user removes a pack another installed pack depends on
- **THEN** removal is refused naming the dependent pack, and the shared copy stays

#### Scenario: Removable pack removed, user data intact

- **WHEN** a user removes a `removable` pack used by a finished exercise
- **THEN** only the pack copy is deleted, its measured bytes reported, and the learner's project, progress and evidence are untouched

#### Scenario: Reinstall after removal keeps progress (contingent on R-Q04)

- **WHEN** a removed pack is imported again
- **THEN** prior learner progress and evidence are present and re-linked, unchanged — contingent on the R-Q04 progress model keeping that state outside pack directories (this change guarantees only that storage separation)

### Requirement: Clean is dry-run by default and reference-aware

`pack clean` SHALL default to a dry run (`--dry-run` is the default);
applying SHALL require the explicit `clean --apply` flag after the preview. It SHALL delete only approved, unreferenced content inside managed pack roots, excluding pinned packs, referenced packs and all user state. (DW-026; ADR-013)

#### Scenario: Dry run deletes nothing

- **WHEN** a user runs `pack clean` (with or without `--dry-run`) and no `--apply` flag
- **THEN** candidates and reclaimable bytes are listed and nothing is deleted

#### Scenario: Applied clean excludes pinned content

- **WHEN** a user runs `clean --apply` after the preview
- **THEN** only the approved unreferenced staging/cache/pack content is deleted; pinned and referenced packs and user data remain

#### Scenario: Concurrent clean is safe

- **WHEN** clean runs while another operation references a candidate pack
- **THEN** that pack is excluded or the delete fails loudly with the row kept; no corruption and no silent skip

### Requirement: Sizes are measured; unknowns stay unknown

Pack sizes SHALL be measured from the files on disk and counted once per digest; reused bytes SHALL be reported separately from new bytes. An unmeasurable size SHALL display as `unknown`, never `0`. (DW-026; ADR-021)

#### Scenario: Plan shows measured figures

- **WHEN** a user previews an install
- **THEN** the plan shows measured expanded bytes, reused bytes, net new bytes, peak staging bytes and free space before approval

#### Scenario: Unknown size is not zero

- **WHEN** a pack's size cannot be measured (for example a declared external tool footprint)
- **THEN** the plan and storage views show `unknown` for it and still total the measured bytes separately

### Requirement: Storage views reflect controller state

The Web UI and TUI storage views SHALL list each pack's state and measured size plus managed totals for packs, staging and cache, derived from the controller contract, and SHALL preview remove and clean effects before applying them. (DW-026; ADR-041)

#### Scenario: Views agree with the CLI

- **WHEN** the user opens the Web UI storage view after CLI operations
- **THEN** states, sizes and totals match `devweft pack list` exactly, including `unknown` entries

#### Scenario: Empty storage explains itself

- **WHEN** no packs are installed
- **THEN** both views say nothing is installed, state that no learning content is bundled by default, and show how to import one

### Requirement: CLI verbs are explicit and read-only verbs never mutate

`devweft pack` SHALL provide `list`, `install --from <path>`, `remove <id>` and `clean` (dry-run by default; `clean --apply` applies). `list` SHALL read the Store read-only through the controller and never write; every mutating verb SHALL go through the single-writer controller and show its plan and scope before applying. Read-only verbs SHALL NOT create storage, refresh metadata or use the network. (DW-026, DW-025; ADR-013, ADR-021, ADR-028)

#### Scenario: List works offline and mutates nothing

- **WHEN** a user runs `devweft pack list` with no network
- **THEN** packs, states and sizes are shown read-only through the controller, no request is made, no storage is created and the Store is not written

#### Scenario: Unapproved install changes nothing

- **WHEN** a user declines or closes the install plan prompt
- **THEN** no files are committed and no pack state changes

### Requirement: Local lifecycle needs no network

Local import, lifecycle operations and reading installed packs SHALL require no network, no registry and no account. Installed deterministic content SHALL remain usable when any future registry is unreachable, with staleness shown rather than hidden. (DW-026; ADR-021)

#### Scenario: Offline after registry loss

- **WHEN** a previously installed pack is opened with the network unavailable
- **THEN** its content loads locally and any unavailable remote action is labelled unavailable with the reason

#### Scenario: Clean Essential install downloads nothing

- **WHEN** DevWeft starts with no packs installed
- **THEN** no learning content, model or catalogue download occurs and `pack list` is empty
