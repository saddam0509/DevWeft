# Design: Device profile and local model fit

## Context

See proposal.md for motivation (DW-016, DW-018). This design covers detection sources, the fit formula, and the recommendation rule. It consumes, by reference only: `eligible()` and catalogue data (`provider-eligibility`, `provider-catalogue`), `SandboxBackend.levels()` (`worker-sandbox`), `Config.get()`, `Platform.paths()` and `registerDoctorCheck()` (`platform`, data roots per ADR-032), and the install-consent offers of `browser-manager` (extended here to every install). Platform tiers follow ADR-023; sandbox levels follow ADR-022. M0 is documentation only: no code is written by this change.

## Goals / Non-Goals

**Goals:**

- Detection that is read-only, sourced and confidence-rated, with `unknown` as a first-class answer on every OS tier (DW-016, ADR-023).
- A deterministic fit estimate whose formula, defaults and assumptions are stated, so any estimate can be recomputed by hand (DW-018).
- A concurrency and sandbox-level recommendation that never exceeds configured caps and degrades honestly on low-end hardware (DW-016, DW-021).

**Non-Goals:**

- Running or serving models, benchmarking quality, or choosing a runtime vendor (proposal, Out of scope).
- New dependencies: detection uses OS facilities and already-installed tools only (ADR-028).

## Decisions

### Shared contracts (copied verbatim from the proposal)

Owned here:

- `DeviceProfile.read() -> { os, arch, cpu: { cores }, ram: { totalMb, freeMb }, gpus: [{ vendor, model, vramMb? }], disk: { dataRootFreeMb }, tools: [{ name, version?, path }], readings: [{ field, source, confidence: measured|reported|unknown }] }`.
- `recommendConcurrency(profile, caps) -> { workers, level: L0|L1|L2, reasons: string[] }`. The result never exceeds the caps.
- `estimateFit({ paramsB, quantBits, contextTokens, layers?, kvBytesPerToken? }, profile) -> { requiredMb, fit: fits-gpu|fits-cpu-slow|does-not-fit, assumptions: string[] }`.

### Fit formula

```
requiredMb = weightsMb + kvMb + overheadMb
weightsMb  = paramsB × 1e9 × quantBits / 8 / 1e6        (MB, 1 MB = 1e6 bytes)
kvMb       = contextTokens × kvBytesPerToken / 1e6          (0.5 MB per token = 500000 bytes)
overheadMb = stated runtime overhead (see defaults below)
All profile readings (often MiB from OS tools) are converted to MB (1e6 bytes) before comparison.
```

Fit rules, in order:

1. `fits-gpu` if `requiredMb ≤ free VRAM` (only when VRAM is readable).
2. Otherwise `fits-cpu-slow` if `requiredMb ≤ free RAM`.
3. Otherwise `does-not-fit`.

Defaults when catalogue data is missing (each substitution is listed in `assumptions`):

| Unknown input | Conservative default | Assumption text |
|---|---|---|
| `kvBytesPerToken` (incl. layers unknown) | 0.5 MB per token | `kvBytesPerToken unknown; defaulted to 0.5 MB/token` |
| `overheadMb` | 596 MB flat runtime overhead | `runtime overhead defaulted to 596 MB` |

Rationale: a flat stated overhead and a KV default that errs large keep `fits-gpu` claims conservative on unreadable hardware (DW-021). Alternatives considered: measuring real runtime overhead per vendor (needs a runtime benchmark — out of scope, and no new dependency is approved); omitting overhead (understates memory and would mislabel borderline fits).

Worked examples (also the spec scenarios):

| # | paramsB | quantBits | contextTokens | kvBytesPerToken | weightsMb | kvMb | overheadMb | requiredMb | free VRAM | free RAM | fit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 7 | 4 | 8192 | 0.5 | 3500 | 4096 | 596 | 8192 | 16384 | 12288 | fits-gpu |
| 2 | 7 | 4 | 8192 | 0.5 | 3500 | 4096 | 596 | 8192 | 2896 | 8192 | fits-cpu-slow |
| 3 | 70 | 8 | 32768 | 1.0 | 70000 | 32768 | 596 | 104192 | 16384 | 32768 | does-not-fit |

Check: example 2 sits exactly on the free-RAM boundary (8192 ≤ 8192), so it is `fits-cpu-slow`, not `does-not-fit`.

### Detection sources per OS (proposal for M1 verification)

