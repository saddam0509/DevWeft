# Production-readiness review plan

Date: 2026-12-18
Branch: `freebuff/fae827f00fdd7c6d77e7c4dd` (from `docs/foundation`)
Owner request: understand the project, install and use the OpenSpec, Ponytail and Graphify skills, find production gaps, and propose fixes.

Status: **execution plan**. Product code stays unchanged unless a small, safe correction is clearly needed and allowed by the project rules. Review findings and proposals are evidence-backed documents.

## 1. Outcomes

| # | Outcome | Evidence |
|---|---|---|
| 1 | Project understanding across product, architecture, specs, code, tests, operations and release rules | Review report with source links |
| 2 | OpenSpec, Ponytail and Graphify skills installed for the session, with commands run and evidence | Skill setup record and command log |
| 3 | Production-grade gap review, ranked by severity and risk | `docs/research/evidence/production-readiness-2026-12-18/REPORT.md` |
| 4 | Concrete fixes and suggestions, with acceptance checks and ownership | Same report, plus a prioritized register |
| 5 | This plan, created before execution and kept current | This file and final summary |

## 2. Rules and limits

- Read `PROJECT-STATUS.md`, `SESSION-HANDOVER.md`, `docs/planning/MASTER-PROGRAMME.md`, `README.md`, PRD, architecture, execution rules, decision log and technology register before judging the solution.
- Confirmed requirements beat proposals. Candidate repositories are not approved dependencies.
- Do not change `main`, force push, deploy, publish, spend money, or add product dependencies.
- Do not run unreviewed third-party setup scripts or enable extra hooks. Install only from pinned, reviewed public sources and inspect before use.
- Use Graphify queries before source-file searches for codebase questions. Verify every graph hit in the source file.
- Use OpenSpec workflows for product or architecture changes. This review is an analysis deliverable, so it does not start a product change. Any proposed product change goes to OpenSpec proposal stage, not implementation.
- Use Ponytail to remove over-engineering and keep proposals proportional.
- Run the smallest useful checks. Record local evidence separately from CI and unverified claims.

## 3. Work phases

### Phase 0 — Setup and baseline (parallel)

1. Record branch, commit, working tree state, tool versions and available services.
2. Read the controlling documents:
   - `PROJECT-STATUS.md`, `SESSION-HANDOVER.md`, `docs/planning/MASTER-PROGRAMME.md`
   - `README.md`, `ROADMAP.md`, `docs/requirements/PRD.md`
   - `docs/architecture/TECHNICAL-ARCHITECTURE.md`, `docs/architecture/ARCHITECTURE.md`
   - execution rules, decision log and technology register
   - `docs/operations/OWNER-ACTIONS.md`, release runbooks and operating procedures
3. Refresh the project map with deterministic Graphify only. No model backend.

Exit: baseline recorded and source-of-truth documents read.

### Phase 1 — Install and apply the three skills

1. **OpenSpec**
   - Use the exact project version, 1.16.1. Do not upgrade to 2.3.0.
   - Install the CLI in a temporary tool folder, not as a product dependency.
   - Use the existing generated project skills under `.agents/skills`, `.claude/skills` and `.opencode/skills`; do not hand-edit them.
   - Run `openspec validate --all --strict` and use the proposal/apply rules from the skill.
2. **Graphify**
   - Install pinned `graphifyy` 0.9.120 in a temporary tool folder from the reviewed source.
   - Read and install the official `graphify` skill instructions for this session.
   - Verify the local graph and run `query`, `path`, `explain` or `section` on review questions.
3. **Ponytail**
   - Fetch the reviewed upstream at a pinned commit; do not run its installer or enable hooks.
   - Read its skill files, copy the safe skill text, and record version, source, licence and commit.
   - Apply its over-engineering checks to the review and proposals.
4. Save the skills to the Freebuff account only if the content is reviewed and safe. Keep source-qualified names to avoid collisions.

Exit: each skill is installed or its exact blocker is recorded. Commands and outputs are saved as evidence.

### Phase 2 — Understand the product and code (parallel)

1. Map the workspace packages: core/CLI/TUI, web UI and website.
2. Use Graphify to locate:
   - entry points and process lifecycle
   - controller, scheduler, store and migrations
   - API authentication, pairing and remote access
   - worker sandbox and execution adapters
   - provider, account, key and spending controls
   - review, merge, Git and GitHub boundaries
   - learning packs, plugin and skill intake
   - packaging, SEA, CI, website and release scripts
3. Read the key source files identified by the graph, plus their tests.
4. Read open OpenSpec changes, the latest gap-analysis change, recent evidence and release/readiness reports.
5. Reconcile claims in status and roadmap against code, specs and current checks.

Exit: an architecture and capability map with file links, plus a list of claimed versus verified capabilities.

### Phase 3 — Run verification gates

1. Install dependencies from the lockfile only if needed.
2. Run focused checks first: boundary check, typecheck and OpenSpec strict validation.
3. Run the main test suite where time allows. Split long work into short commands and record pass/fail/skip totals.
4. Run release checks, secret scan, SBOM or packaging checks that are local and safe.
5. Record failures, pre-existing issues and commands that could not run.

Exit: a current gate table, separate from historical status claims.

### Phase 4 — Production-grade gap review

Review against these areas. For each area, look for missing controls, false claims, unsafe defaults, single points of failure and missing evidence.

