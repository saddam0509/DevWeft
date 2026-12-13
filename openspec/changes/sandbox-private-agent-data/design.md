# Design: R-M02 private per-attempt agent data dir (GitHub #113)

## Context

The L1 launch spec binds the OpenCode definition's declared home folders:
config read-only; data/state/cache writable (`opencodeDefinition()` in
`packages/devweft/src/execution/index.ts`, resolved by
`resolveAgentHomeFolders`, bound at L1 through `agentWritablePaths`).
Inside the host data folder lives OpenCode's `snapshot/` tree:
`snapshot/<project-id>/<worktree-hash>/{config,HEAD,objects,…}` — real git
directories the host's unsandboxed OpenCode later runs git against. A
sandboxed agent with the host data folder writable can set
`core.fsmonitor`, `core.hooksPath`, diff/textconv drivers or
`include.path` in a snapshot `config` and get code executed by the host in
its next session.

M10-06 already keeps host-executed subpaths (`cache/opencode/bin`,
`cache/opencode/node_modules`) read-only inside the writable cache folder
via `protectedHomeFolders` → `ensureAgentProtectedPaths` → `protectedPaths`
shielded last in `bubblewrapArgv()` / after the Seatbelt write allowances.
That mechanism is per-subpath and cannot solve the data folder: the agent
legitimately writes its db, logs and its own snapshots there, and the
snapshot location is derived by OpenCode itself, not chosen by DevWeft.

## Evidence: which variable the installed OpenCode honours

Verified on this machine against the installed binary
(`/home/sadi/.opencode/bin/opencode` v2.4.4) — not guessed:

- `opencode debug paths` prints `data`, `cache`, `config`, `state`, `bin`,
  `log`, `repos`, `db`. Under a scratch home with only
  `XDG_DATA_HOME=<priv>` set, `data`, `log`, `repos` and `db` all resolve
  under `<priv>/opencode`; with `XDG_DATA_HOME` unset they resolve under
  `~/.local/share/opencode`. `OPENCODE_DB` moves only the db.
  `OPENCODE_TEST_HOME` merely re-bases home.
- Binary strings show the snapshot store is derived from the same data
  root: `join(G,"snapshot",…)` where `G` is the `Global.data` getter, and
  the legacy-credential import reads `join(o.data,"auth.json")`. The
  gitlab provider's auth path helper is
  `$XDG_DATA_HOME/opencode/auth.json` (fallback
  `~/.local/share/opencode/auth.json`).
- The host data dir contains `snapshot/` (per-worktree git dirs with
  `config`/`HEAD`, confirmed by directory listing); no `auth.json` exists
  there today — auth readability must be designed for, not assumed.

**Decision: `XDG_DATA_HOME` is the honoured lever.** Setting it in the
worker environment to a private base (<private>/opencode) moves data, db,
log, repos and the snapshot tree into the private dir. `OPENCODE_DB`
(alone) leaves log/repos/snapshot under the host data dir and is rejected.

## Rejected alternative: disabling snapshots

No snapshot-disable switch exists in the binary strings (no
`OPENCODE_*snapshot*` variable, no `snapshot.enabled` config key found).
The private-dir redirect subsumes it and keeps the agent's own snapshot
functionality inside the sandbox. Not pursued further.

## Auth readability

`auth.json` lives at `<data>/opencode/auth.json` — exactly the folder we
redirect. Two mechanisms keep it readable without making it writable:

1. **Seed a host-side copy into the private `opencode/` folder** at
   creation (contents opaque: the file is copied byte-wise, never parsed,
   logged or registered as a secret). Simple, works on every platform,
   zero sandbox-policy surface. Downside: a second copy of the credential
   exists for the attempt's lifetime (0700 dir, removed on exit).
2. **Read-only file bind** (`--ro-bind` / `readOnlyPaths` + Seatbelt
   deny-write): the private folder gets an empty placeholder `auth.json`
   which the sandbox binds over read-only from the host file. POC-verified
   under real bwrap: parent `--bind` then child `--ro-bind` on the same
   target path → readable, writes EROFS, sibling files in the private dir
   stay writable. No credential copy. Costs a sandbox-spec field for a
   file bind.

**Chosen: seed copy + read-only file bind over the private copy** —
seed the copy (works even at L0-style advisory mounts and on platforms
where a file bind is awkward) *and* bind the host file read-only over it
when it exists (the copy is then shadowed; a token refresh inside the
sandbox writes to the read-only bind and fails rather than persisting a
rotated credential into a copy the host would never read — which is the
correct fail direction: the agent cannot mint host-valid credentials).
Where no host `auth.json` exists, only the seeded copy (absent) is used
and nothing is bound.

The seed copy is written with mode 0600 best-effort. Credential contents
are never read by DevWeft code (byte copy via `copyFileSync` semantics),
never logged, never registered with the redactor.

The bind needs a cross-path mechanism: today every `SandboxSpec` mount is
same-path (src == dst), so `readOnlyPaths` cannot bind the host auth file
onto the private path. A new spec field `readOnlyFileBinds`
(`{ source, target }` pairs) gives the sandbox one cross-path read-only
file bind, shielded last exactly like `protectedPaths`:

