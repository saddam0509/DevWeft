# install-profiles Specification

## Purpose
Lets each user install only the DevWeft they need: a measured Essentials-only core by default, and optional learning, engineering and educator packs selected through five editable install profiles that can be previewed, applied and switched without losing projects, progress or evidence.

## Requirements

### Requirement: Core and optional components are classified, and Essential is core only

Every shipped component SHALL be classified core or optional. The Essential profile SHALL contain the core only — controller, CLI/TUI/Web UI, store, policy and the pack/entry-point services — with no learning packs, models, containers or datasets, and SHALL start offline with no mandatory catalogue call. (DW-026; ECO-01; AC-01; ADR-013)

#### Scenario: Clean Essential install is lean and offline

- **WHEN** a user installs Essential with no packs selected
- **THEN** the app starts offline, the controller works fully, and no learning content, model or catalogue download has occurred

#### Scenario: Optional component is never silently core

- **WHEN** a component is classified optional (learning runtime, course pack, media dataset)
- **THEN** it is absent from Essential and appears only when a profile naming it is applied

#### Scenario: Professional hides learning without losing engineering

- **WHEN** a professional applies Essential over a machine that has learning packs installed
- **THEN** learning entry points are hidden, engineering capability is unchanged, and learner state is preserved (see switching)

### Requirement: Five profiles are editable lists of packs over one core

The system SHALL provide exactly the profiles `Essential`, `Student`, `Professional`, `Educator` and `Custom`, each an editable named list of pack ids plus an optional-runtime flag, stored as user data in the Store; `Custom` SHALL be defined only by explicit per-capability/per-pack selections, previewing permission, size and dependency effects before saving. Profiles SHALL NOT be separate binaries, branches or licence tiers. (DW-026, DW-025; ECO-02, ECO-04; AC-03; ADR-013, ADR-041)

#### Scenario: Student profile names the learning runtime and starter packs

- **WHEN** a user views the Student profile definition
- **THEN** it lists the optional learning runtime plus the user's selected starter challenge/mission packs, and no professional-only bundles

#### Scenario: Professional profile lists engineering adapters only

- **WHEN** a user views the Professional profile definition
- **THEN** it lists Essential plus selected engineering adapters, includes no course packs, and forces no instructional steps

#### Scenario: Educator profile names authoring and curriculum tooling

- **WHEN** a user views the Educator profile definition
- **THEN** it lists Essential plus selected authoring/assessment tools and curriculum packs, each by id

#### Scenario: Profile definitions survive restart

- **WHEN** a user edits a profile's pack list and restarts DevWeft
- **THEN** the edited list is present unchanged, read from the Store, with no pack auto-installed by the edit

#### Scenario: Custom preview shows exact effects

- **WHEN** a user adds a pack to Custom and has not yet saved
- **THEN** the preview shows that pack's exact version, dependencies, permissions, measured or `unknown` size, and network/cost facts, and never adds career-path enrolment or a recommended bundle implicitly

#### Scenario: Declining a custom edit persists nothing

- **WHEN** a user declines the custom-edit preview
- **THEN** the stored Custom list is unchanged and nothing is installed or removed

#### Scenario: Unknown pack in a profile is reported, never fetched

- **WHEN** a profile names a pack id that is not available locally (no registry yet, OA-29)
- **THEN** applying that profile reports the pack missing by id and installs the rest only with explicit approval

### Requirement: First-run setup offers a profile with a full plan before any mutation

First-run setup SHALL offer the five profiles, defaulting to Essential, and SHALL show the full install plan — exact packs and versions, dependency closure, measured sizes and peak temporary need, permissions, and network/cost facts — before approval. No pack, runtime or tool SHALL be downloaded or installed without that approval in Web UI, TUI and CLI alike. (DW-026; ECO-04; AC-03; ADR-021, ADR-041)

#### Scenario: Setup plan for Student is inspected before approval

- **WHEN** a first-run user selects Student in setup
- **THEN** the exact pack/version list, closure, sizes (measured or `unknown`), permissions and any network/paid facts are shown, and nothing has been installed yet

#### Scenario: Essential setup downloads nothing

- **WHEN** a first-run user accepts the default Essential plan
- **THEN** setup completes with zero downloaded packs and no cloud login or mandatory request

#### Scenario: Setup can be skipped and resumed

- **WHEN** a first-run user skips profile choice
- **THEN** Essential applies, setup remains resumable, and no learner content is prompted for again unbidden

