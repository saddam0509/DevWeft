## Why

In the real OpenCode re-run (2026-12-13, task `sub-1`), `git commit` failed inside the sandbox with "Author identity unknown": L1 hides home, including `~/.gitconfig`. The agent improvised its own identity with `-c user.name=…`. Commits made by agents should carry one consistent, clearly-agent identity without the agent having to invent one.

## What Changes

- The worker environment of every task attempt sets `GIT_AUTHOR_NAME`/`GIT_COMMITTER_NAME` to `DevWeft Worker` and `GIT_AUTHOR_EMAIL`/`GIT_COMMITTER_EMAIL` to `worker@devweft.invalid`.
- An account's configured environment may override these values. Environments that are not task attempts are unchanged.

## Impact

- `execution/index.ts` (`buildWorkerEnv`), plus a test in `execution.test.ts`.
- Register R-L04; Gate C.