- **bwrap**: `--ro-bind <host auth> <private opencode/auth.json>` after
  the writable private bind and after the protected shields (last bind
  before `--clearenv`). `excludeHomeCoveringMounts` must not drop it —
  the source lives under home and the covering filter exists to stop
  re-exposing home; a single file bind does not. The target is the
  private absolute path (never under home-covering spelling).
- **Seatbelt**: `(allow file-read* (literal "<target>"))` plus `(deny
  file-write* (literal "<target>"))` after every write allowance
  (last-match-wins, the M10-06 shape). The source path gets no grant
  (reading it directly needs home read anyway, which L1 deny-default
  refuses). At sealed L2 the target literal rules are emitted too —
  inert, since nothing is writable there.
- **L0 / Windows**: advisory only; the label notes them like
  `protectedPaths`.

Validation is fail-closed like `protectedPathRefusal`: each pair must
have an existing regular-file source (never a symlink — lstat reject),
an existing regular-file target, and distinct source/target. Any
violation refuses the launch (`sandbox-unavailable`) rather than launch
with writable auth.

## Placement and lifecycle

- Default parent: `os.tmpdir()` (honouring `$TMPDIR`), matching the
  sandbox's private `/tmp` convention. The private dir is
  `<parent>/dw-agent-data-<random>/` with `<parent>/dw-agent-data-<random>/opencode`
  as the `XDG_DATA_HOME` base's child (OpenCode appends `opencode` itself).
  Tests inject a parent (fake `tmpdir` / scratch `DEVWEFT_HOME`-style root)
  so nothing touches the real home.
- Creation: `mkdirSync(..., { mode: 0o700 })` + best-effort `chmodSync`
  (umask cannot weaken it) + `lstatSync` re-validation (real dir, not a
  symlink, current uid) — the same fail-closed shape as
  `ensureAgentProtectedPaths`. Any failure refuses the start.
- Lifecycle: removed with `rmSync(recursive, force)` in the exit promise
  (same cleanup point as the attempt socket file in `mcp/index.ts`).
  Removal is best-effort: on failure the dir is retained (0700, private)
  rather than leaked-writable; the failure is swallowed, never thrown into
  the exit path. The host data dir is never a cleanup target.
- Bind lists: the host data folder is filtered **out** of
  `agentWritablePaths` by identity (resolved path equality) at L1 for
  definitions declaring a writable `data` folder; the private folder is
  added to ordinary `writablePaths` (so sealed L2 keeps it read-only,
  consistent with ordinary mounts) and the host auth file (when seeded)
  rides `readOnlyFileBinds` (above). The substitution gates on the host
  folder *existing*: when it does not, there is nothing at risk, no
  private dir is created, and the launch spec is exactly as before (this
  keeps the pre-existing M8-06/TE launch-spec fixtures — scratch homes
  without a data folder — byte-identical). At L0 nothing changes
  (advisory mounts; the env override is not set, so the agent uses the
  host data dir — L0 by contract has no confinement and claims none).

## Definitions scope

Only `opencodeDefinition()` declares a writable `data` home folder and
only it honours `XDG_DATA_HOME` (verified above).
`agentManagerDefinition()` declares config read-only only — the private
dir is not created for it. The mechanism is keyed on "definition declares
a writable folder with `base: 'data'`", not on the definition id, so a
future definition with the same shape gets the same protection.

## M10-06 interaction

Unchanged: cache `bin`/`node_modules` remain protected exactly as before
(the cache folder stays writable with its shields). This change removes
one member of the writable set (host data) and substitutes a private one.

## Platform differences

- **Linux (bwrap)**: private dir `--bind` (writable) via ordinary
  `writablePaths`; host auth file `--ro-bind` over the placeholder,
  last — POC-verified readable + EROFS on overwrite, siblings writable.
- **macOS (Seatbelt)**: private dir under the write allowances; target
  auth file gets a read allowance with a trailing `(deny file-write*
  (literal …))` (same last-match-wins shape as the M10-06 protected
  shield). Unit-tested as profile text on Linux; real guard proven on
  macOS CI (M10-06 claim scope).
- **Windows**: L0 only (advisory mounts, no confinement claimed) — no
  private dir, no env override; the L0 label carries the existing honesty.

## Failure states

- Private dir cannot be created / is a symlink / not owned → start refuses
  before any process spawns (fail closed, like F2).
- Host `auth.json` absent → no seed, no bind; agent starts unauthenticated
  (same as today when no auth file exists).
- Cleanup removal fails → dir retained 0700 under temp; no host path is
  ever deleted by cleanup.
- `readOnlyFileBinds` validation fails (source missing/symlink/not
  regular, target missing/symlink/not regular, source === target) →
  launch refuses fail-closed.
- The sandbox spec must never carry the host data folder writable: the
  launch-spec test asserts the host snapshot path is not under any
  writable bind, and the real-bwrap test proves the write fails inside.
