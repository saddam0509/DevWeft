---
title: Command reference
description: Every devweft command, with its subcommands, flags, global options and exit codes.
tableOfContents:
  minHeadingLevel: 2
  maxHeadingLevel: 3
---

This page covers all 51 `devweft` commands in DevWeft 0.1.7. [Install DevWeft](../install/) first. On Windows, if you kept the downloaded file name, type `.\devweft-windows-x64.exe` wherever this page says `devweft`.

```text
devweft [global options] <command> [subcommand] [options]
```

`<value>` is something you fill in, `[...]` is optional, `a|b` means pick one, and `...` means you can repeat it. Quote values that contain spaces. The `--json` option is left out of each command's syntax because it works everywhere except `upgrade`.

Most commands talk to a running controller, so start one with `devweft start` or `devweft serve`. These work without one: `doctor`, `config`, `backup`, `store`, `events`, `architect`, `upgrade`, `about`, `version`, `help`, `companions import`, and `logs` when it reads local files.

Several list commands accept `--limit <1-100>` and `--offset <n>` to show one page. Without them, the command fetches the whole list.

## Global options

| Option | What it does |
|---|---|
| `--home <dir>` | Keep DevWeft's data under `<dir>` for this command only |
| `--json` | Print JSON, one object per line |
| `--host <host>` | Controller host. Only loopback addresses are allowed |
| `--port <n>` | Controller port (0 to 65535). With `serve`, the port to listen on |
| `--help`, `-h` | Show help, for everything or for one command |
| `--version` | Print the version. Put it before any command |

`--home`, `--json`, `--host` and `--port` can go before or after the command. Without `--host` and `--port`, DevWeft finds the running controller through its `livedata.json` file.

In 0.1.7, `learn` ignores `--host` and `--port` (except `learn paths`), and `upgrade` ignores `--home` and `--json`.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Success |
| 1 | The command failed |
| 2 | Wrong usage, such as an unknown flag or a missing argument. `devweft` with no command also exits 2 |
| 3 | Not allowed: access was refused, or an approval such as `task approve-merge` was refused |
| 4 | Can't reach the controller. `stop` also exits 4 when nothing is running |

## Start, stop and check

### devweft start

Reuses a running controller or starts one in the background, then opens the web UI with a fresh one-time link.

```text
devweft start [--tui [--project <id>]] [--no-open] [--free-route]
```

- `--tui` opens the terminal UI. `--project` applies only there.
- `--no-open` prints the link without opening a browser.
- `--free-route` applies the `omniroute-gateway` recipe, including its model entries, if nothing is set up to run tasks.
- In 0.1.7, a controller launched by `start` does not receive `--home` or `--port`. To use those, run `devweft --home <dir> serve` in another terminal.

### devweft serve

Runs the controller in the current terminal.

```text
devweft serve [--port <n>] [--remote-host <host>]...
```

- Remote mode is off by default. `--remote-host` allows a host for remote access. Repeat it or separate hosts with commas. The `DEVWEFT_REMOTE_HOSTS` environment variable does the same.

### devweft stop

Stops the running controller and waits up to 5 seconds for it to exit.

```text
devweft stop
```

The built-in help lists `--wait <seconds>`, but 0.1.7 rejects a value for it.

### devweft ui

Prints a fresh one-time link for the web UI.

```text
devweft ui
```

### devweft tui

Opens the terminal UI: projects, sessions and tasks on the left, and terminal, chat, diff, logs and info on the right.

```text
devweft tui [--project <id>] [--no-mouse] [--no-color]
devweft tui --classic [--learn] [--project <id>] [--no-mouse] [--no-color]
devweft tui --setup
devweft tui --mission [--project <id>]
```

- `--classic` opens the earlier dashboard, which has the learn, packs, companions and files views. Add `--learn` to open on Learn missions.
- `--setup` walks through setup once and exits.
- `--mission` prints mission progress and learning paths as plain text and exits.
- When output is piped, `tui` prints recent events as plain text and exits.

### devweft status

Shows the controller version and warns when nothing is set up to run tasks.

