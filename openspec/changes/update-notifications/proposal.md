# Update notifications and one-step update

## Why
DevWeft ships often (0.1.1 → 0.1.5 in two weeks). Existing users do not learn that a new version exists and have no simple, safe way to update (owner request, 2027-01-01). Traces to PRD DW-001 (install), ADR-036.

## What changes
- **Version check:** `devweft` asks GitHub for the latest release at most once a day (on `serve`/`ui` start and `devweft update --check`). It sends no personal data, caches the answer in the data folder, stays silent offline, and can be switched off (`updates.check=false`, env `DEVWEFT_NO_UPDATE_CHECK=1`).
- **Notices:** web UI shows a dismissible banner "DevWeft X is available — What's new · How to update"; the TUI shows a one-line note; CLI commands print one line on stderr (never in `--json` output, never in CI).
- **`devweft update`:** detects how DevWeft was installed. Binary: downloads the release asset for this platform, verifies it against SHA256SUMS, keeps the old binary as `.previous`, swaps atomically (Windows: rename the running exe aside first), prints "Restart DevWeft to finish". npm: prints the exact `npm install -g` command. `devweft update --rollback` restores `.previous`.
- **Safe data upgrades:** before a store schema migration, the store file is copied to a dated backup; release notes state any migration.

## Impact
New `packages/devweft/src/update/` module; `cli` (`update` command, notice line), `api` (`GET /v1/update`), web banner, TUI note, config key `updates.check`. No new dependency (node:https, node:crypto). Website/wiki "Updating" page.

## Open decision (owner)
Version check default ON with opt-out (recommended), or OFF until the user opts in.
