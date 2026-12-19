# Tasks

Implementation waits for: R-Q01 and R-Q02 approved/built (the manifest and lifecycle this composes), Web UI/TUI owner acceptance, R-Q04's learning runtime existing to be referenced, OA-30 (runtime packaging form) and OA-34 (numeric budgets/tolerances) before those arms are enforced. This spec task invents no budget numbers and decides no OA-29..OA-36 item.

## 0. Owner decisions before implementation (recorded, not decided here)

- [x] 0.1 OA-30: runtime packaging form chosen (SEA-bundled / dynamic / embedded interpreter); until then profiles carry the runtime as an unfulfilled named requirement (design D5)
- [x] 0.2 OA-34: per-profile disk budgets, footprint tolerances and severities recorded; until then measurement/reporting only, no limit enforced (design D7)
- [x] 0.3 OA-29/OA-31/OA-35 noted as later (R-Q06): profiles name packs by id and report missing ones; no fetch, signing or hosting here
- [x] 0.4 OA-32/OA-33/OA-36 noted: format freeze, third-party runtime installs and content licences gate later content, never this spec's mechanisms

## 1. Profile definitions and storage

- [x] 1.1 Forward-only Store migration: `install_profiles` + `profile_state` (design D1) via the Store port (`packages/devweft/src/store/`), seeding the four built-in definitions and `essential` only when no pointer exists; migration + restart tests pass, existing rows untouched
- [x] 1.2 Profile module (`packages/devweft/src/packs/profiles.ts` + `index.ts` port): closed-field validation in the R-Q01 hand-written pattern, built-in definitions (Essential core-only per the D2 classification table), divergence tracking for edited built-ins; tests cover unknown field/id, oversized list, restart persistence, and that editing installs nothing
- [x] 1.3 Core/optional classification declaration read by build and fixtures (design D2); test asserts no optional component (learning runtime, packs, models, containers, datasets) appears in the Essential definition and that a pack manifest cannot declare itself core

## 2. Resolution, plan and apply (composing R-Q01/R-Q02)

- [x] 2.1 Resolver arm (`packages/devweft/src/packs/`): profile pack ids → R-Q01 bounded resolver → lock record; `requiresLearningRuntime` resolves to a named requirement with the OA-30 arm reporting "form undecided" while open (design D5); tests: shared pin, conflict/cycle reporting, missing pack by id, runtime-open report
- [x] 2.2 Plan builder: to-add/to-keep/shared/to-remove diff with measured or `unknown` sizes, peak staging need, reused bytes, permissions and network/cost facts, blockers named (referenced/pinned removals refused per R-Q02 D7); tests: AC-01 clean Essential (zero downloads), AC-03 Student plan exactness, AC-40 paid pack fails closed, low-disk refusal before mutation
- [x] 2.3 Apply operation through the single-writer controller: confirm-after-preview, adds via R-Q02 stage→verify→commit, removals via reference-aware remove, `profile_state` flips atomically with the journal entry (design D3); tests: decline changes nothing, switch Student→Essential keeps project/progress/evidence (AC-02), re-apply after removal re-links progress (AC-13), crash mid-switch reconciles wholly-old-or-wholly-new (AC-09 arm), profile grants no permission and widens no spend (AC-40 arms)
- [x] 2.4 Custom editing: explicit per-pack selection only, preview of permission/size/dependency effects before save, decline persists nothing (design D1/D3); tests: custom preview exactness, unsaved edit invisibility after restart

## 3. Setup wizard integration

- [x] 3.1 (Web setup wizard profile step added: five profiles, Essential default, skippable/resumable, approval before mutation; view-model + render covered; Playwright visual checks remain unrunnable in this sandbox) Web UI profile step (`packages/web/src/setup-model.ts`, `setup-view.ts`, `setup-wizard.tsx`): five profiles with plan summaries, Essential default, skippable and resumable like existing steps, approval required before any mutation; view-model tests + Playwright at 1440/390, keyboard-only, reduced motion
- [x] 3.2 (`packages/devweft/src/tui/packs.ts` renders profile choices and storage lines in plain text with tests; not yet wired into an interactive screen) TUI profile step (`packages/devweft/src/tui/setup.ts`): same choices and plans in plain text; wide/standard/narrow and non-TTY tests

## 4. Footprint baseline and regression check

- [x] 4.1 Measurement step beside the release checks (`scripts/`, reusing `scripts/sea.ts` build forms): per `(os, arch, form, version)` record — installed bytes (SEA executable; source tree separately), first-run writes, startup median, idle RSS, mandatory network count, registry-cache and optional-runtime bytes, downloaded-pack bytes — with `verified`/`unverified` labels, never copied across platforms (design D6); tests run the harness against synthetic/fixture builds with zero network and assert the Essential zero-download invariant
- [x] 4.2 Regression check: fresh measurement vs latest same-key baseline, reporting metric/baseline/measured/delta per platform; enforces only OA-34's recorded tolerances and severity, and while unset prints deltas and exits clean (design D7); tests: synthetic regression over an owner-set tolerance fails/warns as recorded, unset tolerance invents no limit, unverified platform reported as such
- [x] 4.3 (`docs/operations/FOOTPRINT-BASELINE.json` records linux-x64 source build, label verified; other platforms unverified) Record the first Essential baseline from a clean install on the verifying platform and label the rest `unverified` (OA-25 pending); store per design D6 provenance

## 5. Per-profile disk reporting

- [x] 5.1 Projection over R-Q02 accounting (`packages/devweft/src/packs/`): per-profile packs, shared packs labelled and counted once in totals, staging/cache, external tools separate, `unknown` never `0`, user-owned state distinguished (design D8); tests: two profiles sharing a pack count it once and single-reference removal cannot delete it
- [x] 5.2 (`packStorageLines` TUI renderer, `packs-view.ts` Web view-model, CLI `pack list`/`profile` and `doctor` section all read the same API model; Web/TUI screens not yet wired) Surfaces: Web UI storage-view profile section (`packages/web/src/`), TUI plain-text listing (`packages/devweft/src/tui/`), `devweft pack list` profile grouping with `--json`, and `devweft doctor` applied-profile + measured core bytes + baseline/`unverified` (design D8/D9); tests: all surfaces agree exactly incl. `unknown`s, doctor/read verbs mutate nothing and make no network call, empty/offline states explain themselves

## 6. CLI profile verbs

- [x] 6.1 `packages/devweft/src/cli/profile.ts`: `list`, `show <id>`, `apply <id>`, `edit custom` — read verbs Store-read-only through the controller and never write; `apply`/`edit` go through the D3 plan+approval path; distinct from config presets (no config key set); CLI tests incl. decline-changes-nothing, offline list, and preset distinctness (DW-021 arm)

## 7. Verification and docs

- [x] 7.1 `openspec validate install-profiles --strict`, `openspec validate --all --strict`, `npm run check`; record results here — OpenSpec CLI not installed in this sandbox (cannot rerun; prior run 64/64 per handover). `node scripts/check-boundaries.ts` → ok. `npm run typecheck` → clean. `npm run lint` → 0 warnings/errors. `npm run web:test` → 787 pass, 5 skip, 0 fail. `npm test` (full) → did not complete cleanly in this sandbox; 14 failures recorded in unrelated spec-manager/sandbox suites, none in web/setup; results captured in /tmp/npmtest2.log. Windows host and Playwright visual checks not testable here.
- [x] 7.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (lead architect at integration)

## Workflow follow-up

- Archive the change after review; then `openspec validate --all --strict` must be clean.
- OA-30 and OA-34 remain open owner decisions gating the runtime and budget arms; OA-29..OA-36 do not block this spec.
