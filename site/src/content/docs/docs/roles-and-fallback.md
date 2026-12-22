---
title: Roles, models and fallback
description: Give each role its own models, set a backup architect, choose a model by task size, and see what happens when a provider hits its limit.
---

DevWeft lets you decide which model does which job. You do it in two places:

- **Roles** give each of six jobs an ordered list of models: the first one you'd like, then the ones to try next.
- **The architecture** names an architect, its backup, the workers and the reviewers, and picks a light, standard or deep model by how big each task is.

Neither one ever adds a paid model you didn't list. If nothing on a list can run, the task waits and says why.

## The six roles

| Role | Its job |
|---|---|
| `architect` | Plans the work and leads the project |
| `planner` | Breaks a goal into tasks |
| `coder` | Writes the change on the task's branch |
| `reviewer` | Checks the work against the task's acceptance criteria |
| `tester` | Writes and runs tests |
| `docs` | Writes documentation |

## Give a role its models

```bash
devweft roles show                 # what each role uses now
devweft roles set coder opencode/free-coder ollama/qwen2.5-coder --free-only --tools
devweft roles preview              # who would run right now, and why
```

The models after the role name are its **chain**, written as `provider/model`. The first one is the one you'd like. When it can't run, DevWeft tries the next one, in order.

A model in the chain is skipped when:

- it isn't allowed under your spending rules,
- its provider is paused because it hit a usage limit,
- or it breaks one of the role's own rules.

Each role can have its own rules:

| Option | What it does |
|---|---|
| `--free-only` | Only free models, even if the rest of DevWeft allows paid ones |
| `--budget n` | Skip models whose price per million tokens (input plus output) is above `n`, and any with an unknown price |
| `--tools` | Only models that can call tools |

`devweft roles disable tester` turns a role off and `devweft roles enable tester` turns it back on. A role with an empty chain uses DevWeft's own ranking of the models you've allowed.

`devweft roles preview` prints, for each role, the model that would run now and the reason each one after it was skipped. Check it after any change.

### What each chain does today

- The **coder** chain decides which model a task is started on.
- The **architect** chain limits who can lead the project.
- The **reviewer** chain picks the model for automatic reviews, if you've turned them on.
- The **planner**, **tester** and **docs** chains are saved and shown in the preview. They don't start agents yet.

## Architect, backup and workers

The architecture lives in `architecture.json` in DevWeft's config folder. Without that file, DevWeft uses its built-in starting point:

| Part | Built-in choice |
|---|---|
| Architect | Claude Code |
| Backup architect | Codex |
| Workers | The free OpenCode route |
| Reviewers | Claude Code, then Codex |

Each entry is a **tier**: one agent with three models, from light to deep. For Claude Code that's a Haiku, a Sonnet and an Opus model. A tier is only used if its models are among the ones you've allowed.

```bash
devweft architect status                    # the plan for a standard task
devweft architect status --weight heavy     # the plan for a heavy task
```

The Web UI shows the same plan under **Settings → General → Architect plan**.

### A model that fits the task

DevWeft scores each task from what it says: a short objective scores lower, words like "typo" or "rename" lower still, and words like "migration", "security" or "refactor" higher. A retry, many dependencies or a `critical` label add more. The score gives the task a weight, and the weight picks a step:

| Task weight | Model step |
|---|---|
| trivial, small | light |
| standard | standard |
| heavy, critical | deep |

So a typo fix runs on the light model, and a database migration runs on the deep one. You can change the table in `architecture.json`.

## When a provider hits its limit

Agent CLIs print a line when an account runs out, for example `You've hit your session limit · resets 3:45pm`. Some of these end with a question or an offer to upgrade, which can leave a tool waiting for an answer nobody gives.

DevWeft reads these lines for Claude Code, Codex, Gemini CLI, Cursor, Grok and Antigravity, including the ones that look like a question. When it sees one, it:

1. pauses that account until the reset time in the message, and puts the task back to ready without using one of its retries; its next try goes to the next allowed model on its role's list,
2. moves the architect role to the first backup that can run, and notes when the primary comes back,
3. hands the role back by itself once the reset time has passed.

If a message has no reset time, DevWeft records the stop but doesn't guess one. If no backup can run, the work waits.

DevWeft never moves you to a paid model or another account that you didn't list. A backup only exists if you configured one.

## Starter setups

Instead of setting each role by hand, you can start from one of five starter setups, called recipes. Each one sets the spending rule, the number of workers and the models for each role.

| Setup | For | Spending rule | Workers |
|---|---|---|---|
| `free-student` | Free models through OpenCode, learning mode on | free-only | 1 |
| `offline-private` | Ollama or LM Studio only, nothing leaves your computer | free-only | 2 |
| `omniroute-gateway` | Every role through OmniRoute on your computer | unchanged | 2 |
| `magpie-gateway` | Your API keys through Magpie on your computer | budget | 2 |
| `subscription-power-user` | Claude Code and Codex plans you already pay for, as architect and reviewer; workers still run through OpenCode | budget | 4 |

Run `devweft recipe plan <id>` to see every change first, then `devweft recipe apply <id>`. Models are added only when you pass `--confirm-overlay`, and you can change any value afterwards.

## Related

- [Run a real agent](../first-real-agent/) shows how to allow your first free model.
- [Safety and privacy](../safety/) covers the spending rules in more detail.
- [Command cheat sheet](../commands/) lists every command.
