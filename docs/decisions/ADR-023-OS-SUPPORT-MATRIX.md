# ADR-023 — OS support matrix: three tiers, CI-verified per-adapter capabilities

Date: 2026-12-08 | Status: **Proposed — awaiting owner ratification** (recorded under the owner's instruction to keep developing while away; resolves the OS-matrix part of DW-ADR-011) | Decision owner: DevWeft product owner.

## Context

DW-002 requires honest cross-platform support (native Windows or a labelled WSL2 path) and that nothing is claimed without a test. Students on old or low-end hardware are a target group. Earlier ADRs already constrain platforms: SEA builds (ADR-016/020), bubblewrap/Seatbelt isolation (ADR-022), keychain secrets (ADR-021), Windows token-file ACLs (ADR-018).

## Evidence

- Node `BUILDING.md` (v24.x and v26.x, read 2026-12-08):
  - Linux x64/arm64 glibc ≥2.28, kernel ≥4.18: Tier 1 in both.
  - Linux musl (Alpine 3.22, kernel ≥6.12): Tier 2.
  - Windows x64 ≥10 / Server 2016: Tier 1. Windows arm64: Tier 2.
  - macOS arm64 ≥13.5: Tier 1.
  - macOS x64: Tier 1 in Node 24, Tier 2 in Node 26, experimental from early 2028 (Node loses Intel Mac CI).
- Node 26 SEA docs: supported on Windows, Linux (not Alpine, not s390x) and macOS arm64 only.
- ADR-022: L1/L2 isolation exists only on Linux (bubblewrap, user namespaces; some distributions restrict them through AppArmor) and macOS (Seatbelt); Windows gets L0. Resource limits: cgroups via systemd on Linux, job objects on Windows.
- Ordewell: Windows handled through launch, shell and command-dialect seams (its ADR-0010); its 15 runner manifests declare no per-OS support.
- Verified only on this Linux host: all gates, and `claude`, `codex`, `opencode` start inside the worker sandbox.
- GitHub Actions hosted runners (Ubuntu x64/arm64, macOS arm64, Windows x64) are free for public repositories.

## Alternatives

A. **Three tiers plus a generated per-adapter matrix, each claim backed by CI. Chosen.**
B. Claim parity on all Node Tier 1 platforms. Rejected: Windows lacks L1/L2 isolation; untested claims violate DW-002.
C. Linux and macOS only, Windows via WSL2 only. Rejected: excludes many students; native Windows with honest labels is feasible.

## Decision

| DevWeft tier | Platforms | Meaning |
|---|---|---|
| **Tier 1** | Linux x64/arm64, glibc ≥2.28 (CI: current Ubuntu LTS; Debian stable and Fedora as scheduled jobs); macOS arm64 ≥13.5 | SEA shipped; full L0–L2 isolation; every release gated by CI |
| **Tier 2** | Windows 10/11 x64 native; WSL2 (treated as Linux Tier 1, disclosed) | SEA shipped and CI-gated; native Windows labelled **reduced isolation** (L0) |
| **Tier 3, best effort** | macOS x64 (npm package only, until Node drops it); Windows arm64; Linux musl/Alpine (npm only) | Not CI-gated; documented as unverified |
| **Unsupported** | 32-bit, armv7, ppc64le, s390x, Windows <10, macOS <13.5 | Installer and `doctor` refuse with a clear message |

- **Per-adapter matrix:** one generated document lists each worker adapter (Claude Code, Codex, OpenCode, …) × capability (start, sandbox level, limits, keychain, terminal, browser) × OS. Each cell is **verified** (linked CI run) or **unverified**; nothing is hand-edited to verified.
- **Verification:** a GitHub Actions matrix (Ubuntu x64/arm64, macOS arm64, Windows x64) runs the existing gate scripts as release checks; the release workflow itself belongs to DW-ADR-012 and implementation.
- **Runtime honesty:** `devweft doctor` reports tier, isolation level reached and any missing prerequisite (`bwrap`, user-namespace policy, systemd user manager, keychain).

## Consequences

- macOS x64 users keep an npm path but no SEA and no CI promise.
- CI minutes are free only while the repository is public; private forks pay their own.
- Not verified: anything on Windows or macOS (no hosts here), distribution user-namespace policies beyond Ubuntu 26.04, vendor OS support per agent CLI, code signing (Windows Authenticode, Apple notarisation — both need paid accounts; parked for the owner).

## Reversal

Tiers are documentation plus CI jobs; promoting or demoting a platform changes the matrix and CI, not the architecture.
