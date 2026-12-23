# Hand the project over

Goal: review your own work as if you were a stranger, then record what you learned.

## The idea

A project is finished enough when someone else can clone it, run it and know its limits. The best test is a fresh copy, because it contains only what you committed.

## Steps

1. Run `git status`. It should say the tree is clean.
2. Make a fresh copy: `git clone . ../seed-swap-check`.
3. In that copy, follow only the README. Note every step you had to guess.
4. Fix the README in your original project and commit.
5. Update "Not done yet" with one or two honest limits, for example "no way to remove a seed".
6. Delete the check copy when you are done.

## Evidence

Confirm that a fresh clone ran using only the README and that you wrote down its limits.

## Common mistakes

- Testing in your own folder, where untracked files hide what is missing.
- Describing plans as if they already work.
- Skipping the limits section to look more complete. Clear limits build trust.

## Reflection

Write three sentences in your notes: what was easy, what confused you, and which Git command you will use first next time.

## Recap

Clone, follow the README, fix the gaps. You now have the habits every later path builds on: a tidy folder, small commits, branches and repeatable runs.
