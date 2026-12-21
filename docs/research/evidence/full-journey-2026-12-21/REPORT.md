# Full journey check, 2026-12-21

Scope: the seven things an owner must be able to do. **No real agent CLI, provider key, Windows or macOS machine was used.** Where an agent is needed, a `/bin/sh` **stand-in** script plays the agent. A stand-in proves DevWeft's own wiring; it does not prove a real agent's behaviour.

| # | Capability | What was seen | Proof |
|---|-----------|---------------|-------|
| 1 | Install and connect providers | `providers add\|remove` and `agents add\|remove` register records through the same route as the web form. Setup detect, profile and recipe list ran on a scratch home. | `cli/providers.test.ts`, `cli/agents.test.ts`; OpenSpec `cli-register-provider-agent` |
| 2 | Choose a template or make your own | Real controller: `templates add/update/show/remove`; bundled id refused (exit 1); the file is mode 0600; the template survived a controller restart; `task plan --template` made a task with the template text. Web: Save/Update/Delete buttons. | `task-templates/user.test.ts`, `cli/serve-task-templates.test.ts`, `cli/templates.test.ts`, `web/test/user-templates.test.ts`; OpenSpec `custom-task-templates` |
| 3 | Start from scratch or use an existing project | `project add alpha <new path> --create` made a git repository with one commit. Existing repo registration was seen earlier. | `cli/serve-project-create.test.ts`, `cli/journey-e2e.test.ts`; OpenSpec `project-start-from-scratch` |
| 4 | Automatic architect fallback | A stand-in worker printed a Claude limit line. The real `serve` recorded a pause on the Claude account until the named reset, and `architect status` showed the primary as limit-paused. The choice of the backup architect is covered by unit and serve tests. **Not seen:** a real Claude or Codex hand-over. | `cli/limit-fallback-e2e.test.ts`, `architect/architect.test.ts` (9), `cli/serve-leadership.test.ts` |
| 5 | Several workers, continuous work | With `maxWorkers: 2`, two stand-in workers each waited for the other's marker and both finished "together"; with `maxWorkers: 1` the same test fails. A third task planned later was also dispatched. | `cli/journey-e2e.test.ts` |
| 6 | Web and terminal agree | The route the web UI reads (`GET /v1/tasks`) and `task list --json` gave the same ids and states for 3 tasks. **Not seen:** a browser and a TUI side by side. | `cli/journey-e2e.test.ts` |
| 7 | Clean website | Website tests: 207 pass. Second pass pushed to `website`. **Not seen:** a real phone or desktop. | `packages/website` tests |

Checks seen: `npm run typecheck`, `npm run lint` (0 warnings, 0 errors), `node scripts/check-boundaries.ts` (ok), web suite 801 pass / 5 skipped, `openspec validate --all --strict` 73/73.

Known gaps: `execution.test.ts` "stop kills children and grandchildren" fails in this sandbox because PID 1 does not reap zombies. The full `cli.test.ts` takes longer than the 5-minute limit here and was run in parts. The new checkbox and template buttons in the web UI were not looked at in a browser. Graphify is not installed here, so its notes were not refreshed.
