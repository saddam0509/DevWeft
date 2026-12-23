# Commit a known good state

Goal: record a version you can return to before changing anything.

## The idea

A release process starts with knowing exactly what you have. A commit with passing tests is your **baseline**. A **tag** gives it a name that does not move.

## Steps

1. Run `git init` if the folder is not yet a repository.
2. Add `.gitignore` with `node_modules/`, `backups/` and `.env`.
3. Run `node --test`. Only continue if it passes.
4. `git add price.mjs price.test.mjs .gitignore`, then `git commit -m "Add price calculator with tests"`.
5. Tag it: `git tag v1.0.0`.
6. Run `git log --oneline` and see the tag beside the commit.

Version numbers often follow `major.minor.patch`: patch for fixes, minor for additions, major for changes that break users.

## Evidence

Verify passes once your project has a commit.

## Common mistakes

- Committing while tests fail, so the baseline is broken.
- Moving or reusing a tag after sharing it. Make a new version instead.
- Leaving untracked files the app needs; a clean copy then fails.

## Recap

Green tests, commit, tag: now every later change has a safe point behind it.
