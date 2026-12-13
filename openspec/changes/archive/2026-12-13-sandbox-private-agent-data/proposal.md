# Proposal: R-M02 private per-attempt agent data dir (GitHub #113)

## Why

At L1 the OpenCode agent definition mounts its XDG data folder writable
inside the sandbox (`packages/devweft/src/execution/index.ts`,
`homeFolders` — `{ base: 'data', rel: 'opencode', access: 'writable' }`).
That folder (`~/.local/share/opencode/`) also holds OpenCode's `snapshot/`
tree — per-worktree git directories (`snapshot/<project>/<worktree>/config`,
`HEAD`, `objects`, …). The host's unsandboxed OpenCode runs git against
those directories in later sessions. A sandboxed agent that can write the
host data folder can plant git configuration (`core.fsmonitor`,
`core.hooksPath`, diff/textconv drivers, `include.path`) that the host
executes on its next session — code execution escaping the sandbox
(GitHub #113, HIGH; inferred from the layout, not exploited end-to-end).

M10-06 protects the host-executed cache `bin`/`node_modules` inside the
writable cache folder, but the data folder — and the snapshot tree inside
it — is not protected, and cannot be protected per-subpath: the agent
legitimately writes its db, logs and snapshots inside that folder, and
OpenCode derives the snapshot path itself. The durable fix is to never
give the sandboxed agent the host data folder at all: give it a private,
per-attempt data directory (redirected via the honoured environment
variable) while keeping the legitimately needed auth state readable
read-only.

## What Changes

- **Private per-attempt data dir** (`packages/devweft/src/execution/**`): a
  host helper creates `<dir>/opencode/` owner-only (0700) per attempt
  (default under the OS temp dir; injectable parent for tests), seeds the
  host `auth.json` when present as a host-side copy inside the private
  `opencode/` folder (contents never read, logged or copied beyond the
  file itself), and reports the private base + whether auth was seeded.
  The dir is removed on exit (same shape as the attempt socket cleanup);
  when removal fails it is retained — never opened for the host.
- **Launch wiring**: at L1 for definitions declaring a writable `data`
  home folder, the host does **not** bind the host data folder writable.
  Instead the worker env gains `XDG_DATA_HOME=<private base>` and the
  private folder rides the ordinary `writablePaths` (L1/L2) so it survives
  sealed L2 as read-only; the host `auth.json` (when it exists) rides the
  new cross-path `readOnlyFileBinds` onto the private copy so it stays
  readable but never writable.
  Other declared writable folders (state, cache) are unchanged; M10-06
  protected paths keep their exact behaviour.
- **L0 / agent-manager / definitions without a writable data folder**:
  unchanged (no private dir, no env override, no seed).
- **Tests** (`packages/devweft/src/execution/l1-paths.test.ts`): (1) the
  L1 launch spec gives no write access to the host data dir — the host
  snapshot path is not under any writable bind — while the private dir is
  writable and `XDG_DATA_HOME` points at it; (2) the private dir is created
  per attempt at 0700 and removed after exit, a failed removal retains it;
  (3) a real-bwrap Linux test: writing
  `<host data>/snapshot/x/config` inside the sandbox fails while the
  private dir stays writable and the host `auth.json` is readable via the
  read-only bind; (4) existing M10-06 tests still pass.

## Out of scope

Sealed-L2 home visibility (unchanged: no home), the OpenCode `serve`
subcommand used by the sandbox version probe, any change to the host
OpenCode install or global configuration, editing `openspec/specs/`
directly (archived by the lead architect), and any alternative that
disables snapshots (rejected in `design.md` — the private dir is honoured
and removes the whole class).

## Traceability

- PRD: DW-022 (security: sandbox confinement, no credentials/code exposure);
  DW-009 (sandbox levels).
- ADR: ADR-022 (sandbox levels; L1 "selected account's sign-in folder
  writable"), ADR-042 (host-executed code stays read-only inside the
  sandbox), ADR-038 (execution adapter behind `SandboxBackend`).
- GitHub: #113.
- EXECUTION.md: no scenario change (sandbox safety hardening under the
  existing L1 scenarios).

## Owner approval required

None: ADR-022/ADR-042 already decide this rule; no new dependency, spend,
install or GitHub settings.

## Open questions

None blocking. macOS Seatbelt behaviour (deny-write for the read-only auth
file inside the private writable folder) follows the same
last-match-wins shape as M10-06 and is unit-tested as profile text on this
Linux host; the real Seatbelt guard is proven on macOS CI by the lead
architect (same claim scope as M10-06).
