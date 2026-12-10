## 1. OpenSpec change
- [x] 1.1 Create change `m6-02-local-models` (proposal citing DW-016/DW-018/DW-021, ADR-017/021/023/028, GitHub #53; design; `skip_specs: true` — the living spec is implemented as written, no delta needed).

## 2. localmodels module (tests first)
- [x] 2.1 Failing tests in `packages/devweft/src/localmodels/fit.test.ts`: the three worked examples (8192 fits-gpu, 8192 fits-cpu-slow, 104192 does-not-fit), exact VRAM boundary, unreadable-VRAM never fits-gpu, kvBytesPerToken default with assumption listed, overhead default, invalid-input refusal, `UNKNOWN_DEVICE_PROBE` runs nothing and leaves VRAM unreadable.
- [x] 2.2 Implement `packages/devweft/src/localmodels/fit.ts` (estimate + classify + probe port) and `index.ts` until 2.1 passes.
- [x] 2.3 Failing tests in `catalogue.test.ts`: tool support absent shown unknown; runtime compatibility from catalogue data; download offer shows size and licence with unknowns stated; offer never downloads (decline/agree change nothing); weights-derived download size excludes KV cache.
- [x] 2.4 Implement `packages/devweft/src/localmodels/catalogue.ts` (candidate view + download offer) until 2.3 passes.
- [x] 2.5 Failing tests in `recommend.test.ts`: no-tool-calls fit stays ineligible for worker with reason beside fit; too-small context stays ineligible; does-not-fit shown with requiredMb and never recommended locally; eligible fitting local model recommended for a role.
- [x] 2.6 Implement `packages/devweft/src/localmodels/recommend.ts` (recommendation filtered through existing `eligible()`) until 2.5 passes.

## 3. Checks
- [x] 3.1 `npm run check` green (boundary check + full suite).
- [x] 3.2 `openspec validate m6-02-local-models --strict` green.

## 4. Review
- [x] 4.1 Lead architect reviews, archives and updates status.
