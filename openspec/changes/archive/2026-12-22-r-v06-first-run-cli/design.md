# Design

## Decisions

### D1. Commit stamp

`buildSea()` runs `git rev-parse --short=7 HEAD` (works in worktrees and with packed refs), writes `devweft.commit.json` into the build output directory and adds it to the SEA asset map. `COMMIT` reads it with `node:sea` `isSea()`/`getAsset()`. No git, source run or missing asset gives `''`.

### D2. `devweft stop [--wait <seconds>]`

The pid comes from `livedata.json`, else `controller.lock`; differing pids count as nothing running. On Linux the pid's cmdline must mention `serve`. Sends SIGTERM and polls up to the wait (default 5). Exit 0 stopped, 4 nothing running, 1 refused or still running. No store access, no controller connection.

### D3. Grok detection

`grok` joins the agent list with no model probe, no plugin probe and no auth artifact (`signedIn: null`). `cursor-agent` is unchanged.

### D4. Provider kind

An explicit `--kind` outside `known`, `custom`, `local` is refused before any request. Without `--kind`: `custom` with `--base-url`, else `known`.

## Risks / Trade-offs

- A reused pid whose cmdline mentions `serve` would be signalled.
- Outside Linux the cmdline check is skipped.
