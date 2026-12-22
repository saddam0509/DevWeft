## Why
Live M01 (build 1048684): `devweft task review hello`, typed to see the task's review, recorded a **pass** and moved the task to `reviewed`. The CLI defaulted `--verdict` to `pass` (`cli/index.ts`), so an approval happened without a decision.

## What Changes
- `devweft task review <id>` requires `--verdict pass|fail`; missing or unknown is a usage error (exit 2) and nothing is posted.
- Help text and the manual test guide say so. The API's own default is unchanged (TUI and web send an explicit verdict).

## Impact
`packages/devweft/src/cli/index.ts`, `cli.test.ts`, `continuous-drain-e2e.test.ts`, `docs/operations/MANUAL-TEST-GUIDE.md`.
