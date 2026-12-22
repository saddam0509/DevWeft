---
title: Command cheat sheet
description: The dw commands you'll use most, grouped by job.
---

`dw` is the short name from [Install](../install/) for `devweft`. Run `dw help` for the full list, or `dw <command> --help` for one command.

## Start and check

| Command | What it does |
|---|---|
| `dw start [--tui] [--no-open]` | Start the controller if needed and open the web UI (or the terminal UI) |
| `dw serve` | Run the controller in this terminal |
| `dw ui` | Print a fresh one-time link for the web UI |
| `dw tui [--project <id>]` | Open Mission Control in the terminal |
| `dw status` | Version and task counts |
| `dw doctor` | Check the setup: sandbox, config, overlay, paths |
| `dw version` | Print the version |

## Projects and tasks

| Command | What it does |
|---|---|
| `dw project add <id> <path> [--create]` | Register a Git repository (or create one) |
| `dw project list` | List projects |
| `dw task plan --project <id> --id <task> --change <name> --objective "…" --acceptance "…"` | Plan a task |
| `dw tasks --project <id>` | List tasks |
| `dw task status <task>` | One task's state |
| `dw task review <task>` | Record your review |
| `dw task checkout <task>` | Show where the task's branch is |
| `dw task retry <task>` / `pause` / `cancel` | Control a task |
| `dw logs --events -f` | Follow task events |
| `dw logs --task <task> -f` | Follow one agent's output |

## Models and agents

| Command | What it does |
|---|---|
| `dw setup detect` | Find agent CLIs, gateways and local model servers on this machine |
| `dw config set allowedRunners '["provider/model"]'` | Allow a model |
| `dw overlay add <provider/model> …` | Record a model's price and the evidence for it |
| `dw roles show` | Which models each role uses |
| `dw roles set <role> <model…>` | Give a role its models, first choice first (`--free-only`, `--budget n`, `--tools`) |
| `dw roles preview` | Who would run now, and why the others were skipped |
| `dw recipe list` | The five starter setups |
| `dw recipe plan <id>` | Every change a starter setup would make, before it makes any |
| `dw recipe apply <id> [--confirm-overlay]` | Apply it. Models are added only with `--confirm-overlay` |
| `dw architect status [--weight heavy]` | The active architect, its backup and the model step for a task size |
| `dw key add` | Store an API key in your system's key store |
| `dw device` | Your hardware and how many agents it can run |

## Data and recovery

| Command | What it does |
|---|---|
| `dw store check` | Database health, sizes and snapshots |
| `dw backup create [<file>]` | Make a backup |
| `dw backup snapshots` | List the automatic pre-upgrade copies |
| `dw backup rehearse` | Try an upgrade on a copy |
| `dw backup restore <file>` | Restore (stop the controller first) |
| `dw store export <dir>` | Export everything as JSON Lines |

## Learning

| Command | What it does |
|---|---|
| `dw learn paths` | The learning paths and which are ready |
| `dw learn status` | Progress in the current mission |
| `dw learn aids` | Hints for the current step |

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
