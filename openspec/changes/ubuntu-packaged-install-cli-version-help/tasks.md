# Tasks

## 1. Tests first

- [x] 1.1 `packages/devweft/src/version.test.ts`: add coverage for bare
  `--version` (text and `--json`) prints `devweft <VERSION>`, exit 0,
  and `devweft --json --version` prints the JSON object.
- [x] 1.2 `packages/devweft/src/cli/cli.test.ts`: add coverage for bare
  `help` (global listing, exit 0, no missing-command error) and bare
  `devweft` (usage error, exit 2, usage on stderr).
  Verify: tests fail pre-fix, pass post-fix.

## 2. Implementation

- [x] 2.1 `packages/devweft/src/cli/index.ts`:
  - `parseGlobal`: record `--version` separately from `help` (keep
    `--help`/`-h` as the help flag); keep `--json` lifting.
  - `runCli`: after parsing, if the `--version` flag is set answer with
    the version text/JSON before the `help`/`command===''` branches.
  - `command === 'help'`: bare `help` (no target) prints the global
    usage listing, exit 0; keep `help <command>` per-command usage.
- [x] 2.2 Confirm nothing else changed: `version`, `help <command>`,
  `--help`/`-h`, every subcommand, serve, client, API unaffected.
  Verify: `npm run lint`, `npm run typecheck`, `node --test`
  `packages/devweft/src/version.test.ts packages/devweft/src/cli/cli.test.ts`.

## 3. Verification and review

- [x] 3.1 `openspec validate ubuntu-packaged-install-cli-version-help --strict` clean.
- [x] 3.2 Repack SEA (`npm run sea` with Node 26) and re-run the
  installed smoke forms (`--version`, `doctor --json`, help) to
  confirm the rebuilt artefact, then write
  `docs/research/evidence/ubuntu-packaged-install-2026-12-12/EVIDENCE.md`.
- [x] 3.3 Lead-architect review, commit on this branch, push (never
  force); status/handover updates by the reviewer per repo process.
  Worker does not commit (WORKER-PROCEDURE).
- [ ] 3.4 Archive the OpenSpec change only after review; `openspec
  validate --all --strict` clean at finish.
