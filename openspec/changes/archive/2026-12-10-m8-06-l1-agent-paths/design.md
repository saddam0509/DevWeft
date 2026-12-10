# Design: M8-06 L1 agent paths (GitHub #80)

Traceability: PRD DW-016, DW-022; ADR-022 (L1 as approved), ADR-023,
ADR-038. Ports: `ExecutionBackend` (definitions + launch spec),
`SandboxBackend` (`SandboxSpec`, L1 policies), `doctor`.

## Problem

At L1 the home directory is an empty tmpfs (Linux) / deny-default
without home grants (macOS Seatbelt). Three things a real agent needs
are therefore invisible:

1. The agent executable itself when it lives under home
   (`~/.opencode/bin/opencode` on the owner's machine) — bubblewrap
   cannot exec it, and the `agent-manager` CLI
   (`~/.local/bin/agent-manager`) has the same shape.
2. The MCP launch runtime: `mcpLaunchCommand()` is
   `[execPath, <repo>/packages/devweft/src/mcp/main.ts]` (source) or
   `[execPath, 'mcp-stdio']` (SEA). When node is under `~/.nvm` and the
   DevWeft program tree sits under home, the agent cannot spawn it, so
   `task_complete` is unreachable.
3. The agent's own sign-in/config folders, which ADR-022 requires
   writable at L1 (`the task clone and the selected account's sign-in
   folder writable`). They are never mounted today.

## Decisions

### D1. Definitions declare signed-in folders; the execution adapter resolves them

`AgentCliDefinition` gains optional home-relative folder declarations:
read-only folders and writable folders, each expressed as a path
relative to the home the sandbox will hide (for OpenCode:
`.config/opencode` read-only; `.local/share/opencode`,
`.local/state/opencode`, `.cache/opencode` writable).

At start, the process adapter resolves each declaration against the
parent environment: an absolute `XDG_CONFIG_HOME` (etc.) replaces the
default base when set; a relative XDG value is ignored (XDG spec: a
relative value is invalid, so the default applies). Only folders that
exist on disk are added to the launch spec; nothing is created in the
real home. The `agent-manager` definition declares its config folder
the same way (read-only), so `doctor` can name it even though that
adapter never runs inside the sandbox (runner-native).

The sandbox spec gains `agentReadOnlyPaths` / `agentWritablePaths`
(absolute, de-duplicated, existing-only). The sandbox applies them
**only at L1**; at L0 mounts are advisory (no confinement changes) and
at L2 they are never added (see D3).

### D2. The launch spec binds the agent's binaries read-only, under home only

Resolved once per start by the execution adapter (which owns the
definition):

- the realpath of the resolved agent executable's directory
  (`def.command` resolved on `PATH` — or as given when absolute — to an
  absolute realpath; that path is what gets launched, instead of the
  bare command name, so L0/L1/L2 agree);
- the MCP launch runtime: the realpath of `process.execPath`'s
  directory (node under `~/.nvm/versions/node/vX/bin`);
- the DevWeft program: source mode, the `packages/devweft/src` tree
  root (derived from `mcp/main.ts`); SEA mode, the executable file.

Only paths under the configured home that the home mask would hide are
bound; system paths (`/usr/bin`, …) are already visible through the
read-only root and are not re-bound. A path that is the home directory
itself or an ancestor of it is never bound (the L2
`excludeHomeCoveringMounts` rule is reused as a guard so a misdeclared
folder cannot re-expose home); an agent executable directly in home
gets its single file bound, not the whole home.

### D3. L1 applies the binds after the home mask; L2 and L0 are unchanged

Linux L1: the agent binds are emitted **after** `--tmpfs <home>` so
they sit on top of the empty tmpfs and are visible (verified with a
real bwrap probe during design). macOS L1: the Seatbelt profile allows
read (and write for the writable set) on exactly those subpaths — the
existing read-only/writable grant machinery, fed by the new spec
fields. L2 never receives the agent fields (the execution adapter only
adds them to an L1 spec) and `excludeHomeCoveringMounts` continues to
exclude home-covering mounts at L2; L0 is unchanged.

### D4. `doctor` reports the agent paths L1 will expose, by name

The Sandbox levels section of `doctor` (text and `--json`) gains an
`agent paths (L1)` block listing, per shipped definition, the
home-relative folder names and the read-only binary paths L1 will
expose (resolved for this host: agent executable directory, MCP
runtime directory, program tree). Names only — no file contents, no
credentials read.

## Security invariants (tested)

- Nothing else under home becomes visible: a sibling secret
  (`~/.ssh/id_test` in a scratch HOME) stays unreadable at L1; the
  real repo outside the DevWeft program tree is not mounted writable.
- `~/.ssh`, the whole home, other projects and the DevWeft data root
  are never mounted writable (or at all, beyond the declared set).
- The writable set is exactly the definition's declared writable
  folders that exist; config stays read-only (`cannot write config`).
- No new dependency; argv arrays only (no shell strings).

## Platform notes

- Linux: real-bwrap tests with a scratch HOME (env override; the real
  home is never touched) and a fake agent binary under that HOME.
- macOS: Seatbelt profile unit tests assert the allow rules; real-OS
  parts skip with reasons on other platforms.
- Windows: L0 only (unchanged); the agent-path derivation is pure and
  unit-tested with injected paths.

## Open questions: none

ADR-022 already requires the sign-in folder writable at L1; this
change implements that requirement for paths under home. No ADR
conflict, no new level, no weakening.

## Architect review (2026-12-10)

Found by the final end-to-end run: at L1 the home tmpfs hid the agent CLI (`~/.opencode/bin/opencode`), the Node runtime under `~/.nvm` that the DevWeft MCP server needs, and the agent's own sign-in folder ADR-022 requires (reproduced with bwrap: `execvp … No such file or directory`). Reviewed the diff: L1 binds read-only only the resolved agent executable's directory, the MCP runtime's `bin` directory and the DevWeft `src` tree (or the SEA executable), each only when under home, plus read-only `.config/opencode`; writable `.local/share|state/opencode` and `.cache/opencode`, existing folders only, never created. L2 and L0 unchanged. Verified on the owner machine: the real `opencode` v2.4.4 starts inside DevWeft's L1 sandbox; `~/.ssh` is not visible; the OpenCode config is read-only; the only other trace in home is the empty mount-point chain to the program bind. Real `serve` end to end at L1: an MCP-driving agent started the DevWeft MCP server, called `task_complete`, one launch, `awaiting-review`; state survived a restart; `task review` → reviewed; `approve-merge` refused (exit 3); `main` unchanged. Architect corrections: removed an unused import (lint); the doctor agent-path tests now use a scratch home with XDG_* cleared (they had depended on the host having OpenCode installed, and GitHub's Ubuntu runners set XDG_CONFIG_HOME) and skip on Windows. Reran: lint clean; `tsc` 0; `npm run check` (CI=true) 1610 pass / 0 fail / 22 skipped; release check ok; CI green on PR #81, including macos-latest and windows-latest.
