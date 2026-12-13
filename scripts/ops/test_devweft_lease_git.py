"""Tests for devweft_lease_git.py's command planner (no git is run).

Run: python3 -m unittest scripts.ops.test_devweft_lease_git -v
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import devweft_lease_git as lg  # noqa: E402

WT = os.path.join(lg.WORKTREES, "some-task")


def on(branch):
    return lambda d: branch


class Plan(unittest.TestCase):
    def refused(self, argv, branch="docs/foundation"):
        with self.assertRaises(lg.Refused):
            lg.plan(argv, on(branch))

    def test_push_allowed_branches_never_forced(self):
        for b in ("docs/foundation", "website"):
            (cmd,) = lg.plan(["push", b], on("x"))
            self.assertEqual(cmd[-3:], ["push", "origin", f"refs/heads/{b}:refs/heads/{b}"])
            self.assertFalse(any(a.startswith("+") or a in ("-f", "--force") for a in cmd))

    def test_push_refuses_main_force_and_extra_refspecs(self):
        for argv in (["push", "main"], ["push", "docs/foundation", "--force"], ["push", "docs/foundation", "main"],
                     ["push", "+docs/foundation"], ["push", "-f", "website"], ["push"]):
            self.refused(argv)

    def test_commit_on_allowed_branches(self):
        for branch, d in (("docs/foundation", lg.REPO), ("task/r-x", WT), ("website", WT)):
            (cmd,) = lg.plan(["commit", d, "-m", "msg"], on(branch))
            self.assertEqual(cmd[-3:], ["commit", "-m", "msg"])

    def test_commit_refused_on_main_or_odd_branch(self):
        self.refused(["commit", lg.REPO, "-m", "m"], branch="main")
        self.refused(["commit", WT, "-m", "m"], branch="feature/x")

    def test_commit_refuses_extra_options(self):
        for argv in (["commit", lg.REPO, "-m", "m", "--amend"], ["commit", lg.REPO, "--amend"],
                     ["commit", lg.REPO, "-m", ""], ["commit", lg.REPO]):
            self.refused(argv)

    def test_directory_must_be_repo_or_direct_worktree(self):
        for d in ("/tmp", lg.WORKTREES, os.path.join(WT, "nested"), "/home/sadi/Projects/Other"):
            self.refused(["commit", d, "-m", "m"])

    def test_add_takes_paths_only(self):
        (cmd,) = lg.plan(["add", WT, "a.ts", "b.md"], on("task/x"))
        self.assertEqual(cmd[-4:], ["add", "--", "a.ts", "b.md"])
        self.refused(["add", WT, "-A"], branch="task/x")
        self.refused(["add", WT], branch="task/x")

    def test_merge_is_no_ff_of_allowed_branch(self):
        (cmd,) = lg.plan(["merge", lg.REPO, "task/r-x", "-m", "Merge"], on("docs/foundation"))
        self.assertEqual(cmd[-5:], ["merge", "--no-ff", "task/r-x", "-m", "Merge"])
        self.refused(["merge", lg.REPO, "main", "-m", "m"])
        self.refused(["merge", lg.REPO, "docs/foundation", "-m", "m"])
        self.refused(["merge", lg.REPO, "task/x", "-m", "m", "--squash"])
        self.refused(["merge", lg.REPO, "task/../main", "-m", "m"])

    def test_unknown_subcommand(self):
        for argv in ([], ["reset", lg.REPO], ["rebase", lg.REPO]):
            self.refused(argv)

    def test_caller_git_env_is_stripped(self):
        os.environ["GIT_DIR"] = "/tmp/evil"
        try:
            self.assertNotIn("GIT_DIR", lg.clean_env())
        finally:
            del os.environ["GIT_DIR"]


if __name__ == "__main__":
    unittest.main()
