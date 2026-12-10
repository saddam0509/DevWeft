# DevWeft agent instructions

Start with [PROJECT-STATUS.md](PROJECT-STATUS.md) and [SESSION-HANDOVER.md](SESSION-HANDOVER.md). Read README, product vision, PRD, architecture, execution rules, decision log and technology register before proposing changes. Confirmed requirements take precedence over proposals. Do not interpret candidate repositories as approved dependencies.

## OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md))

No new feature, behaviour or architectural change starts without an approved OpenSpec change. This applies in every session, worktree and stage.

1. **Propose:** `/opsx:propose` (Claude Code) or `/opsx-propose` (OpenCode) creates `openspec/changes/<name>/` with proposal, delta specs, design and tasks. Follow the rules in `openspec/config.yaml`: trace to PRD ids, ADRs, GitHub issue and EXECUTION.md scenarios.
2. **Approve:** stop after proposing. Apply only once the lead architect has approved, plus the owner when the proposal requires it (new dependency, ADR change, spend, install, GitHub settings).
3. **Apply:** `/opsx:apply` (`/opsx-apply`) in the change's own worktree and branch (`docs/spec-<change>` for specs, `task/<id>-<slug>` for code); targeted tests; tick tasks.
4. **Validate and review:** `openspec validate <change> --strict`; the lead architect reviews against the specs and ADRs.
5. **Archive:** `/opsx:archive` (`/opsx-archive`) after review; then `openspec validate --all --strict` must be clean.

Exempt: typo and link fixes, PROJECT-STATUS/SESSION-HANDOVER updates, research evidence. Do not hand-edit the generated `.claude/` and `.opencode/` OpenSpec files; refresh them with `openspec update`.

Roles: Claude is lead architect, planner, coordinator and reviewer. Agent Manager delegates parallel sessions, one session and worktree per change. OpenCode workers draft specs, implement, test and correct, using the owner's existing OmniRoute/DSH free-model routing. GitHub holds history and issues. Do not modify OmniRoute, DSH or global OpenCode configuration, add paid fallback, or build another orchestration layer.

## Development operating model (ADR-036, ADR-037)

- **Cycle:** plan → specify (OpenSpec) → delegate → implement → test → review → correct → approve → integrate → next task. The lead architect reviews the actual diff and reruns the checks. A worker's report or a passing `openspec validate` is never enough to approve.
- **Lead architect (Claude):** writes each phase's proposals, shared contracts and acceptance criteria, approves routine plans, delegates through Agent Manager, reviews, integrates, refreshes Graphify, maintains status, handover and GitHub issues, and pushes at checkpoints. Corrections are delegated to the worker; the architect fixes only small, precise items.
- **Standby architects (Codex CLI, then Cursor CLI):** the watchdog fails over to them automatically and hands back to Claude ([ADR-040](docs/decisions/ADR-040-ARCHITECT-FAILOVER.md), drill evidence in [failover evidence](docs/research/evidence/agent-manager-architect-failover.md)). The single lease is the watchdog lease file; run `scripts/ops/devweft_watchdog.py lease check` before any authoritative action. Only one leader at a time.
- **Queue (ADR-039):** the Agent Manager task list. Work is `IMPL <id>` (worker claims and finishes) plus `REVIEW <id>` (architect only, finished after review and integration); downstream tasks depend on the REVIEW task. One worker session per `IMPL` task, following [WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md). Owner items go to [OWNER-ACTIONS](docs/operations/OWNER-ACTIONS.md) and never stop other work.
- **Model allocation (Claude Code subagents):** opus for architecture, security, hard debugging and high-risk review; sonnet for routine planning and review; haiku for logs, doc checks and admin; deterministic tools first. Workers use only `omniroute/coding-free-fallback`; any other model fails closed.
- **Workers (OpenCode, `omniroute/coding-free-fallback`):**
  - Start from a worktree the architect created from the verified local integration baseline. Do not trust Agent Manager's default base.
  - Edit only the files the task allows.
  - Load the skills the task names from [SKILLS.md](docs/technology-register/SKILLS.md).
  - Use `graphify query` or `graphify section` before reading files.
  - Save progress to disk as you go. Never commit, push or edit shared contracts, ADRs, status or handover files.
