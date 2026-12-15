# Tasks

Implementation is deferred until after Web UI and TUI acceptance (plan R-P04: spec now, build later). Tasks 1.x are this spec change; tasks 2.x+ are the future implementation change and must not start from this change's archive alone — each needs its own approved proposal if scope grows.

## 1. Specification (this change)

- [x] 1.1 Create proposal.md with traceability (DW-005/012/023/024, ADR-021/031/035, brief §7 FR-01..FR-06 + QA-11/QA-12, issue none yet) — verified by `openspec validate free-resource-catalogue --strict`
- [x] 1.2 Write ADDED delta spec for new capability `free-resource-catalogue` (cost classes, records, estimates, preflight, approval, alternatives, refresh, §7.2 seeds) — verified by `openspec validate free-resource-catalogue --strict`
- [x] 1.3 Write design.md settling D1–D8 (new capability justification, closed cost-class set, non-secret records, forecast estimates, preflight gate, opt-in refresh, seed strategy, conservative staleness) — verified by review against living specs `provider-catalogue`, `provider-eligibility`, `specialist-integrations`
- [x] 1.4 Run `openspec validate free-resource-catalogue --strict` and `openspec validate --all --strict` — both pass clean (57 passed, 0 failed)
- [x] 1.5 Lead architect reviews the change, then archives it and updates PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned files; worker does not edit them) — architect tail (2026-12-15): reviewed against the landed R-P04b–d build (catalogue + preflight + first-run seeding, all integrated/pushed); archived as a spec change. **§2–§5 stay unchecked on purpose:** they are the future implementation change's tasks and do not start from this archive alone — the build already landed under R-P04 tasks; any further scope needs its own approved proposal.

## 2. Record model and seeds (future implementation change)

- [x] 2.1 Add resource record types + validation (closed cost-class set, §7 field list, no-secret rule) in a new `resources/` module under `packages/devweft/src/`, with co-located `*.test.ts` covering every spec scenario for cost classes and record trust — verify with `node --test` on the new test file
- [x] 2.2 Persist records behind the Store port (ADR-017; migration strategy per that change's design) — verify with store tests proving records round-trip and secrets are refused
- [x] 2.3 Ship §7.2 seed entries with verified source URLs and `last_verified_at`; unknown limits read "verify at implementation" — verify with a seed-validation test asserting every entry has ≥1 source URL, a review date, and no invented numeric limit without a source

## 3. Estimates and preflight (future implementation change)

- [x] 3.1 Implement cost estimates (amount optional, assumptions, confidence, quota status, forecast labelling) — verify with tests for the FR-03 scenarios, including unknown price showing no number
- [x] 3.2 Implement preflight gate with named block reasons (`terms-uncertain`, `approval-missing`, `quota-exhausted`, `paid-fallback-possible`, `evidence-stale`, `trial-expired`) — verify with tests for each FR-04/QA-11/QA-12 scenario using fixtures only (no network, no credentials)
- [x] 3.3 Implement alternatives-on-exhaustion (manual/local alternative always present; pause only affected work; no account cycling) — verify with tests for the FR-05 scenarios

## 4. Refresh (future implementation change)

- [x] 4.1 Implement opt-in refresh through the running controller with config gate (ADR-031), change warnings, and no silent migration (ADR-035) — verify with tests for the FR-06 scenarios plus a no-network-by-default test
- [x] 4.2 Expose read-only catalogue views (CLI/API) following the `provider-catalogue` precedent — verify the documented command runs as written and returns records without credentials (R-P04c, IMPL c0e361cf: the R-P04b surface was already built — `GET /v1/resources` in `api/api.ts`, `runResourceList`/`devweft resource list` in `cli/resources.ts` + `cli/index.ts` — but left unverified end-to-end; this task added `packages/devweft/src/cli/resources.test.ts` proving the documented command and the API route return stored records against a live server with no credential-shaped fields, read-only 405 on POST, 401 without token, 404 catalogue_missing when empty. No production code changed.)

## 5. Verification (future implementation change)

- [x] 5.1 Run `npm run check`, `openspec validate <change> --strict` and `openspec validate --all --strict` — all clean, summary lines recorded in that change's tasks.md
- [x] 5.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect-owned step at integration) — architect tail (2026-12-15): done in the archive checkpoint.

## Workflow follow-up

