# Design: sequential-drafted-tasks

- Sync: when `drafted === 'model'`, pass `dependsOn: [previousTaskId]` through `deps.createTask` (extend its input type and the serve adapter that creates tasks; use the store's existing dependency field).
- Checkout: after the clone is created on a NEW task branch, for each dependency task in status `reviewed` (not integrated/approved-merge), run `git merge --no-ff --no-edit origin/task/<dep-branch>` in the clone with the hardened git runner; on failure run `git merge --abort` and append an event `dependency-merge-skipped` {dependency, reason}. Done in the serve layer that knows the task rows, not in the generic provider. A resumed checkout is untouched.
- New project: write `.gitignore` before the "Start project" commit only when it does not exist; stage it; commit no longer needs --allow-empty when the file is added.
- Platform: no differences.
