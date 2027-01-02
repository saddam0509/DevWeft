# How tasks, projects and OpenSpec work in DevWeft

DevWeft plans work **inside your project folder**, not in a hidden database.
This guide explains where everything lives, how a task moves from idea to
finished work, and how your checklist stays in step with it.

## 1. Your project is a folder you already own

A **project** is a folder on your machine — usually your own git repository —
that you register with DevWeft. Your files stay where they are; DevWeft never
copies your project into its own storage.

Today you see them in your own editor, as always. Coming in Phase U: a
**Files view** in the Web UI (browse, preview, **Open in editor** — your
configured editor, since DevWeft ships none) and the same in the TUI.

The Files view rules (coming in Phase U): only files git tracks (plus
untracked files git would not ignore) are listed; secret-looking files such
as `.env` or private keys are never previewed, even if committed; and if many
files are not yet in git, a gentle hint appears — informational only.

### Starting a project from nothing

You do not need a repository first. Tick **Start a new project here** in the
Web UI Register project box, or run `devweft project add <id> <path> --create`.
DevWeft makes the folder if it is missing (the parent folder must exist), runs
`git init` if the folder is not yet a git work tree, and makes one empty first
commit if there is none. It never adds, moves or changes existing files, and
`--create` is off unless you ask for it.

## 2. An OpenSpec "change" is one planned piece of work

Inside your project, planning lives in an `openspec/` folder:

```text
openspec/
  changes/<change-name>/
    proposal.md    — what this is and why
    specs/         — the detailed rules
    design.md      — how it will be built
    tasks.md       — the checklist of work items
  changes/archive/<date>-<change-name>/   — finished changes move here
  specs/           — the lasting rules settled by finished work
```

Every **task** belongs to exactly one change. It records the change's name
and a short stable id (for example `1.1`) pointing at one `tasks.md` line, so
plan, checklist, and running work stay connected.

## 3. The task lifecycle

These are the state names you will see in the Web UI, the TUI, and the CLI:

```mermaid
flowchart LR
    subgraph Plan["Plan (in your repo)"]
        C["Change folder<br/>proposal · specs · design · tasks.md"]
    end
    D["Draft<br/>- [ ]"] --> R["Ready<br/>- [ ]"]
    R --> L["Running<br/>leased → running<br/>- [ ]"]
    L --> V["Review<br/>awaiting-review<br/>- [ ]"]
    V -->|"pass"| RV["Reviewed<br/>- [ ]"]
    RV -->|"integrate"| I["Integrated<br/>- [x]"]
    I --> A["Approved-merge<br/>- [x]"]
    V -->|"fail"| X["Rejected<br/>- [ ]"]
    L -.->|"worker lost /<br/>retries left"| RT["Retryable<br/>- [ ]"]
    RT --> L
    RT -.->|"retries<br/>exhausted"| F["Failed<br/>- [ ] + note"]
    R -.->|"needs a<br/>decision"| B["Blocked<br/>- [ ]"]
    B -.->|"blocker clears"| R
    L -->|"checkpoint<br/>(paused)"| CP["Checkpointed<br/>- [ ]"]
    CP -->|"resumed"| R
    D -.->|"cancelled<br/>(final)"| CX["Cancelled<br/>- [ ]"]
```

In plain words:

- **Draft** — written down, not yet scheduled. An incomplete draft (missing
  its goal or acceptance criteria) waits quietly and never starts.
- **Ready** — complete, waiting for a free, eligible worker.
- **Running** — a worker is doing it, on the task's own branch
  (`task/<id>-<slug>`) in its own checkout, so your files are undisturbed.
- **Review** — the work waits for review. Pass → **reviewed**;
  fail → **rejected** (kept readable, with its history).
- **Integrated** — reviewed work merged into your integration branch. Only
  now is the checklist box ticked.
  **Undo integration** moves it **integrated → rejected** with a revert
  commit and unticks the box (releases after 0.1.7).
- **Approved-merge** — a human approved merging into your protected branch;
  this also ticks the box. Only humans can do this step.

If a worker is lost, the task becomes **retryable** (progress kept; a new
attempt resumes it), or **failed** when retries run out. Pausing a worker
saves a **checkpoint**; later it returns to **ready** and resumes from it. If
it needs your decision it is **blocked** — blocked tasks never delay
independent ones. A **cancelled** task is final: readable, never run again,
never satisfying a dependency.

### Automatic integration

*(Releases after 0.1.7.)*

Each project can merge a task into `ai/integration` as soon as you pass its review. It is off by default. You still review every task, and merging into your main branch is still your step.

- **When you add a project:** tick **Integrate automatically after a passed review** in the web form, or in the **New project** or **Register repository** form in the terminal UI. From the command line, add `--auto-integrate` to `devweft project add`.
- **Later:** use the **Automatic integration** card in **Settings**, press `a` in **Settings → Setup** in the terminal UI, or run `devweft project auto-integrate <id> on` (or `off`).
- **On a phone:** turning it on asks for your passkey. Turning it off does not.

