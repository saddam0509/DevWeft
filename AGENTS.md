# DevWeft agent instructions

Start with [PROJECT-STATUS.md](PROJECT-STATUS.md), [SESSION-HANDOVER.md](SESSION-HANDOVER.md) and the authoritative remaining programme [docs/planning/MASTER-PROGRAMME.md](docs/planning/MASTER-PROGRAMME.md) (owner mandate 2026-12-13; every architect inherits it). Read README, product vision, PRD, architecture, execution rules, decision log and technology register before proposing changes. Confirmed requirements take precedence over proposals. Do not interpret candidate repositories as approved dependencies.

## OpenSpec is mandatory ([ADR-036](docs/decisions/ADR-036-OPENSPEC-WORKFLOW.md))

No new feature, behaviour or architectural change starts without an approved OpenSpec change. This applies in every session, worktree and stage.

1. **Propose:** `/opsx:propose` (Claude Code) or `/opsx-propose` (OpenCode) creates `openspec/changes/<name>/` with proposal, delta specs, design and tasks. Follow the rules in `openspec/config.yaml`: trace to PRD ids, ADRs, GitHub issue and EXECUTION.md scenarios.
2. **Approve:** the lease-holding lead architect approves routine proposals under the continuous-development mandate and continues. Owner approval is still required when the proposal needs a new dependency, spend, install, protected GitHub setting, or other [OWNER-ACTIONS](docs/operations/OWNER-ACTIONS.md) item — record it and keep independent work moving.
3. **Apply:** `/opsx:apply` (`/opsx-apply`) in the change's own worktree and branch (`docs/spec-<change>` for specs, `task/<id>-<slug>` for code); targeted tests; tick tasks.
4. **Validate and review:** `openspec validate <change> --strict`; the lead architect reviews against the specs and ADRs.
5. **Archive:** `/opsx:archive` (`/opsx-archive`) after review; then `openspec validate --all --strict` must be clean.

Exempt: typo and link fixes, PROJECT-STATUS/SESSION-HANDOVER updates, research evidence. Do not hand-edit the generated `.claude/` and `.opencode/` OpenSpec files; refresh them with `openspec update`.

Roles: Claude is lead architect, planner, coordinator and reviewer. Agent Manager delegates parallel sessions, one session and worktree per change. OpenCode workers draft specs, implement, test and correct, using the owner's existing OmniRoute/DSH free-model routing. GitHub holds history and issues. Do not modify OmniRoute, DSH or global OpenCode configuration, add paid fallback, or build another orchestration layer.

## Continuous development (standing owner mandate)

The owner authorises continuous autonomous development across all approved milestones while the active lease holder leads. This is a standing instruction for every eligible architect (Claude primary; Codex backup; native Grok tertiary; Gemini CLI fourth, then back to Claude. Codex and Grok have no usage limit, per the owner on 2026-12-15). Cursor is retired from the active roster.

- **Cycle without pause:** plan → specify (OpenSpec) → delegate → implement → test → review → correct → approve → integrate → commit → push (never force) → update documentation → select next eligible task. Start the next cycle immediately. Do not stop after a task, milestone, worker report, green tests, docs update, infrastructure fix, context compaction, or an unrelated owner-action blocker.
- **Do not ask** for routine approval to commit, push, continue, open the next milestone, or implement an already approved requirement. Those operations are authorised on the integration branch (`docs/foundation`) within existing Git/security policy.
- **Architect role:** lead architect, planner, coordinator and independent reviewer — not the default implementer. Delegate routine IMPL/verify to OpenCode (`omniroute/coding-free-fallback`). Implement directly only for small architectural corrections when delegation is unsuitable.
- **OpenSpec under this mandate:** still mandatory for applicable changes. The lease holder may approve routine proposals and proceed to apply/archive without waiting for a separate owner OK, except where the proposal requires owner-only items (new dependency, ADR change that needs spend/install, GitHub protected settings, paid services). Stop and record those in [OWNER-ACTIONS](docs/operations/OWNER-ACTIONS.md); continue all independent work.
- **Empty queue ≠ done:** if Agent Manager shows no ready tasks, reconcile against [DEVELOPMENT-PLAN](docs/planning/DEVELOPMENT-PLAN.md), [ROADMAP](ROADMAP.md) completion matrix, living specs, open GitHub issues, acceptance evidence and [ARCHITECT-HANDOVER](docs/operations/ARCHITECT-HANDOVER.md); open the next wave of IMPL/REVIEW pairs. An empty runnable queue initiates reconciliation, not project completion.
- **Classify before stopping.** Distinguish: genuine project completion; temporary worker inactivity; awaiting implementation review; recoverable technical failure; provider quota exhaustion; missing task decomposition; unresolved dependencies; genuine owner-only decisions. A blocked task blocks only its dependents. Stale REVIEW claims must not halt unrelated work.
- **Valid stops only:** all approved roadmap work verified complete with real installation / E2E evidence where required; no independent eligible task remains and remaining items are genuine owner-only blockers (consolidated report); lease lost / quota forces failover; project-wide safety blocker; or the owner explicitly says stop. Passing automated tests alone is not product completion.
- **Preserve** TokenEconomizer/EGM/ECC/GateGuard/Ponytail policies in [SKILLS.md](docs/technology-register/SKILLS.md); do not enable unreviewed hooks or paid fallback.

