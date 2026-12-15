# Tasks

## 0. Owner decisions before build (OA-29..OA-36 — recorded, not decided here)

- [ ] 0.1 OA-32: owner freezes `pack.json` in an ADR after review; R-Q02+ builds wait on it
- [ ] 0.2 OA-36: approve the content-license set behind the `license` field (v1: non-empty SPDX-style string)
- [ ] 0.3 OA-30/OA-34: runtime packaging and per-profile disk budgets (enforce `learningRuntime` range from R-Q05)
- [ ] 0.4 OA-29/OA-31/OA-35: registry repos, signing approach and hosting (R-Q06; no fields decided here)
- [ ] 0.5 OA-33: approve third-party runtimes a `playground`/`lab` kind may later require

## 1. Pack validator (spec only in this task; build tasks for the apply phase)

- [x] 1.1 `packages/devweft/src/packs/manifest.ts`: envelope validator mirroring
  `plugins/manifest.ts` (pure, closed fields, `{ path, reason }` issues, bounds from design D6);
  test `manifest.test.ts` covers every requirement's scenarios (AC-05 schema arm, AC-18, ECO-09 paths)
- [x] 1.2 Schema-major refusal + `checkPackSchema` mirroring `checkProtocol` (ADR-034 precedent);
  tests: v2 refused unread, missing/non-integer refused at `schemaVersion`
- [x] 1.3 Semver/range module (strict `x.y.z`, bounded range grammar, core-range check against
  `VERSION`); tests: malformed version/range, host exclusion, caret semantics (AC-05)
- [x] 1.4 Closed kind enum + per-kind extras (`locale.baseId`, metadata-only
  `skill`/`integration`/`tool`); tests: unknown kind, locale overlay (AC-30 base)

## 2. Resolver and lock record

- [x] 2.1 Bounded resolver in `packages/devweft/src/packs/resolve.ts`: missing/cycle/conflict/
  depth detection, one pinned version per id, optional-skip reporting, no downgrade path
  (ADR-021); tests: AC-04 shared pin, cycle, conflicting ranges, depth cap
- [x] 2.2 Lock record type + canonical JSON export/import (sorted keys, packs sorted by id, no
  timestamps, no host paths; byte-identical for the same graph) with digests computed by the
  R-Q02 installer, never from `pack.json`; stored via R-Q02's `pack_installations`/
  `pack_references` tables in the existing sqlite Store (ADR-017); tests: offline
  re-resolution (AC-15/AC-16 base), byte-identical output, pinned instance survives v2 (AC-11)
- [x] 2.3 Declared-permissions checks: closed `permissionsRequested`, data-pack `shell: true`
  rejection, hook-field rejection, `modelUse: eligible-only` fail-closed hook (ADR-021/022);
  tests: AC-03 display facts, AC-18, AC-40

## 3. Boundaries and fixtures

- [x] 3.1 Example fixtures: one valid `mission` pack (apartment-management shape from brief §3.2,
  as `pack.json`) and one `path` referencing a shared course; negative fixtures per scenario above
- [x] 3.2 Confirm no new dependency, no network call and no YAML anywhere in the new module
  (grep gate; ADR-028)

## 4. Verification

- [x] 4.1 `openspec validate pack-manifest-and-compatibility --strict` passes
- [x] 4.2 `openspec validate --all --strict` passes (archive-time gate per ADR-036) — architect tail (2026-12-15): passes (69/69 pre-archive); code tasks 1.1–4.3 all integrated (`packs/manifest.ts`, `resolve.ts`, `semver.ts`, fixtures). **§0.1–0.5 stay unchecked on purpose:** OA-32 (`pack.json` freeze ADR), OA-36, OA-30/OA-34, OA-29/OA-31/OA-35, OA-33 remain open owner decisions — this archive records the implemented spec; R-Q02/R-Q03 builds wait on OA-32 and do not start from this archive.
- [x] 4.3 Apply phase only: `npm run check` (boundaries + tests + typecheck) passes with the new
  `packs` tests green; record results here before requesting review

## Progress notes (R-Q01b slice, worker dda32d3c)

- Built task 1.1 + 1.2 + 1.4 in `packages/devweft/src/packs/` (`manifest.ts`,
  `manifest.test.ts`, `index.ts`): envelope validator mirroring
  `plugins/manifest.ts`, `checkPackSchema` mirroring `checkProtocol`, closed
  19-kind enum, D6 bounds, folder-only `loadPackManifest`. Tests-first;
  targeted run green (27/27), `npm run check` green (2642 pass / 0 fail /
  29 skipped), `openspec validate --strict` passes for this change.
