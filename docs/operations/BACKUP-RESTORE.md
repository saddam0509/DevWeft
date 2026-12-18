# Backup, restore and event retention

Operator runbook for the primary SQLite store (`<data>/devweft.db`); addresses
findings F3 and F11 of the 2026-12-18 production-readiness review. Commands
run from any directory with the source or packaged `devweft` CLI.

## What a backup covers

`devweft backup create` copies the primary store: tasks, events, evidence
rows, projects, settings tables and schema version. It does **not** copy:

- evidence files under `<data>/evidence/` (content-addressed files named by
  the `evidence.sha256` values in the store),
- checkouts under `<data>/checkouts/` (recoverable from Git),
- configuration and reviewed overlay files under `<config>/`,
- provider keys in the OS key vault (stored in the OS keychain, not the store).

To recover those, keep a file copy of `<data>/evidence/` and `<config>/` next
to the database backup, and re-enter keys through `devweft key add` after
recovery. Never copy the key vault as files.

## Backup

```bash
devweft backup create                      # default: <data>/backups/devweft-<UTC time>.db
devweft backup create /path/to/backup.db   # explicit path
devweft backup verify /path/to/backup.db   # integrity check + SHA-256 sidecar
```

- Uses SQLite `VACUUM INTO`, so it is safe while `devweft serve` is running.
- Writes the backup with mode `0600` and a `<backup>.sha256` sidecar.
- Runs `PRAGMA integrity_check` on the copy before it reports success.
- Refuses to overwrite an existing file.
- Prints the file, SHA-256 and row counts (`--json` for scripts).

Copy completed backups off the machine. Suggested default schedule (owner may
adjust): one backup each day, keep 7 daily and 4 weekly copies, and always take
one before an upgrade. Suggested targets, **pending owner confirmation**: RPO
24 hours, RTO 1 hour. They are not owner-accepted yet.

## Restore

Restore always starts with the controller stopped. A running `devweft serve`
holds the live store; replace it only while it is down.

```bash
# 1. Verify the backup first.
devweft backup verify /path/to/backup.db

# 2. Preferred: restore into a fresh home and inspect before replacing anything.
devweft --home /path/to/new-home backup restore /path/to/backup.db
devweft --home /path/to/new-home status --project <id>
devweft --home /path/to/new-home doctor

# 3. To replace an existing store in place (after stopping serve):
devweft --home /path/to/home backup restore /path/to/backup.db --force
```

- The backup is verified (integrity and checksum) before anything is written.
- A target store that already exists is refused unless `--force` is passed.
- Restore removes stale `-wal` / `-shm` files beside the target, writes the
  store with mode `0600` and checks integrity again.
- Copy `<data>/evidence/` and `<config>/` back separately if you need them.

Never copy `devweft.db` while the controller is running to make a backup: use
`devweft backup create`.

## Upgrade and rollback

1. Stop `devweft serve`.
2. Run `devweft backup create`.
3. Install the new version and start it. Migrations are forward-only and
   transactional; a failed migration leaves the previous schema version.
4. If the new version cannot start or behaves wrongly: stop it, restore the
   pre-upgrade backup with `devweft --home <home> backup restore <file> --force`,
   then start the previous version.

Downgrading with an older binary against a store already migrated by a newer
version is refused (`database schema version N is newer than ...`); restore
the pre-upgrade backup instead.

## Drill

`node scripts/backup-restore-drill.ts` seeds a scratch home, backs it up,
verifies the checksum, restores into a fresh home and compares task, event
and evidence counts. It exits 0 only when every count matches.

Last local drill (2026-12-18, schema v25):

```text
created: tasks=1 events=1 evidence=1 schema=v25
backup ok: /tmp/devweft-backup-drill-.../backup/devweft.db
restored: tasks=1 events=1 evidence=1 schema=v25
backup restore drill: ok (counts match in a fresh home)
```

## Event retention

Schema version 25 adds indexes for event history queries. The event log is
kept forever by default. To prune old events:

```bash
# Stop devweft serve for a quiet maintenance window (recommended).
devweft events prune --older-than-days 365 --yes
```

- Deletes only events with `created_at` older than the cutoff.
- Records one `events-pruned` audit event with the cutoff and deleted count
  (does not name individual events).
- Requires `--yes`; deletion is permanent, so take a backup first.
- Suggested default policy, pending owner confirmation: keep 365 days of
  events; keep backups 30 days; keep the `events-pruned` audit trail forever.
- Replay (`devweft logs --events`) and `--since` history queries only cover
  events that still exist.
