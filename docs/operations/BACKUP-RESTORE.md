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

## Pre-migration snapshots

Before the store migrates, DevWeft copies the store automatically. This is a
second safety net, beside the operator backup. If an upgrade succeeds but proves
wrong, you can go back to the data as it was.

Where it lives, next to the store:

```text
<data>/devweft.db.pre-migration-v<N>.db          # N is the schema version left behind
<data>/devweft.db.pre-migration-v<N>.db.sha256   # checksum sidecar
```

So upgrading a store at schema version 25 writes
`<data>/devweft.db.pre-migration-v25.db`.

When it is written:

- Only when an existing file store has pending migrations. A new store writes
  nothing. An in-memory store writes nothing.
- Before the first migration runs, using the same safe copy as
  `devweft backup create` (`VACUUM INTO`, mode `0600`, integrity check).
- If the copy fails, the upgrade stops. Nothing migrates and the store stays at
  its old version. Fix the cause (free disk space, file permissions) and try
  again. Only pass `preMigrationSnapshot: false` in code if you already have your
  own backup.
- One snapshot per version. A later open of the same version reuses the intact
  snapshot. A snapshot with a bad checksum is replaced.
- If the store will not open, `devweft serve` restores the newest verified
  snapshot automatically, keeps the damaged file and prints both paths. Set
  `DEVWEFT_AUTO_RECOVER=0` to refuse and see the original error instead.

List, prune, rehearse and recover:

```bash
devweft backup snapshots                 # version, time, size, verified or damaged
devweft backup prune --keep 2            # keep the newest two, delete the rest
devweft backup rehearse                  # migrate a copy, check it, leave the live store alone
devweft backup recover --yes             # newest verified snapshot; the damaged file is kept
```

- `rehearse` proves an upgrade before it happens. It copies the store, runs the
  pending migrations on the copy, checks it and deletes the copy. The live
  store is not changed.
- `recover` is for a store that will not open. It copies the damaged file to
  `<data>/devweft.db.damaged-<time>.db` first, then restores the newest
  verified snapshot. Stop `devweft serve` before you run it.
- `prune` never keeps fewer than one snapshot.

Verify and restore a snapshot with the normal backup commands, after stopping
`devweft serve`:

```bash
devweft backup verify <data>/devweft.db.pre-migration-v25.db
devweft --home <home> backup restore <data>/devweft.db.pre-migration-v25.db --force
```

Then start the previous DevWeft version. Restore into a fresh home first if you
want to inspect the data before you replace the live store.

The snapshot holds the store only, like any backup: not `evidence/`,
`checkouts/` or `<config>/` (see "What a backup covers"). Delete old snapshots
once an upgrade is proven good; each one is a full copy of the store.

## Store health, compaction and portable export

```bash
devweft store check                       # schema, integrity, foreign keys, sizes, evidence gaps, snapshots
devweft store compact                     # truncate the WAL and VACUUM (stop serve first)
devweft store export /path/to/export-dir  # every table as JSON Lines + manifest.json
devweft store import /path/to/export-dir  # rebuild a store from an export
devweft store import /path/to/export-dir --replace-conflicts  # allow replacing a differing row
```

- `store import` compares every exported row with the target by primary key.
  Identical rows are counted as unchanged and left alone. A row with other
  values is a conflict: the import refuses the whole run, names the table, key
  and differing columns, and leaves no store behind. Pass
  `--replace-conflicts` only when you mean to replace those rows; the result
  then reports how many were replaced.

- `store check` is read-only. It also names evidence rows with no file and
  evidence files with no row, so a restore never hides a broken link.
- `store compact` needs the controller stopped. It reports the size before and
  after and keeps every row.
- `store export` writes plain text: one JSON object per row in
  `data/<table>.jsonl`, plus `manifest.json`. This is the open-format escape
  from a single SQLite file. Blobs are `{ "$blob": "<base64>" }`.
- `store import` builds the schema with the current migrations and inserts in
  one transaction. It refuses an existing store unless `--force`, and a failed
  import leaves no half-written store. Restore into a fresh home first if you
  want to inspect the data.

## One controller per home

`devweft serve` writes `<data>/controller.lock` with its process id. A second
`serve` on the same home is refused, naming the running process. A lock left
by a crashed process is replaced on the next start. If a start is refused but
no controller is running, delete the lock file and try again.

## Upgrade and rollback

1. Stop `devweft serve`.
2. Run `devweft backup create`.
3. Install the new version and start it. Migrations are forward-only and
   transactional; a failed migration leaves the previous schema version. The
   automatic pre-migration snapshot is also written at this step (see above).
4. If the new version cannot start or behaves wrongly: stop it, restore the
   pre-upgrade backup with `devweft --home <home> backup restore <file> --force`,
   then start the previous version. If you have no operator backup, restore the
   pre-migration snapshot at `<data>/devweft.db.pre-migration-v<N>.db` instead.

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
