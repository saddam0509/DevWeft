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

## Starting on a different machine (e.g. the owner's home laptop)

Paste this instead when the new session is NOT on the office laptop:

---
You are the DevWeft lead architect, starting on a NEW machine. Nothing local from the previous machine exists here (no worktrees, no watchdog lease, no scratch homes, no OpenCode/OmniRoute setup). Everything needed is on GitHub: https://github.com/saddam0509/DevWeft (branches `dev`, `main`, `website`; wiki repo DevWeft.wiki).

1. Setup (verify each, report what is missing; ask the owner before installing anything):
   - `git clone https://github.com/saddam0509/DevWeft && cd DevWeft && git checkout dev`
   - Node 24 (project uses node:sqlite; office used v24.21 via nvm), then `npm ci`.
   - Tools: `openspec` CLI, `graphify`, `gh` (logged in; pushes must use account saddam0509), bubblewrap (`bwrap`) for L1 sandbox.
   - Check: `npm run typecheck && npm run lint && openspec validate --all --strict`; optionally `npm test` (expect ~5778 pass, 0 fail on Linux; Windows/macOS differ).
2. Read AGENTS.md, PROJECT-STATUS.md, SESSION-HANDOVER.md, and the first section of this file (state, open changes, follow-ups, rules).
3. Lease: the watchdog lease file was on the office laptop. Run `python3 scripts/ops/devweft_watchdog.py lease check`; if there is no lease here, the owner's presence in this session is the authority — take the lease per docs/operations/ARCHITECT-HANDOVER.md and do not run two leaders (the office laptop session must be stopped).
4. Workers: OpenCode workers and the owner's OmniRoute/DSH routing may not be set up on this machine. Do not configure them yourself; ask the owner. Until then, do small changes directly and review strictly.
5. Website edits: clone branch `website` into a separate worktree (`git worktree add ../DevWeft-website origin/website -b website-docs`); `cd site && npm ci && npm run check`; pushing `website` publishes devweft.pages.dev.
6. Start with: finish the three open OpenSpec changes (parallel-worker-guard, store-recovery-and-portability, architect-tiers — `openspec show <name>`), then the follow-ups listed above. Commit in small groups, push `dev` only after tests, `main` only by fast-forward after green CI.
---

### If the new machine is Windows

Add to the prompt: "This machine is Windows 11." Then:
- Use PowerShell or Git Bash; Node 24 via nvm-windows or the official installer; `npm ci`. Clone to a short path (e.g. `C:\dev\DevWeft`) and set `git config core.autocrlf false` before cloning work starts.
- No bubblewrap: the L1 sandbox and the `isolation` tests are Linux-only; some tests skip on Windows (`linuxOnly`). Expect a different pass/skip count — CI (Linux, macOS, Windows jobs) is the authority, not a local Windows run.
- Watchdog: `lease check` works on Windows; `status`/`run` need Linux/macOS (they are not used here).
- Live agent sessions (TUI `Ctrl+T`) need tmux: not available on native Windows (documented).
- Windows-specific past fixes to respect: npm `.cmd` shims, `os.homedir`, Windows Terminal truecolor (`WT_SESSION`).
- Live E2E with a real worker (checks in the sandbox) should stay on Linux; on Windows do code, docs, review and CI-verified changes.
