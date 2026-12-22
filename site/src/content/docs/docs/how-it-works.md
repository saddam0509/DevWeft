---
title: How it works
description: The controller, tasks, agents and review, in plain words.
---

DevWeft is a small program that runs on your computer and acts as the manager of a team of AI coding agents. You give it tasks. It decides which agent may do each one, gives the agent a safe place to work, and keeps the result waiting until you review it.

## The parts

**The controller.** `devweft serve` starts it. It is the only part that writes to DevWeft's database (a SQLite file in your data folder), so two commands can never tread on each other. Every other command, the web UI and the terminal UI talk to it over a local address that only your machine can reach.

**Tasks.** A task has an objective and acceptance criteria you can check, such as "README greets". Tasks belong to a project, which is a Git repository you registered.

**Agents.** DevWeft doesn't contain its own AI. Task workers run through [OpenCode](https://opencode.ai), which reaches the model you chose: a free gateway, a free tier, a local model or a paid one. You can also register another command-line agent with `devweft agents add <id> -- <command>`; DevWeft runs it in the same sandbox, but hasn't tested it. Claude Code, Codex, Gemini CLI, Grok and Cursor are detected on your machine, and their limit messages are recognised. Your agents keep their own sign-ins.

**Roles.** The architect plans and reviews; by default that is Claude Code, with Codex as its backup. Workers build. `devweft roles show` lists them. If the architect hits a usage limit, a backup you configured takes over and hands back when the limit resets. DevWeft never switches you to a paid model or another account on its own. See [Roles, models and fallback](../roles-and-fallback/).

## A task's life

```
draft → ready → leased → running → awaiting-review → reviewed
```

1. **draft → ready.** You plan the task. It becomes ready when nothing it depends on is still open.
2. **leased.** The controller picks an eligible agent and gives it a time-limited lease on the task. Only one agent holds a task at a time.
3. **running.** The agent works in its own copy of the repository, on its own branch, inside a sandbox. It can save checkpoints and look things up in the project's knowledge index.
4. **awaiting-review.** The agent reports that it is done. Nothing has touched your main branch.
5. **reviewed.** You look at the diff and the evidence, then merge with Git yourself.

If an agent crashes or quits without reporting, the task is retried with a fresh lease, at most three attempts by default, and then marked `failed` with a note for you. If the controller restarts, it checks each lease against what really happened instead of starting finished work again.

## Working in parallel

DevWeft runs as many agents at once as your computer can take, judged from its memory, processor and current load (`devweft device` shows the estimate). It never lets two agents work on the same files at the same time. When an agent asks a real question, the task is marked as needing your input rather than left hanging.

## Usage limits

When a provider tells an agent it has hit a limit, DevWeft recognises the message, pauses that account until the reset time, and carries on with other eligible work. It doesn't sit waiting for you to notice.

## How agents talk to DevWeft

Each attempt gets its own small MCP server with four tools: `task_complete`, `checkpoint`, `knowledge.search` and `browser.check`. They only work while that attempt holds its lease.

For the full design, see the [technical architecture](https://github.com/saddam0509/DevWeft/blob/main/docs/architecture/TECHNICAL-ARCHITECTURE.md) in the repository.