```text
devweft status [--project <id>]
```

- Add `--project` to see task counts by state.

### devweft doctor

Checks your installation: paths, sandbox levels, prerequisites and outbound destinations. It changes no settings and uploads nothing.

```text
devweft doctor [--bundle] [--remote-host <host>]
```

- `--bundle` lists what it will collect, then writes redacted copies to a local support bundle.
- `--remote-host` includes that remote allowlist in the report.
- The prerequisites it reports depend on your system: bubblewrap on Linux, Seatbelt on macOS, and `taskkill` on Windows, where agents run at L0 only.

### devweft supervise

Shows running attempts, how long each has been idle, and recent stalls, crashes and escalations. Read-only.

```text
devweft supervise
```

### devweft device

Shows your hardware, memory pressure and how many workers DevWeft recommends.

```text
devweft device
```

### devweft logs

Prints logs and controller events.

```text
devweft logs [-f|--follow] [--events] [--task <id>]
```

- Plain `logs` prints the local log files.
- `--events` prints stored controller events.
- `-f` or `--follow` streams stored and live events until you stop it.
- `--task` prints that task's agent output. Add `-f` to keep following it.

### devweft version

Prints the DevWeft version, plus the build commit when there is one.

```text
devweft version
devweft --version
```

### devweft about

Lists third-party notices: name, version and licence.

```text
devweft about --licences
```

### devweft help

Shows the command list, or help for one command.

```text
devweft help [<command>]
devweft <command> --help
```

In 0.1.7 the built-in help leaves out some subcommands and flags. This page follows what the commands actually accept.

## Projects and tasks

### devweft project

Registers and manages the Git repositories DevWeft works on.

```text
devweft project add [<id>] <repository-path> [--target-branch <branch>] [--create] [--allow-training] [--auto-integrate]
devweft project list [--limit <1-100>] [--offset <n>]
devweft project remove <id>
devweft project training <id> [allow|deny]
devweft project auto-integrate <id> [on|off]
```

- The id defaults to the folder name.
- `--create` makes the folder and a first commit when the path is new or not yet a repository.
- `--allow-training` lets workers use free sources that may train on prompts. The default is never. `training` shows or changes this.
- `--auto-integrate` makes a passed review also merge the task into `ai/integration`. The default is off. `auto-integrate` shows or changes this. *(Releases after 0.1.7.)*
- `remove` unregisters the project and is refused while it has live tasks.

### devweft onboard

Chooses how to bring an existing project into DevWeft. Nothing happens until you choose.

```text
devweft onboard --project <id> analyse
devweft onboard --project <id> import [--source openspec|markdown|issues] [--path <path>]
devweft onboard --project <id> manual --objective <text> --acceptance <text> [--title <text>] [--id <id>]
devweft onboard --project <id> skip
devweft onboard --project <id> defer
```

- `analyse` only updates the knowledge index. It creates no tasks and calls no model.
- `import` creates draft tasks. `--path` narrows a Markdown import, and `issues` needs the `read-issues` remote scope.
- `manual` defines one draft task.
- `skip` and `defer` record your choice and start nothing.

### devweft task

Plans, inspects, reviews and controls tasks.

```text
devweft task plan --project <id> --id <task> --change <name> [options]
devweft task list --project <id> [--limit <1-100>] [--offset <n>]
devweft task status <task>
devweft task diff <task> [--pinned]
devweft task checkout <task>
```

Options for `plan`:

- `--change` is required. Use lowercase letters, digits and hyphens. DevWeft creates a stub OpenSpec change if it doesn't exist.
- `--title`, `--objective`, `--acceptance`, `--scope-in` and `--scope-out` describe the work.
- `--template <id>` fills those fields from a bundled template (`bugfix`, `feature`, `docs`, `investigate`) or one of your own. Flags you pass win.
- `--depends-on <task,task>` lists tasks that must finish first.
- `--branch`, `--base-ref`, `--source-requirement` and `--spec-item <id>` set the branch, starting point, source requirement and line in `tasks.md`.

`diff` prints the task's changes. `checkout` shows its branch and checkout path.

