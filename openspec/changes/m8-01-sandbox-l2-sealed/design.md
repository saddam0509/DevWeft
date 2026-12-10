# Design: M8-01 L2 sealed sandbox runs

## Context

See proposal.md. Authority: `openspec/specs/worker-sandbox/spec.md`
(requirements: "L2 sealed runs are offline and read-only", "Level
detection is probed with reasons, never a false L1", "L1 runs on Linux
confined by bubblewrap", "L1 runs on macOS confined by Seatbelt",
"Windows offers L0 only, labelled reduced isolation"), ADR-022
(isolation levels), ADR-023 (OS support matrix). The backend
(`packages/devweft/src/sandbox/index.ts`) already implements L0/L1 with
injected `platform`, `which`, `bwrapTrial`, `seatbeltTrial` seams; this
change adds L2 inside the same seams and never weakens L0/L1.

## Goals / Non-Goals

**Goals:** L2 sealed on Linux and macOS behind the same trial probes as
L1; honest labels; `levels()` reporting L2 per platform; skill-intake's
sealed scanner working against the real backend.

**Non-Goals:** Windows L2; macOS limit enforcement; egress allowlists;
CI changes; weakening L2 for callers that pass `network: true` or
`writablePaths` (both are overridden, never honoured).

## Decisions

### Platform matrix

| Platform | L2 |
|---|---|
| Linux (Tier 1) | Available iff the L1 bwrap trial passes; else unavailable with the L1 reason |
| macOS (Tier 1) | Available iff the L1 Seatbelt trial passes; else unavailable with the L1 reason |
| Windows (Tier 2) | Unavailable: native Windows offers L0 only (reduced isolation) |
| Unsupported (ADR-023) | Unavailable with the platform reason, as every level |

