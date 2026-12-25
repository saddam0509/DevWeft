# Proposal

## Why

The scheduler sizes worker concurrency from free RAM, CPU count and a
hysteresis load cap (device-profile spec). It ignores swap and memory
pressure. On a laptop that is already swapping, "free RAM" can still look
healthy while every extra CLI agent (hundreds of MB each) pushes more pages
to disk: work slows to a crawl and users read it as "the agent hung". The
TUI machine panel has a swap gauge that has never been filled in. On macOS,
`os.freemem()` counts only completely free pages (not reclaimable cache), so
the device profile reports a Mac as nearly out of RAM. Owner discussion
2026-12-25: hold new launches on real memory pressure, never count swap as
room, show it, all three platforms.

## What Changes

- **Per-OS memory reading** (`device/memory.ts`, built-in OS interfaces, no
  new dependency):
  - Linux: `/proc/meminfo` (available memory and swap) and
    `/proc/pressure/memory` (PSI stall time).
  - macOS: `sysctl vm.swapusage`, `sysctl kern.memorystatus_vm_pressure_level`
    and `vm_stat` (available memory = free + inactive + speculative pages).
  - Windows: one PowerShell CIM query for committed memory and page-file use,
    polled at most every 30 s.
- **Pressure classification** `normal | elevated | high | unknown`, with
  hysteresis (engage after 30 s sustained `high`, release after 30 s sustained
  `normal`).
- **Scheduler:** an engaged memory-pressure cap holds new launches at the
  running count (minimum 1, like the load cap). Running workers are never
  stopped. Free swap never adds capacity.
- **macOS free-memory fix:** the device profile uses `vm_stat` available
  memory instead of `os.freemem()`.
- **Display:** device API, TUI machine panel and web device page show swap
  use and the pressure level with a plain sentence when launches wait.
- Unreadable values stay `unknown` and fall back to today's RAM-only rule.

## Out of scope

Creating, resizing or tuning swap (root-only system setting); killing or
pausing running workers; support claims beyond evidence (macOS and Windows
are CI/unit-tested only).

## Impact

- Specs: `device-profile` (ADDED requirements).
- Code: `packages/devweft/src/device/*`, `cli/serve.ts` capacity tick,
  `cli/tui.ts` sampler, device API payload, `packages/web/src/device-view*`.
- Traces: DW-002, DW-016, DW-021; ADR-023.