- Decisions within the slice: strict `x.y.z` version and range *syntax* are
  enforced here (design D4 grammar); range *satisfaction* hooks
  (`checkCoreCompatibility` against `VERSION`, caret comparator semantics)
  remain task 1.3, and the resolver/lock record remain tasks 2.1/2.2.
  `skill`/`integration`/`tool` packs are metadata-only (design D2): they may
  declare shell requests for the existing policy path, but grants stay there;
  data packs declaring `shell: true` are refused.
- Next step: task 1.3 (semver/range satisfaction vs host `VERSION`), then
  2.1 resolver. Task 4.2 (`validate --all`) is the archive-time gate (ADR-036)
  and stays for the architect's archive.
- Note: `npm run lint` currently reports 50 pre-existing errors under
  `tui/`, `mcp/`, `projectfiles/` on this base (none in `packs/`; the
  `packs/` tree lints clean). Unrelated to this slice.

## Progress notes (R-Q01c slice, worker impl-pack-semver-13)

- Built task 1.3 in `packages/devweft/src/packs/` (`semver.ts`, `semver.test.ts`,
  plus `index.ts` exports and a `manifest.ts` predicate delegation): strict
  `x.y.z` parse/compare (leading zeros refused), the bounded D4 grammar
  (`>=`/`>`/`<=`/`<`/`=`/`==`/bare/`^`, ≤8 comparators, ≤512 chars),
  `packVersionInRange` satisfaction, and `checkCoreCompatibility(range,
  host = VERSION)` mirroring `checkProtocol` (ADR-034): a host-excluding or
  unparseable range is refused naming the declared range and the host
  version. Tests-first; targeted pack run green (39/39: 27 existing + 12
  new), `npm run check` green (2694 pass / 0 fail / 29 skipped),
  `npm run typecheck` clean, `oxlint` clean on `packs/`,
  `openspec validate pack-manifest-and-compatibility --strict` passes.
