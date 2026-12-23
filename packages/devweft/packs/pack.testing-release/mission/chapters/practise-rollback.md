# Rehearse a rollback

Goal: undo a release once while nothing is at stake.

## The idea

You will pretend `v1.1.0` has a fault reported by a customer. The calm order is: restore service first, investigate second.

## Steps

1. `git status` should be clean.
2. `git switch --detach v1.0.0` and run `node --test`. The old version works.
3. Return with `git switch -`.
4. Undo the release on the main line without rewriting history: `git revert <commit id of the 1.1.0 change>`. A revert adds a new commit that reverses an old one.
5. Run the tests again, then revert the revert (or restore your change) so the new rule is back.
6. Write `rollback-notes.md`: what you did, how long it took, and what would make it faster.

## Evidence

Confirm that you rolled back, checked the old version with tests, and wrote your notes.

## Common mistakes

- `git reset --hard` on shared history, which erases work others depend on.
- Debugging for an hour while users are still affected.
- Not writing down the cause, so the same fault returns. Add a test that would have caught it.

## Recap

Practised rollbacks are quick; untried ones are stressful. You now have tests, a baseline, a verified backup and a way back.