Review and merge:

```text
devweft task review <task> --verdict pass|fail [--sha <commit>] [--reviewer <name>] [--notes <text>]
devweft task request-changes <task> --note <text>
devweft task egm-review <task>
devweft task integrate <task>
devweft task undo-integration <task> --reason <text>
devweft task approve-merge <task>
```

- `diff --pinned` prints the commit it shows. Pass that full commit to `review --sha`. *(Releases after 0.1.7.)*
- `review --verdict pass --sha <commit>` also integrates the task when auto-integrate is on for the project, and prints the merge commit. Without `--sha` the pass is recorded and nothing is integrated. If integration fails, the review still counts, the command exits 0 and names `devweft task integrate` for a retry. `--json` adds `autoIntegration`. *(Releases after 0.1.7.)*
- `undo-integration` reverts an integrated task on `ai/integration`, rejects the task and prints the revert commit. The reason is required. *(Releases after 0.1.7.)*
- `request-changes` rejects the result and creates a follow-up task with your note.
- `egm-review` runs an extra EGM review and waits for the result. It needs Claude Code as the reviewer.
- `integrate` merges a reviewed task into `ai/integration`.
- `approve-merge` records a merge you made yourself with Git. If that merge isn't there, it exits 3.

Control:

```text
devweft task hold-draft <task>
devweft task mark-ready <task>
devweft task hold <task> [--reason <text>]
devweft task release-hold <task>
devweft task pause <task>
devweft task resume <task>
devweft task retry <task>
devweft task cancel <task> [--reason <text>]
devweft task edit <task> [--title <text>] [--objective <text>] [--acceptance <text>] [--depends-on <task,task>] [--role <role>]
devweft task delete <task>
```

- `hold-draft` keeps a draft from starting. `mark-ready` releases it.
- `hold` blocks a ready task. `release-hold` undoes that.
- `pause` stops a running task at a checkpoint. `resume` puts a paused or blocked task back in the queue.
- `retry` creates a new follow-up task for a failed, rejected or cancelled one.
- `cancel` also blocks the tasks that depend on it.
- `edit` works on draft, ready and blocked tasks. `delete` works only on a draft or cancelled task that never ran.

### devweft tasks

Lists a project's tasks. Same as `task list`.

```text
devweft tasks --project <id> [--limit <1-100>] [--offset <n>]
```

### devweft approve

Records a merge approval for a task. It does the same as `task approve-merge`, and `<gate-id>` is the task id.

```text
devweft approve <gate-id>
```

### devweft spec

Keeps OpenSpec checkboxes in step with task state.

```text
devweft spec sync --project <id> [--change <name>]
devweft spec link --project <id> [--change <name>]
```

- `sync` updates the checkboxes in `tasks.md` and reports conflicts.
- `link` is a one-time move of older standalone tasks onto a change. Without `--change`, they go to a generated `legacy-tasks` change.

### devweft templates

Manages task templates. Bundled templates are read-only.

```text
devweft templates list
devweft templates show <id>
devweft templates add <id> --title <text> --description <text> --objective <text> --acceptance <text> [--scope-in <text>] [--scope-out <text>]
devweft templates add <id> --file <template.json> [field flags]
devweft templates update <id> <all required fields, as flags or with --file>
devweft templates remove <id>
```

- In a JSON file, use the keys `title`, `description`, `objective`, `acceptanceCriteria`, `scopeIn` and `scopeOut`. Flags win over the file.
- `update` replaces the whole template and raises its version.

### devweft knowledge

Searches a project's knowledge index.

```text
devweft knowledge search --project <id> [--kind doc|spec|adr|task|code] [--limit <n>] [--offset <n>] <query>...
```

## Setup and configuration

### devweft setup

Finds what is already on your machine and sets up accounts and agent plugins.

```text
devweft setup detect [--refresh]
devweft setup accounts [--yes]
devweft setup plugins
devweft setup plugins install <id> --agent <agent> [--yes]
```

