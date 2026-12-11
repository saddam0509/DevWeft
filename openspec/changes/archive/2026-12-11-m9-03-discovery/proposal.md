# Proposal: M9-03 automatic discovery, provider connection test, dashboard and per-command CLI help (GitHub #85)

## Why

The first ten minutes of DevWeft are hard: nothing tells a new user which agent CLIs are installed, which local gateways or model servers are running, or which API keys are already available in the environment (ADR-041 context). DW-005 requires discovering existing installations, and ADR-041 decision 5 settles discovery as local and read-only, with network contact only when the user presses "Test connection". The shared UX contracts (`docs/architecture/UX-API-CONTRACTS.md`) fix the shapes; this change implements them plus the `GET /v1/dashboard` summary the same wave needs. Separately, `devweft <command> --help` currently prints that command's usage line followed by the whole global help, so per-command help never stands alone.

## What Changes

- **Discovery module** (`packages/devweft/src/discovery/**`): a read-only scanner producing the contract `DiscoveryReport` — agents (`opencode`, `claude-code`, `codex`, `gemini-cli`, `cursor-agent`) resolved on PATH via argv arrays and probed with `--version` (5 s), OpenCode models via `opencode models` (20 s, local only), `signedIn` only when locally provable (an auth file exists; contents never read) else `null`; gateways (OmniRoute, Magpie) and local servers (Ollama, LM Studio) probed on loopback only at documented default ports (20128, 3425, 11434, 1234), configurable through four new user-only config keys, reading model-list endpoints with 1.5 s timeouts; `envKeys` naming only known provider variables present in the controller's environment, never values; device summary from the existing device module. Home paths render with `~`.
- **Provider connection test** `POST /v1/providers/:id/test` (local): one minimal list-models call to the provider's or gateway's endpoint, key from the vault seam (`keyId`) or the environment, 10 s timeout, returning the contract `ConnectionTestResult`. Response content is never stored. This explicit call is the only network contact discovery-adjacent code may make.
- **Discovery routes**: `GET /v1/setup/discovery` (read, cached report) and `POST /v1/setup/discovery/refresh` (local, rescans). Both return the `DiscoveryReport`.
- **Dashboard** `GET /v1/dashboard` (read): running agents, task counts by lifecycle state, per-provider health and quota-used percent (`null` where unknown), recent escalations, and free/paid run counts from the store, supervision view and quota view. Nothing is guessed.
- **CLI**: `devweft setup detect [--json]` prints a readable discovery report through the loopback client; `devweft providers test <id> [--model m] [--key <id>]` runs the connection test through the same client. Neither opens the store (ADR-017 single writer).
- **Help fix**: `devweft <command> --help`, `devweft <command> -h` and `devweft help <command>` print only that command's usage (plus the exit-code table), not the global help, for every command including the new ones.

## Out of scope

The key vault itself (M9-01), the reviewed-overlay write route (M9-02), recipes and roles (later wave-9 tasks), the web UI and TUI screens that consume these routes, and any change to OmniRoute, DSH or global OpenCode configuration.

## Traceability

- PRD: DW-005 (discover existing installations; guided setup), DW-003 (terminal-first dashboard surface), DW-006 (quota visibility), DW-011 (gateway behind its contract), DW-022 (security: no credentials in output), DW-024 (CLI output conventions).
- ADR: ADR-041 decision 5 (discovery) and decision 8 (wave-9 contracts first); ADR-017 single writer; ADR-018 loopback admission; ADR-020 CLI surface; ADR-021 approved models and accounts; ADR-023 device profile; ADR-031 config keys; ADR-015 gateway adapters.
- GitHub: #85.
- EXECUTION.md: onboarding/guided-setup scenarios (discovery before first run; confirmation-driven setup).

## Owner approval required

None: no new dependency, no ADR change, no spend, no install, no GitHub settings. The worktree/branch were created by the lead architect per ADR-036/039.

## Open questions

None blocking. The vault seam for `keyId` does not exist yet (M9-01); the test route accepts an injected key resolver and falls back to the environment, so M9-01 can wire its vault without changing this contract.
