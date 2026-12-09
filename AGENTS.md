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
