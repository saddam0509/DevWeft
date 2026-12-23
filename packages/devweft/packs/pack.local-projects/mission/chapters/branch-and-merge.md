# Work on a branch

Goal: try a change on a branch and bring it back safely.

## The idea

A branch is a movable label on a line of commits. It lets you experiment without disturbing the main line. When the change works, you **merge** it back. If it does not work, you switch away and nothing is harmed.

## Steps

1. Check you have no uncommitted work: `git status`.
2. Create and switch: `git switch -c add-run-notes`.
3. Create `NOTES.md` describing how a club member would add a seed packet to `data/seeds.csv`.
4. `git add NOTES.md` and `git commit -m "Explain how to add a seed packet"`.
5. Go back: `git switch -` (or `git switch main` / `git switch master`). `NOTES.md` disappears from the folder. It is not lost; it lives on the branch.
6. Merge: `git merge add-run-notes`. The file returns.
7. Tidy up: `git branch -d add-run-notes`.

## Try a conflict (optional)

Change the same line of `README.md` on two branches and merge. Git marks the clash with `<<<<<<<` and `>>>>>>>`. Edit the file to the text you want, remove the markers, `git add` and `git commit`. A conflict is a question, not an error.

## Evidence

Verify checks that `NOTES.md` exists on your current branch. Enter `NOTES.md` as the path.

## Common mistakes

- Switching branches with half-finished edits. Commit or stash first.
- Forgetting which branch you are on. `git status` shows it on the first line.
- Deleting a branch with `-D` before merging it; `-d` protects you.

## Recap

Branch, commit, merge, delete. Branches are cheap.
