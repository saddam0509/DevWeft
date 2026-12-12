# Proposal: packaged-install CLI bare `help` / `--version` forms

## Why

Task IMPL-UBUNTU-INSTALL (AM 0c67f068) builds the SEA single executable
from this worktree and runs the documented installed-CLI smoke forms
from `docs/operations/SEA-PACKAGING.md` and the CI `sea` job
(`./dist/devweft --version`, `./dist/devweft doctor --json`).

Empirically (evidence in
`docs/research/evidence/ubuntu-packaged-install-2026-12-12/EVIDENCE.md`):

- `devweft version` → `devweft 0.1.0`, exit 0 (correct).
- `devweft --version` → full global help, exit 0, **not** the version
  string. `parseGlobal` maps the bare `--version` token to the help
  flag and, with no command, `runCli` prints `USAGE` before the
  version case (`command === '--version'`) can run. The CI smoke step
  therefore exits 0 while checking nothing — a false-green gate.
- `devweft help` (bare) → `devweft: missing command` on stderr with
  full usage, exit 2. The code comment states the intent ("`devweft
  help` (no target) prints the global listing") but the branch only
  reaches it when `--help` is also present.

The living `cli` spec requires `devweft help <command>` per-command
help and the `version` scenario (`devweft version` prints the package
`VERSION`); it does not yet name the bare `help` or the `--version`
flag forms. The living `repository-build` spec requires
`<binary> version` and `<binary> doctor --json` to exit 0 — satisfied
today only vacuously for `--version`.

## What Changes

- `devweft --version` (bare, no command) prints `devweft <VERSION>`
  (or the `--json` one-object form when `--json` is given) to stdout
  and exits 0 — the conventional single-flag contract every other CLI
  ships, and the form the CI `sea` smoke step already invokes.
  `devweft version --help` / `-h` unchanged (per-command usage).
- `devweft help` (bare, no target) prints the global usage listing to
  stdout and exits 0, matching the existing code comment and the
  universal ` <tool> help` convention; `devweft help <command>`
  unchanged (per-command usage only). No arguments at all
  (`devweft`) remains a usage error, exit 2, usage on stderr.
- `--help` / `-h` with no command unchanged (global listing, exit 0).

No new command, flag, API, or exit code. The `--version` token also
keeps its existing meaning after a command word only insofar as
`devweft version --help` already wins; `devweft <command> --version`
is not a documented form and is unchanged.

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `cli`: "CLI exit codes" requirement gains scenarios for bare
  `help`, bare `--version`, and the no-arguments usage error;
  "`--json` machine output" requirement's `version` scenario gains
  the bare-flag form (text and `--json`).
- `repository-build`: the single-executable requirement's smoke
  scenario gains the packaged `<binary> --version` output assertion
  (version string on stdout), so the CI gate cannot pass on help
  text alone.

## Impact

- Code (apply phase): `packages/devweft/src/cli/index.ts` only
  (`parseGlobal` bare-`--version` handling and the `help` branch).
  No change to serve, client, API, admission, or any subcommand.
- Tests: version-table coverage in `packages/devweft/src/version.test.ts`
  (bare `--version`, text and `--json`) and usage coverage in
  `packages/devweft/src/cli/cli.test.ts` (bare `help`, no-args exit 2,
  `help <command>` unchanged).
- Out of scope: embedding web-ui assets in the SEA binary (separate
  packaging change; the `repository-build` spec already allows the
  honest packaged `not-found` envelope on `GET /`); code signing;
  publishing/tagging; any npm-package surface change beyond the shared
  CLI parser (the fix benefits both install paths identically).
- Owner approval required: **none** — no new dependency, spend, install,
  GitHub setting, or ADR change. ADR-020 (CLI surface) and ADR-016
  (SEA distribution) already approve this shape; the CI smoke step
  already documents `--version` as the packaged version contract.

## Traceability

- PRD: DW-003 (terminal-first CLI), DW-022 (repository build and
  gates), DW-024 (client streams/exit codes).
- ADRs: ADR-016 (SEA where supported, npm fallback), ADR-020 (plain
  CLI subcommands, Ink TUI), ADR-023 (platform matrix), ADR-028
  (release gates), ADR-036 (OpenSpec workflow).
- GitHub issue: release acceptance (#29); task IMPL-UBUNTU-INSTALL
  (AM 0c67f068). No separate issue opened by this proposal.
- EXECUTION.md scenarios: none named; coverage is the living `cli`
  and `repository-build` specs, asserted by tests here.
