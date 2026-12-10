# Proposal: M8-06 L1 agent paths (real agent starts inside the default L1 sandbox)

## Why

A real agent cannot start inside the default L1 sandbox. At L1 the home
directory is an empty tmpfs and only the checkout (writable), the object
store and the attempt socket (read-only) are mounted. On the owner's
machine `opencode` is `/home/<user>/.opencode/bin/opencode` and node is
under `~/.nvm`, so (a) bubblewrap fails `execvp .../opencode: No such
file or directory`; (b) the MCP launch command from
`mcpLaunchCommand()` cannot be spawned by the agent, so `task_complete`
is unreachable; (c) the agent's own sign-in folder, which [ADR-022]
requires writable at L1, is never mounted. GitHub #80.

## What Changes

- **Agent definitions declare home folders** (execution): the `opencode`
  definition declares read-only `.config/opencode` and writable
  `.local/share/opencode`, `.local/state/opencode`, `.cache/opencode`
  (honouring absolute `XDG_CONFIG_HOME`/`XDG_DATA_HOME`/
  `XDG_STATE_HOME`/`XDG_CACHE_HOME` when set); the `agent-manager`
  definition declares its config folder the same way. Only folders that
  exist are mounted; none are created in the real home.
- **Launch spec binds the agent's own paths read-only** (execution):
  the realpath of the resolved agent executable's directory, the MCP
  launch runtime's directory (`process.execPath`'s directory), and the
  DevWeft program tree (source mode) or the SEA executable file — only
  paths under home that the home mask would otherwise hide.
- **L1 exposes exactly those paths** (sandbox): Linux binds come after
  the `--tmpfs <home>` mask so they are visible; macOS Seatbelt allows
  read (and write for the writable set) on exactly those subpaths. L2
  is unchanged (no home at all; `excludeHomeCoveringMounts` stays;
  agent folders are never added at L2) and L0 is unchanged.
- **`doctor` reports the agent paths L1 will expose**, by name, in the
  Sandbox levels section.

## Out of Scope

- A new isolation level, or any weakening of L1/L2 (ADR-022 as approved).
- Mounting the whole home, `~/.ssh`, other projects, or the DevWeft
  data root writable (or at all, beyond the declared set).
- Any change to L0 confinement, L2 sealed behaviour, or Windows.

## Capabilities

### Modified Capabilities

- `worker-sandbox`: L1 exposes exactly the agent's declared folders,
  the agent executable and the MCP launcher read-only (scenario
  `Agent installed under home starts at L1`); `doctor` reports the
  agent paths L1 will expose.
- `worker-execution`: agent definitions declare their home-relative
  sign-in/config folders, and the launch spec binds the resolved agent
  executable, MCP launch runtime and DevWeft program read-only.

## Traceability

- PRD: DW-016, DW-022.
- ADR: ADR-022 (L1 as approved), ADR-023, ADR-038.
- GitHub issue: #80.
- EXECUTION.md scenarios: worker start inside the L1 sandbox (whole
  worker process confined; account sign-in folder writable).

## Impact

- Affected code: `execution/**` (definitions, launch-path derivation),
  `sandbox/**` (L1 bind order, Seatbelt subpath grants), `cli/doctor.ts`
  (agent-paths lines), `cli/serve.ts` (launch wiring only).
- No new dependency; no shell strings (argv arrays only).
- Owner approval: none required — ADR-022 as approved already requires
  the account sign-in folder writable at L1; this change implements it.
