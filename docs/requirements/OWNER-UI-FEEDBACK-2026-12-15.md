# Owner UI feedback and decisions — 2026-12-15

Source: the owner's review of the installed build (`docs/foundation` at `d73af29`, after R-N16 and R-N20). This document records the owner's direction. It feeds the Phase U (UI completion) OpenSpec changes and takes precedence over earlier UI proposals.

## Web UI feedback

| Id | Feedback |
|----|----------|
| UF-01 | Buttons, forms and padding are still inconsistent, and button placement varies between pages. |
| UF-02 | The logo is placed wrongly in empty-list states. |
| UF-03 | Create new records in modals, not in inline forms. |
| UF-04 | Some list views show right-hand arrows that don't mean anything. Remove them, or make them real navigation. |
| UF-05 | Lists have no pagination. |
| UF-06 | Many buttons and tabs do nothing. Every visible control must work or be removed. |
| UF-07 | Providers: add new or custom providers, edit, delete, and disable a provider. |
| UF-08 | Agents: the same management actions as providers (add, edit, delete, disable). |
| UF-09 | There is no search. |
| UF-10 | The Overview needs more KPIs. |
| UF-11 | Fill every page with realistic data, through OpenCode workers, so the real look can be judged. |
| UF-12 | Explain the task logic. When planning starts for a project, where are its files? Local directory files must be visible. |
| UF-13 | Tasks must relate to OpenSpec. Creating a task manually must update OpenSpec, so the two stay in sync. |
| UF-14 | The terminal UI and Web UI must be synced into one unified solution, in data and in process. |

## Terminal UI feedback

| Id | Feedback |
|----|----------|
| TF-01 | The TUI doesn't follow `brand-guide.html` (§04 Terminal UI, §05 Interaction patterns). Use its terminal as the visual reference for colour, placement and style, while staying functional. |
| TF-02 | Motion tokens and worker state history are missing. |
| TF-03 | It must be better than the Agent Manager TUI. Use proper UI skills. |
| TF-04 | Produce a screenshot mockup first. The owner reviews it before the build. |

## Owner decisions (2026-12-15)

1. **Tasks and OpenSpec.** Every task belongs to an OpenSpec change. Creating a task manually, in the Web UI or the TUI, either appends it to an existing change's `tasks.md` or creates a new change. Ticking a task in either place updates the other, so there is one source of truth.
2. **Custom providers.** Any custom endpoint can be added, with its keys stored in the vault. Free-only eligibility is still enforced, and only eligible models run. Disabling a provider takes it out of routing immediately. Edit and delete are supported.
3. **Project files.** A read-only tree of the project directory, with file preview, git status badges and "Open in editor". Each file links to the task or OpenSpec change that touched it. There is no built-in editor.
4. **TUI direction.** Use the brand-guide Mission Control 3-pane layout (project tree, live session, providers and resources). Add a worker state timeline, a KPI strip, view tabs and a key-hint footer. Use the brand colours, spacing and motion tokens. The owner reviews a mockup screenshot before the build.

## Not yet decided

- Agent add and edit: which agent kinds can be added (OpenCode, Claude Code, Codex, a custom CLI). Proposed: the agents that local discovery detects, plus a custom CLI command, all behind the existing sandbox levels.
- Exact KPI set for the Overview. Proposed: tasks by state, review queue age, pass rate, worker utilisation, free-quota headroom and integration throughput.