| Field | Linux | macOS | Windows | Confidence |
|---|---|---|---|---|
| OS, arch | `uname` / Node `os.platform()`, `os.arch()` | same | same | reported |
| CPU cores | `os.cpus().length`, cross-checked with `/proc/cpuinfo` | `os.cpus().length` | `os.cpus().length` | measured |
| Total / free RAM | `/proc/meminfo` (`MemTotal`, `MemAvailable`) | `sysctl hw.memsize`, `vm_stat` free pages | CIM `Win32_OperatingSystem` (`TotalVisibleMemorySize`, `FreePhysicalMemory`) | measured |
| GPU vendor, model, VRAM | `nvidia-smi --query-gpu=name,memory.total` if present; `lspci` as fallback | `system_profiler SPDisplaysDataType` | CIM `Win32_VideoController` (`AdapterRAM`, note 32-bit cap) | measured when read; unknown when the source is absent |
| Free disk on data root | `fs.statfs` on the `Platform.paths()` data root | same | same | measured |
| Tools (git, gh, node, runtimes) | `PATH` lookup plus `--version` output | same | `PATH` lookup (`where`), plus version output | reported |

All sources are local OS facilities or the user's own installed tools; none needs a network call or a new dependency (DW-016, ADR-028, ADR-035). Each source is a proposal until verified on that OS in M1 (ADR-023 tiers: Tier 1 Linux/macOS arm64, Tier 2 Windows native/WSL2).

### Concurrency recommendation rule

`recommendConcurrency(profile, caps)` (caps from `Config.get()`):

1. Start from the configured maximum worker count.
2. Reduce the worker count to the largest value whose per-worker reserve fits free RAM (`WORKER_RAM_RESERVE_MB = 3072`; see Open questions), never below 1. Record a reason naming free RAM and the resulting count.
3. Recommend L1 only if `SandboxBackend.levels()` reports L1 available and caps allow it; otherwise recommend L0, with a reason stating L1 is unavailable and why (ADR-022: never label an L0 run as L1). L2 is recommended only when caps request a sealed run.
4. Clamp the result to the caps last, so the returned values can never exceed them; every applied constraint appears in `reasons`.

Worked checks with `WORKER_RAM_RESERVE_MB = 3072`: cap 4, free RAM 6144 MB → floor(6144/3072) = 2 workers (matches the spec scenario); cap 4, free RAM 16384 MB → floor(16384/3072) = 5, clamped to the cap of 4. The constant, not the formula, is what M1 verification may adjust.

### Install consent

Every install or download (databases, container runtimes, emulators, browser engines, model runtimes, models) is offered with size, source and licence before it runs — the same posture as `browser-manager`'s engine offers, generalised (DW-016, DW-018). Declining changes nothing; an unknown licence or size is stated as unknown, never omitted.

## Risks / Trade-offs

- [VRAM or free RAM is stale between detection and run] → Estimates show the reading's source and the fit is a recommendation, not a reservation; re-detection is cheap and read-only.
- [Windows `AdapterRAM` caps at ~4 GB on 32-bit views] → Treat a suspiciously round capped value as reported, not measured, and prefer `nvidia-smi`-style tools on Windows when present; otherwise VRAM may read unknown, which the specs already handle.
- [Conservative defaults misclassify borderline models] → Defaults are stated in `assumptions` and are catalogue-overridable per model in M1; a wrong `fits-cpu-slow` wastes time, a wrong `fits-gpu` crashes — the asymmetry justifies erring large.

## Open questions

- **Reserve constant vs. scenario:** the spec scenario fixes 2 workers at 6144 MB free RAM under a cap of 4; this design derives it from `WORKER_RAM_RESERVE_MB = 3072`. The lead architect should confirm 3072 MB (or restate the scenario) at review — the formula is fixed, the constant is the open choice.
- **ADR-022 tension:** ADR-022's L3 (containers) is "only after asking (DW-016)" and a separate decision when implemented. This change's consent rule generalises that ask-first posture to all installs; it does not implement L3. Recorded here per the design rule that ADR conflicts/tensions go in Open questions — no contradiction is introduced, but the architect may want an ADR-022 amendment note when L3 is built.
- **Detection source verification (M1):** the per-OS source table is a proposal. macOS `vm_stat` free-page accounting and Windows CIM VRAM accuracy are unverified on real hosts (ADR-023: nothing on Windows/macOS verified yet).
