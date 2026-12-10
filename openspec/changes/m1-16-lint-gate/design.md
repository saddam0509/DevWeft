# Design: Lint gate with oxlint (M1-16)

Completes M1-02 (#18, GitHub #70) under owner approval OA-1 (2026-12-10
core rule). PRD DW-022; ADR-016, ADR-028, ADR-036, ADR-039.

## Licence record

New root devDependency: **`oxlint@1.97.0`, MIT** (npm registry metadata
read 2026-12-10). Zero runtime dependencies; platform binaries are
`optionalDependencies` (`@oxlint/binding-*@1.97.0`). Engines:
`^20.19.0 || >=22.12.0` — Node 24 is supported. Dev-only: it is never a
bundled component, so it never appears in `THIRD-PARTY-NOTICES.md` or the
SBOM (dev lockfile entries are excluded by `scripts/release.ts`), which
the CI licence gate confirms. Installed with `npm install -D -E
oxlint@1.97.0 --ignore-scripts` (exact pin in `package.json` and the
lockfile).

## Tool choice

oxlint (Rust binary, one package, no plugin tree) was chosen by the
architect over ESLint for the same reason typescript/@types/node were
chosen in M1-02: a single exact-pinned devDependency with no dependency
tree to maintain or licence-audit. It needs no config for CI: defaults
already enable the `correctness` category, which is the gate scope here
("default correctness rules only, no style rules").

## The gate

`npm run lint` = `oxlint --deny-warnings packages/*/src scripts`.
`--deny-warnings` is load-bearing: oxlint's default exit code is 0 when
only warnings are reported (verified: 46 warnings, exit 0 default, exit
1 with `--deny-warnings`). Without it the step would never fail CI.

A committed `.oxlintrc.json` states intent (`categories: { correctness:
"error" }`, `ignorePatterns: ["node_modules", "graphify-out"]`) and holds
any false-positive exceptions, one rule per entry with a one-line reason
in a `//` comment above it (oxlint supports JSONC comments, matching
ESLint v8 habits). Default configuration with no file would work; the
file exists so the gate's severity and every exception are reviewable.

## Scope

`packages/*/src` (devweft and web) and `scripts` — the same trees
`tsconfig.json` includes and `npm test` runs. `packages/web/src` is
included but oxlint's default plugins do not parse JSX rules further;
`.tsx` files are still checked for correctness findings. `node_modules`
and `graphify-out` are ignored.

## CI placement

A step `npm run lint` in the `check` job immediately after
`npm run check`. The `check` job has no typecheck step (typecheck is its
own blocking job since M1-15), so "after typecheck" is satisfied by the
gate order across jobs: `check` (boundary + tests) → lint → (typecheck
job in parallel). No new action is added; both existing actions stay
SHA-pinned. `scripts/ci-workflow.test.ts` gains one test asserting the
lint step exists in the check job.

## Install-free tests stay install-free

Lint is a separate script, **not** added to `npm run check` (which is
`node scripts/check-boundaries.ts && npm test`). `npm test` and
`npm run check` never invoke oxlint and pass on a fresh clone with no
`node_modules` (verified at base: 1424 tests, 1413 pass / 11 skipped,
exit 0, no install). `npm run lint` itself needs `npm ci`/`npm install`
first, like `npm run typecheck` in CI — that is acceptable because the
install-free requirement covers the test suite, and CI already installs
dependencies before every gate.

## Fix policy

Every finding at the base commit (46 warnings, 0 errors, across 35
files) is fixed with the smallest behaviour-preserving change, in order:

1. **Unused imports/variables/functions** — remove the dead declaration.
   Where a declaration is a deliberate future seam (e.g. a test harness
   helper), remove it only if nothing references it; a fix that would
   change an exported signature is listed below instead of applied.
2. **Behaviour-neutral simplifications** (useless spread, useless length
   check, string-prefix regex, useless escape) — apply only where the
   transformation is provably identical for all inputs.
3. **False positives** — cannot happen by policy: a finding is fixed,
   not config-disabled, unless the code is correct and the rule is
   wrong for it; then that one rule is disabled in `.oxlintrc.json` with
   a one-line reason. Expected case: `eslint/no-control-regex` on the
   log-redaction tests in `cli/tui.test.ts` and `cli/cli.test.ts`, where
   matching control characters in log output is the feature under test —
   fix by escaping differently if identical, else disable that rule with
   a reason. Likewise `eslint/no-unsafe-optional-chaining` in
   `store/interruption.test.ts` and the `no-unused-vars` `opts2`/`base`
   fixture variables are examined case by case; any exception lands in
   `.oxlintrc.json` with its reason, never a blanket disable.

No reformatting: diffs stay limited to the flagged lines.

## Platform differences (ADR-023)

oxlint ships a prebuilt binary per platform via `optionalDependencies`;
`npm ci` on Linux, macOS and Windows each installs the matching binding.
Node 24 runs the `bin/oxlint` shim identically. No platform-specific
behaviour in the gate itself.

## Open questions settled

- Which oxlint version? → Latest at implementation time, exact-pinned:
  **1.97.0** (MIT), verified with `npm view` before install.
- Lint in `npm run check` or its own step? → Its own script and CI step;
  `npm run check` must stay install-free (task requirement), and a
  separate step gives a clearer failure signal.
- `check` job or its own job? → A step in the existing `check` job
  (task requirement), immediately after `npm run check`.
- `.oxlintrc.json` needed? → Yes, committed, so severity and any
  false-positive exception are explicit and reviewable.

## Verification

- `npm run lint` → exit 0.
- `npm run check` → same test count as base (1424 tests; 11 skipped),
  0 failures; also green with `CI=true`.
- `node scripts/secret-scan.ts` and `node scripts/release.ts check` →
  clean (the lockfile gains oxlint's platform packages, all MIT).
- `openspec validate m1-16-lint-gate --strict` → valid.

## Architect review (2026-12-10)

Reviewed the diff. oxlint 1.97.0 (MIT), exact-pinned devDependency (not bundled), correctness rules only, `--deny-warnings`. One rule exception (`no-control-regex`: log-redaction tests match control characters on purpose). Source fixes are dead imports, variables and helpers, unused parameters renamed, a removed redundant length check and spreads, `startsWith` for a `^---` regex, and redundant escapes in regex classes; none change behaviour. The unused `syncOptions` in the knowledge index carries only an informational `reason` label. Merged docs/foundation (M6-06, M7-02b): resolved the `package.json` scripts conflict and fixed one new finding (unused `dirname` import in `scripts/sea.ts`). Reran: `npm run lint` clean; `tsc` 0 errors; `npm run check` (CI=true) 1428 pass / 0 fail / 5 skipped; `openspec validate --strict` valid.
