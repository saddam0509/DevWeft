# Design

## Context

This change specifies install profiles for the ecosystem brief §2.1–§2.2 and §4.3 ([MODULAR-LEARNING-COMMUNITY-ECOSYSTEM](../../../docs/requirements/MODULAR-LEARNING-COMMUNITY-ECOSYSTEM.md)), reconciled in [LEARNING-EXPANSION-PLAN](../../../docs/planning/LEARNING-EXPANSION-PLAN.md) §3a (programme row R-Q05, depends on R-Q02). It builds on two merged changes: R-Q01 (`pack-manifest-and-compatibility`) — the `pack.json` envelope, closed kinds, bounded resolver and canonical lock record — and R-Q02 (`pack-storage-lifecycle`) — the five-state lifecycle, staged atomic install, reference counting, measured sizes shown as `unknown` never `0`, and the storage views/CLI. Trust/signing (R-Q03, OA-31) and registry discovery (R-Q06, OA-29/OA-35) are separate; the learning runtime's behaviour is R-Q04 and its packaging form is OA-30.

Existing facts this design builds on (verified in the codebase, 2026-12-14):

- The setup wizard (`packages/web/src/setup-model.ts`: steps `detect|recipe|key|plugins|done`; TUI mirror in `packages/devweft/src/tui/setup.ts`) already previews plans (recipes) before applying them and keeps secret-free resumable progress. A profile step joins that pattern; it does not replace it.
- Configuration presets are a different concept: `preset: standard|student` (`packages/devweft/src/config/schema.ts`, ADR-031) derives spend/learning/worker values under the tighten-only rule. DW-021's living spec (`learning-support`) pins that. Install profiles must not collide with or silently set them.
- Durable state lives in the SQLite Store behind its port (ADR-017): WAL, single writer, forward-only migrations. R-Q02 adds `pack_installations`/`pack_references`/`pack_operations`; this change adds profile rows through the same migration chain — no second database (brief §2: no independent controller).
- The SEA build (`scripts/sea.ts`) bundles `packages/devweft/src/main.ts` with the already-approved Vite and embeds the web UI assets and notices; the Playwright adapter stays external because it is loaded dynamically. Optional runtime code is today neither bundled nor dynamically loaded — its form is exactly OA-30, so this design must not assume either.
- `devweft doctor` (`packages/devweft/src/cli/doctor.ts`) is read-only and offline by default and renders honest unknowns; footprint reporting rides that posture.
- There is **no JSON-schema validator library** (R-Q01 design D9): profile definitions are validated by the same hand-written, fail-closed pattern as `plugins/manifest.ts`/`config/schema.ts`. No new dependency (ADR-028).

## Goals / Non-Goals

**Goals:** five editable profiles as pack lists over one core; a core/optional classification whose Essential default downloads nothing; setup-time choice and lossless, reference-aware switching composed onto R-Q02's lifecycle; honest OA-30/OA-34 gating (no assumed runtime form, no invented budget numbers); a measured Essential footprint baseline with a regression check; per-profile measured disk use on every surface.

**Non-Goals:** the `pack.json` schema/resolver (R-Q01), the lifecycle mechanics (R-Q02), trust tiers/signing (R-Q03), registry contents and remote fetch (R-Q06), learning-runtime behaviour (R-Q04), the OA-30 packaging decision itself, OA-34's numeric budgets, config-preset or UX-preset changes (DW-021, ADR-041), and any content/licence decision (OA-36).

## Decisions

### D1. Profiles are data: named pack lists plus one runtime flag, in the Store

A profile definition is `{ id, kind: essential|student|professional|educator|custom, packs: [{ packId, versionRange? }], requiresLearningRuntime: boolean, builtin: boolean }`. The four named profiles ship with built-in definitions (ids, not content); `Custom` starts as an empty explicit selection. Definitions and the single applied-profile pointer are user data in new Store tables added by one forward-only migration (ADR-017), written only by the controller:

- `install_profiles(id, builtin, definition_json, updated_at)` — built-ins seeded on first use, thereafter user-editable like any profile (brief §2.2: "editable presets").
- `profile_state(id)` — the applied profile id; exactly one row.

Definitions are validated with R-Q01's hand-written pattern (closed fields, `{path, reason}` issues, unknown ids named not invented, bounded list sizes). Editing a built-in keeps its id and records that it diverges from the shipped default; there is no "reset to factory" requirement in v1 and none is invented.

