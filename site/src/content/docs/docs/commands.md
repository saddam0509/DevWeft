---
title: Command cheat sheet
description: The devweft commands you'll use most, grouped by job.
---

Until there is an installer, the `devweft` command comes from the alias in [Install](../install/). Run `devweft help` for the full list, or `devweft <command> --help` for one command.

## Start and check

| Command | What it does |
|---|---|
| `devweft start [--tui] [--no-open]` | Start the controller if needed and open the web UI (or the terminal UI) |
| `devweft serve` | Run the controller in this terminal |
| `devweft ui` | Print a fresh one-time link for the web UI |
| `devweft tui [--project <id>]` | Open Mission Control in the terminal |
| `devweft status` | Version and task counts |
| `devweft doctor` | Check the setup: sandbox, config, overlay, paths |
| `devweft version` | Print the version |

## Projects and tasks

| Command | What it does |
|---|---|
| `devweft project add <id> <path> [--create]` | Register a Git repository (or create one) |
| `devweft project list` | List projects |
| `devweft task plan --project <id> --id <task> --change <name> --objective "…" --acceptance "…"` | Plan a task |
| `devweft tasks --project <id>` | List tasks |
| `devweft task status <task>` | One task's state |
| `devweft task review <task>` | Record your review |
| `devweft task checkout <task>` | Show where the task's branch is |
| `devweft task retry <task>` / `pause` / `cancel` | Control a task |
| `devweft logs --events -f` | Follow task events |
| `devweft logs --task <task> -f` | Follow one agent's output |

## Models and agents

| Command | What it does |
|---|---|
| `devweft setup detect` | Find agent CLIs, gateways and local model servers on this machine |
| `devweft config set allowedRunners '["provider/model"]'` | Allow a model |
| `devweft overlay add <provider/model> …` | Record a model's price and the evidence for it |
| `devweft roles show` | Which models each role uses |
| `devweft roles set <role> <model…>` | Give a role its models, first choice first (`--free-only`, `--budget n`, `--tools`) |
| `devweft roles preview` | Who would run now, and why the others were skipped |
| `devweft recipe list` | The five starter setups |
| `devweft recipe plan <id>` | Every change a starter setup would make, before it makes any |
| `devweft recipe apply <id> [--confirm-overlay]` | Apply it. Models are added only with `--confirm-overlay` |
| `devweft architect status [--weight heavy]` | The active architect, its backup and the model step for a task size |
| `devweft key add` | Store an API key in your system's key store |
| `devweft device` | Your hardware and how many agents it can run |

## Data and recovery

| Command | What it does |
|---|---|
| `devweft store check` | Database health, sizes and snapshots |
| `devweft backup create [<file>]` | Make a backup |
| `devweft backup snapshots` | List the automatic pre-upgrade copies |
| `devweft backup rehearse` | Try an upgrade on a copy |
| `devweft backup restore <file>` | Restore (stop the controller first) |
| `devweft store export <dir>` | Export everything as JSON Lines |

## Learning

| Command | What it does |
|---|---|
| `devweft learn paths` | The learning paths and which are ready |
| `devweft learn status` | Progress in the current mission |
| `devweft learn aids` | Hints for the current step |

## Useful options

| Option | What it does |
|---|---|
| `--home <dir>` | Use a different data folder for this command |
| `--json` | Print one JSON object per line |

## Exit codes

| Code | Meaning |
|---|---|
| 0 | OK |
| 1 | Failed |
| 2 | Wrong usage |
| 3 | Not allowed (for example, `approve-merge`) |
| 4 | Can't reach the controller |
