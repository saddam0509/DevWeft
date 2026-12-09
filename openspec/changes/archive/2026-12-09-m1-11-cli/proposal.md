## Why

M1 has every integrated module — platform, config, log, store, sandbox, models, controller, api, checkout — but no user-facing command: nothing starts the controller, nothing lists or plans tasks, nothing renders `doctor`, reads config or follows logs, and the CLI-only scenarios that M1-03a/M1-03b/M1-03c/M1-05/M1-08/M1-07 deferred explicitly wait for this surface (ADR-020 as amended by ADR-038: the plain CLI is the governance surface; no Ink TUI). This change implements the `devweft` command as the `cli` module plus the `src/main.ts` entry (M1-11, GitHub #27), so the walking skeleton has a runnable control surface and the deferred doctor/config/logs/version scenarios land.

## What Changes

- New `cli` module (`packages/devweft/src/cli/`): hand-written argument parsing with `node:util` `parseArgs` (no package), documented exit codes (`0` ok, `1` failure, `2` usage, `3` not admitted, `4` controller unreachable), `--json` machine output (one JSON object per line, API field names verbatim), non-TTY degradation (plain lines, never ANSI), untrusted-output sanitising (terminal control sequences stripped before printing), the approval scope gate, and the version check on connect (`GET /v1/version` before any other request; mismatch refuses with both versions, exit `1`, no further requests).
- `serve` subcommand: resolves the platform roots ( honouring `--home`/`DEVWEFT_HOME`), ensures them user-only, opens the store in `<data>`, loads config, creates the controller, starts the loopback API (token file in `<config>`), writes `livedata.json` (`{port, pid}`) under `<data>` so clients can discover the endpoint, and runs the scheduler tick on an interval until SIGINT/SIGTERM. Client commands (`status`, `tasks`, `task …`, `logs -f`, `approve`, `ui`) never touch the store directly: they read the bearer token from the token file, discover host/port from `livedata.json` (or explicit `--host`/`--port`), check the version, and speak loopback HTTP/JSON + SSE with the shared error envelope.
- `doctor` (works with no server): renders the platform report — resolved paths exactly as resolved, registered checks with ok/warn/fail, WSL2/network-FS warnings, sandbox levels with reasons (L0 labelled reduced isolation; unavailable L1 named, never silent), outbound destinations — plus the logging failure report when present; an unsupported platform refuses with its message and exit `1`. `doctor --bundle` lists contents first, then writes a redacted local archive; without the flag nothing is written. No update check, no auto-upload (ADR-035).
- `logs [-f] [--task <id>]`: reads local JSON-lines log files directly (controller log at `<logs>/controller.jsonl`, worker attempt logs under `<logs>/tasks/<id>/<attempt>.log` in attempt order); `-f` prints full history then follows appended lines, resuming from the byte offset (and `Last-Event-ID` for the SSE tail used by `--events`) so no line is skipped or duplicated; a missing task log is a clear error; stream interruption is reported on stderr and exits non-zero; line content is sanitised before printing.
- `config get|set|unset|explain [--project]`: edits `<config>/config.json` or `.devweft/config.json` through the config module's only writers (validate-before-write); values are parsed from the schema inventory (string/number/boolean/string-enum/string-array), invalid sets fail naming file and key path with the target file byte-identical; `explain` prints value, source layer and any ignored widening.
- MODIFIED delta for `cli`: requirement statements (all already exist in the living spec) are carried with their scenarios, plus added scenarios for `serve`, `task plan/list/status/review/resume/checkout`, `doctor` bundle and levels, `config` parse/explain, and the deferred M1-03a/M1-03b/M1-03c/M1-05/M1-07/M1-08 CLI scenarios. MODIFIED deltas for `platform`, `configuration`, `logging`, `worker-sandbox`, `client-api` and `task-lifecycle` ("Task CLI commands") carry the deferred scenarios verbatim where they still belong to those capabilities, with the CLI rendering now implemented. `ui` prints the one-time bootstrap URL (handoff from the running server) and exits `0`.
- Tests-first with `node:test`: the CLI runs as a child process against a real `serve` on an ephemeral loopback port with `DEVWEFT_HOME` in a temp folder (never the real data root); refusal paths (bad token → exit `3`, version mismatch → exit `1` with no further request recorded, scope refusal → exit `3` with no state change), control-sequence inertness, and `doctor` with no server are all covered.

## Impact

- PRD: DW-003, DW-024 (also DW-002, DW-022, DW-023 via the deferred scenarios).
- ADR-020 (plain CLI; ADR-038 amendment), ADR-018 (loopback client contract), ADR-031 (config writers), ADR-033 (local logs), ADR-032/ADR-023/ADR-035 (doctor, support gate, destinations), ADR-028 (task branch namespace in `task plan`).
- GitHub #27.
- EXECUTION.md: scenario 8 (approval scope gate), scenario 9 (`logs -f` resume), scenario 1 (configured candidate read at serve startup).

## Out of scope

- Starting real workers: `serve` runs the scheduler tick against config candidates; executing agent CLIs through the sandbox is M1-10 wiring (M1-12/M1-13).
- The `agent-manager` adapter (M2), the web UI (M5), remote access (M7), the support-bundle upload (never automatic).
- Persisted widening approvals and project setup/consent prompts beyond reading the stored config value (store/UI tasks).

## Owner approval required

None. No new dependency (`node:util` `parseArgs`, Node built-ins only), no ADR change, no spend, no install, no GitHub settings change. The `bin` entry in `packages/devweft/package.json` is the only package.json edit, pointing `devweft` at `src/main.ts`.