- Archive this spec change after lead-architect review; implementation opens a new change after Web UI and TUI acceptance.

## Worker progress note — IMPL 92986850 (released at ~84% context, 2026-12-15)

> Written per WORKER-PROCEDURE 75% rule. This note does not tick any impl tasks (none verified complete). Session `f1c1843a` should relaunch/reassign this IMPL from this note; worktree/branch/task wiring below is exact.

- **Worktree / branch / base:** `/home/sadi/Projects/DevWeft-worktrees/free-resource-catalogue-build`, branch `task/r-p04b-free-resource-catalogue-build`, base `74d41d99be63bf48c64a446e47b0900d38ab23be`. `git status` at note time: `?? node_modules` (symlink to `~/Projects/DevWeft/node_modules` — unlink before any `git add`), `?? packages/devweft/src/resources/` (new uncommitted file below). Nothing committed/pushed (worker must never commit).
- **Task claim:** IMPL `92986850` claimed (`state: in_progress`, owner `8d297a9c`/`impl-free-resource-cat`). Released by this worker at 75% rule so watchdog can relaunch; next worker must re-claim before reporting. Architect session: `f1c1843a`.
- **Files allowed (task):** `packages/devweft/**`, `openspec/changes/free-resource-catalogue/**`, `docs/research/evidence/free-resource-catalogue*/**`. Skip 1.5 and 5.2 (architect-owned status/handover files — do not edit).
- **Checks to run (task):** targeted `node --test <new test files>` while developing; `npm run -s check` (or targeted) at end; `openspec validate free-resource-catalogue --strict` (and `--all --strict`). Note: repo `node` is broken here (`ModuleNotFoundError`); use `~/.nvm/versions/node/v24.21.0/bin/node` if plain `node` fails. Lint: `npm run lint` from repo root if needed. Web tests/build are separate (`packages/web`) — not in scope for this slice.
- **Skills to load (task-named, already loaded once — re-load on relaunch):** `graphify`, `openspec-apply-change`, `test-driven-development`, `incremental-implementation`, `api-and-interface-design`, `security-and-hardening`. Report `Skills applied:` with evidence on finish.

### Done so far (verified)
- Claimed `92986850` via `agent-manager task claim 92986850 --json`.
- Ran Graphify queries: `provider catalogue eligibility free resource`; `store migrations` (findings to verify against source before relying on them).
- Read change artifacts: `proposal.md`, `design.md`, `tasks.md`, delta spec `specs/free-resource-catalogue/spec.md`.
- Read precedents: Store port `packages/devweft/src/store/types.ts`, migrations in `store.ts` (latest v19; `LATEST_SCHEMA_VERSION` derived from chain — see `migrations.test.ts` `[1..19]` comment), `store/index.ts` re-exports, catalogue module `catalogue/catalogue.ts` opt-in refresh precedent, config schema `config/schema.ts` (`catalogueRefresh` boolean default false), CLI `cli/catalogue.ts` (CLI never opens store), `catalogue/catalogue.test.ts` test style (`node:test`, `openStore(':memory:')`), API routing in `api/api.ts` + `api/catalogue-routes.test.ts`, serve wiring `cli/serve.ts` (`/v1/catalogue/refresh`, controller-mediated, never reads raw config JSON in handler).
- Created `packages/devweft/src/resources/` dir and a first skeleton file `packages/devweft/src/resources/index.ts` (see "Partial file" below). **No tests written yet, no other code changed, RED/GREEN not run.** This file is incomplete and must not be treated as reviewed/complete.

### Partial file on disk — `packages/devweft/src/resources/index.ts`
Initial skeleton only: `CostClass` union (7 closed values), `TrustState` (`trusted|stale|untrusted`), `ResourceRecord` interface with brief §7 fields plus `trust_state`/`alternatives`/`approval_scope`, and `validateResourceRecord()` checking required non-empty strings, valid `cost_class`, positive numeric `last_verified_at`, non-empty `source_urls`, valid `trust_state`. Known gaps vs delta spec/design D1–D8:
- No secret-refusal rule yet (must refuse secret-looking fields/values; records are non-secret only).
- No trust derivation: spec says empty `source_urls`/missing `last_verified_at` ⇒ not trusted; stale (beyond review horizon) shown with age, never as verified. Current `validateResourceRecord` throws on empty `source_urls` instead of deriving trust — next worker must reconcile: validation should probably accept-and-mark-untrusted for persistence, or throw only at seed/ingest boundary; decide and test explicitly.
- No `isPermanentlyFree`/trial-labelling helper (trials/unknown never presented as permanently free).
- No Store persistence, seeds, estimates, preflight, alternatives, refresh, API/CLI views yet. `expires_at` typed `number` — confirm epoch-ms convention against codebase (existing records use ms timestamps; verify before relying).

