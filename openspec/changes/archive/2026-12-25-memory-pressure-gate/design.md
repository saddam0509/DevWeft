# Design: memory-pressure-gate

- **Thresholds.** Linux PSI `some avg10`: ≥ 10 high, ≥ 2 elevated (share of the last 10 s in which at least one task stalled on memory). macOS level 4 high, 2 elevated, 1 normal. Windows commit ratio ≥ 0.90 high, ≥ 0.80 elevated. Without PSI (old kernels), swap used ≥ 50 % *and* available RAM below the reserve counts as high.
- **Sampling.** The capacity tick is synchronous, so a sampler refreshes in the background (Linux 5 s, macOS 5 s, Windows 30 s; timers `unref`'d) and the tick reads the latest sample. Child processes use `execFile` with a 5 s timeout, never a shell.
- **Cap shape.** Same as the load cap: `max(running, 1)`, so one attempt still progresses and nothing is killed.
- **Why not count swap.** Workers whose pages live in swap run orders of magnitude slower; "room" in swap is not capacity.