Labels: `L2 (sealed)` when available, `L2` when unavailable (mirroring
L0's `L0 (reduced isolation)` half-state). Handle labels and detail
strings name L2 and its confinement; no run is ever labelled L1 or L0
when it ran sealed, and none is labelled L2 when it did not start.

### Linux L2 — bubblewrap argv

`bwrapArgv(spec, path, sealed)` gains a sealed flag. Sealed argv:

- base: `--ro-bind / /`, `--dev /dev`, `--proc /proc` (unchanged);
- `--tmpfs <homedir>` (empty home, indistinguishable from L1) and
  `--tmpfs /tmp`, `--tmpfs /run/user` (unchanged);
- the command file itself bound read-only when it contains `/`
  (unchanged; a command under home still works — the ro-bind of the file
  itself re-exposes only that file inside the tmpfs home);
- `readOnlyPaths` and `writablePaths` **both** bound `--ro-bind`;
- `--clearenv` plus spec env (unchanged);
- `--unshare-pid --unshare-ipc --unshare-uts --unshare-cgroup-try
  --new-session --die-with-parent` (unchanged), plus `--unshare-net`
  **always** (not only when `spec.network === false`).

Limits and whole-tree kill reuse the L1 path (`wrapWithLimits` with
systemd scope allowed, `handleFor` group kill); only the detail string
differs ("L2 sealed bubblewrap: no network, every listed path
read-only, home hidden, die-with-parent" plus applied/unenforced
limits). Because `--unshare-net` creates a namespace with only loopback
down, even loopback connects fail — the acceptance test asserts exactly
that.

### Home-covering mounts at L2

A listed mount that *is* the configured host home or one of its
ancestors must never re-expose home behind the default mask: on Linux
the bind is applied after `--tmpfs <home>`, and in the Seatbelt
profile the grant is emitted after deny-default. At L2 both policy
constructors therefore pass listed paths through the exported pure
helper `normalizeSealedMounts` first: each path is made absolute
against the *launch* cwd (`spec.cwd`, or the controller's cwd when
unset) so a relative spelling has one interpretation — the same
absolute strings feed the home check and the policy (bwrap binds,
Seatbelt grants) — then `excludeHomeCoveringMounts` drops the path
whose resolved form (realpath when it exists, so a symlink to home
counts as home) is home or an ancestor of home (segment-aware check;
`/` is an ancestor). Scoped descendants — checkouts and quarantine
dirs under home — and unrelated paths are kept, in order. All
production callers already supply absolute paths, so normalization
changes nothing for them. When mounts are dropped, the handle detail
names them ("home-covering mounts excluded: …") so the exclusion is
honest, never silent. L1 never calls these helpers: a caller-supplied
broad or relative mount at L1 is honoured exactly as before.

### macOS L2 — sealed Seatbelt profile

`seatbeltProfile(spec, sealed)` gains a sealed flag; L1 output is
byte-identical (pinned by the existing profile tests). Sealed profile:
same deny-default head and same start-up rules proven on macos-latest
CI (system subpath reads, `/` literal, `/private/etc`, `/private/var/db`,
`/dev` reads, exec/map-executable, `process-fork`, `file-read-metadata`,
`sysctl-read`, `mach-lookup`, `iokit-open`, `ipc-posix-shm-read*`,
same-sandbox signal, `/dev/null` write), with three differences:

1. Writable paths are read-only: each gets `file-read*` only — no
   `file-write*` line for any listed path.
2. Network is never allowed: no `(allow network*)` line regardless of
   `spec.network`.
3. Home is never readable: no `file-read*` for the literal home path;
   home is outside the system subpaths and the listed paths, so
   deny-default already refuses it. The profile builder pins this by
   never emitting a read grant for `homedir()`.

The command's own exec grants (system subpaths and listed paths) stay,
so a sealed scanner binary under a listed read-only path still runs.
`/dev/null` remains the only writable target (process start-up writes
there); everything else writable is refused by deny-default.

### Probing and availability

`levels()` builds L2 from the same probe result as L1 per platform:
after the L1 trial, L2 is available exactly when L1 is (label
`L2 (sealed)`), otherwise unavailable with the same reason (missing
binary or failed trial). Windows L2 keeps its own honest reason
(native Windows offers L0 only). Unsupported platforms keep the
platform refusal for every level. `run(spec, 'L2')` at an unavailable
level exits `sandbox-unavailable` with the reason and starts no
process — the existing path, now reachable because the early
L2-unavailable branch is removed.

### run() rework

The early `if (level === 'L2') return unavailableHandle(...)` branch is
deleted. Windows: L2 falls into the existing `level !== 'L0'` refusal
with the L2 reason from `levels()`. macOS: L0 branch unchanged; L1/L2
share the Seatbelt spawn with `seatbeltProfile(resolved, level ===
'L2')`, honest label/detail per level. Linux: L0 branch unchanged;
L1/L2 share the bwrap spawn with `bwrapArgv(spec, path, level ===
'L2')`. Platform resolution of listed paths (realpath on macOS) is
unchanged and applies to both L1 and L2.

### Skill-intake scanner

No call-site change needed: `sealed-scanner.ts` already passes
`network: false`, empty env, `readOnlyPaths: [quarantinePath]` and
requests `'L2'`. Its header comment ("The real L2 backend is
unavailable today") is updated to describe the implemented backend.
Proven by a test that runs the real scanner against the real backend
with a tiny absolute-path JSON-emitting command and asserts completion.

### Test strategy

- Injected probes (run anywhere): Linux L2 available when the bwrap
  trial passes and unavailable with the same reason when it fails or
  the binary is missing; macOS L2 mirror; Windows L2 unavailable with
  the L0-only reason; unsupported platforms every level unavailable;
  `run` at unavailable L2 starts no process.
- Profile text: sealed profile has the L1 start-up lines, no
  `file-write*` for listed paths except `/dev/null`, no network line
  even with `network: true`, no home read grant; L1 profile unchanged.
- Real Linux (skip with reason when bwrap unusable): loopback connect
  blocked; workspace write refused and creates no file; `$HOME`
  contents unreadable. The HOME tests are self-contained: each
  creates a uniquely named disposable fixture in the real home,
  proves it exists outside the sandbox, and removes it in `finally`;
  they skip only when the host sandbox is unusable. Real macOS
  mirrors are guarded by `darwinOnly` so CI proves them.
- Sealed scanner with the real backend on Linux.

### Risks / Trade-offs

- [Sealed profile too tight on real macOS] → same start-up rules as L1
  (proven); the write/network removals only tighten. Architect proves
  on macos-latest CI; darwin-guarded tests fail loudly if wrong.
- [A caller expects L2 to honour `network: true`/`writablePaths`] →
  sealed means sealed; the delta spec states the override. No caller
  in the repo passes writable paths to L2.
- [bwrap `--unshare-net` unsupported on some kernel] → same trial gate
  as L1; the real tests skip with a reason when bwrap is unusable.

## Open questions settled by this change

1. L2 availability: tied to the L1 trial per platform (one probe, two
   levels) — no separate `--unshare-net` or sealed-profile trial.
2. macOS sealed writes: `/dev/null` only (start-up writes), no listed
   path writable, no `/tmp` allowance.
3. Labels: `L2 (sealed)` available, `L2` unavailable — mirroring L0.

## Architect review (2026-12-10)

Reviewed the diff and the epoch-2 backup hardening. Linux L2: bwrap with every listed path read-only, `--unshare-net`, home as empty tmpfs, private /tmp; macOS L2: Seatbelt deny-default with writes only to /dev/null and no network; Windows: unavailable with an honest reason. L2 drops listed mounts that cover the home directory, and listed paths are made absolute against the launch cwd before macOS resolution (the real-Mac run found a /var vs /private/var mismatch for relative mounts; fixed). Home tests are read-only probes, never writing or deleting in the real home. POSIX path tests skip on Windows. Proven on CI: sandbox-os macos-latest and windows-latest green at f9f19d5 (macOS needed retries for GitHub runner capacity). Merged docs/foundation. Reran: lint clean; `tsc` 0; `npm run check` (CI=true) 1596 pass / 0 fail / 22 skipped; `openspec validate --all --strict` clean.