1. Release and product readiness: versioning, tags, install, upgrade, rollback, supported platforms, first-run and uninstall.
2. Security and trust: loopback auth, token handling, remote pairing, secret storage, sandbox escape risk, path traversal, plugin and skill intake, redaction, supply chain and licence gates.
3. Reliability and recovery: process crashes, SQLite migrations and backup, worker retries, lease/fencing, queue recovery, watchdog failure and data integrity.
4. API and UI completeness: exposed versus used APIs, error handling, pagination, streaming, UI states, accessibility and mobile layout.
5. Execution and Git safety: worker isolation, command injection, hooks, merge gates, protected branches, push/force controls and audit trail.
6. Cost and provider controls: fail-closed free-only mode, provider quotas, key rotation, no same-provider account failover, telemetry-free claims.
7. Operations and observability: logs, redaction, health checks, diagnostics, resource limits, retention and runbooks.
8. Quality gates: tests, typecheck, lint, CI matrix, OpenSpec validation, performance, website build and docs accuracy.
9. Ecosystem and learning features: pack compatibility, trust boundaries, storage lifecycle, offline use, progress data, content quality and owner gates.
10. Documentation and ownership: stale claims, unclear blockers, missing decision records and release acceptance gaps.

For each finding, record:
- severity: Critical / High / Medium / Low
- evidence with file and line, command result or spec link
- impact and affected users
- existing control or compensating factor
- recommended fix
- acceptance test or evidence needed
- effort and owner/dependency
- whether it is already tracked, owner-blocked, or new

Exit: numbered findings ranked by severity, with no unsupported claim.

### Phase 5 — Propose fixes and improvements

1. Separate immediate safe fixes from larger work and owner-only decisions.
2. Convert each new gap into a small, testable recommendation. Prefer the smallest change that closes the risk.
3. Tie each product or architecture change to a proposed OpenSpec change and required ADR update when applicable.
4. Add a 30/60/90-day sequence or release-gate view.
5. Apply Ponytail checks: remove duplicate work, avoid new dependencies, reuse existing controls.
6. Update the plan with actual results.

Exit: prioritized fix roadmap, quick wins, owner decisions and release criteria.

### Phase 6 — Deliverables and final check

Write:
- `docs/research/evidence/production-readiness-2026-12-18/REPORT.md`
- `docs/research/evidence/production-readiness-2026-12-18/EVIDENCE.md` (commands, versions, commits, limits)
- optional skill setup record under the same folder.

Run checks on the docs (links and spell/consistency as available), verify the working tree contains only intended files, and report what was checked and what remains unverified.

## 4. Deliverable quality bar

- Every material claim has a source link or test result.
- Severity is based on impact and likelihood, not on wording.
- Do not call the product production-ready unless the evidence supports it.
- Do not hide existing owner blockers or platform limits.
- Do not propose unnecessary new services, skills or dependencies.
- Keep all findings actionable and small enough for a future OpenSpec change.

## 5. Progress log

- 2026-12-18: Plan created. Next: Phase 0 baseline and Phase 1 skill setup.
- 2026-12-18: Phase 0 baseline captured (branch `freebuff/fae827f00fdd7c6d77e7c4dd`, HEAD `1320cf91`, no tags, clean tracked tree).
- 2026-12-18: Phase 1 completed. OpenSpec 1.16.1, Graphify 0.9.120 and reviewed Ponytail source installed under `/tmp/devweft-tools`; account skills saved; no product dependencies or repo files added for tooling.
- 2026-12-18: Phase 2 completed. Read project docs, specs, architecture/security decisions, evidence reports and source; verified graph leads against code. Confirmed stale README/status claims, token race, default worker network, missing backup/restore path and OpenSpec checklist drift.
- 2026-12-18: Phase 3 completed with limits. PASS: typecheck, OpenSpec strict validate (65/65), web build/tests, website build/tests, release check, secret scan, production npm audit. FAIL: lint (50 errors), watchdog suite (1 failure), R-N01 lifecycle stop-seam tests. `npm run check` did not finish because `serve-lifecycle.test.ts` hung after failing; full `npm test` totals were not obtained.
- 2026-12-18: Phase 4 completed. Ranked findings F1-F12 written to `REPORT.md`; commands, versions and limits written to `EVIDENCE.md`.
- 2026-12-18: Phase 5 completed. Proposed phased fixes, quick wins, OpenSpec changes and owner decisions are in `REPORT.md`.
- 2026-12-18: Phase 6 completed. Removed `.tmp-review/`; working tree contains only the new plan and evidence docs; no tracked files changed and no commit or push made.
- 2026-12-18 (follow-up): Release-readiness fixes implemented under OpenSpec change `release-readiness-fixes` (F1, F4, F5, F6, discovered-agent seed level root cause of F7, F8 docs + three archived changes). Three changes archived; `openspec validate --all --strict` 63/63. Targeted checks green (lint 0, typecheck 0, 41/41 targeted, website:test 191/0). Full `npm run check` had 4 pre-fix e2e failures (re-run green) and 7 container-limit failures (no `bwrap`, process-group kill). Live source run at L0 reached awaiting-review/reviewed for three tasks; Web UI not visually verified (browser policy). Detail in `docs/research/evidence/production-readiness-2026-12-18/FIXES.md`.
