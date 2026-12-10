# Proposal

## Why

ADR-038 makes `agent-manager` (opt-in) the second `ExecutionBackend` adapter: visible, revivable sessions through the installed CLI, labelled `runner-native`. The living `worker-execution` spec already requires that adapter (spawn via CLI with `--json`, L1 refusal, exit-reason mapping), but only the `process` adapter exists. Wave 5 needs the adapter so tasks can run as visible sessions beside the user's other agents.

## What Changes

- New `agent-manager` `ExecutionBackend` (`packages/devweft/src/execution/agentmanager/`): starts each leased attempt via `agent-manager spawn --tool opencode --model <candidate> --directory <checkout> --name devweft-<task>-<attempt> --prompt <prompt> --json`, polls session state to an `ExecutionExit` reason, and stops via `kill` then `archive` on only the session it created.
- The adapter refuses L1/L2 starts (isolation is `runner-native`, never L0/L1), applies the same eligibility, version-range and fenced-lease gates as the `process` adapter, writes the same per-checkout `opencode.json` MCP registration, and records that the worker environment was not cleared.
- Backend selection through a new config key `executionBackend` (`process` default, `agent-manager` opt-in); `devweft serve` constructs the selected backend. An absent or out-of-range `agent-manager` CLI is a clear unavailable/refused reason, never a crash.
- Tests inject a fake CLI runner and never call the real CLI; a real-CLI contract test runs only behind `DEVWEFT_AM_CONTRACT=1` and removes only the session it created.

## Capabilities

### New Capabilities

None. The behaviour belongs to the existing `worker-execution` capability.

### Modified Capabilities

- `worker-execution`: ADDED requirements naming the `agent-manager` adapter's start/stop behaviour. No existing requirement text changes; the living spec already describes this adapter, so the delta adds the precise, testable contract.

## Impact

- Code: new `packages/devweft/src/execution/agentmanager/` module; a config key in `config/schema.ts`; backend selection in `cli/serve.ts`; export-only touch in `execution/index.ts`.
- Dependencies: none added. Node built-ins only; `agent-manager` is an external CLI (0.50.0, Apache-2.0) called only from the new adapter module, version-probed at start.
- Out of scope: interpreting `send`/`read` screens beyond state polling, Agent Manager hooks (`session_state`), group filing, revive-on-exit, and any change to the `process` adapter.
- Owner approval: granted under the 2026-12-10 core rule (OA-3); no new package dependency, spend, ADR change or install.

## Traceability

- PRD: DW-009 (worker start/stop behind the port), DW-010 (exit-reason lifecycle mapping), DW-023 (environment and redaction honesty). DW-005 (CLI definitions) for the version-gated definition shape.
- ADRs: ADR-038 (execution substrate, `runner-native` label, CLI-only calls), ADR-014 (leased-only start, exit reasons), ADR-022 (isolation labels, environment), ADR-017 (single writer — the adapter never opens the store itself beyond an injected read/event seam), ADR-023 (OS differences recorded in design).
- GitHub: #38.
- EXECUTION.md scenarios: worker supervision and visible-session scenarios named by the living `worker-execution` spec (adapter-owned leased start; `runner-native` label and L1 refusal; exit reasons map to lifecycle events; stop kills the tree and keeps the checkout).
