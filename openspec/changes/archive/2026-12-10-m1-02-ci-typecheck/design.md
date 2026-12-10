# Design: CI and typecheck (M1-02)

Implements DEVELOPMENT-PLAN row M1-02 and GitHub #55, under owner approvals OA-1 (typescript, exact pin) and OA-2 (GitHub Actions, free tier) granted 2026-12-10. PRD DW-001, DW-022; ADR-016, ADR-023, ADR-028, ADR-029, ADR-036, ADR-039.

## Context

M1-01 (`9314e7f`) shipped the scaffold with `npm test` (`node --test` over `packages/*/src/**/*.test.ts` and `scripts/*.test.ts`) and `npm run check` (boundary check + tests), zero dependencies, and a root `tsconfig.json` already carrying `erasableSyntaxOnly`, `verbatimModuleSyntax`, `allowImportingTsExtensions`, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` and `skipLibCheck`. There was no lockfile, no CI workflow, and no `typecheck` script; ADR-028's per-PR gates (typecheck, tests, secret scan, licence check) had no enforcement point.

## Decisions

### D1. TypeScript 7.0.2 exact, plus `@types/node` 24.19.4

`typescript@7.0.2` (Apache-2.0) is pinned exactly (`--save-exact`) as a root devDependency; `@types/node@24.19.4` (MIT) is pinned exactly alongside it. Both are dev-only: `scripts/release.ts collect()` treats `dev: true` lockfile entries as non-bundled, so neither ever appears in the notices file or SBOM. Verified by running `tsc --noEmit` in this worktree: TS 7.0.2 accepts every option M1-01 configured (`allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) with no unknown-option errors, so no downgrade to 5.x/6.x is needed. Without `types` in tsconfig, TS 7 reports TS2591 ("Cannot find name 'node:test'… add 'node' to the types field") for every `node:` import — 867 of the initial 1447 errors. Adding `"types": ["node"]` to the existing `tsconfig.json` (the only change to that file) drops the baseline to the genuine strict-mode findings. Install uses `--ignore-scripts`; TypeScript 7.0.2 ships platform binaries as optionalDependencies with no install scripts, so nothing executable beyond the pinned compiler runs.

### D2. `typecheck` is a thin, install-tolerant script — and not part of `check`

`npm run typecheck` runs `node scripts/typecheck.ts`, which looks for `node_modules/typescript/bin/tsc` under the workspace root: if present it spawns `tsc --noEmit` (argument array, no shell) and propagates the exit code; if absent it prints `typecheck: skipped (typescript not installed; run npm install)` and exits 0. `npm test` and `npm run check` are untouched, so the install-free local loop (repository-build requirement, unchanged) keeps working on a fresh clone. Typecheck is deliberately **not** folded into `npm run check`: the baseline is non-zero and eight workers are editing `packages/devweft/src` concurrently, so a blocking typecheck would red every in-flight change. CI runs typecheck as a separate non-blocking job (D4) until the baseline reaches zero; the follow-up fix task flips it to blocking.

### D3. Baseline recorded, not fixed

`docs/operations/TYPECHECK-BASELINE.md` records the first-run error count per file (173 errors at the base commit once node types resolve; 52 files), grouped by file with the total. Eight workers were editing `packages/devweft/src` during this run, so the count drifts slightly between runs (a mid-run count read 174) — the committed table is a snapshot, not a contract. No source under `packages/devweft/src` is edited in this change. The follow-up task owns fixing them.

### D4. CI shape (`.github/workflows/ci.yml`)

Triggers: `pull_request` and `push` to `docs/foundation`. Two jobs:

- `check` (required): checkout → setup-node 24 (with npm cache) → `npm ci` → `npm run check` → licence gate `node scripts/release.ts check` → secret scan `node scripts/secret-scan.ts` → `npx --yes @fission-ai/openspec@1.16.1 validate --all --strict`.
- `typecheck` (`continue-on-error: true`): same setup, then `npm run typecheck`. Non-blocking until the baseline is zero (D2/D3).

Only `actions/checkout` and `actions/setup-node`, both pinned by commit SHA (v4.2.2 = `11bd719…`, v4.4.0 = `49933ea…`). No `pull_request_target`, no secrets, no paid runners; the workflow requests `contents: read` only. `npm ci` requires the committed `package-lock.json`, which this change creates. Known interaction, found by running the gate here: with a lockfile present, `scripts/release.ts collectFromLockfile()` counts the workspace link `node_modules/devweft` (`link: true`, no version, not `dev`) as a bundled component, so `release.ts check` fails with `component devweft@ is missing from THIRD-PARTY-NOTICES.md`. Without the lockfile it passes (0 bundled components). The fix is one condition in `collectFromLockfile` (skip `link: true` entries); `scripts/release.ts` is outside this task's allowed files, so CI keeps the mandated step and the failure is recorded as a follow-up for the architect — the gate goes green the moment the link entries are skipped. OpenSpec is invoked with an exact npm version (`@fission-ai/openspec@1.16.1`, MIT) via `npx --yes …@1.16.1` so the lockfile is not polluted with the CLI's 14 runtime dependencies and the version can never drift; OA-8 (2.3.0 upgrade) stays parked.

### D5. Secret scan (`scripts/secret-scan.ts`, zero dependencies)

`scanText(path, text)` is the pure, testable core; `scanTree(root)` walks the tree. Rules, each reporting file, line and rule name — never the matched value (values are redacted by construction: only the rule id and a fixed `[redacted]` marker print):

