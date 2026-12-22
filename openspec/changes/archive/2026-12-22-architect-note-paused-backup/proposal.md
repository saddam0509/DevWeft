## Why
The architecture plan's note said "no backup model is listed" when the backup was listed but limit-paused too, which sends the owner to edit configuration that is already correct.

## What Changes
- With no architect available, the note names each paused backup and its reset time.
- With the primary active and backups listed but unavailable, the note says "Backup X is not available now".

## Impact
`packages/devweft/src/architect/failover.ts`, `architect.test.ts`.