Rejected: profiles as separate binaries/branches (brief §2.2 forbids; doubles the SEA matrix) and profiles as config-preset values (they would inherit ADR-031's spend derivation and collide with `preset: student`).

### D2. Core/optional classification, and what Essential contains

Classification is a closed table owned by this capability, recorded in one declaration the build and the registry fixtures both read (so the spec and the code cannot drift):

| Class | Contents | In Essential? |
|---|---|---|
| Core | controller, Store, policy/eligibility, CLI/TUI/Web UI, Git/OpenSpec/evidence plumbing, skill/plugin hosts, pack discovery entry point + lifecycle services (R-Q01/R-Q02) | Yes — the whole default |
| Optional runtime | learning runtime (R-Q04) and its lazy UI | Only via a profile requiring it, subject to OA-30 (D5) |
| Optional packs | every `pack.json` kind (mission…tool), per-profile selection | No — only when a profile names them and they are installed |
| External | models, containers, browsers, toolchains, datasets | Never bundled; detected/reused per existing rules, shown separately |

The pack-management *entry point* is core (brief §2.1: "basic local management entry point") because a professional must be able to see that nothing is installed and import one pack deliberately; learning *content and runtime* are not. Classification changes are spec changes, not manifest fields: a pack can never declare itself core.

### D3. Applying a profile composes R-Q02, never bypasses it

Apply runs as one controller operation over R-Q02's primitives:

1. **Resolve.** The profile's pack ids go through R-Q01's bounded resolver (version ranges, one pinned version per id, conflicts/cycles reported). The optional-runtime flag resolves to a capability requirement, gated by D5.
2. **Plan.** Diff the resolved lock record against installed state: to-add (with measured/`unknown` sizes, peak staging need, reused bytes), to-keep (shared), to-remove (only `removable`, unreferenced, unpinned — R-Q02 D7 rules), blockers named. Unknown sizes stay `unknown` (ADR-021), never folded as zero.
3. **Approve.** Same confirm-after-preview posture as recipes (ADR-041). Decline changes nothing.
4. **Apply.** Adds go through R-Q02's stage→verify→atomic-commit; removals through its reference-aware remove; the `profile_state` pointer flips in the same Store transaction family as the operations journal entry, so a crash leaves the pointer wholly old or wholly new and R-Q02's report-only reconciliation (staging subtree only) surfaces any orphan. Already-present packs are reference increments, never copies.

Switching therefore inherits AC-08/AC-09/AC-10 safety for free. No profile operation writes learner state: progress/evidence stay under R-Q04/Phase P ownership outside `packs/` (R-Q02 D2), which is what makes switching lossless by construction.

### D4. Setup-time choice is one wizard step; the default is Essential

A profile step is added to the existing wizard order (after discovery, before keys/plugins) in both the Web UI (`setup-model.ts`/`setup-view.ts`) and the TUI (`tui/setup.ts`), presenting the five profiles with their plan summaries. The step is skippable like every other step (`canLeaveStep` never traps); skipping or accepting the default applies Essential, which installs nothing. The choice is recorded in `profile_state` only on approval; progress storage remains secret-free and resumable exactly as today. No step may trigger a download: packs not present locally are reported missing by id (registry is R-Q06/OA-29..35) and the user continues with what exists.

### D5. OA-30 gate: the runtime is referenced, never assumed

Until the owner decides how optional learning code runs (SEA-bundled / dynamically loaded / embedded interpreter), profiles carry `requiresLearningRuntime` as a *requirement*, and the resolver treats an unsatisfied runtime requirement as a named plan item — "runtime form undecided (OA-30)" — not as a silent skip and not as an auto-bundle. Consequences kept deliberately small:

- Essential's definition never requires the runtime, so the default path needs no OA-30 answer.
- The SEA build stays exactly as `scripts/sea.ts` is today; this change adds no dynamic loading of executable code (brief §2.1 warns against promising it for size alone).
- Student/Educator definitions may name the runtime requirement now; applying them before OA-30 (and before R-Q04 exists) installs the *packs* that are locally present and reports the runtime item open. When OA-30 lands, only the resolver arm changes — profile definitions, the pointer and the plan shape do not.

Rejected: bundling a stub runtime now "to be overwritten later" — that would bloat Essential against ECO-01 and pre-decide OA-30 by accident.

### D6. Footprint baseline: measured per OS/arch and build form, recorded as data

The baseline is a versioned JSON record produced by a measurement step beside the release checks (deterministic, no network, no model calls — ADR-028 gates), one entry per `(os, arch, form: source|sea, devweftVersion)`:

- `installedBytes` — SEA: the executable file size; source/npm: the installed package tree measured on disk, each measured separately and never summed or substituted.
- `firstRunWritesBytes` — bytes written under a fresh `DEVWEFT_HOME` by first successful startup (owner-only roots, Store created, discovery file).
- `startupMs` — median of repeated cold starts of `devweft version`→ready/serve-bind in the disposable home (harness-defined; recorded with the run).
- `idleRssBytes` — resident set at idle serve, measured on the host that ran it.
- `mandatoryNetworkRequests` — count of outbound requests during clean Essential first run with no user action (expected zero; any request is itself a finding).
- `registryCacheBytes`, `optionalRuntimeBytes` — bytes of the bounded opt-in cache (zero in Essential) and of the optional runtime when present (absent/`unknown` until OA-30/R-Q04).
- `downloadedPackBytes` — expected `0` for Essential; recorded, not assumed.

Entries are labelled `verified` (measured on that platform) or `unverified` (no run — e.g. macOS/Windows pending OA-25); copying numbers across platforms is forbidden. The record is committed under `docs/research/evidence/`-style provenance or release artefacts per the architect's call at apply time; the *shape* is fixed here, the location is not load-bearing.

### D7. Regression check and OA-34 budgets: owner-set severity, no invented numbers

The check compares a fresh measurement against the latest baseline entry for the same `(os, arch, form)`: per metric it reports baseline, measured, delta and whether the owner-set tolerance (OA-34) is exceeded. The spec fixes the *mechanism and the reporting*; OA-34 fixes every number and the severity (fail vs warn) — while unset, the check prints deltas and exits clean, and plans print "no per-profile budget set (OA-34)". This mirrors R-Q01/R-Q02's handling of bounds: starting constants would be inventions, so none appear. A user-configured cache budget (R-Q02 storage class) is a separate user-owned limit and is always honoured.

Rejected: shipping plausible-looking defaults (e.g. "Essential ≤ 150 MB") — brief §4.3 explicitly forbids invented measured sizes and demands baseline-first numbers.

### D8. Per-profile disk use is a projection of R-Q02 accounting

No second measuring code: per-profile figures derive from `pack_installations` (measured bytes per digest) joined with `pack_references` and the profile definitions — packs in the applied profile, packs shared with other defined profiles (labelled `shared`, bytes counted once in installation totals), staging/cache from R-Q02's totals, external tools as separate estimates or `unknown`. Surfaces: Web UI storage view gains a per-profile section, the TUI lists the same figures in plain text, `devweft pack list` gains profile grouping (`--json` included), and `devweft doctor` reports applied profile + measured core bytes + baseline comparison or `unverified`. All read-only paths stay read-only (R-Q02 D9 posture).

### D9. Surfaces over one contract, distinct from presets

- **CLI:** `devweft profile list|show <id>|apply <id>|edit custom` — read verbs never write; `apply` shows the D3 plan and confirms; machine-readable `--json` mirrors existing verb conventions. `pack` verbs are unchanged.
- **Web UI:** wizard profile step + storage-view profile section over the loopback controller API (ADR-018/041); no renderer filesystem access.
- **TUI:** profile step in setup and a plain-text profile/storage listing; non-TTY and no-colour safe (ADR-020).
- Config presets (`standard`/`student`) and Learn/Build/Engineer UX presets are untouched and unreferenced by profile code except in documentation of distinctness; applying a profile sets no config key.

### D10. No new dependency; reuse the merged contracts

Profile definitions validate through the R-Q01 hand-written pattern; resolution reuses the R-Q01 resolver and lock record; all mutation reuses R-Q02's journalled lifecycle; measurement uses Node built-ins (`node:fs` sizes, `/proc`/platform RSS via built-ins where available, else `unknown`). No YAML anywhere (owner decision 2026-12-14), no network call on any path in this change, no publishing.

## Risks / Trade-offs

- [OA-30 lands as dynamic loading, which SEA packaging may not support] → D5 keeps the runtime a requirement until decided; if dynamic loading is rejected, the embedded-interpreter arm changes only the resolver/build, not profiles (brief §15/OA-30 stays the owner's call).
- [Baseline numbers become stale as core grows legitimately] → D6/D7 record per-version entries and report deltas; re-baselining is an explicit reviewed act under OA-34, never an automatic overwrite.
- [Users edit a built-in profile and are surprised later] → D1 records divergence; plans always show the exact pack list being applied, so surprise is visible before approval, not after.
- [Profile naming a not-yet-existing pack (pre-registry) blocks apply] → D3/D4 report missing ids and apply the rest only with approval; Essential needs no packs at all.
- [Windows file locks / case-insensitive filesystems during switch removals] → inherited from R-Q02 D7: loud failure, row kept, retry; case-collision checks at staging. macOS arm64-only SEA support already labelled in the repository-build spec.

## Migration Plan

No profiles exist yet, so there is no user data to migrate. The Store migration is forward-only and additive (ADR-017): it seeds the four built-in definitions and `profile_state = essential` only when no pointer exists; existing installations gain Essential without any pack being touched. Rolling back the code leaves the tables dormant. Baseline records are new files; no existing layout changes.

## Open Questions

- **OA-30** — runtime packaging form (SEA-bundled / dynamic / embedded interpreter). Gates applying runtime-requiring profiles fully; this spec references the runtime by requirement only (D5).
- **OA-34** — numeric per-profile disk budgets, footprint tolerances and their severity. Gates enforcement in D7; until set, measurement and reporting only.
- **OA-29 / OA-31 / OA-35** — pack repositories, signing and registry hosting (R-Q06). Until then profiles name packs by id and report missing ones; nothing fetches.
- **OA-32 / OA-33 / OA-36** — format freeze ADR, third-party runtime installs (Pyodide etc. for `lab`/`playground` kinds), content licences. Later changes; a profile may name the capability but never installs the tool silently.
- **OA-25** — macOS/Windows measurement hardware. Until then those baseline entries stay `unverified` (D6).
- Baseline record location (evidence snapshot vs release artefact) — architect's call at apply time; shape is fixed in D6.
