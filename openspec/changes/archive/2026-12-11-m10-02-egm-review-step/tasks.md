# Tasks: M10-02 EGM review step for the reviewer role (GitHub #93)

## 1. Specification

- [x] 1.1 Create change `m10-02-egm-review-step`: `proposal.md`, `design.md`, delta specs for `egm-review` (new), `agent-plugins`, `roles`, `setup-discovery`, `cli`; verify with `openspec validate m10-02-egm-review-step --strict`

## 2. Pinned EGM clone and install (failing-first)

- [x] 2.1 Failing-first: `packages/devweft/src/agentplugins/agentplugins.test.ts` additions — EGM Claude install exact argv (clone at pinned commit `95a088f…`, always re-checkout, marketplace add of the local clone, install `egm@egm`), unpinned marketplace source never used, re-pin on existing clone
- [x] 2.2 Implement in `packages/devweft/src/agentplugins/install.ts` + `index.ts`: `EGM_PINNED_COMMIT`, `EGM_REPO_URL`, `egmCloneDir`, `ensureEgmClone`; remove `EGM_MARKETPLACE_SOURCE` and wire the Claude EGM path through the clone

## 3. Look-alike-safe detection (failing-first)

- [x] 3.1 Failing-first: `packages/devweft/src/discovery/detect.test.ts` additions — `egm@other`/`tokeneconomizer@fork` report `installed: false` + `lookAlike: true`; known pairs still count; pinned-clone `source` counts; Codex `name@other` look-alike
- [x] 3.2 Implement in `packages/devweft/src/discovery/detect.ts` + `types.ts` + `index.ts`: known-marketplace matching, optional `knownCloneDirs`, `DiscoveryPlugin.lookAlike`; pass pinned clone dirs from serve discovery wiring

## 4. Concurrent TE report (failing-first)

- [x] 4.1 Failing-first: `packages/devweft/src/agentplugins/agentplugins.test.ts` additions — concurrent start of all `te status` calls, 15 s overall budget omits the hanging row only, 60 s cache unchanged
- [x] 4.2 Implement in `packages/devweft/src/agentplugins/report.ts` + `index.ts`: `TE_REPORT_BUDGET_MS = 15_000`, concurrent fetch raced against the budget

## 5. Reviewer role rule (failing-first)

- [x] 5.1 Failing-first: `packages/devweft/src/roles/roles.test.ts` additions — `egmReview` default `off` when omitted, invalid value rejected naming the rule, valid `before-start` accepted on reviewer, preview unchanged eligibility-wise
- [x] 5.2 Implement in `packages/devweft/src/roles/index.ts`: `RoleRules.egmReview: 'off' | 'before-start'`, validation + default fill; surface the rule in `roles preview` output path (serve/CLI reads)

## 6. EGM review runner (failing-first)

- [x] 6.1 Failing-first: `packages/devweft/src/egmreview/egmreview.test.ts` — parser fixture from `docs/research/evidence/egm-proof/consolidated_review_report.md` (3/10/11) + corrupted variant (`null`s); folder assembly (`plan.md` from objective, change docs copied when present, `git init` argv); plugin-root location; exact sandbox argv; non-Claude reviewer `unavailable` with no run; timeout collects existing reports; evidence recorded per file
- [x] 6.2 Implement `packages/devweft/src/egmreview/types.ts`, `parse.ts`, `runner.ts`, `index.ts` (sandbox seam, 30-min timeout, tolerant counts)

## 7. API + serve wiring: command, trigger, events, surfaces (failing-first)

- [x] 7.1 Failing-first: serve tests (`packages/devweft/src/cli/serve-*.test.ts`) — `egm-review` command human-gated (remote refused before any run), started/finished events with counts and report paths, before-start auto-run on `draft → ready` when rule set, blocker hold (`blocked`) + `resume` acknowledgement, default `off` never starts, dashboard + task-get `egmReview` surfaces
- [x] 7.2 Implement in `packages/devweft/src/cli/serve.ts`: egm review service build, `egm-review` command case, tick trigger + hold, `dashboardView` slice; `GET /v1/tasks/:id` `egmReview` in `packages/devweft/src/api/api.ts` (+ dashboard seam type)

## 8. CLI (failing-first)

- [x] 8.1 Failing-first: `packages/devweft/src/cli/cli.test.ts` additions — `task egm-review` posts the command and prints outcome/counts, `--json` carries it, unreachable exits 4; help table covers `task` mentioning `egm-review`; status lines for `egmReview` rows; task status detail line
- [x] 8.2 Implement in `packages/devweft/src/cli/index.ts`: `task egm-review` subcommand, USAGE/COMMAND_USAGE lines, status + task-status rendering

## 9. Gates and real-machine evidence

- [x] 9.1 `npx tsc --noEmit -p .` zero errors; `npm run check` green, also with `CI=true`; `openspec validate m10-02-egm-review-step --strict` green
- [x] 9.2 Real check instead of a paid run: full review flow against a fake `claude` script on PATH that writes the five report files; paste the command output in the task report (no tokens spent, no network)
- [x] 9.3 Tick every task above except 9.4; leave this box unticked for the lead architect:
- [ ] 9.4 Lead architect reviews, archives and updates status

## 10. Correction 1: startup reconciliation of interrupted automatic review holds (wave 10)

- [x] 10.1 Failing-first: `packages/devweft/src/cli/serve-egm-review.test.ts` additions — restart during a pending automatic review (blocked + started, no finished) releases the hold and re-runs to a clean finish; restart after a clean automatic result recorded before hold release releases the stale hold without re-running; a completed blocker hold survives restart for human acknowledgement; a manual result never suppresses the automatic before-start review of the same generation
- [x] 10.2 Implement in `packages/devweft/src/cli/serve.ts` only: trigger-scoped durable dedupe (`trigger: 'before-start'` results of the current ready-generation), `blocked` reconciliation for both restart windows via the declared `blocked → ready` edge, `trigger` recorded on every finished event; manual review, sandbox boundary and scheduler admission unchanged
