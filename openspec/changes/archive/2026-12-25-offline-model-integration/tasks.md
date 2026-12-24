# Tasks: Offline Model Integration and Fallbacks

- [x] 1. Update the `free-student` preset definition to prioritize free providers (OpenCode, OmniRoute, free-tier APIs) and only fall back to Ollama if no network is available. <!-- id: 1 -->
  - The recipe's runner candidates are free cloud only (OpenCode Zen free models, OmniRoute); no local candidate. The free router's automatic order now puts local servers after every cloud source, so Ollama/LM Studio answer only when cloud sources fail (offline); your own order still wins (`rank.ts`, rank test)
- [x] 2. Update routing configuration logic to check system resources before suggesting local model execution. <!-- id: 2 -->
  - Already in place: `recommendLocalModels` (localmodels/recommend.ts) recommends only models that fit this device's free RAM and pass eligibility (fit never bypasses eligibility); used by `GET` local-model recommendations in serve
- [x] 3. Create a fallback guide for student machines with limited hardware capabilities. <!-- id: 3 -->
  - `docs/user/LOW-SPEC-MACHINES.md` (worker docs-w3, architect-edited: no source paths, recipe/worker-allow/no-training notes)
