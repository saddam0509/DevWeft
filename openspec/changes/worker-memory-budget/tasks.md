# Tasks

## 1. Recommendation

- [x] 1.1 `device/recommend.ts`: RAM bound adds `running`; `DEFAULT_PER_WORKER_MB` 1024; doc comment updated; proof: `device/recommend.test.ts` (running-not-double-counted, 4096 MB → 2, custom budget)
- [x] 1.2 `config/schema.ts` (+ `validate.ts` integer rule if needed): `workerMemoryMb` number, minimum 256, default 1024, user-only; proof: config tests incl. repository refusal
- [x] 1.3 `cli/serve.ts`: both `recommendWorkers` call sites pass `perWorkerMb` from config; proof: typecheck; `serve-device.test.ts` (RAM collapse now lowers the count below what runs) and `scheduler.test.ts` pass (188/0 across device, config, serve-device, scheduler)

## 2. Verification

- [x] 2.1 Live Windows check: two real workers run in parallel on the 16 GB host; proof: 2026-12-28 13:21 tb (pid 2624) and td (pid 14220) running together, concurrent=2
- [ ] 2.2 `openspec validate worker-memory-budget --strict`; update PROJECT-STATUS.md and SESSION-HANDOVER.md
