## Context

ADR-038 §2 and §4. The verified evidence is in the integration matrix:
- Agent Manager has no custom-command launch; `[tools.<name>]` blocks have no effect (upstream `docs/configuration.md`).
- Node 24 runs `.ts` natively.
- `opencode` 2.4.4 is installed.

## Decisions

- **Two adapters behind one port**, not two code paths in the controller. The controller sees `start`, `stop` and the `output`/`exit` events only.
- **`process` stays the default.** It is the only adapter that meets the L1 and cleared-environment requirements, and the walking-skeleton scenarios depend on it.
- **`agent-manager` is honest about isolation.** It records `runner-native` and is refused by L1-required policy. It is never presented as reduced-isolation L0, because DevWeft does not control even L0 there.

## Open questions

1. Which `opencode run` flags give non-interactive output and a clean exit code? Settled in M1-10 by a test against the installed CLI.
2. How is the DevWeft MCP server configured into a headless OpenCode run: a per-checkout `opencode.json`, or a flag? Settled in M1-10. The global OpenCode config is never modified.
3. The tested version range of `agent-manager` for the M2 adapter.