- `detect` reports agent CLIs, local gateways and model servers, the names of API key environment variables, and a device summary. `--refresh` scans again.
- `accounts` creates an account for each signed-in agent CLI that lacks one.
- `plugins` lists agent plugins such as TokenEconomizer and EGM. `plugins install` installs one.
- `--yes` skips the confirmation prompt.

### devweft config

Reads and changes settings.

```text
devweft config get <key> [--project]
devweft config set <key> <value> [--project]
devweft config unset <key> [--project]
devweft config explain <key> [--project]
devweft config explain --all [--project]
devweft config preset student|standard [--project]
```

- `explain` shows where a value comes from. `explain --all` lists every key.
- Writes go to your user settings. `--project` writes to `.devweft/config.json` in the current project. Reads include that file when it exists.
- `preset` picks starting values for spending, learning and worker count. You can still change each one.
- Example: `devweft config set allowedRunners '["provider/model"]'`.

### devweft recipe

Applies a ready-made setup of settings, roles and models.

```text
devweft recipe list [--limit <1-100>] [--offset <n>]
devweft recipe show <id>
devweft recipe plan <id>
devweft recipe apply <id> [--confirm-overlay]
devweft recipe import <file>
devweft recipe export --out <file>
```

- `plan` shows every change and anything missing, without applying it.
- `apply` writes settings and roles. It adds model entries only with `--confirm-overlay`.
- `export` saves your current setup as a recipe file without secrets.

## Models, providers and keys

### devweft router

Controls the built-in free-model router.

```text
devweft router [status]
devweft router sources
devweft router enable <id>
devweft router disable <id>
devweft router order auto
devweft router order <id> [<id>...]
devweft router consent <id> [--accept|--revoke]
devweft router connect <id> --key <key-id> [--account <account-id>]
devweft router test <id>
devweft router explain
devweft router token [--rotate]
```

- `sources` lists each source with its status and usage. `order` sets automatic or manual priority.
- `consent` shows a source's terms. `--accept` agrees and `--revoke` withdraws.
- `connect` takes the id of a key saved with `devweft key add`.
- `test` checks a source. A failed test exits 1, except with `--json`, where it exits 0.
- `explain` shows the ranking and why candidates were left out.
- `token` prints the router's secret token. `--rotate` replaces it first.

### devweft providers

Manages the model providers you registered.

```text
devweft providers list
devweft providers add <id> [--kind known|custom|local] [--name <name>] [--base-url <url>] [--key <key-id>] [--model <model>]...
devweft providers remove <id>
devweft providers enable <id>
devweft providers disable <id>
devweft providers test <id> [--model <model>] [--key <key-id>]
```

- `--kind` defaults to `custom` when you give `--base-url`, otherwise `known`.
- `--key` is the id of a saved key, never the key itself.
- `test` makes one small call. A failed test exits 1.

### devweft key

Stores provider API keys in your system's key store. DevWeft asks for the secret in a hidden prompt or reads it from standard input. It never accepts a secret as an argument.

```text
devweft key add <provider> --label <label> [--account <account>] [--expires <date>]
devweft key list [--limit <1-100>] [--offset <n>]
devweft key verify <id>
devweft key rotate <id>
devweft key remove <id>
devweft key export --out <file> [--passphrase-env <VAR>]
devweft key import <file> [--passphrase-env <VAR>]
```

- `--expires` takes an ISO date or epoch milliseconds.
- `export` and `import` protect the file with a passphrase. `--passphrase-env` names an environment variable that holds it.
- Keys are kept in Secret Service on Linux, Keychain on macOS and DPAPI on Windows. If none is available, set `DEVWEFT_VAULT_PASSPHRASE` where the controller runs to use an encrypted file.

### devweft account

Records provider accounts, their sign-in state and limit pauses. DevWeft doesn't sign in for you or store credentials here.

```text
devweft account add --id <id> --provider <provider>
devweft account status --id <id>
devweft account list [--provider <provider>] [--limit <1-100>] [--offset <n>]
devweft account sign-in --id <id>
devweft account sign-out --id <id>
devweft account pause --id <id> --until <time> --source <text>
devweft account clear-pause --id <id>
```

