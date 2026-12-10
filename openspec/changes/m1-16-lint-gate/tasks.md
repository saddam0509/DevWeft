# Tasks: Lint gate with oxlint (M1-16)

Worker skills: ci-cd-and-automation, code-simplification.
Covers DEVELOPMENT-PLAN row M1-02 follow-up and GitHub #70; capability
`repository-build` (ADDED requirement). Scenario → test mapping lives in
`design.md`.

## Approval and dependencies

- [x] Architect selects oxlint (MIT, one package) under the owner's
  2026-12-10 core rule (OA-1); version pinned after `npm view` evidence:
  `oxlint@1.97.0`. Base verified: `c4935d3` on `task/m1-16-lint-gate`.

## Implementation and evidence

- [x] Create OpenSpec change `m1-16-lint-gate` (proposal, design, delta
  spec, tasks); `openspec validate m1-16-lint-gate --strict` green.
- [x] `npm install -D -E oxlint@1.97.0 --ignore-scripts`: exact pin in
  `package.json`/`package-lock.json`; `npm run lint` script added
  (`oxlint --deny-warnings packages/*/src scripts`); committed
  `.oxlintrc.json` states the correctness gate.
- [x] Fix every reported correctness finding with the smallest
  behaviour-preserving change per `design.md` fix policy; any
  false-positive rule exception disabled in `.oxlintrc.json` with a
  one-line reason. No reformatting.
- [x] CI: `lint` step in the `check` job after `npm run check` (no new
  action pins); `scripts/ci-workflow.test.ts` asserts the step.
- [x] Run `npm run lint` (exit 0), `npx tsc --noEmit -p .` (0 errors),
  `npm run check` (same test count as base; also with `CI=true`),
  `node scripts/secret-scan.ts`, `node scripts/release.ts check`, and
  `openspec validate m1-16-lint-gate --strict`; tick this list except
  the architect item.
- [x] Lead architect reviews, archives and updates status.
