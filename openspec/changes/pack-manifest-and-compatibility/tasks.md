# Tasks

## 0. Owner decisions before build (OA-29..OA-36 — recorded, not decided here)

- [ ] 0.1 OA-32: owner freezes `pack.json` in an ADR after review; R-Q02+ builds wait on it
- [ ] 0.2 OA-36: approve the content-license set behind the `license` field (v1: non-empty SPDX-style string)
- [ ] 0.3 OA-30/OA-34: runtime packaging and per-profile disk budgets (enforce `learningRuntime` range from R-Q05)
- [ ] 0.4 OA-29/OA-31/OA-35: registry repos, signing approach and hosting (R-Q06; no fields decided here)
- [ ] 0.5 OA-33: approve third-party runtimes a `playground`/`lab` kind may later require

## 1. Pack validator (spec only in this task; build tasks for the apply phase)

- [ ] 1.1 `packages/devweft/src/packs/manifest.ts`: envelope validator mirroring
  `plugins/manifest.ts` (pure, closed fields, `{ path, reason }` issues, bounds from design D6);
  test `manifest.test.ts` covers every requirement's scenarios (AC-05 schema arm, AC-18, ECO-09 paths)
- [ ] 1.2 Schema-major refusal + `checkPackSchema` mirroring `checkProtocol` (ADR-034 precedent);
  tests: v2 refused unread, missing/non-integer refused at `schemaVersion`
- [ ] 1.3 Semver/range module (strict `x.y.z`, bounded range grammar, core-range check against
  `VERSION`); tests: malformed version/range, host exclusion, caret semantics (AC-05)
- [ ] 1.4 Closed kind enum + per-kind extras (`locale.baseId`, metadata-only
  `skill`/`integration`/`tool`); tests: unknown kind, locale overlay (AC-30 base)

## 2. Resolver and lock record

- [ ] 2.1 Bounded resolver in `packages/devweft/src/packs/resolve.ts`: missing/cycle/conflict/
  depth detection, one pinned version per id, optional-skip reporting, no downgrade path
  (ADR-021); tests: AC-04 shared pin, cycle, conflicting ranges, depth cap
- [ ] 2.2 Lock record type + canonical JSON export/import (sorted keys, packs sorted by id, no
  timestamps, no host paths; byte-identical for the same graph) with digests computed by the
  R-Q02 installer, never from `pack.json`; stored via R-Q02's `pack_installations`/
  `pack_references` tables in the existing sqlite Store (ADR-017); tests: offline
  re-resolution (AC-15/AC-16 base), byte-identical output, pinned instance survives v2 (AC-11)
- [ ] 2.3 Declared-permissions checks: closed `permissionsRequested`, data-pack `shell: true`
  rejection, hook-field rejection, `modelUse: eligible-only` fail-closed hook (ADR-021/022);
  tests: AC-03 display facts, AC-18, AC-40

## 3. Boundaries and fixtures

- [ ] 3.1 Example fixtures: one valid `mission` pack (apartment-management shape from brief §3.2,
  as `pack.json`) and one `path` referencing a shared course; negative fixtures per scenario above
- [ ] 3.2 Confirm no new dependency, no network call and no YAML anywhere in the new module
  (grep gate; ADR-028)

## 4. Verification

- [ ] 4.1 `openspec validate pack-manifest-and-compatibility --strict` passes
- [ ] 4.2 `openspec validate --all --strict` passes (archive-time gate per ADR-036)
- [ ] 4.3 Apply phase only: `npm run check` (boundaries + tests + typecheck) passes with the new
  `packs` tests green; record results here before requesting review