#### Scenario: Paid or unknown-cost pack fails closed at the plan

- **WHEN** a candidate profile includes a pack requiring a paid or unknown-eligibility service
- **THEN** the plan fails closed in free-only mode, explains why, and names the free alternative if one exists (AC-40)

### Requirement: Switching profiles is previewed, reference-aware and lossless

Switching the applied profile SHALL preview packs to add/remove, shared packs present, and net measured or `unknown` disk change, applying only through R-Q02. Switching or disabling learning SHALL stop background work and hide its routes, never delete projects, progress, notes, evidence or pinned work, and refuse/defer still-referenced removals naming blockers. (DW-026; ECO-02, ECO-05; AC-02, AC-13; ADR-013, ADR-041)

#### Scenario: Professional disables learning, work survives

- **WHEN** a user with an active project switches from Student to Essential
- **THEN** learning stops and hides, its unreferenced packs may be removed only after preview approval, and the project, tasks, Git history and evidence are intact

#### Scenario: Referenced pack is not removed by a switch

- **WHEN** a pack is still referenced by an active mission or pin at switch time
- **THEN** the switch reports it kept with the blocking referrer named, and does not delete it

#### Scenario: Re-applying a profile after removal restores content, not state loss

- **WHEN** a user switches back to Student after learning packs were removed
- **THEN** the same pinned pack versions reinstall, and prior progress and evidence are present and re-linked unchanged

#### Scenario: Interrupted switch reconciles on restart

- **WHEN** DevWeft stops mid-switch and restarts
- **THEN** the profile pointer is either wholly old or wholly new, R-Q02 reconciliation reports any orphan staging, and no user data is lost

#### Scenario: Runtime disabled, progress retained

- **WHEN** a learner disables learning mid-mission and re-enables it later
- **THEN** progress, attempts and evidence resume exactly, with no re-download of already-present packs

#### Scenario: Runtime removal is not data deletion

- **WHEN** a user removes the optional runtime packs
- **THEN** learner projects, notes and evidence remain on disk and are listed as user-owned in storage views, uninstalling the runtime being separate from deleting learner data

### Requirement: The runtime's packaging form is an open owner decision (OA-30)

Profiles SHALL reference the optional learning runtime by capability requirement only. Whether that runtime ships bundled in the SEA binary, loaded dynamically, or as a small embedded interpreter is OA-30 and SHALL NOT be assumed, bundled into Essential, or decided by this change; until OA-30 is decided, applying a profile that requires the runtime SHALL report the runtime unavailable-in-this-form rather than silently embedding or fetching it. (DW-026; ECO-01; ADR-013, ADR-028)

#### Scenario: Runtime required but packaging undecided

- **WHEN** a user applies Student before OA-30 is decided and the runtime is not present
- **THEN** the plan states the runtime form is an open owner decision (OA-30), offers Essential or already-installed packs, and installs nothing silently

#### Scenario: Essential never gains the runtime by update

- **WHEN** any profile or update path runs on an Essential installation
- **THEN** the optional runtime is not added to the SEA binary or downloaded without an explicit profile change and approval

### Requirement: Essential footprint is measured as a baseline and regression-checked

The release SHALL record a measured Essential baseline per OS/architecture — installed bytes for source and SEA builds separately, first-run writes, startup, idle RAM, mandatory network requests, registry-cache and runtime bytes — and regression-check each release. Budgets/tolerances SHALL be owner-set (OA-34) before enforcement; while unset no limit SHALL be enforced or invented, and user cache budgets SHALL be honoured. (DW-026; ECO-01, ECO-04; AC-41; ADR-021, ADR-028)

#### Scenario: Baseline recorded on a clean install

- **WHEN** the footprint measurement runs against a clean Essential SEA and npm install
- **THEN** each metric is recorded with its OS/arch, build form, DevWeft version and measurement date, labelled by platform, no pack bytes included, and no simulated figure presented as a measurement

#### Scenario: Regression beyond tolerance is reported, not hidden

- **WHEN** a release's measured Essential footprint exceeds the recorded baseline by more than the owner-set tolerance (OA-34)
- **THEN** the check reports the metric, baseline and measured values by platform, and the release gate fails or warns exactly as OA-34's severity states

#### Scenario: Unmeasurable platform is labelled unverified

- **WHEN** a platform has no measurement run (for example macOS/Windows evidence pending, OA-25)
- **THEN** its baseline entry is absent or `unverified`, never copied from another platform's numbers

