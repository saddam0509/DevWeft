## Why

The owner approved OA-23 on 2026-12-13: the lease holder (Claude, Codex or native Grok) may commit, merge and non-force push `docs/foundation` and `website` without a per-command confirmation (R-B05). The owner had committed by hand three times for standby architects.

- **Codex:** it runs workspace-write with `.git` read-only, so every commit prompts.
- **Grok:** it obeyed an Agent Manager footer telling it to wait for the owner.
- **Plain Codex prefix rules are not safe:** `codex execpolicy check` shows that a rule for `git -C <repo> push origin docs/foundation` also allows `... --force` and `... docs/foundation main`.

## What Changes

- **AGENTS.md:** records the standing authority and its limits. `main`, force pushes, history rewrites and branch deletion stay owner-only.
- **New helper** `scripts/ops/devweft_lease_git.py`, installed as `~/.local/bin/devweft-lease-git`, outside the repository so a sandboxed agent cannot widen it. It accepts only `add`, `commit -m`, `merge --no-ff -m`, and `push` of `docs/foundation` or `website` (an explicit non-force refspec).
  - Directories: the main checkout or a direct worktree. Branches: `docs/foundation`, `website` or `task/*`.
  - It strips caller `GIT_*` variables, and every command first requires `lease check` to show the caller as holder with `instructions: matched`.
- **One Codex rule** allows that helper only.

## Impact

- `AGENTS.md`, `scripts/ops/devweft_lease_git.py` plus its unittest, CI unittest step; the owner's `~/.codex/rules/default.rules` (one line, owner-approved under OA-23).
- R-B05; ADR-040; OA-23.
