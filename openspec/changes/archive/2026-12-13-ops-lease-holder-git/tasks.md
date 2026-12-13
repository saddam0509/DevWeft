## 1. Lease-holder git

- [x] 1.1 Show that plain prefix rules are unsafe (`codex execpolicy check`: force push and extra `main` refspec allowed)
- [x] 1.2 Helper planner and unittests: refuses main, force, extra refspecs, amend, squash, options, foreign directories, `..` branches; strips `GIT_*`
- [x] 1.3 AGENTS.md standing authority
- [x] 1.4 Install the helper outside the repo and add one Codex rule; verify with `codex execpolicy check`
- [x] 1.5 Use the helper for a real lease-holder commit and push
