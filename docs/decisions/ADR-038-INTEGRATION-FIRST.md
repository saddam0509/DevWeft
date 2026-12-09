# ADR-038 — Integration-first architecture: DevWeft as the governance layer over Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify

Date: 2026-12-09 | Status: **Accepted** (owner instruction, 2026-12-09: "DevWeft must adopt an integration-first architecture … integrate existing solutions through stable interfaces and develop only genuinely missing capabilities"; "Choose one authoritative task controller") | Decision owner: lead architect under the owner's authorisation.

Amends ADR-013, ADR-014, ADR-015, ADR-020, ADR-022, ADR-025, ADR-029 and ADR-034. Defers ADR-030. Those ADRs stay as history; where they conflict with this one, this one wins.

## Context

- Point 3 was developed with Agent Manager, OpenCode, OmniRoute, OpenSpec and Graphify. They already provide much of what ADR-013 to ADR-030 planned to build: session control for 14 agent CLIs, worktrees, revive, a shared task list, hooks, routing, specs and a code graph.
- The evidence is in the [integration matrix](../architecture/INTEGRATION-MATRIX.md). Agent Manager 0.50.0 (Apache-2.0) was verified on this machine. `@ordewell/core` was never installed (parked item 8).
- What no component provides:
  - spend-safe eligibility enforced before dispatch;
  - review and approval gates;
  - fenced task and leadership leases;
  - skill intake;
  - evidence;
  - unified onboarding.
  These are the product's own gaps.

## Alternatives

- **A. Keep ADR-014/030:** DevWeft owns the controller and runs agents through Ordewell. This rebuilds session management that Agent Manager already provides and adds an uninstalled dependency.
- **B. Agent Manager as the task controller:** DevWeft as a plugin around its task list. Agent Manager tasks have three states (pending, claimed, done), no fencing and no review gate, and finishing a task unlocks its dependents at once. That falls short of DW-009, DW-010 and DW-022.
- **C. Chosen:** DevWeft is the governance and control layer with one authoritative task store. Agent Manager is the execution substrate behind a port. OpenCode and the other CLIs are workers. OmniRoute is an optional gateway, OpenSpec the spec system, and Graphify the knowledge adapter.

## Decision

1. **One authoritative task controller: DevWeft's store** (ADR-017).
   - It owns task states, leases with fencing tokens, review and approval gates, leadership, and events.
   - The product does not use Agent Manager's task list, so there is no second task database.
   - Workers claim, checkpoint and complete through DevWeft's MCP task tools.
2. **Execution through an `ExecutionBackend` port with two adapters.**
   - **`process` (default, M1).**
     - DevWeft starts the agent CLI's headless mode (first: `opencode run`) through `SandboxBackend`.
     - The worker therefore gets L0/L1 and the cleared environment (specs `worker-sandbox`, `worker-execution`).
     - This reuses OpenCode and the other CLIs directly.
   - **`agent-manager` (opt-in, M2).**
     - Runs visible, revivable sessions through the `agent-manager` CLI with `--json`: `spawn` (tool, model, directory, prompt, environment profile), `send`, `read`, `wait`, `kill`, `revive`, `sessions`.
     - Agent Manager builds every CLI's launch command into its binary (upstream `docs/configuration.md`), and its sessions run under its tmux server. So DevWeft can neither wrap them in its sandbox nor clear their environment.
     - These tasks are labelled `runner-native` isolation, never L0 or L1. A task whose policy requires L1 refuses this adapter.
   - **Checkouts.** In both adapters DevWeft creates the per-task checkout itself (`git clone --shared`, `task/<id>-<slug>`) and passes it as the working directory. It does not use Agent Manager's `--worktree`, whose `am/` branches fall outside ADR-028.
   - **Hooks.** Agent Manager's lifecycle hooks (`session_state`) may feed worker-loss signals into the event log. That needs the owner's opt-in, because it changes `hooks.toml`.
3. **Ordewell is deferred.**
   - No `@ordewell/core` in M1–M6. It may return as a second `ExecutionBackend` for headless structured runs.
   - ADR-030's pinning rules apply if it does.
4. **Isolation (amends ADR-022).**
   - L0–L2 keep their meaning, and every process DevWeft starts itself goes through `SandboxBackend`.
   - The single exception is the `agent-manager` adapter: Agent Manager starts the process, and it is labelled `runner-native`.
5. **Gateway (amends ADR-015).** OmniRoute (MIT) is the first gateway adapter; Magpie stays an alternative. A gateway route is never assumed free: eligibility needs per-provider price data, and unknown cost fails closed (ADR-021).
6. **Knowledge (amends ADR-025).** Graphify is the default knowledge adapter where it is installed. The built-in FTS5 index moves to M3 as the zero-dependency fallback.
7. **Terminal UI (amends ADR-020).**
   - Agent Manager's TUI is the session and diff view.
   - DevWeft's CLI (`devweft status`, `tasks`, `approve`, `doctor`, `logs -f`) is the governance surface.
   - The Ink full-screen TUI is deferred.
   - The web UI stays planned for M5 (ADR-019).
8. **Source layout (ADR-029 stands).**
   - `packages/devweft` holds core and CLI. `packages/web` is added in M5, and `packages/plugin-api` in M7.
   - The earlier M1-01 wording (`core`, `cli`, `plugin-api`) is corrected.
9. **Specs.** OpenSpec is the product's spec system as well as the development tool. A task contract names its OpenSpec change, and onboarding imports OpenSpec specs.

## Consequences

- Living specs `worker-execution`, `worker-sandbox`, `task-lifecycle` and `provider-accounts` are amended by OpenSpec change `integration-first-alignment`, which replaces `WorkerAdapter` over Ordewell with `ExecutionBackend` (`process`, `agent-manager`). Other specs are unchanged; their milestone placement changes in the roadmap.
- Agent Manager is an optional runtime integration (Apache-2.0): it is used when installed and the user opts in, and is never installed without consent. Its CLI surface is an external contract and needs a version check at start, like ADR-018's.
- Risks:
  - a single upstream maintainer;
  - an unverified Windows psmux path;
  - screen-based observation only.
  Mitigations: the port boundary, a version pin with a compatibility test, and evidence through MCP calls and git.

## Reversal

If Agent Manager's CLI contract breaks or the project is abandoned, drop the `agent-manager` adapter; the `process` adapter keeps working. Ordewell (ADR-030) stays available as a further adapter. The task store and gates are unaffected.
