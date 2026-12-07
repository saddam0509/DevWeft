# DevWeft agent instructions

Start with [PROJECT-STATUS.md](PROJECT-STATUS.md) and [SESSION-HANDOVER.md](SESSION-HANDOVER.md). Read README, product vision, PRD, architecture, execution rules, decision log and technology register before proposing changes. Confirmed requirements take precedence over proposals. Do not interpret candidate repositories as approved dependencies.

- Deliver the smallest change satisfying the task; do not repeat repository-wide analysis or expensive model tests without a concrete reason.
- Use existing standards and scoped context. Select relevant skills only. Do not auto-install unreviewed skills or execute third-party setup scripts.
- Preserve project state and handovers; record exact task, scope, evidence, commits, blockers and unknowns. Do not claim unverified implementation.
- Respect user-approved provider, billing, permissions and Git scopes. Never expose credentials, private logs or customer code in this public repo.
- Work in dedicated branches/worktrees; no autonomous merge to main, destructive Git operations or production deploys.
- Use targeted deterministic tests and risk-based integration gates. Avoid duplicate work and unnecessary token use.
- For research, link primary sources; record licences, source versions and limitations. Do not embed restricted source without approval.
- Update documentation and decision records with actual changes. Flag unresolved choices instead of inventing approval.

At every agreed decision checkpoint, update the decision register, research evidence, PROJECT-STATUS.md and SESSION-HANDOVER.md. Resume from the current decision; do not repeat completed discovery. Option C (modular reuse) is approved; individual dependency selection remains open.
