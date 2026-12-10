## 1. Device profile
- [ ] 1.1 `device/` module: detection with source and confidence, unknown handling, free disk on the data root, sandbox level availability; tests for each living-spec scenario that does not involve installs.
- [ ] 1.2 `recommendWorkers` with reasons; tests including the living spec's 16384 MB and 6144 MB scenarios and the CPU-load scenario.
## 2. Live concurrency
- [ ] 2.1 `maxWorkers` config key (tighten-only) with tests.
- [ ] 2.2 Controller tick honours `capacity()`; serve wires a live probe; `concurrency-changed` events; tests for the three ADDED scenarios (no running worker is stopped).
- [ ] 2.3 `GET /v1/device` and `devweft device` via the loopback client.
## 3. Review
- [ ] 3.1 Lead architect reviews, archives and updates status.