1. `private-key`: `-----BEGIN … PRIVATE KEY-----` headers.
2. `aws-access-key-id`: `AKIA[0-9A-Z]{16}`.
3. `github-token`: `gh[pousr]_[A-Za-z0-9]{36,}` and fine-grained `github_pat_…`.
4. `slack-token`: `xox[baprs]-[0-9A-Za-z-]{10,}`.
5. `jwt`: `eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+`.
6. `bearer-token`: `Authorization: Bearer <token>` with a long token body.
7. `generic-secret-assignment`: `api[_-]?key|secret|password|token` assigned a quoted literal of 8+ characters, excluding obvious placeholders (`placeholder`, `example`, `your-`, `xxx`, `…`, `${…}`).
8. `env-file`: any committed path matching `(^|/)\.env(\..+)?$` except `.env.example`.

Walk exclusions: `.git`, `node_modules`, `graphify-out`, and the scan's own source/test fixtures (fixture secrets must never trip the gate on the repo itself — they live in `secret-scan.test.ts` and are excluded by path; the patterns there are assembled at runtime so the literal never appears in a committed file the scanner would read). Binary files are skipped by extension and by invalid-UTF-8 sniffing. Exit codes: 0 clean, 1 findings, 2 usage/IO error. CLI: `node scripts/secret-scan.ts [root]` (default: repository root), `--self-test` runs the built-in pattern self-check used by CI sanity.

### D6. Licence gate wiring and deferral

`npm run release:check` already runs `node scripts/release.ts check`. CI adds it as a required step. The existing `third-party-transparency` scenarios for the allowlist refusal ("A disallowed licence fails the check", etc.) are **deferred**: `release.ts check` today gates notices-freshness and SBOM agreement, not the ADR-028 licence allowlist; implementing allowlist refusal inside `release.ts` is a separate task. This change instead (a) records each new dependency's licence in this design (typescript Apache-2.0, @types/node MIT — both on the allowlist), (b) keeps them dev-only so they are not bundled, and (c) adds a CI scenario requirement that the gate runs on every pull request. The MODIFIED delta accordingly copies the existing requirement verbatim and adds one scenario rather than rewriting behaviour the code does not yet have.

## Platform differences (ADR-023)

CI runs on `ubuntu-latest` only for M1-02; the ADR-028 OS matrix (Linux/macOS/Windows) is an M6 concern and this workflow is structured so extra `runs-on` jobs can be added without touching the gates. Locally, `typecheck` resolves `node_modules/typescript/bin/tsc` relative to the workspace root on every OS; `npm ci` installs the matching `@typescript/typescript-<platform>` optional binary per host. The secret scan uses `node:fs` recursive walking with `/`-normalised path reporting, so output is identical on Linux, macOS and Windows.

## Scenario → test map

| Scenario | Test |
|---|---|
| Typecheck passes when installed and clean | `scripts/typecheck.test.ts`: "runTypecheck returns 0 and runs tsc when typescript is present" (fake `tsc` via a temp `node_modules`) |
| Typecheck skipped when absent | `scripts/typecheck.test.ts`: "runTypecheck skips cleanly when typescript is absent" |
| Tests run with no installed packages | Existing `npm run check` on a clean tree (install-free path); `typecheck.ts` is not imported by the test suite path |
| PR runs the required gates | `scripts/ci-workflow.test.ts`: "ci workflow triggers on pull_request and push to docs/foundation with pinned actions and required gates" (parses the workflow YAML text) |
| Secret in delta fails without printing it | `scripts/secret-scan.test.ts`: "findings name file, line and rule but never the secret value" |
| Typecheck non-blocking while baseline non-zero | `scripts/ci-workflow.test.ts`: "typecheck job is non-blocking (continue-on-error) until the baseline is zero" |
| Pinned OpenSpec 1.16.1 | `scripts/ci-workflow.test.ts`: "openspec validation is pinned to exactly 1.16.1" |
| Disallowed/undetectable/allowed licence scenarios | **Deferred** (D6): allowlist refusal not yet implemented in `release.ts`; tracked as a follow-up, not by this change |
| CI runs the licence gate on every PR | `scripts/ci-workflow.test.ts`: "licence gate (release.ts check) is a required CI step" |

## Open questions settled

- Does TS 7.0.2 support `allowImportingTsExtensions`/`erasableSyntaxOnly`/`verbatimModuleSyntax`? → Yes, verified by a real `tsc --noEmit` run; only `"types": ["node"]` had to be added.
- Lockfile or not? → Commit it; `npm ci` in CI requires it, and `release.ts collect()` already handles the lockfile path.
- Should typecheck join `npm run check` now? → No; separate non-blocking CI job until baseline zero (D2).

## Architect review (2026-12-10)

Accepted with fixes. Actions pinned by SHA (verified against v4.2.2 and v4.4.0 tags), `contents: read`, `pull_request` only, no secrets. Dev-only dependencies pinned exactly: typescript 7.0.2 (Apache-2.0), @types/node 24.19.4 (MIT); not bundled, so not in THIRD-PARTY-NOTICES (approved under the 2026-12-10 core rule, OA-2). Fixes: `node_modules/` ignored; the licence gate skipped no npm workspace `link` entries and so reported the first-party `devweft` package as an unlisted component once a lockfile existed (test added, fails without the fix). Typecheck stays non-blocking until the baseline in docs/operations/TYPECHECK-BASELINE.md reaches zero.