- `--until` takes an ISO time or epoch milliseconds. `--source` says where the limit came from.

### devweft quota

Shows provider quota as reported. Unknown quota is shown as unknown. Read-only.

```text
devweft quota [--limit <1-100>] [--offset <n>]
```

### devweft overlay

Records a model's access, price and the evidence you reviewed.

```text
devweft overlay add <provider/model> --access <access> --evidence "<text>" [--cost-input <n>] [--cost-output <n>] [--context <n>] [--tools] [--trains-on-prompts yes|no|unknown] [--yes]
```

- `--access` is `local`, `api-key`, `free-tier` or `subscription-cli`.
- Leave out the costs if the price is unknown. Use 0 only when the evidence says the model is free.
- `--context` is the context limit. `--tools` says the model supports tool calls.
- `--yes` skips the confirmation prompt.

### devweft provider

Shows providers in the model catalogue. Read-only. For providers you registered, use `providers`.

```text
devweft provider list
devweft provider show <provider>
```

### devweft model

Lists models in the catalogue. Read-only.

```text
devweft model list [--provider <provider>]
```

### devweft catalogue

Refreshes the model catalogue. This is off until you run `devweft config set catalogueRefresh true`.

```text
devweft catalogue refresh
```

### devweft resource

Shows the catalogue of free resources.

```text
devweft resource list
devweft resource refresh
```

- `refresh` is off until you run `devweft config set resourceCatalogueRefresh true`.

## Agents, roles and sessions

### devweft agents

Manages registered coding agents.

```text
devweft agents list
devweft agents add <id> [--name <name>] [--sandbox L0|L1|L2] -- <absolute-command> [args...]
devweft agents remove <id>
devweft agents enable <id>
devweft agents disable <id>
```

- `--sandbox` defaults to `L1`. Native Windows supports only `L0`.

### devweft roles

Chooses which models play each role: `architect`, `planner`, `coder`, `reviewer`, `tester` and `docs`.

```text
devweft roles show
devweft roles set <role> <provider/model>... [--free-only] [--budget <n>] [--tools]
devweft roles enable <role>
devweft roles disable <role>
devweft roles preview
```

- List models in order of preference. `--free-only` allows only free models, `--budget` sets a ceiling and `--tools` requires tool calls.
- `preview` shows who would run now.

### devweft leader

Chooses who leads a project.

```text
devweft leader show --project <id>
devweft leader set --project <id> <candidate-id>...
devweft leader auto --project <id>
```

- `show` prints the setup and the current leader. `set` fixes an ordered list. `auto` returns to automatic ranking.

### devweft architect

Shows the active architect, its backup, the workers and the model step for a task size. Read-only.

```text
devweft architect [status] [--weight trivial|small|standard|heavy|critical]
```

### devweft session

Runs interactive agent sessions in tmux.

```text
devweft session list [--project <id>]
devweft session new --project <id> --agent <cli> [--name <name>] [--model <model>] [--effort <effort>] [--worktree <slug>] [--prompt "<text>"]
devweft session attach <id>
devweft session send <id> [<text>...] [--key <name>]... [--no-enter]
devweft session kill <id>
devweft session revive <id>
```

- **Needs tmux** on Linux, macOS or WSL. Native Windows is not supported.
- Sessions run without a sandbox (L0).
- `--agent` is `claude-code`, `codex`, `cursor-agent`, `agy`, `opencode`, `gemini-cli`, `grok` or `shell`.
- Leave an attached session with `Ctrl-b d`.
- `send` presses Enter after the text unless you add `--no-enter`.
- `revive` continues the conversation of a stopped session.

## Remote access and Git hosting

### devweft remote

Connects a project to its Git remote and controls what DevWeft may do there. Sign-in stays with Git, SSH or `gh`. See [Connect a Git repository](../git-and-github/).

This section describes releases after 0.1.7. In 0.1.7, `push` requires `--repo` and `open-pr` has no `--title` or `--body`.

