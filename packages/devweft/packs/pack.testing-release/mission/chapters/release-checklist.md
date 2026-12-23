# Release with a checklist and a way back

Goal: change the program safely, knowing how to undo the change.

## The idea

Releases go wrong when steps live in memory. A short checklist plus a **rollback plan** turns a risky moment into a routine.

## Steps

1. New rule: discount becomes 15% for orders of 50.00 or more. Write the failing tests first: 5000 cents should give 4250, and 4999 should give 4499.
2. Change `total` until all tests pass, including the old ones.
3. Create `CHANGELOG.md` with a `1.1.0` entry in words a customer understands.
4. Create `RELEASE.md`:
   - tests pass on a clean tree
   - backup made and hash recorded
   - changelog updated
   - commit and tag `v1.1.0`
   - smoke check: run one real calculation
   - rollback: `git switch --detach v1.0.0`, confirm tests pass, then fix forward on a branch
5. Follow your checklist line by line.

## Evidence

Verify checks that `RELEASE.md` exists. Enter `RELEASE.md`.

## Common mistakes

- Releasing late in the day with nobody able to watch.
- "Rollback" that nobody has ever tried.
- Forgetting that rolling back code does not roll back changed data.
- Ticking boxes without running the step.

## Recap

Test, back up, release, check, and know the way back.
