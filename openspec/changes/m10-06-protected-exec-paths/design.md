# Design: M10-06 protected executable paths (GitHub #92)

Traceability: PRD DW-022; ADR-022, ADR-023, ADR-042. Ports:
`ExecutionBackend` (definitions + launch spec), `SandboxBackend`
(`SandboxSpec`, L1/L2 policies), `doctor`.

## Problem

M8-06 mounted OpenCode's XDG data/state/cache folders writable at L1 (ADR-022:
the selected account's sign-in folder writable). The cache folder contains
host-executed code — `bin/rg` and the `opencode-pty` native module — which
the user's own unsandboxed OpenCode launches on the next session. A
sandboxed worker replacing them gets host code execution: the sandbox's
write grant escapes into the unsandboxed parent process tree. M10-01 fixed
the same shape for `~/.tokeneconomizer` (572114f) by mounting the whole
folder read-only; here the folder must stay writable (logs, output) while
its executable subpath stays read-only.

## Real-install inspection (owner's machine, 2026-12-11)

Checked, recursively, under `~/.cache/opencode`, `~/.local/share/opencode`,
`~/.local/state/opencode` and `~/.config/opencode`:

- `~/.cache/opencode/bin/rg` — executable ripgrep binary.
- `~/.cache/opencode/bin/opencode-pty/<ver>-<hash>/opencode-pty` — native
  PTY binaries (two versions present).
- Everything else in the writable folders is data only: SQLite DB + WAL/SHM,
  `log/*.log`, `tool-output/`, `shell/*.out`, `snapshot/**` (git object
  stores with only inert `*.sample` hooks), `repos/`, state JSON/JSONL and
  PTY lock/service files. No other executed binary, native module or
  `node_modules` tree exists on this install.
- `~/.config/opencode` (already read-only at L1) holds `opencode.json`,
  `plugins/*.ts` (loaded as code by the host OpenCode) and skills — already
  unwritable inside the sandbox, so no protected declaration is needed there.

Conclusion: the one executable subfolder is the cache `bin`. `node_modules`
does not exist on this install; it is declared protected anyway (see F1 below:
the host creates and shields it before launch, so a future executable tree
there is protected from its first appearance, matching the guard test's
folder classes).

### Correction F1/F2 (independent security review, 2026-12-13; Linux-verified)

Two HIGH bypasses were reproduced live with bwrap on this host:

- **F1 (absent path unprotected):** a protected path that did not exist at
  launch was skipped (resolver `existsSync`, sandbox argv `existsSync`), so
  the sandboxed agent could create e.g. `~/.cache/opencode/bin/rg` and the
  unsandboxed host would run it next session. Fix: before L1/L2 launch the
  host creates each declared protected directory (`mkdirSync` `0700`, then
  `lstat`-validated) via `ensureAgentProtectedPaths` and shields it; if
  creation/validation fails the launch refuses. A protected path still
  missing at the sandbox runner likewise refuses fail-closed.
- **F2 (symlinked protected path):** `existsSync`/`realpath` follow the
  link, so bwrap ro-bound the target while the link itself sat in the
  writable parent — the agent could unlink it, `mkdir` `bin`, and plant
  `rg`. Fix: `lstatSync` everywhere — a protected path is accepted only as
  a real directory (never a symlink) owned by the current uid, in the
  execution resolver/ensurer, the argv builder, and both runners (Linux
  bwrap and macOS Seatbelt, before any `realpath` keys the deny rule);
  otherwise the launch refuses fail-closed. Claims are Linux-verified
  only; macOS and Windows are unverified on-platform.

## Decisions

### D1. Definitions declare protected subfolders; the adapter resolves them

`AgentCliDefinition` gains optional `protectedHomeFolders: AgentHomeFolder[]`
— home-relative (base + `rel`) executable subpaths inside writable declared
folders. OpenCode declares `{ base: 'cache', rel: 'opencode/bin' }` and
`{ base: 'cache', rel: 'opencode/node_modules' }`; agent-manager declares
none (its only folder is read-only config).

`resolveAgentProtectedPaths(def, { home, env })` resolves each declaration
with the same XDG rules as `resolveAgentHomeFolders` and returns only paths
that (a) exist as real, non-symlink directories owned by the current uid
(F2) and (b) sit strictly inside one of the definition's writable home
folders (segment-aware prefix check on the joined path). A declaration
pointing outside the writable set, at home itself, or at a missing path
resolves to nothing. Resolution never creates anything — creating absent
dirs before launch is `ensureAgentProtectedPaths` (F1, above).

The launch spec gains `protectedPaths` alongside the existing mount lists
(never the L1-only `agent*` fields), so the rule also binds at sealed L2 via
the ordinary read-only mounts there. `start()` populates it at L1 and L2
from the definition, de-duplicated; L0 receives the same recorded list
(advisory, see D4).