```text
devweft remote connect --project <id> --url <url> --auth <gh|credential-helper|ssh-agent> [--scopes <a,b>]
devweft remote scopes --project <id> --scopes <a,b>
devweft remote status --project <id>
devweft remote list [--limit <1-100>] [--offset <n>]
devweft remote disconnect --project <id>
devweft remote push --project <id> --ref <branch> [--repo <path>]
devweft remote open-pr --project <id> --branch <branch> [--title <text>] [--body <text>]
devweft remote issues --project <id>
devweft remote comment --project <id> --issue <number> --body <text>
devweft remote settings --project <id> [--setting <name>]
```

- `--auth gh` and `credential-helper` need an `https://` URL. `ssh-agent` needs an SSH URL. `keychain-token` is refused.
- `connect` checks that the repository answers before saving, and refuses a URL that contains a password or token.
- Scopes are `push-task`, `push-ai`, `open-pr`, `read-issues` and `comment-issues`. `scopes` replaces the whole list. In PowerShell, put the list in quotes.
- `push` accepts `task/<id>-<slug>` and `ai/integration`. It scans task commits for secrets first. `--repo` is optional and must be the project's folder.
- `open-pr`, `issues` and `comment` use the `gh` CLI. `open-pr` targets `ai/integration` and uses the task title by default. `issues` lists up to 100 open issues. For GitHub Enterprise, set `DEVWEFT_GITHUB_HOSTS`.
- A refused or failed `push`, `open-pr`, `issues` or `comment` prints the reason and exits 1.
- `settings` is always refused. DevWeft never changes repository settings.

### devweft remote-access

Pairs other devices with a controller started with `serve --remote-host`.

```text
devweft remote-access pair
devweft remote-access status
devweft remote-access revoke <id-hash>
devweft remote-access revoke --all
```

- `pair` issues a single-use code valid for 5 minutes. `status` shows allowed hosts and sessions with their id hashes.

## Skills, plugins and packs

### devweft skill

Reviews skills before agents can use them.

```text
devweft skill add <skill-dir>
devweft skill list [--status <status>] [--limit <1-100>] [--offset <n>]
devweft skill show --id <intake-id>
devweft skill approve --id <intake-id>
devweft skill override --id <intake-id> --reason <text>
devweft skill reject --id <intake-id>
```

The registry holds approved skill versions:

```text
devweft skill registry list [--limit <1-100>] [--offset <n>]
devweft skill registry show --name <skill> [--digest <digest>]
devweft skill registry promote --id <intake-id>
devweft skill registry approve-promote --id <intake-id>
devweft skill registry verify --name <skill> [--digest <digest>]
devweft skill registry revoke --name <skill> [--digest <digest>]
devweft skill registry rollback --name <skill> --digest <digest>
devweft skill registry activate --task <task> --checkout <path> --skill <name>... [--agent <agent>]
devweft skill registry paths [--agent <agent>] [--platform linux|darwin|win32] [--limit <1-100>] [--offset <n>]
devweft skill registry mark-path-verified --platform linux|darwin|win32 [--agent <agent>]
```

- `promote` adds an approved skill to the registry. `approve-promote` approves and adds it in one step.
- `activate` places skills in a task's checkout.
- `paths` shows where each agent looks for skills. In `mark-path-verified`, `--agent` defaults to `opencode`.

### devweft plugin

Reviews plugins before DevWeft uses them.

```text
devweft plugin add <plugin-dir>
devweft plugin list [--status <status>] [--limit <1-100>] [--offset <n>]
devweft plugin show --id <intake-id>
devweft plugin approve --id <intake-id> [--acknowledge-full-network]
devweft plugin reject --id <intake-id>
devweft plugin revoke --id <intake-id>
```

- `--acknowledge-full-network` is required to approve a plugin that declares network origins.

### devweft pack

Manages optional content packs.

```text
devweft pack list
devweft pack storage
devweft pack install --from <folder> [--yes]
devweft pack remove <id> [--yes]
devweft pack clean [--dry-run]
devweft pack clean --apply [--yes]
devweft pack enable <id>
devweft pack disable <id>
```

