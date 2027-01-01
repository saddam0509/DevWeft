# Design: OpenCode 2.7 support

## Evidence (OpenCode 2.7.0, 2027-01-02, free route, stdio test MCP server)
| Channel | Layout | MCP tool visible |
|---|---|---|
| `OPENCODE_CONFIG_CONTENT` | `mcp.<name>` (`enabled`) | no |
| `OPENCODE_CONFIG_CONTENT` | `mcp.servers.<name>` | no |
| `OPENCODE_CONFIG` file | `mcp.<name>` | no |
| `OPENCODE_CONFIG` file | `mcp.servers.<name>` | yes (20 s and 5 s tool calls returned) |
| project `opencode.json` | `mcp.servers.<name>` | yes |

Docs (opencode.ai/docs/mcp-servers): `mcp.servers`, `disabled` not `enabled`; timeouts `startup` 30 s, `catalog` 30 s, `execution` 12 h. Providers (opencode.ai/docs/providers): `providers.<id>` with `package` (`@opencode/ai/providers/openai-compatible`), `settings.baseURL`, `settings.apiKey`, `{env:NAME}` substitution.

Not yet proven: that `providers` in an `OPENCODE_CONFIG` file are registered (probes against an unreachable URL were inconclusive). Task 2.1 verifies a router (`devweft/*`) worker live; until then provider injection for 2.7 is best effort and no worse than today.

## Decisions
- Choose the layout from the version `start()` already probes; no second probe.
- File: a fresh private directory from `mkdtemp` under the OS temp folder, file mode 600, added to the L1 read-only launch files, deleted when the attempt's process exits. The work tree and any tracked `opencode.json` are never written (ORC-14 holds).
- No secret values in the file. The DevWeft MCP `environment` uses `{env:DEVWEFT_*}` (already in the worker env). Provider `apiKey` literals become `{env:DEVWEFT_OC_KEY_<n>}` with the value added to the worker env.