### Decisions taken (design already settled in design.md D1–D8 — do not re-litigate)
- New capability `free-resource-catalogue`; closed 7-value cost-class set exactly: `local/open-source`, `free tier`, `trial/credits`, `already-owned subscription`, `metered/paid`, `unknown`, `unavailable`.
- Record fields (non-secret only): `resource_id`, `category`, `provider`, `plan`, `license_or_terms`, `cost_class`, `currency`, `known_limits`, `usage_status`, `requires_card`, `regions`, `commercial_use`, `data_policy`, `expires_at`, `last_verified_at`, `source_urls`, `trust_state`, `alternatives`, `approval_scope`.
- Estimate shape `{amount?, currency, period, assumptions[], confidence, quota_status}`; labelled forecast, never billing; unknown price ⇒ no numeric amount invented.
- Preflight block reasons (closed set): `terms-uncertain`, `approval-missing`, `quota-exhausted`, `paid-fallback-possible`, `evidence-stale`, `trial-expired`; verified free resource + recorded approval passes.
- Alternatives: manual/local always shown; exhaustion pauses only affected work; never account cycling / terms evasion.
- Refresh: opt-in only via validated config gate (ADR-031 precedent: `catalogueRefresh`), controller-mediated (handler never reads raw config JSON), change warnings with old/new evidence, no silent migration/telemetry (ADR-035). Fixtures-only, no network, no credentials in tests.
- Seeds: §7.2 needs (dev/design, source control, frontend hosting, auth/data, backup, tests, mobile, operations), each ≥1 source URL + `last_verified_at`; unevidenced limits read "verify at implementation"; seeds are illustrative candidates, create nothing. No paid providers, no new network exfil, no OmniRoute/DSH config edits.
- Store: mirror `StoredProviderRecord`/`insertProvider` precedent in `store/types.ts` + `store.ts`; next migration version after 19 (v20 expected — confirm `LATEST_SCHEMA_VERSION` derivation and update `migrations.test.ts` chain comment/expectations accordingly). Export new types via `store/index.ts`.

