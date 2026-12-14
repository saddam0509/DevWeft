# Demo workspace seeder (R-U06 / UF-11)

Fills a disposable `DEVWEFT_HOME` with realistic data — 3 projects, ~40 tasks
across every lifecycle status, 12 hours of events, knowledge indexes,
evidence, review verdicts, real integration merges and fake provider
accounts — so every Web UI / TUI page can be judged with real-looking content.

Everything is written through the real public paths (`Store`, controller
lifecycle, evidence store, knowledge sync, accounts helpers). No network, no
model calls, no credentials, fake identities only.

## Seed a demo home

Prerequisites: Node ≥ 24 and `git` on PATH.

```sh
node scripts/demo/seed.ts --home /tmp/devweft-demo-home
```

The `--home` directory must be empty or absent. A non-empty home is refused
(nothing is written); pass `--force` to clear the demo roots
(`config/`, `data/`, `logs/`, `cache/`, `projects/`) and re-seed. Relative
paths and your live platform home are always refused.

Options:

- `--seed <n>` — deterministic seed (default `1`); same seed + same clock
- `--epoch <iso|now-<N>h>`: the demo window start (default: the fixed 2026-12-15T08:00Z, for determinism). Events span about 16 h, so `--epoch now-16h` makes ages read naturally on a live review install.
  reproduces identical ids, timestamps and counts.

The demo home is disposable scratch data — never point it at your real home.

## Run the UI against the demo home

```sh
DEVWEFT_HOME=/tmp/devweft-demo-home devweft serve --port 0
```

(or, from the repo: `DEVWEFT_HOME=/tmp/devweft-demo-home node packages/devweft/src/main.ts serve --port 0`)

`serve` prints the local URL and writes `<home>/data/ui-url.txt` with a
bootstrap token URL. The API token lives at `<home>/config/api-token`:

```sh
curl -H "Authorization: Bearer $(cat /tmp/devweft-demo-home/config/api-token)" \
  "http://127.0.0.1:<port>/v1/tasks?projectId=demo-alpha"
```

Expected per-status counts: draft 4, ready 4, leased 1, running 3,
checkpointed 2, blocked 4, retryable 3, awaiting-review 5, reviewed 3,
rejected 2, integrated 5, approved-merge 2, failed 2, cancelled 2 (42 total).

Seeded `leased`/`running` tasks carry pid-less attempts and far-future
leases: serve startup reconciliation reports them ambiguous and leaves them
in place, so the seeded state survives a restart instead of being swept.

## Test

```sh
node --test scripts/demo/seed.test.ts
```
