#!/usr/bin/env python3
"""Lease-checked git for the DevWeft lead architect (OA-23, R-B05).

The owner approved (2026-12-13) that whichever architect holds the lease
(Claude, Codex or Grok) may commit, merge and non-force push
`docs/foundation` and `website` without a per-command confirmation.
This helper is the one command a Codex rule allows. It is installed
outside the repository (~/.local/bin/devweft-lease-git), so a sandboxed
agent that can write the repository cannot widen it; reinstall it from
this source after review.

    devweft-lease-git add    <dir> <path>...
    devweft-lease-git commit <dir> -m <message>
    devweft-lease-git merge  <dir> <branch> -m <message>     (always --no-ff)
    devweft-lease-git push   docs/foundation|website          (never forced)

<dir> is the main checkout or one worktree directly under the worktrees
root. Commits and merges land only on docs/foundation, website or a
task/* branch; never on main. Every command first requires
`devweft_watchdog.py lease check` to name the caller as holder with
`instructions: matched`. The repository's own hooks (the lease git-guard)
still run.

Run the tests: python3 -m unittest scripts.ops.test_devweft_lease_git
"""

import os
import re
import subprocess
import sys

REPO = "/home/sadi/Projects/DevWeft"
WORKTREES = "/home/sadi/Projects/DevWeft-worktrees"
WATCHDOG = os.path.join(REPO, "scripts", "ops", "devweft_watchdog.py")
PUSH_BRANCHES = ("docs/foundation", "website")
BRANCH_RE = re.compile(r"^(docs/foundation|website|task/[A-Za-z0-9][A-Za-z0-9._/-]*)$")


class Refused(Exception):
    pass


def check_dir(d):
    real = os.path.realpath(d)
    if real == REPO:
        return real
    if os.path.dirname(real) == WORKTREES and os.path.basename(real) not in ("", ".", ".."):
        return real
    raise Refused(f"directory must be {REPO} or directly under {WORKTREES}: {d}")


def check_branch(name, allowed=BRANCH_RE):
    if not allowed.match(name) or ".." in name or name.endswith((".lock", "/")):
        raise Refused(f"branch not allowed: {name}")
    return name


def check_message(args):
    if len(args) != 2 or args[0] != "-m" or not args[1].strip():
        raise Refused("expected exactly: -m <message>")
    return args[1]


def git(d):
    return ["git", "-C", d, "-c", "core.fsmonitor=false"]


def plan(argv, current_branch):
    """Return the git argv lists to run, or raise Refused.

    current_branch(dir) -> the branch checked out in dir.
    """
    if not argv:
        raise Refused("no subcommand")
    cmd, rest = argv[0], argv[1:]
    if cmd == "push":
        if len(rest) != 1 or rest[0] not in PUSH_BRANCHES:
            raise Refused(f"push takes exactly one of: {', '.join(PUSH_BRANCHES)}")
        b = rest[0]
        return [git(REPO) + ["push", "origin", f"refs/heads/{b}:refs/heads/{b}"]]
    if cmd not in ("add", "commit", "merge") or not rest:
        raise Refused("subcommand must be add, commit, merge or push")
    d = check_dir(rest[0])
    target = check_branch(current_branch(d))
    if cmd == "add":
        paths = rest[1:]
        if not paths or any(p.startswith("-") for p in paths):
            raise Refused("add takes one or more paths, no options")
        return [git(d) + ["add", "--"] + paths]
    if cmd == "commit":
        return [git(d) + ["commit", "-m", check_message(rest[1:])]]
    # merge
    if len(rest) < 2:
        raise Refused("merge takes <dir> <branch> -m <message>")
    source = check_branch(rest[1])
    if source == target:
        raise Refused("cannot merge a branch into itself")
    return [git(d) + ["merge", "--no-ff", source, "-m", check_message(rest[2:])]]


def current_branch(d):
    r = subprocess.run(["git", "-C", d, "symbolic-ref", "--short", "HEAD"], capture_output=True, text=True, env=clean_env())
    if r.returncode != 0:
        raise Refused(f"no branch checked out in {d}")
    return r.stdout.strip()


def clean_env():
    # Caller-set GIT_* variables (GIT_DIR, GIT_SSH_COMMAND, ...) could redirect or run code.
    return {k: v for k, v in os.environ.items() if not k.startswith("GIT_")}


def lease_ok():
    r = subprocess.run([sys.executable, WATCHDOG, "lease", "check"], capture_output=True, text=True)
    return r.returncode == 0 and "instructions: matched" in r.stdout


def main(argv):
    try:
        if not lease_ok():
            raise Refused("lease check failed: you must hold the lease with instructions: matched")
        commands = plan(argv, current_branch)
    except Refused as e:
        print(f"devweft-lease-git: refused: {e}", file=sys.stderr)
        return 2
    for c in commands:
        r = subprocess.run(c, env=clean_env())
        if r.returncode != 0:
            return r.returncode
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