When it is on, the confirmation for a pass says the task will also be integrated. Afterwards you see the merge commit, and **Activity** marks the integration as automatic.

If the merge conflicts or can't run, your pass is kept and the task stays reviewed. DevWeft tries once and tells you why. Fix the cause and integrate by hand, or use **Redo on latest** after a conflict.

Turning it on leaves tasks you already passed alone. Turning it off applies from the next pass. Reviews in `devweft tui --classic` never integrate automatically.

### Pinned reviews and undo

*(Releases after 0.1.7.)*

When automatic integration is on, a pass applies to the exact commit you looked at. The web and terminal confirmations show that commit and send it for you. On the command line, run `devweft task diff <task> --pinned`, then `devweft task review <task> --verdict pass --sha <commit>`. Without `--sha`, the pass is recorded but the task is not integrated.

If the branch changed in the meantime, DevWeft refuses the pass and the web UI reloads the changes. The one-click merge works the same way: its confirmation shows the `ai/integration` commit and the tasks in it, and refuses if that branch moved.

To take back an integrated task before it reaches your main branch, choose **Undo integration** on **Reviews** or the task page, press `u` in the terminal UI, or run `devweft task undo-integration <task> --reason "why"`. DevWeft adds a revert commit to `ai/integration`, marks the task rejected and unticks its checklist box. History is kept. Retry the task to start a follow-up from the current `ai/integration`.

Undo is refused when the work is already in your main branch, a dependent task has started, later work conflicts, `ai/integration` is checked out, or the linked OpenSpec change is archived. Later work can rely on a task without a declared dependency, so check before you undo. Undo needs Git 2.40 or later.

## 4. Creating a task

Three ways, all doing the same thing: the Web UI's **New task** dialog (with a
change picker — coming in Phase U); pressing `n` in the TUI with the same
picker (coming in Phase U); or `devweft task create` on the command line
(coming in Phase U).

Creating a task adds one line to its change's `tasks.md` — or creates the
change folder first (coming in Phase U). Every new task must name a change
(coming in Phase U); older tasks show a warning, "this task belongs to no
OpenSpec change", until a one-time `devweft spec link` (coming in Phase U)
attaches each to a change.

### Your own task templates

Four templates ship with DevWeft (`bugfix`, `feature`, `docs`, `investigate`);
they are read-only. Make your own in the New task dialog (**Save as template**,
then **Update template** or **Delete template**), or on the command line:
`devweft templates list|show|add|update|remove`. Your templates are stored in
`task-templates.json` in the DevWeft data folder (owner-only file, at most 100
templates). Use one with `devweft task plan --template <id>`; explicit flags
win over the template text.

## 5. Keeping the checklist and the work in sync

Two rules keep everything honest. **Git owns the words** — a line's wording is
yours to edit; DevWeft never rewrites your sentences. **DevWeft owns the
ticks** — a box is ticked only when its task is **integrated** or
**approved-merge**; a failed task stays unticked with a small note so the
attempt stays visible. Sync itself is coming in Phase U.

Ticking a box by hand in `tasks.md` also counts (coming in Phase U): on the
next sync (`devweft spec sync`) it becomes a confirmed completion — or a
surfaced conflict if the task is still running, never a silent untick. Every
sync write lands as a real **git commit on your project's integration
branch**, refused while the working tree has uncommitted changes. Sync runs
when you ask; no background watcher by default.

## 6. One model, two screens

Today the Web UI and the TUI already read the same local API, so they show the
same tasks and state. A single combined overview with KPIs and the files
listing is coming in Phase U.

## Glossary

- **OpenSpec:** the planning format DevWeft uses — a folder in your project
  holding each change's proposal, rules, design, and checklist.
- **Repository:** your project folder under git's tracking, so changes are
  recorded and can be undone.
- **Commit:** one saved, labelled snapshot of your files in git history.
- **Integration branch:** the branch reviewed work merges into first, before
  any merge to your protected branch.
- **Working tree:** the files as they currently sit in your folder, including
  any uncommitted edits.
- **Lease:** a time-limited claim that one worker owns a task; stale claims
  are refused so two workers never write the same task.

## FAQ

**Why does every task belong to a change?** So the plan in your repo always
matches the running work (coming in Phase U).

**Can I tick a box by hand?** Yes — on the next sync it becomes a confirmed
completion, or a surfaced conflict if the task is not finished (coming in
Phase U).

---

*Sources: the task-lifecycle and project-onboarding rules, and the Phase U
specifications for task–OpenSpec sync, project files, and web consistency.
Items marked "(coming in Phase U)" are specified but not yet built.*
