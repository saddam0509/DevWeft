# Tasks: memory-pressure-gate

## 1. Readings
- [x] 1.1 `device/memory.ts`: pure parsers (Linux meminfo/PSI, macOS swapusage/pressure level/vm_stat, Windows CIM JSON), `classifyPressure`, cached async sampler per platform. Check: `device/memory.test.ts` with sample outputs for all three platforms.
- [x] 1.2 macOS free memory from `vm_stat` in the live probe. Check: unit test.

## 2. Scheduler
- [x] 2.1 Pressure hysteresis tracker and `memoryPressureEngaged` in `recommendWorkers`; serve capacity tick feeds it. Check: recommend/tracker tests for the spec scenarios.

## 3. Display
- [x] 3.1 Device API payload carries `memory` (swap, pressure, source, engaged).
- [x] 3.2 TUI machine panel swap gauge and pressure line.
- [x] 3.3 Web device page swap and pressure row. Check: render test.

## 4. Verification
- [x] 4.1 Live check on Linux (this machine is swapping); README notes macOS/Windows as unit/CI-tested only. Done 2026-12-25: `/v1/device` reports 6,353 of 8,191 MB swap, PSI pressure normal (no stalls), launches not held; web Settings › Device and TUI RESOURCES rows verified live. Web row by worker MPG-3.3 (reviewed; swap detail corrected).