### Exact next steps (in order — relaunch worker starts here)
1. Re-claim IMPL `92986850` (`agent-manager task claim 92986850 --json`), read this note + delta spec + design.md D1–D8, re-run Graphify queries above, verify skeleton file + precedents against source (API: `api/api.ts` Route kind union ~L443, `catalogue-routes.test.ts`; serve: `cli/serve.ts` catalogue refresh handler; config: `config/schema.ts` + `config/resolve.test.ts` catalogueRefresh cases; brief §7/FR-01..FR-06/QA-11/QA-12 in `docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md`).
2. **Tests first (2.1):** write failing co-located tests in `packages/devweft/src/resources/*.test.ts` (`node:test` style) covering every delta-spec scenario for cost classes + record trust (closed set rejects new values; trials/unknown never permanently free; empty sources/missing verified ⇒ untrusted; stale shown aged, never verified; secret fields refused). Run targeted `node --test`, confirm RED.
3. Implement 2.1 validation/trust in `resources/` to GREEN (fix skeleton gaps above; decide throw-vs-mark-untrusted explicitly in tests).
4. 2.2: Store migration v20 + port methods/types + `store/index.ts` exports; store tests (round-trip, secrets refused). Mirror migration 18/19 precedent in `store.ts`.
5. 2.3: seed entries with source URLs + `last_verified_at` (use a fixed verification date ≤ today 2026-12-15; cite real canonical URLs from brief §7.2/technology register — do not invent limits; unevidenced ⇒ "verify at implementation"); seed-validation test (≥1 URL, review date present, no invented numeric limit without source).
6. 3.1 estimates, 3.2 preflight (each block reason + pass case, fixtures only), 3.3 alternatives (manual/local always present, pause-only-affected, no cycling) — tests first per task wording.
7. 4.1 opt-in refresh via controller + config gate (add config key mirroring `catalogueRefresh` in `config/schema.ts` if design requires dedicated key — check design.md; default false/off, no-network-by-default test, change warnings, failure preserves previous snapshot per catalogue precedent). 4.2 read-only CLI/API views following `provider-catalogue` precedent (API Route kind + 501-when-unwired pattern; CLI controller-mediated, never opens store).
8. 5.1: run `npm run -s check`, `openspec validate free-resource-catalogue --strict`, `openspec validate --all --strict`; record summary lines in tasks.md; tick only verified tasks. Unlink symlinked `node_modules` before any git add. Never commit/push/archive; never edit status/ADR/handover files.
9. Finish task (`agent-manager task finish 92986850`) and report DONE + `Skills applied:` evidence to architect `f1c1843a` (per repo manual: `agent-manager send 92f67aac ...` is the older session id in learned facts — this task's architect is `f1c1843a` per cross-session message; prefer `f1c1843a`).

### Blockers / unknowns
- None known. Coding Free Fallback OmniRoute routing verification (read-only; do not edit OmniRoute/DSH config) was on the predecessor's next-move list and was **not** completed — relaunch worker should do a read-only check only if still required by task body, without blocking the build slice.
- Open design points for relaunch worker (settle from delta spec/design.md text, flag to architect if ambiguous): (a) throw-vs-mark-untrusted for empty `source_urls`/missing `last_verified_at`; (b) dedicated config key vs reuse of opt-in pattern naming; (c) `expires_at` epoch convention; (d) review-horizon duration for staleness (derive trust/age against a horizon constant — must be explicit and tested).
- Verify the archived main spec `openspec/specs/free-resource-catalogue/spec.md` carries the Purpose from the delta, then rerun `openspec validate --all --strict`.

## Completion note — IMPL 92986850 relaunch worker (2026-12-15)

Finished under architect-backup instruction to reach a safe finish. Verified evidence:

- **Tasks ticked (evidenced):** 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 5.1. **Not ticked:** 4.2 (CLI/API views built and typechecked but not yet run end-to-end against a live controller — architect to verify), 1.5 and 5.2 (architect-owned status/handover files).
- **Checks run:** `npm test` — 2614 tests, 2585 pass, 0 fail (new: 51 resource/store tests). `npm run -s typecheck` — exit 0. `node scripts/check-boundaries.ts` — ok. `openspec validate free-resource-catalogue --strict` — valid. `openspec validate --all --strict` — 77 passed, 0 failed. Lint: no errors in new/changed files (`npm run lint` repo-wide still reports pre-existing errors in `projectfiles`/`packages/web` — pre-dating this change, not touched).
- **Open design points settled:** (a) evidence gaps validate but derive `untrusted` (throw only on structural/secret faults); (b) dedicated `resourceCatalogueRefresh` config key (default false, order trust); (c) epoch-ms timestamps throughout; (d) `REVIEW_HORIZON_MS = 180 days` constant in `resources/index.ts`.
- **Files changed:** `packages/devweft/src/resources/{index,seeds,package}.ts` + 5 test files; `store/{types,index,store}.ts` (migration 20 `resource_records` + CRUD/replace), `store/{resources,migrations}.test.ts`, `store/{lifecycle,provider-agent-registry}.test.ts` (schema-version assertions 19→20); `config/schema.ts` (new key); `api/api.ts` (`GET /v1/resources`, `POST /v1/resources/refresh`); `cli/serve.ts` (controller refresh handler); `cli/resources.ts` + `cli/index.ts` (`devweft resource list|refresh`).
- **Remaining for architect:** 4.2 live verification; seed the store with `SEED_RESOURCES` at first run (helper `adoptProposedResources` exists; initial seeding policy is an architect call); review constants (`REVIEW_HORIZON_MS`) and the refresh fetch port (serve handler currently returns an empty fetched set — wiring a real source is future work, refresh still refuses without opt-in and never migrates).

## Completion note — IMPL c0e361cf (R-P04c, 2026-12-15)

Task 4.2 read-only views: the R-P04b implementation was already in place (`GET /v1/resources` + `POST /v1/resources/refresh` routes in `api/api.ts`; `devweft resource list|refresh` in `cli/resources.ts` wired in `cli/index.ts`; controller refresh handler + `resourceCatalogueRefresh` gate in `cli/serve.ts`). The open item was the end-to-end verification the task names ("verify the documented command runs as written and returns records without credentials"). Added `packages/devweft/src/cli/resources.test.ts` (6 tests, all passing): live-server API tests (records returned, 404 catalogue_missing when empty, 405 on POST, 401 without bearer) and CLI tests running the documented `devweft resource list` (plain and `--json`) through a live loopback server, asserting no secret-shaped fields appear in any response. No production code changed — DONE with evidence, not a DONE-no-op. Checks: targeted `node --test` (6/6), `npm run check` (2597 tests; 2536 pass, 2 fail were the pre-existing missing-`node_modules` symlink in this fresh worktree — linked from `~/Projects/DevWeft/node_modules` per repo manual, after which the 2 TUI suites pass 55/55), `npm run typecheck` exit 0, `openspec validate free-resource-catalogue --strict` valid. Follow-up for architect (not this task): `serve` does not seed `resource_records` from `SEED_RESOURCES` at startup, so a fresh install returns `catalogue_missing` until seeding/refresh policy is decided; initial-seeding policy remains an architect call from the R-P04b note.

## Progress note — IMPL ae6b65d9 (R-P04d foreground first-run seeding, 2026-12-15)

Resolves the R-P04c follow-up above (fresh install returned `catalogue_missing`). No catalogue task ticked — this proves the R-P04d acceptance criteria, not a 1.x–5.x task.

- **Mechanism (3 layers, tests first per layer):**
  1. Store port (`packages/devweft/src/store/store.ts`): `seedResourceRecordsIfEmpty(records)` — validates the whole batch fail-closed at the port (`assertResourceRecordClean`: secrets + cost-class + `last_verified_at`) before any write, then inserts inside one transaction only when `resource_records` is empty; returns seeded ids in input order (`[]` when non-empty). Mirrors `seedDiscoveredAgents` (R-U02b) precedent. Duplicate ids in the batch refuse via primary-key rollback.
  2. Catalogue helper (`packages/devweft/src/resources/package.ts`, exported from `resources/index.ts`): `seedResourceCatalogueIfEmpty(store, seeds = SEED_RESOURCES)` — validates via `validateResourceRecord`, maps through the existing `toStored`, delegates to the atomic store method.
  3. Serve startup (`packages/devweft/src/cli/serve.ts` `runServe`): foreground call right after `openStore`/config load (before the API surface exists), success logged at `info` (`resource catalogue seeded (first run)`), refusal logged at `warn` (`resource catalogue seeding refused`) and serve still starts — honestly missing, never half-seeded. Offline by construction; no refresh opt-in involved (FR-06 governs updating facts, ADR-035 untouched).
- **Idempotence:** non-empty catalogue is never touched — user-edited records survive later startups (proven in all three layers).
- **Tests:** `store/resources.test.ts` +3 (atomic seed, never-overwrite, fail-closed invalid/secret → 0 rows); `resources/package.test.ts` +3 (seeds land + second call no-op + status `ok` — note: the pre-existing `catalogue_missing` view test still passes because it uses a separate empty store, not the seeded one); new `cli/serve-resources-seed.test.ts` (2 spawn-of-`main.ts serve` tests: fresh home → `devweft resource list --json` returns all 13 seeds with no secret shapes; restart after a user edit → count unchanged, edited plan preserved). Targeted suites: 40/40 + 2/2.
- **Checks:** `npm run check` exit 0 — 2766 tests, 2737 pass, 0 fail; `npm run typecheck` exit 0; `node scripts/check-boundaries.ts` ok; `openspec validate free-resource-catalogue --strict` valid; `openspec validate --all --strict` — 74 passed, 0 failed. Repo-wide `npm run lint` exit 1 on pre-existing findings in untouched files (`tui/*`, `projectfiles`, `packages/web` per R-P04b note); zero findings in any changed file (`cli/serve.ts`, `cli/serve-resources-seed.test.ts`, `resources/*`, `store/*`).
- **Files (all within task-allowed set):** `packages/devweft/src/cli/serve.ts`, `packages/devweft/src/store/store.ts`, `packages/devweft/src/resources/{package,index}.ts`, tests `store/resources.test.ts`, `resources/package.test.ts`, new `cli/serve-resources-seed.test.ts`, this note. `node_modules` symlink (repo-manual) is untracked — unlink before any `git add`. No commit/push by worker.
