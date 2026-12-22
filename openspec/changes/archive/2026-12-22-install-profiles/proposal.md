# Proposal

## Why

The ecosystem brief (§2.1–§2.2, §4.3) requires DevWeft to stay a lightweight core that professionals never have to load learning content into, while students install only what they choose: five install profiles (Essential, Student, Professional, Educator, Custom) as editable lists of packs, chosen at setup and switchable afterwards without losing user data, with a measured Essential footprint baseline and visible per-profile disk use. R-Q01 (`pack-manifest-and-compatibility`, merged) fixed the `pack.json` contract and R-Q02 (`pack-storage-lifecycle`, merged) fixed the local lifecycle, measured sizes and storage views; neither defines profiles, the core/optional split, or footprint budgets — this change does, without deciding the open owner actions OA-30 (runtime packaging) and OA-34 (disk budgets per profile).

## What Changes

- **Core/optional split.** Every component is classified core or optional; Essential installs core only — no learning packs, models, containers or datasets — and starts offline with no mandatory catalogue call (ECO-01, AC-01).
- **Five profiles as pack lists.** Essential, Student, Professional, Educator and Custom are named, editable lists of pack ids (plus the optional-runtime flag), stored as user data in the existing Store. They are not separate binaries, branches or licence tiers, and selecting one never auto-installs tools, bundles or permissions (ECO-02, ECO-04).
- **Setup choice and later switching.** First-run setup offers the profiles with a full plan (exact packs and versions, dependencies, measured or `unknown` sizes, permissions, network/cost facts) before any approval or download; switching afterwards previews additions and removals, applies only through R-Q02's reference-aware rules, and preserves projects, progress, notes and evidence (AC-02, AC-03, AC-13).
- **Custom profiles** are explicit per-capability/per-pack selections the user edits; edits preview their size and permission effects and are never silently widened.
- **Runtime-packaging gate (OA-30, open).** The optional learning runtime is referenced by profiles but its packaging form (SEA-bundled, dynamically loaded, or embedded interpreter) is not chosen here and is never assumed bundled into Essential.
- **Essential footprint baseline and regression check.** Installed bytes (source and SEA builds measured separately), first-run writes, startup time, idle RAM, mandatory network requests, registry-cache bytes and optional-runtime bytes are measured per supported OS/arch; release checks compare against the recorded baseline. Numeric budgets and tolerances are owner-set values under OA-34 — while unset, checks report the measured delta and enforce no invented limit.
- **Per-profile disk use.** The storage views, CLI and doctor show measured disk use per profile and per pack (installed, shared/reused, staging/cache, external tools distinguished; unmeasured shown as `unknown`, never `0`), reusing R-Q02's measured accounting.
- **Distinctness.** Install profiles are distinct from the config presets (`standard`/`student`, DW-021/ADR-031) and from the Learn/Build/Engineer UX presets; choosing a profile changes neither spend policy nor permissions.

No new dependency (ADR-028): profiles reuse the existing SQLite Store (ADR-017 via R-Q02), the R-Q01 resolver/lock record and the R-Q02 lifecycle. Manifests remain JSON (`pack.json`, never YAML; owner decision 2026-12-14). No network by default, no paid services, no publishing.

## Capabilities

### New Capabilities

- `install-profiles`: the core/optional split, the five install profiles as pack lists, setup-time choice and lossless switching through the R-Q02 lifecycle, the OA-30 runtime-packaging gate, the Essential footprint baseline with its regression check, owner-set disk budgets (OA-34), and per-profile disk-use reporting.

### Modified Capabilities

- None. The setup wizard, doctor, SEA build and storage surfaces gain profile behaviour through the new capability without changing their existing requirements (the same posture as R-Q02).

## Impact

