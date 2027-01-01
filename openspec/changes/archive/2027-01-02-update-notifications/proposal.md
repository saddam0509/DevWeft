# Update notifications and one-step update

## Why
DevWeft ships often (0.1.1 → 0.1.5 in two weeks). Existing users do not learn that a new version exists and have no simple, safe way to update (owner request, 2027-01-01). Traces to PRD DW-001 (install), ADR-036.

## What changes
- **Version check:** `devweft` asks GitHub for the latest release at most once a day (on `serve`/`ui` start and `devweft upgrade --check`). It sends no personal data, caches the answer in the data folder, stays silent offline, and can be switched off (`updates.check=false`, env `DEVWEFT_NO_UPDATE_CHECK=1`).
- **Notices:** web UI shows a dismissible banner "DevWeft X is available — What's new · How to update"; the TUI shows a one-line note; CLI commands print one line on stderr (never in `--json` output, never in CI).
- **`devweft upgrade` with no path:** extends the existing command (ORC-21, `cli/upgrade.ts`, which already installs side by side, verifies, relinks and rolls back). With no argument it downloads the latest release asset for this platform, verifies it against SHA256SUMS, then hands it to the existing install path. npm installs get the exact `npm install -g` command. Windows (no symlinks): download, verify, and print the copy step. `--rollback` is unchanged.
- **Data safety:** already covered: `serve` snapshots the store before a migration.

## Impact
New `packages/devweft/src/update/` module (check + download); `cli/upgrade.ts` (no-arg download path, notice line), `api` (`GET /v1/update`), web banner, TUI note, config key `updates.check`. No new dependency (node:https, node:crypto). Website/wiki "Updating" page.

## Decision (owner, 2027-01-01)
Version check is ON by default; users opt out with `updates.check=false` or `DEVWEFT_NO_UPDATE_CHECK=1`.