- **Every delegated task states:** id; phase; objective and scope; OpenSpec change and spec references; PRD and ADR ids; GitHub issue; dependencies; files allowed; skills; Graphify starting queries; security and architecture constraints; tests or checks; acceptance criteria; deliverables; reporting format.
- **Concurrency:** no fixed worker count ([ADR-039](docs/decisions/ADR-039-DEVELOPMENT-OPERATIONS.md)): start workers for the ready tasks, limited by free RAM and CPU, provider limits, worker context use and review load. Never spawn workers just to reach a count.
- **Context and quota:**
  - When a worker nears context exhaustion, keep its saved files, record what remains, and continue in the same or a fresh session without repeating analysis.
  - A provider quota stop: pause safely and resume later, with no retry loops and no paid fallback.
  - A configuration or permission error is escalated.
- **Supervision and cleanup ([watchdog](docs/operations/ARCHITECT-HANDOVER.md#development-watchdog)):**
  - A deterministic watchdog (`scripts/ops/devweft_watchdog.py`, zero tokens) watches workers, the queue, memory and orphaned processes, and messages the lease holder only when a decision is needed.
  - On a watchdog message, follow [WORKER-PROCEDURE § Recovery](docs/operations/WORKER-PROCEDURE.md#recovery-architect): revive, resume or replace the worker, at most twice per task, then escalate.
  - After a worker's change is reviewed and integrated, `kill` its session, then `archive` it. Archive alone leaves the process running.
  - Before launching workers, run `devweft_watchdog.py status` and respect its memory launch policy.
  - Pause the watchdog (`pause "<reason>"`) whenever development is intentionally paused; `resume` when approved work restarts.
- **Git:**
  - Local integration branch: `docs/foundation` (M0 and M1; reviewed product code also merges here until `ai/integration` is created).
  - Commit reviewed work in meaningful groups that name the task and OpenSpec change.
  - Push (never force) at feature, milestone or phase checkpoints, after validation and a secrets check.
  - `main` changes only with owner approval.
- **CI gate:** when CI exists (M1), it runs `openspec validate --all --strict` on every pull request (ADR-028/036).
- **Escalate to the owner only for:** a product requirement that needs clarifying, a decision beyond the approved scope, spending, a new dependency or external service, a security-sensitive setting, a destructive action, or a blocker that existing tools cannot resolve. Application development was authorised on 2026-12-09 under the integration-first strategy (ADR-038); ordinary phase transitions need no further owner approval.

## General rules

- Deliver the smallest change satisfying the task; do not repeat repository-wide analysis or expensive model tests without a concrete reason.
- Use existing standards and scoped context. Select relevant skills only. Do not auto-install unreviewed skills or execute third-party setup scripts.
- Preserve project state and handovers; record exact task, scope, evidence, commits, blockers and unknowns. Do not claim unverified implementation.
- Respect user-approved provider, billing, permissions and Git scopes. Never expose credentials, private logs or customer code in this public repo.
- Work in dedicated branches/worktrees; no autonomous merge to main, destructive Git operations or production deploys.
- Use targeted deterministic tests and risk-based integration gates. Avoid duplicate work and unnecessary token use.
- For research, link primary sources; record licences, source versions and limitations. Do not embed restricted source without approval.
- Update documentation and decision records with actual changes. Flag unresolved choices instead of inventing approval.

At every agreed decision checkpoint, update the decision register, research evidence, PROJECT-STATUS.md and SESSION-HANDOVER.md. Resume from the current decision; do not repeat completed discovery. Option C (modular reuse) is approved; individual dependency selection remains open.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

When the user types `/graphify`, use the installed graphify skill or instructions before doing anything else.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- Dirty graphify-out/ files are expected after hooks or incremental updates; dirty graph files are not a reason to skip graphify. Only skip graphify if the task is about stale or incorrect graph output, or the user explicitly says not to use it.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.

DevWeft rules for graphify ([ADR-037](docs/decisions/ADR-037-GRAPHIFY-AND-SKILLS.md)):
- The graph is built locally and deterministically (`graphify update .`): no LLM backend, no cloud, no API keys. Do not run `graphify extract` with a model backend, `graphify add`, or any export that pushes data.
- Verify every graph finding against the source file and line before relying on it.
- Workers never commit `graphify-out/`; they may run `graphify update .` locally for their own use. The lead architect refreshes and commits `graph.json` and `GRAPH_REPORT.md` after integrating work and at phase completion.
