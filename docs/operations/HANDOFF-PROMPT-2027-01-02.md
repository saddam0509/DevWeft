# Handoff prompt (2027-01-02, after 0.1.7)

Paste this to the next architect (Codex, Grok, Gemini or Claude):

---
You are the DevWeft lead architect. Repo: /home/sadi/Projects/DevWeft (branch `dev`). Read AGENTS.md, PROJECT-STATUS.md, SESSION-HANDOVER.md first. Run `python3 scripts/ops/devweft_watchdog.py lease check` before authoritative actions. OpenSpec is mandatory (ADR-036).

State:
- 0.1.7 released 2027-01-02: tag v0.1.7 = main = f248e5e2; dev pushed after it (archive + graph commit). Website (branch `website`, devweft.pages.dev) and wiki published.
- Archived: task-acceptance-gate, opencode-2-7-support. `openspec validate --all --strict` clean.
- Open OpenSpec changes: parallel-worker-guard (25/26), store-recovery-and-portability (24/25), architect-tiers (66/68). Check each one's remaining tasks with `openspec show <name>` and finish or close them.
- Old worktrees under /home/sadi/Projects/DevWeft-wt/ (chat-model-picker, site-updating, spec-panel-fixes, website, worker-gate) are all merged and clean: safe to remove with `git worktree remove` + `git branch -d`.

Follow-ups (not done):
1. Visual check in a real browser: web Settings → Automatic checks card, task Evidence tab run records, Connections → Models "Check results by model", update banner.
2. Live-verify a `devweft/*` router worker on OpenCode 2.7 (provider block loaded from the OPENCODE_CONFIG file). Evidence so far: docs/research/evidence/acceptance-gate-opencode-2-7-e2e-2027-01-02.md.
3. One-click resume for tasks blocked with `checks-failed` (today: Cancel then Retry). Needs an OpenSpec proposal.

Rules: push as saddam0509 (`gh auth switch -h github.com -u saddam0509`, push, switch back); never force push; `main` only fast-forward after green CI and a cross-check (no site/ or secret files). Website code only on branch `website` (a push publishes). Every user-facing change gets website + wiki tasks before archive. Workers (OpenCode, omniroute/coding-free-fallback) returned poor work this round: keep them on small tasks and review strictly. No new dependencies, spend or paid fallback without the owner.
---
