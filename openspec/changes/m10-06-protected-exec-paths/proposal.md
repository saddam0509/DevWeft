# Proposal: M10-06 protected executable paths inside writable agent folders (GitHub #92)

## Why

At L1 the OpenCode agent definition mounts its XDG data, state and cache
folders writable (`packages/devweft/src/execution/index.ts`,
`homeFolders`). The cache folder holds host-executed code:
`~/.cache/opencode/bin/rg` (ripgrep) and `~/.cache/opencode/bin/opencode-pty/`
(native PTY module), both run by the user's own unsandboxed OpenCode. A
sandboxed agent could replace them and get code executed on the host in the
user's next session — the same class of bug just fixed for
`~/.tokeneconomizer` (commit 572114f, now read-only; ADR-042). Code that runs
on the host outside the sandbox must never be writable from inside it.

## What Changes

- **Protected path declarations** (`packages/devweft/src/execution/**`): each
  agent definition may declare protected executable subpaths inside its
  writable home folders (`protectedHomeFolders`). OpenCode declares its cache
  `bin` (verified host-executed on the owner's machine) and cache
  `node_modules` (not present on the inspected install; protected
  defensively under the same folder — existing-only resolution makes an
  absent path a no-op). A resolver returns only existing paths strictly
  inside a writable declared folder, so a declaration can never protect (or
  expose) anything outside the writable set.
- **Linux bubblewrap** (`packages/devweft/src/sandbox/**`): the launch spec
  gains `protectedPaths`; the argv binds each existing protected path
  `--ro-bind` after every writable bind, at L1 and L2, after the `agent*`
  L1-only binds too, so no later rule can re-expose them. Absent paths change
  nothing.
- **macOS Seatbelt**: the generated profile grants protected paths the same
  read/exec/map allowances as read-only paths at L1 and emits a
  `(deny file-write* (subpath …))` rule after the write allowances, so a
  protected subfolder of a writable folder stays unwritable. At sealed L2
  protected paths are read-only like every listed path.
- **Windows**: native Windows offers L0 only, where every mount list is
  advisory by contract (no confinement is claimed, and no writable home
  folder is ever declared there because L1 is unavailable). The spec still
  carries `protectedPaths` and the handle detail names them as advisory at
  L0; under opt-in WSL2 the Linux bubblewrap rule applies unchanged. No
  writable parent is mounted without its protected children recorded.
- **Doctor** (`packages/devweft/src/cli/doctor.ts`): per-agent protected
  paths are listed (text line + JSON field) next to the L1 agent paths.
- **Guard test**: for every shipped agent definition, a scratch-home fixture
  mirroring a real install asserts every `bin`/`node_modules` folder inside a
  writable agent folder is unwritable in the computed launch spec and in the
  bubblewrap argv / Seatbelt profile.

## Out of scope

Protecting paths outside writable home folders (read-only config like
`~/.config/opencode/plugins/*.ts` is already read-only at L1), sealed-L2
home visibility (unchanged: no home), any change to OmniRoute, DSH or global
OpenCode configuration, and editing `openspec/specs/` directly (archived by
the lead architect).

## Traceability

- PRD: DW-022 (security: sandbox confinement, no credentials/code exposure).
- ADR: ADR-022 (sandbox levels), ADR-042 (host-executed plugin code stays
  read-only inside the sandbox), ADR-023 (platform tiers).
- GitHub: #92.
- EXECUTION.md: no scenario change (sandbox safety hardening under the
  existing L1/L2 scenarios).

## Owner approval required

None: ADR-022/ADR-042 already decide this rule; no new dependency, spend,
install or GitHub settings.

## Open questions

None blocking. Seatbelt last-match-wins ordering is proven by the real
guarded macOS test in CI (architect runs the draft-PR jobs); Windows native
has no confined level to fail closed into, recorded in `design.md`.
