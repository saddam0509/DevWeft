# Design: R-N13 — Fix R-K20 runtime findings (F1, F2, F7, F8)

Implements `README.md` findings F1, F2, F7, F8 of evidence
`installed-e2e-2026-12-15` under ADR-021/022/040/041. Ports used:
`SandboxBackend` (`sandbox/`), `Store`, `ExecutionBackend`
(`execution/`), controller leadership hooks (`leadership/`), catalogue
rebuild (`catalogue/`, `cli/candidates.ts`). No new dependency, no
ADR conflict; Linux/bwrap assumptions are already the platform baseline
(ADR-023), with seatbelt/L2 paths kept consistent.

## F1/F7 — L1 binds after `/tmp` mask (`sandbox/index.ts`, `execution/index.ts`)

**Root cause.** The probe sandboxes (R-K20 F1/F7) showed the L1 argv
masks `/tmp` (`--tmpfs /tmp` in `bubblewrapArgv`) before any later
binds, and only Node's `bin/` symlinks were exposed, so:

- an MCP server binary installed under `/tmp` is hidden by the tmpfs
  (F1), and
- `npm`'s resolution of `lib/node_modules/npm` fails because only the
  `bin/npm` symlink is visible (F7).

**Fix.** Behaviour is expressed where the launch spec is built
(`execution/index.ts`), not by widening the sandbox:

- F1: resolve the exact MCP server binary path from the generated
  agent config (`mcpServers[name].command`, resolved to an absolute
  path on the host) and bind that single file same-path read-only
  through the ordinary `readOnlyPaths` list, which `bubblewrapArgv`
  applies after the `/tmp` tmpfs mask (like the command file itself).
  Never bind its parent directory; never home. Cross-path
  `readOnlyFileBinds` are deliberately not used: their validation
  refuses identical source/target by design (and the runner enforces
  it fail-closed). If the binary cannot be resolved on the host it is
  simply not bound — the agent then fails to spawn its MCP server
  honestly, as before F1, rather than leaking a hole.
- F7: for each declared `sandboxToolchainPaths` folder, additionally
  bind `<folder>/lib/node_modules/npm` read-only when it exists (the
  resolved npm prefix). The existing folder bind stays read-only and
  home stays hidden; when the npm subfolder is absent, nothing extra
  is bound.

Both fixes are additive read-only single-path/folder binds applied by
`bubblewrapArgv` after the `/tmp` mask, so they survive it and cannot
widen writes. Seatbelt profiles stay unchanged except that the same
computed binds are passed through the existing L2/L1 profile paths
where applicable; L2 remains offline/read-only.

**Bwrap-skip-gated integration test:** when `bwrap` is on PATH, an L1
argv test executes `npm --version` / `npm test` in a fixture toolchain
folder and asserts success; otherwise the test is skipped (argv
assertions still run everywhere).

## F2 — reviewed file is the source of truth (`cli/candidates.ts`, `catalogue/`, `cli/serve.ts`, `cli/overlay.ts`)

**Root cause.** `evidenceFor()` in `cli/candidates.ts` prefers the
stored overlay row over the reviewed file, and `serve` never rebuilt
stored rows from the file on start, so a file edit (e.g.
`trainsOnPrompts: false`) was shadowed by stale rows and
`training-consent-missing` persisted (R-K20 F2; ADR-041 decision 3).

**Fix.**

1. `serve`, on start and on reload, calls the existing catalogue
   helper (`replaceOverlayFromFile` / `reloadCatalogueFromFiles`)
   to rebuild stored overlay rows from the reviewed file via
   `replaceOverlayRows` — the reviewed file is the source of truth.
2. `evidenceFor()` prefers the reviewed-file entry over stored rows
   per field (cost/limit/tool-call/access/gateway/trains), so even a
   row that predates a rebuild cannot shadow the file.
3. `devweft overlay add` gains `--trains-on-prompts <yes|no|unknown>`;
   `yes`→`trainsOnPrompts: true`, `no`→`false`, `unknown`→field
   omitted (keeps `training-consent-missing`). The value is written
   into the reviewed entry through the existing confirmed write path
   (loader rules, atomic owner-only write), never by the CLI touching
   the store directly (ADR-018 loopback; the controller owns the file).

## F8 — leadership renewal in place (`leadership/leadership.ts`, controller tick)

**Root cause.** `reconcileLeadership()` calls `transferLeadership()`
whenever the current lease is expired (`lease.expiry <= ts`) — even
when the holder is the same live holder — and nothing runs a renewal
timer before expiry, so every TTL produces a `lease-expired` transfer
to the same holder with an epoch bump (R-K20 F8; epochs 6→12).

**Fix.** In `reconcileLeadership()`, before any transfer logic: if the
current holder is the top eligible candidate (same holder) and the
lease is still live (`expiry > ts`), call the existing
`renewLeadershipLease()` store method to renew in place — same
fencing token, no history row. Only when the lease has actually
expired (`expiry <= ts`) does same-holder reacquisition transfer with
reason `lease-expired`. `serve`'s existing tick already calls
`reconcileLeadershipPass()` every second; hidden-holder/ineligible
paths are untouched. A fake-clock test renews at the interval over
10 TTLs and asserts one epoch and zero history rows.

## Platform differences

- Linux/bwrap: the F1/F7 binds are bwrap argv additions (apply last,
  after `--tmpfs /tmp`).
- macOS/seatbelt: profile reads for the added paths follow the same
  spec fields; if seatbelt cannot express single-file binds, the
  existing fail-closed refusal applies (no silent fallback).
- Windows: L1 refuses to launch per existing M1-12 rule (unchanged).