- **Future code (not this spec task):** profile definitions and the profile pointer in the existing Store (`packages/devweft/src/store/`, reusing R-Q02's tables/migration chain); a profiles module under `packages/devweft/src/packs/` beside the R-Q01/R-Q02 modules; a profile step in the setup wizard (`packages/web/src/setup-model.ts`, `setup-view.ts`) and TUI setup (`packages/devweft/src/tui/setup.ts`); profile-aware storage views (Web UI/TUI), a `devweft profile` CLI family reusing `devweft pack`'s plan/approval posture, and a doctor profile/footprint section; a footprint measurement step beside `scripts/sea.ts` and the release checks.
- **No new dependency, no network, no publishing** (ADR-021, ADR-028). Registry contents, signing and pack availability stay gated on OA-29/OA-31/OA-35 (R-Q06); profile lists reference packs by id and report missing packs honestly until then.
- **Sequencing:** builds wait on Web UI/TUI owner acceptance (expansion plan §3a), R-Q04's learning runtime existing to be referenced, OA-30 for the runtime's packaging form, and OA-34 for numeric budgets. This spec decides none of OA-29..OA-36.

## Traceability

- **PRD:** DW-026 (learning packs reach learners by profile; no learning data forced on professionals), DW-025 (specialist/integration packs selected by profile). DW-021 is referenced only for distinctness from config presets.
- **ADRs:** ADR-013 (one controller/store authority; profiles are presets over shared packs, not forks), ADR-021 (no unexpected network/paid use; unknown size or budget fails closed or stays unenforced, never invented), ADR-022 (optional runtime and packs stay bounded/untrusted by default), ADR-028 (no new dependency; validation and release gates carry the footprint check), ADR-041 (setup wizard, storage/doctor surfaces; previews before confirmation).
- **Brief:** §2.1 (core vs optional), §2.2 (install profiles and UX presets), §4.3 (storage/performance acceptance and the Essential baseline), §10 (first-run setup), §10.1 (storage manager), §10.4 (CLI posture); ids ECO-01, ECO-02, ECO-04, ECO-05, ECO-11, EDU-01 (paths fitted to goals/hardware/budget), EDU-16 (educator tooling); acceptance AC-01, AC-02, AC-03, AC-08, AC-13, AC-41.
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** first-run clean install (Essential starts offline, downloads nothing) and restart reconciliation after an interrupted profile switch.
- **Programme:** R-Q05 (depends on R-Q02; build waits on OA-30, OA-34), Phase Q.

## Sequencing and approvals

- **Owner approval required before dependent builds, not before this spec:** OA-30 (runtime packaging form) and OA-34 (numeric disk budgets per profile) gate R-Q05 builds; OA-29/OA-31/OA-35 (repositories, signing, hosting) gate registry contents a profile can name; OA-32 (format freeze), OA-33 (third-party installs/runtimes) and OA-36 (content licences) remain open as recorded in R-Q01/R-Q02. Budgets in this spec are written as owner-set values only — no number is invented here.
- Spec-only now; implementation after Web UI/TUI acceptance and the runtime existing (R-Q04), per the expansion plan §3a.

## Out of scope

- The `pack.json` schema, resolver and lock record (R-Q01) and the storage lifecycle itself (R-Q02); this change composes them.
- Trust tiers, signing, revocation and quarantine (R-Q03, OA-31) and registry discovery/remote fetch (R-Q06, OA-29/OA-35): a profile naming an unavailable pack reports it missing; it never fetches one implicitly.
- The learning runtime's behaviour and primitives (R-Q04) and its packaging decision (OA-30) — profiles reference the runtime; they do not define or bundle it.
- Numeric disk budgets and regression tolerances (OA-34) and any third-party tool installs (OA-33): measurement and reporting are specified now; limits wait for the owner.
- Config presets (`standard`/`student`), Learn/Build/Engineer UX presets and learning assistance levels: distinct concepts, unchanged here.
- Content itself: which packs exist in each profile beyond kinds/capabilities is R-Q06/R-Q07 content, gated on OA-36.