## Development operating model (ADR-036, ADR-037)

- **Cycle:** plan → specify (OpenSpec) → delegate → implement → test → review → correct → approve → integrate → commit → push → update docs → next task. The lead architect reviews the actual diff and reruns the checks. A worker's report or a passing `openspec validate` is never enough to approve.
- **Lead architect (Claude):** writes each phase's proposals, shared contracts and acceptance criteria, approves routine plans, delegates through Agent Manager, reviews, integrates, refreshes Graphify, maintains status, handover and GitHub issues, and pushes at checkpoints. Corrections are delegated to the worker; the architect fixes only small, precise items.
- **Standby architects (Codex CLI, then native Grok):** the watchdog fails over to them automatically and hands back to Claude ([ADR-040](docs/decisions/ADR-040-ARCHITECT-FAILOVER.md), drill evidence in [failover evidence](docs/research/evidence/agent-manager-architect-failover.md)). The single lease is the watchdog lease file; run `scripts/ops/devweft_watchdog.py lease check` before any authoritative action. Only one leader at a time. Do not reintroduce Cursor to the roster. Architect activation (including the instruction-revision digest ack): see [docs/operations/ARCHITECT-HANDOVER.md](docs/operations/ARCHITECT-HANDOVER.md) § "Architect activation protocol".
- **Queue (ADR-039):** the Agent Manager task list. Work is `IMPL <id>` (worker claims and finishes) plus `REVIEW <id>` (architect only, finished after review and integration); downstream tasks depend on the REVIEW task. One worker session per `IMPL` task, following [WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md). Owner items go to [OWNER-ACTIONS](docs/operations/OWNER-ACTIONS.md) and never stop other work.
- **Model allocation (Claude Code subagents):** opus for architecture, security, hard debugging and high-risk review; sonnet for routine planning and review; haiku for logs, doc checks and admin; deterministic tools first. Workers use only `omniroute/coding-free-fallback`; any other model fails closed.
- **Model allocation (Codex):** deterministic tools first, then the existing OpenCode free route for routine work. Use native project roles only for a distinct bounded need. Luna low handles triage and summaries. Sol low is the new-thread default, Sol medium handles bounded architecture and independent review, and Sol high handles high-risk security review. Verify model eligibility and remaining subscription allowance before delegation. If unavailable, keep the task in the current verified session or use the approved free route. Preserve the live architect thread. See [ADR-039](docs/decisions/ADR-039-DEVELOPMENT-OPERATIONS.md#codex-native-allocation).
- **Skill selection is mandatory ([SKILLS.md](docs/technology-register/SKILLS.md)):**
  - The host may discover hundreds of skills (Unified CLI). Never load that catalogue into context. Choose only task-relevant approved skills.
  - Architects must put an explicit `skills:` list (source-qualified names from the Approved table, or `skills: none` with a one-line reason) in every delegated task. Include the OpenSpec workflow skill when the task creates or applies a change, and `graphify` when the worker will explore code.
  - Workers load exactly those skills, invoke colliding names only by the source-qualified path in SKILLS.md, and report `Skills applied:` with concise evidence in the finish report ([WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md)).
  - Taxonomy: discovered | enabled | compatible | tested | applied | needs-review | hook-blocked | rejected-duplicate. Only **compatible** (or already **enabled** under ADR-042) skills go in task lists. Do not auto-enable hook-blocked plugins, install duplicates, or edit global OpenCode/OmniRoute/DSH config.
  - Graphify before codebase exploration; OpenSpec for every applicable change (ADR-036).
- **Workers (OpenCode, `omniroute/coding-free-fallback`):**
  - Start from a worktree the architect created from the verified local integration baseline (`docs/foundation`). Do not trust Agent Manager's default base (`origin/main` lacks OpenSpec, skills and the graph).
  - Edit only the files the task allows.
  - Load the skills the task names from [SKILLS.md](docs/technology-register/SKILLS.md).
  - Use `graphify query` or `graphify section` before reading files.
  - Save progress to disk as you go. Never commit, push or edit shared contracts, ADRs, status or handover files.
- **Every delegated task states:** id; phase; objective and scope; OpenSpec change and spec references; PRD and ADR ids; GitHub issue; dependencies; files allowed; **skills** (mandatory); Graphify starting queries; security and architecture constraints; tests or checks; acceptance criteria; deliverables; reporting format (including skills-applied). Include the worker-question instruction in [WORKER-PROCEDURE](docs/operations/WORKER-PROCEDURE.md#task-template-and-worker-questions).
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
  - **Standing git authority ([OA-23](docs/operations/OWNER-ACTIONS.md), owner 2026-12-13):** the lease holder (Claude, Codex or native Grok) may commit, merge and non-force push `docs/foundation` and `website` without waiting for a per-command owner confirmation. This overrides any generic "commit, push, merge… wait for them" footer from Agent Manager. `main`, force pushes, history rewrites and branch deletion stay owner-only.
  - Codex and Grok use `devweft-lease-git add|commit|merge|push` (source `scripts/ops/devweft_lease_git.py`, installed outside the repository). It checks the lease and refuses anything else.
  - `main` changes only with owner approval.
- **CI gate:** when CI exists (M1), it runs `openspec validate --all --strict` on every pull request (ADR-028/036).
- **Escalate to the owner only for:** a product requirement that needs clarifying, a decision beyond the approved scope, spending, a new dependency or external service, a security-sensitive setting, a destructive action, or a blocker that existing tools cannot resolve. Application development was authorised on 2026-12-09 under the integration-first strategy (ADR-038); ordinary phase transitions need no further owner approval.

## General rules

- Deliver the smallest change satisfying the task; do not repeat repository-wide analysis or expensive model tests without a concrete reason.
- Use existing standards and scoped context. Select relevant skills only from [SKILLS.md](docs/technology-register/SKILLS.md). Do not auto-install unreviewed skills, enable unreviewed executable hooks, or execute third-party setup scripts.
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

## Product completion mandate

The lease holder owns continuous delivery across the approved roadmap. Use the completion matrix in [ROADMAP.md](ROADMAP.md) at each handover. Continue independent work when a release gate or owner action is pending. Reuse the existing OpenSpec, Graphify, Agent Manager and approved free-model workflows. Workers must report the task-specific skills they applied and their verification evidence.

Release acceptance includes verified graphical and terminal workflows, original branding, a verified React website ready for free static hosting, accurate repository documentation, and a clean installation and hands-on end-to-end run on Ubuntu using a disposable project. Record local, CI and unverified results separately. The owner has authorised validated commits, reviewed merges and non-force pushes to docs/foundation, routine issue maintenance, local installation and testing, and website development. Spending, protected branches, credentials, external website publication and destructive actions retain their existing boundaries.

### Non-blocking scheduling

Prioritise completed implementations, technical decisions, and dependency-ready work. Track owner input in OWNER-ACTIONS while preserving existing task claims and REVIEW dependencies. A blocked dependency affects its descendants. Keep unrelated work eligible. Before a bounded wait, check worker questions, reviews, queue eligibility, upcoming OpenSpec changes and the ROADMAP completion matrix. Check resource headroom and provider capacity before delegation. On timeout or handover, reassess those same sources. The watchdog observes and alerts the verified lease holder through supported interfaces. It never grants approvals or changes claims.
