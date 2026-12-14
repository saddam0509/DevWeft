# Tasks: provider-and-agent-management

Spec-only change (R-U02). Implementation follows in a later IMPL task per
tasks below; this task delivers the four artifacts and validation only.

## 1. Spec artifacts (this task)

- [x] 1.1 `proposal.md` — why, what changes, capabilities, impact, traceability (UF-07/UF-08, DW-003/005/006/009/010/021/022/023, ADR-017/018/019/020/021/022/031/036/038/039/041/042). Proves: `openspec validate provider-and-agent-management --strict`.
- [x] 1.2 `design.md` — records/routes/gates/audit/shared-model decisions, platform notes, open questions OQ-1/OQ-2/OQ-R1.
- [x] 1.3 Delta specs ≤500-char requirements with scenarios: `store`, `client-api`, `provider-eligibility` (MODIFIED closed-set + ADDED disabled/custom-evidence), `provider-accounts`, `setup-discovery`, `key-vault` (MODIFIED vault mutations), `worker-execution`, `web-ui` (MODIFIED hub + ADDED modal/controls/states/secrets/a11y), `tui` (ADDED shared records/actions/CLI).
- [x] 1.4 Validate: `openspec validate provider-and-agent-management --strict` and `openspec validate --all --strict` clean.

## 2. Implementation (follow-up IMPL, architect to queue)

Each item: tests first (`node:test`, `*.test.ts` beside source, Node built-ins only), then code; `npm run check` green.

- [ ] 2.1 Store migration: append-only `providers`/`agents` tables + port methods in `packages/devweft/src/store/store.ts` (+ `types.ts`). Test: `store/*.test.ts` migration round-trip, metadata-only schema.
- [ ] 2.2 Eligibility: `provider-disabled` in Reason set + `Candidate.providerEnabled` gate in `packages/devweft/src/models/index.ts`. Test: `models/eligible.test.ts` (otherwise-eligible, ordering, recovery, re-enable) failing first.
- [ ] 2.3 API routes in `packages/devweft/src/api/api.ts` (kinds, admission/human gate, `409 provider-in-use`, reassignment transaction, audit via `store.appendEvent`). Test: `api/*.test.ts` scope/validation/audit matrix.
- [ ] 2.4 Discovery seeding + registered-endpoint test resolution in `packages/devweft/src/discovery/detect.ts` (+ vault key-by-reference). Test: `discovery/*.test.ts` (idempotent seed, loopback-only background, explicit-test-only custom probe via injected seam).
- [ ] 2.5 Controller candidate join (`enabled` → `providerEnabled`) + disabled-agent start refusal in `packages/devweft/src/cli/serve.ts`. Test: scheduler/controller tests for withhold-and-re-enable, `attempt-refused` event.
- [ ] 2.6 Web UI hub/registries + modal dialogs in `packages/web/src/` over the new routes. Test: `packages/web/test/` fake-client flows (modal cancel/validate, wired controls, reassignment retry, explicit states, no-secret DOM, keyboard focus).
- [ ] 2.7 TUI panes/actions + CLI list/enable/disable in `packages/devweft/src/tui/` and `packages/devweft/src/cli/`. Test: Ink harness renders shared shape; refused action shows server detail.
- [ ] 2.8 Final: `npm run check`, `openspec validate --all --strict`, update PROJECT-STATUS.md and SESSION-HANDOVER.md (architect; workers never edit these).