#### Scenario: No budget set, no invented limit

- **WHEN** OA-34 sets no Essential budget and a user previews any profile
- **THEN** the plan shows measured/`unknown` sizes and free space, and states that no per-profile budget is set — no number is presented as a limit

#### Scenario: Owner-set budget is enforced exactly as recorded

- **WHEN** OA-34 has recorded a budget for a profile and a plan's measured need exceeds it
- **THEN** the plan is refused or warned per the recorded severity, quoting the owner-set value and its OA-34 source

#### Scenario: Low disk fails before mutation

- **WHEN** free space is below a plan's measured peak temporary need (set budget or not)
- **THEN** applying is refused before any file is written, stating measured need and free space

### Requirement: Per-profile disk use is visible and measured

Storage views (Web UI and TUI), `devweft pack` CLI output and doctor SHALL show measured disk use per profile and per pack — this profile's packs, packs shared with other profiles counted once and labelled shared, staging/cache, and external tools shown separately — derived from the controller/R-Q02 accounting. Unmeasured figures SHALL display as `unknown`, never `0`, and user-owned state SHALL be distinguished from reclaimable pack content. (DW-026, DW-025; ECO-04, ECO-05; ADR-041, ADR-021)

#### Scenario: Two profiles sharing a pack count it once

- **WHEN** Student and Educator both apply and share one course pack version
- **THEN** each profile lists it as shared, the installation total counts its bytes once, and removing one profile's reference does not delete it

#### Scenario: Doctor reports profile and footprint honestly

- **WHEN** a user runs `devweft doctor` on an Essential install
- **THEN** it reports the applied profile, measured core bytes (or `unknown`), zero downloaded packs, and the recorded baseline comparison or `unverified` — without downloading anything

#### Scenario: Storage views agree across surfaces

- **WHEN** the same installation is viewed in the Web UI, the TUI and `devweft pack list`
- **THEN** per-profile and per-pack figures match exactly, including every `unknown`

### Requirement: Profiles never widen spend, permissions or trust

Choosing, editing or switching a profile SHALL NOT change spend policy, provider eligibility, pack permissions or trust state. A profile SHALL NOT grant a pack network, shell, external-write or model access, and SHALL NOT make a paid or unknown-eligibility dependency eligible. (DW-026, DW-025; ECO-09, ECO-10; AC-40; ADR-021, ADR-022)

#### Scenario: Student profile does not widen spend

- **WHEN** a user whose policy is free-only applies Student
- **THEN** spend stays free-only, no paid model becomes eligible, and any pack needing paid inference is reported blocked at plan time

#### Scenario: Profile selection grants no pack permission

- **WHEN** a profile including a pack that requests network or shell access is applied
- **THEN** those requests remain ungranted pending the existing policy/admission path, exactly as a direct install

### Requirement: Profiles are distinct from config and UX presets

Install profiles SHALL be a separate concept from the configuration presets (`standard`/`student`, DW-021) and from the Learn/Build/Engineer UX presets and learning assistance levels: applying a profile SHALL NOT set config-preset values, change the UX preset, or alter assistance levels, and vice versa. (DW-026, DW-021; ADR-013, ADR-031, ADR-041)

#### Scenario: Profile switch leaves presets untouched

- **WHEN** a user switches Essential to Educator
- **THEN** the effective config preset, UX preset and assistance levels are unchanged unless separately edited

#### Scenario: Student config preset is not the Student profile

- **WHEN** the config preset `student` is in effect and no profile has been applied
- **THEN** the applied install profile still reports its own stored value (Essential by default), and no learning pack is implied installed

### Requirement: Profile state is offline, controller-owned and network-free

The applied-profile pointer, profile definitions and baseline pointer SHALL be stored in the existing Store and changed only through the single-writer controller. Reading profile state SHALL require no network, no registry and no account, SHALL mutate nothing on read, and SHALL work offline with already-installed packs. (DW-026; ECO-11; AC-01, AC-15; ADR-013, ADR-017, ADR-021)

#### Scenario: Profile readable offline after registry loss

- **WHEN** a future registry is unreachable and a user opens profile/storage views
- **THEN** the applied profile, its packs and measured sizes display from local state, labelled with any staleness, and no refresh is attempted silently

#### Scenario: Read-only profile views mutate nothing

- **WHEN** any surface lists profiles or per-profile disk use
- **THEN** no Store row, file or network request changes, and no storage is created by the read
