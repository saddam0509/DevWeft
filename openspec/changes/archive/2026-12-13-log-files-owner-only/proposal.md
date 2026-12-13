## Why

The baseline security review (R-M01, finding F-03) found `controller.jsonl` created as `664` under the host umask. Every other state file (`api-token`, `devweft.db`, `livedata.json`, `ui-url.txt`) is `0600`. The log directory is `0700`, so nothing leaks today, but a later log line carrying a path or URL would inherit the wider mode.

## What Changes

- The logger creates controller and per-task worker log files with mode `0600`, matching its `0700` directories.

## Impact

- `packages/devweft/src/log/logger.ts` (one line) and its test. No API, schema or dependency change. Register R-M05; MM-19; DW-023.
