# Tasks

## 1. Audit

- [ ] 1.1 Create `docs/research/evidence/a11y-m11-02-2026-12-11/CHECKLIST.md` covering landmarks, labels, focus visibility, keyboard paths, contrast tokens, reduced-motion for: dashboard, tasks/review, setup wizard, providers, vault, roles, recipes, command palette. Verify: checklist exists with pass/fail columns.
- [ ] 1.2 Run automated checks already in `packages/web` (axe or landmark/label tests) and record results in the evidence folder. Verify: `npm run web:test` subset documented; no new unpaid SaaS.

## 2. Fixes

- [ ] 2.1 Fix material AA failures in `packages/web` (labels, landmarks, focus order, contrast token pairs, reduced-motion). Verify: failing tests first where practical; `npm run web:test` green for touched files.
- [ ] 2.2 Add or extend deterministic tests for fixed gaps. Verify: new/updated tests pass under `npm run web:test`.

## 3. Validation

- [ ] 3.1 `openspec validate m11-02-web-a11y --strict` and `npm run check`. Verify: exit 0.
- [ ] 3.2 Finish IMPL with WORKER-PROCEDURE report (Skills applied). No commit/push/archive; do not edit ADRs/AGENTS/status/handover.

## Workflow follow-up

- Spawn only after M11-01 merge (or with reserved non-overlapping files).
- Architect reviews, merges to `docs/foundation`, closes #99.