- Decisions within the slice: caret follows design D4 ("leftmost non-zero
  component"): `^1.2.3` <2.0.0, `^0.2.3` <0.3.0, `^0.0.3` exact, `^0.0.0`
  exact. Leading-zero components (`01.2.3`) are malformed (strict semver);
  the manifest validator now delegates to this module so syntax and
  satisfaction cannot drift. The host version is injectable for tests; the
  default is the shipped `VERSION` (`0.1.0`), re-exported on the packs port.
  Resolver/lock record (tasks 2.1/2.2) remain untouched.
- Next step: task 2.1 resolver (bounded graph walk reusing
  `packVersionInRange`/`parsePackRange`). Task 4.2 (`validate --all`) is the
  archive-time gate (ADR-036) and stays for the architect's archive.
- Note: `npm run lint` still reports pre-existing errors under `tui/`,
  `mcp/`, `projectfiles/` on this base (none in `packs/`); the `packs/`
  tree lints clean. Unrelated to this slice.

## Progress notes (R-Q01d slice, worker impl-pack-resolver-lock)

- Built tasks 2.1 + 2.2 in `packages/devweft/src/packs/` (`resolve.ts`,
  `resolve.test.ts`, plus `index.ts` exports): the bounded resolver (BFS walk
  under D6 depth/node caps, one exact version per id pinned via highest
  shared satisfier, every problem reported — missing, cycle, range conflict,
  declared conflict either direction, depth, core-exclusion, duplicate and
  malformed catalog rows) and the canonical lock record (`PackLock`,
  `exportPackLock`/`importPackLock`/`validatePackLock`: sorted keys at every
  level, packs sorted by id, edges sorted/deduped, no timestamps, no host
  paths, digests only caller-supplied (R-Q02) and carried through pins).
  Tests-first; targeted pack run green (56/56: 39 existing + 17 new),
  `npm run check` green (2849 pass / 0 fail / 29 skipped), `npm run
  typecheck` clean, boundary check ok, `oxlint` clean on `packs/`,
  `openspec validate pack-manifest-and-compatibility --strict` passes.
- Decisions within the slice: resolution is highest-shared-satisfier (no
  backtracking search — a range clash the shared satisfier cannot cover is a
  reported conflict, never a silent downgrade, ADR-021); a dependency that
  is absent on an `optional: true` edge is reported in `skippedOptional`
  (sorted requirers), while a *required* dependency missing under a present
  optional pack still fails loudly (every problem reported, design D4);
  conflicts check both directions and are version-scoped when a range is
  declared; a lock `pinned` option re-resolves against the catalog but never
  moves a pin (AC-11) and refuses loudly if a range no longer holds;
  `learningRuntime` is recorded verbatim when supplied and enforced from
  R-Q04 (OA-30); store persistence stays with R-Q02's `pack_installations`/
  `pack_references` tables — this slice is the pure record + resolver.
- Next step: task 2.3 (declared-permissions checks), then 3.1/3.2 fixtures.
  Task 4.2 (`validate --all`) is the archive-time gate (ADR-036) and stays
  for the architect's archive.
- Note (environment): this worktree has no `node_modules`; typecheck/oxlint
  ran against the main checkout's install via a `node_modules` symlink
  (same version as the workspace pins). The symlink is untracked and removed
  before handover; `npm run check` itself needs no install.

## Progress notes (R-Q01e slice, worker impl-pack-permissions-23)

- Built task 2.3 in `packages/devweft/src/packs/` (`manifest.ts`,
  `manifest.test.ts`, `index.ts`): the declared-permissions checks are now a
  distinct, tested layer on the R-Q01b validator — closed
  `permissionsRequested` (`PACK_PERMISSION_KEYS`; any unknown key refuses the
  whole pack, fail closed), `shell: true` refused for every data-oriented
  kind and permitted only for the metadata-only `skill`/`integration`/`tool`
  kinds (`shellPermittedForKind`, unknown kinds fail closed), install-hook
  fields (`PACK_HOOK_FIELDS`) refused at the root and inside
  `permissionsRequested` (AC-18), AC-03 display facts
  (`packPermissionFacts`: declared requests verbatim, `grantsNothing: true`),
  and the `modelUse: eligible-only` fail-closed hook (`checkPackModelUse`:
  without a host-proved eligible model id it refuses; `none` and unsupported
  values refuse; no paid fallback, AC-40). Targeted pack run green
  (66/66: 56 existing + 10 new), `npm run check` green (2912 pass / 0 fail /
  29 skipped), `oxlint` clean on `packs/`,
  `openspec validate pack-manifest-and-compatibility --strict` passes.
- Decisions within the slice: shell requests stay *declarable* by
  metadata-only kinds because their activation rides the existing
  plugin/skill policy (design D2/D5, ADR-034) — a declaration still grants
  nothing and the policy path decides; hook-like keys are named in the
  issue reason (not just as unknown fields) so authors see the v1 no-hooks
  rule; the modelUse hook takes the eligible model id as data (the host's
  `models.eligible()` proof remains the host's job) and never selects or
  substitutes a model. Resolver/lock (2.1/2.2) untouched; fixtures (3.1/3.2)
  remain.
- Next step: tasks 3.1/3.2 (example fixtures + grep gate). Task 4.2
  (`validate --all`) is the archive-time gate (ADR-036) and stays for the
  architect's archive.
- Note (environment): this worktree has no `node_modules`; `npm run check`
  and oxlint ran against the main checkout's install via a `node_modules`
  symlink (same pins). The symlink is untracked and removed before handover.

## Progress notes (R-Q01f slice, worker impl-pack-fixtures-31)

- Built tasks 3.1 + 3.2 in `packages/devweft/src/packs/` only:
  `fixtures.test.ts`, `surface.test.ts`, and on-disk fixture folders under
  `packages/devweft/src/packs/fixtures/` (one `pack.json` each, data only):
  `valid-mission` (brief §3.2 apartment-management shape: id
  `example-publisher.apartment-management`, "A Better Place to Live",
  v1.2.0, core `>=0.1.0 <1.0.0` with `learningRuntime ^1.0.0` recorded,
  dependency `official.git-fundamentals ^1.0.0`), `valid-path` referencing
  the shared course, `valid-course` (`official.git-fundamentals` 1.0.0),
  and one negative fixture per refusal class: future/missing schema,
  non-object, unknown field, host-metadata (digest/sizeBytes/reviewState),
  install-hook, unknown kind, non-semver version, malformed core range,
  host-excluded core, escaping entrypoint, unknown permission key,
  data-pack shell, dependency URL field. Resolver refusal classes
  (missing/cycle/range/declared-conflict/depth) are exercised over the
  fixtures in-test. 3.2 is a source-scan gate (`surface.test.ts`): comment/
  string-stripped code scan of every non-test packs `.ts` file proves no
  network call, no process spawn, no YAML (and every fixture file is
  `pack.json`); raw import scan pins the exact specifier set
  (`node:fs`, `node:path`, `node:buffer`, `../index.ts`, `./manifest.ts`,
  `./resolve.ts`, `./semver.ts`) — no new dependency.
- Tests-first; targeted packs run green (91/91: 66 existing + 25 new).
- Decisions within the slice: the brief §3.2 illustrative core range
  `>=1.0.0 <2.0.0` is annotated in the brief as NOT the actual release
  range, so the valid fixture uses `>=0.1.0 <1.0.0` (host `VERSION` 0.1.0)
  to actually validate + resolve; the host-excluded class is its own
  negative fixture refused by `checkCoreCompatibility` and the resolver
  (envelope accepts its syntax). `invalid-host-excluded-core` loads via
  `loadPackManifest`; all other invalid fixtures fail at their named path.
- Next step: architect review/integration of R-Q01f. Task 4.2
  (`validate --all`) is the archive-time gate (ADR-036) and stays for the
  architect's archive.
