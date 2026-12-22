## 1. End-to-end tests

- [x] 1.1 F07: provider stop, pause until reset, commit kept exactly once across a retry
- [x] 1.2 F07: no relaunch on the paused account before the reset (was skipped for a product bug; runs since `runtime-limit-pause-respected`)
- [x] 1.3 F08: concurrent `leader set` during a provider-stop failover