- `install` and `remove` show a plan and ask first. With `--json` and no `--yes`, they only print the plan.
- `clean` only previews unless you add `--apply`.
- `enable` asks separately about each capability the pack wants.

### devweft profile

Applies a ready-made set of packs: Essential, Student, Professional, Educator or Custom. Profiles don't change `config` settings.

```text
devweft profile list
devweft profile show <id>
devweft profile apply <id> [--yes] [--policy free-only|standard] [--free-bytes <n>]
devweft profile edit custom --add <pack-id> [--yes]
devweft profile edit custom --remove <pack-id> [--yes]
devweft profile edit custom --set <pack-id,pack-id> [--yes]
```

- `apply` and `edit` show a preview and ask first. With `--json` and no `--yes`, they only print the preview.
- `--policy free-only` refuses packs that need a paid model or one of unknown cost.
- `--free-bytes` overrides the free disk space used in the plan.

### devweft companions

Finds design tools that work alongside DevWeft. It never installs them.

```text
devweft companions list
devweft companions status
devweft companions show <id>
devweft companions launch <id>
devweft companions manual
devweft companions import <file>
```

- `status` checks which tools are present. `show` gives install guidance. `launch` opens a tool if checks allow it.
- `manual` explains the file-based route and the formats it accepts.
- `import` copies an exported design file into `design/` in the current folder.

## Learning

### devweft learn

Shows learning paths, project structure and explanations of task changes.

```text
devweft learn paths
devweft learn status [--project <id>]
devweft learn structure --project <id>
devweft learn aids --project <id>
devweft learn explain --task <task> [--project <id>]
devweft learn explanation --task <task>
```

- `paths` lists the learning paths and whether each is available.
- `status` says whether learning is on.
- `structure` and `aids` show the project's structure, matching Git commands and a checklist.
- `explain` generates an explanation. `explanation` shows the stored ones.

For mission progress, use `devweft tui --mission --project <id>`.

## Data, backup and upgrades

### devweft backup

Backs up and restores DevWeft's database.

```text
devweft backup create [<file>]
devweft backup verify <file>
devweft backup restore <file> [--force]
devweft backup snapshots
devweft backup prune --keep <n>
devweft backup rehearse
devweft backup recover --yes
```

- `create` is safe while the controller runs. By default it writes to the `backups` folder in DevWeft's data.
- `restore` replaces the database. Stop the controller first, and add `--force` if a database exists.
- `snapshots` lists the copies made before upgrades. `prune` keeps the newest `<n>` (at least 1).
- `rehearse` tries an upgrade on a copy.
- `recover` replaces the database with the newest verified snapshot and keeps the damaged file. Stop the controller first.

### devweft store

Checks, compacts and moves the database.

```text
devweft store check
devweft store compact
devweft store export <dir>
devweft store import <dir> [--force] [--replace-conflicts]
```

- `check` reports integrity, sizes and snapshots.
- `export` writes everything as JSON Lines.
- `import` needs `--force` when a database exists, and then replaces it. `--replace-conflicts` lets imported rows overwrite conflicting ones.

### devweft events

Permanently deletes old events and records that it did. Stop the controller first.

```text
devweft events prune --older-than-days <days> --yes
```

### devweft upgrade

Updates DevWeft or goes back one version.

```text
devweft upgrade [--prefix <dir>]
devweft upgrade --check
devweft upgrade <new-binary> [--prefix <dir>]
devweft upgrade --rollback [--prefix <dir>]
```

- With no path, the Linux binary downloads the latest release, checks it against `SHA256SUMS` and switches to it. The Windows binary saves the checked download as `devweft-new.exe` next to itself for you to swap in. When running from source, it downloads nothing and prints `npm install -g devweft@latest`. There is no npm package yet, so update a source install with Git.
- `--check` reports whether a newer release exists.
- With a path, DevWeft installs that binary alongside the old one and switches back if it fails to start.
- `--prefix` defaults to `~/.local/opt/devweft`.
- Installing from a path and `--rollback` are not supported on Windows.
- Restart the controller afterwards with `devweft stop` and `devweft start`.
