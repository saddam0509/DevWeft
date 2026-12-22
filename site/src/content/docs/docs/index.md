---
title: What is DevWeft?
description: DevWeft runs several AI coding agents as one team on your computer, under one local controller that you stay in charge of.
---

DevWeft is an open-source platform that runs several AI coding agents together, on your own computer, under one controller.

You describe what you want built. DevWeft turns it into tasks, hands each task to an agent on its own Git branch, has the result reviewed, and waits for you before anything is merged.

## The problem it solves

AI coding tools such as OpenCode, Claude Code, Codex and Gemini CLI each run on their own. They don't share a plan, they can step on each other's files, and when one reaches its usage limit the work stops until it resets. You end up being the coordinator.

DevWeft takes that job:

- **One task list.** A single controller keeps every task, its state and its history in a local database.
- **Agents in parallel.** Workers run at the same time, as many as your machine can handle, and never two on the same files.
- **Clear roles.** An architect (Claude Code by default, Codex as backup) plans and reviews. Workers, running through OpenCode, build. The controller is the only thing that starts or stops an agent.
- **Free-only by default.** A model is used only when your reviewed list shows it's free. Unknown prices count as paid.
- **Your merge, your call.** Work lands on task branches. Merging into your main branch is always your own Git step.

## Who it's for

- **Students** who want to learn how real software is built, with agents they can watch, steer and question, and without paying for models. The [Learn missions](learn/) walk through a whole project.
- **Independent developers** who already use one or more AI coding tools and want them working as one team, with every change reviewed.

## What it isn't

- It isn't a hosted service. There is no DevWeft account and nothing is sent home.
- It isn't a way to get around provider limits or terms. DevWeft uses the accounts you sign in to yourself and pauses an account when its provider says the limit is reached.
- It isn't finished. DevWeft is an early preview: read [Status and known limits](status/) before you rely on it.

## Next

Ready to try it? Go to [Install](install/), then [Your first 10 minutes](first-10-minutes/).