### D2. Linux bubblewrap: `--ro-bind` after every writable bind, L1 and L2

`bwrapArgv` emits, after the writable binds (ordinary and `agent*` L1-only,
and the sealed-L2 path where every listed mount is already read-only — the
explicit bind keeps one rule for both levels):

```
--ro-bind <protected> <protected>
```

Only for paths that exist and are not symlinks (`existsSync` + `lstatSync`
in the sandbox module; the runner additionally refuses missing/symlinked
protected paths fail-closed — F1/F2). Ordering is the mechanism: the shield
bind is the last bind touching the path, so no later rule re-exposes it.
Non-home-covering filtering still applies (`excludeHomeCoveringMounts`): a
home-covering "protected" path would re-expose home read-only, so it is
dropped like any other covering mount. Current ordering is otherwise kept.

### D3. macOS Seatbelt: read/exec grants plus a trailing deny-write

Seatbelt policies are last-match-wins. The profile grants protected paths
read, exec and map-executable exactly like read-only paths (so `rg` and the
PTY module stay usable inside the sandbox), and after the write allowances
emits `(deny file-write* (subpath "<path>"))` for each. At sealed L2 the
existing read-only treatment already covers them; the deny lines are emitted
there too (harmless, one shape). Resolution mirrors the other mount lists:
the darwin runner resolves protected paths against the launch cwd and through
`realpathSync` before the profile is built — but only after the F2 fail-closed
`lstat` validation of the spelled path, so the deny rule cannot be keyed on a
swapped link's target (macOS unverified on-platform; Linux-verified only).

### D4. Windows: no confined level exists to fail closed into

Native Windows offers L0 only (ADR-022/023): every mount list is advisory
and **no** home folder is ever declared writable there, because L1 is
unavailable natively — `start()` refuses the per-attempt workers on win32
(M1-12) and the win32 runner starts nothing at L1/L2. There is therefore no
writable parent to fail closed on: the spec still carries `protectedPaths`
(doctor and the handle detail name them, labelled advisory at L0), and
opt-in WSL2 runs the Linux bubblewrap path unchanged. Recorded here per the
task's fail-closed instruction: the only writable-parent path is the one
this change protects on every platform that can confine.

### D5. Doctor names the protected paths

`agentPathsL1Info` extends each entry with `protected` (resolved, existing
paths) and the text report prints `protected:` lines under the agent; JSON
carries `protected` per definition. Names only — doctor never reads contents.

### D6. General guard test

In `l1-paths.test.ts`, a scratch home mirrors the inspected real install
(cache `bin/rg` + `opencode-pty`, data/state folders with logs). For every
shipped definition (`opencodeDefinition()`, `agentManagerDefinition()`):
walk the writable home folders for `bin`/`node_modules` directories and
assert each is (a) equal to a resolved protected path, (b) present in the
captured launch spec's `protectedPaths`, and (c) unwritable in the derived
artifacts — bubblewrap argv has its `--ro-bind` after the writable parent's
`--bind`, and the Seatbelt profile has its deny-write after the parent's
write allowance. A missed declaration fails this test, not a code review.

## Tests (failing-first)

- Execution (`l1-paths.test.ts`): definition declares cache `bin` +
  `node_modules`; resolver returns existing-inside-writable only (absent,
  outside-writable and home-covering declarations resolve to nothing);
  launch spec carries `protectedPaths` at L1/L2, unchanged when absent.
- Sandbox (`sandbox.test.ts`, `seatbelt.test.ts`): argv order (protected
  `--ro-bind` after writable parent bind, after `agent*` binds, at L1 and
  L2; absent path emits no bind in the pure builder); Seatbelt text
  (deny-write after allows, read/exec granted, absent path emits nothing);
  Windows L0 detail names protected paths as advisory. F1/F2 regressions:
  absent dir created by the host then EROFS inside (real bwrap); symlinked
  protected path refuses launch fail-closed (real bwrap + sandbox runner);
  missing protected path refuses fail-closed in the runner.
- Real Linux check: L1 bubblewrap with a scratch home holding
  `.cache/opencode/bin/rg` — `touch` and overwrite inside `bin` fail
  (EROFS/EACCES), writing `.cache/opencode/log/x` and reading `rg` succeed.
- Guard test (D6) and doctor text/JSON lines.

## Platform notes

Linux: bubblewrap bind ordering (D2), real-bwrap proven. macOS: Seatbelt
rule ordering (D3); the F1/F2 `lstat` fail-closed validation is applied
identically but is unverified on-platform (Linux-verified only). Windows:
L0 advisory only (D4); no new win32 confinement is claimed.

## Open questions

None blocking. Seatbelt's last-match-wins handling of the trailing deny is
asserted as text here and proven by the guarded real macOS test in CI.
