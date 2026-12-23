# Your first commit

Goal: save a snapshot of your project with Git so you can always return to it.

## The idea

Git keeps a history of snapshots called commits. Editing a file changes your **working tree**. `git add` chooses what goes into the next snapshot (the **staging area**). `git commit` records it with a message.

## Steps

1. In your project folder run `git init`.
2. Run `git status`. It lists untracked files. Read it; you will use it constantly.
3. Create `.gitignore` containing `node_modules/` and `.env`, so dependencies and secrets are never saved.
4. Run `git add README.md .gitignore src data`, then `git status` again to see what is staged.
5. Run `git commit -m "Add project skeleton and sample data"`.
6. Run `git log --oneline` and find your commit.

If Git asks who you are, set `git config user.name` and `git config user.email` for this repository. A placeholder is fine for practice.

## Evidence

Verify runs `git rev-parse HEAD` in your project: it passes once at least one commit exists.

## Common mistakes

- `git add .` without reading `git status` first, then committing a secret or a huge folder.
- Messages like `stuff` or `fix`. Say what changed: "Add seed list sample data".
- Thinking `add` saves your work. Only `commit` does.
- Committing a secret and deleting it later: it stays in history. Never add it.

## Recap

Status, add, commit, log. Commit small and often.
