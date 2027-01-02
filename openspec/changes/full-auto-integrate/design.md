# Design: full-auto-integrate

## Context
Builds on `auto-integrate` and `pinned-review-and-undo`. Today AI review (`checks/review.ts`) is advisory free text, runs in the background and goes through the built-in free router (ADR-045). Checks (`checks/run.ts`) run in the task checkout without network and fall back from L1 to L0. The worker's sandbox level is chosen once in `cli/serve.ts` and is not recorded per attempt.

Ports: Store (ADR-017), `SandboxBackend` (ADR-022), checkout plumbing, `ReviewCall`, leak guard (ADR-041), loopback API (ADR-018).

## Goals / Non-Goals
**Goals:** routine tasks flow into `ai/integration` unattended; every doubtful case reaches a person.

**Non-Goals:** see the proposal's out-of-scope list.

## Decisions
1. **Storage.** One migration turns `projects.auto_integrate` into a mode with the time it was set, adds `tasks.manual_review`, and adds an `auto_evaluations` table (task, completion event, state, reason, task/base/candidate SHAs, retest results). Retest results stay out of `task_runs` so the model report and failure counts are unaffected.
2. **Keep the task in `awaiting-review`.** Dependents already wait in that state, so the scheduler's satisfied set does not change. The pass and the integration are recorded together at the end.
3. **Background runner** in `autointegrate/`, started from the dispatcher tick. It never blocks the tick. Order, cheapest first: eligibility, paths and limits, secret scan, candidate merge, AI review, retest.
4. **Evidence.** `attempt-launched` gains the sandbox level and backend. The `task_complete` path records that completion was reported, because the dispatcher's `reported` flag can be wrong.
5. **What is inspected.** The diff from the candidate's base to the candidate tree, computed in the source repository. That is exactly what would land, including carried-over work.
6. **Retest in the task checkout.** A fresh clone has no installed dependencies and checks have no network. The runner fetches the candidate into the task checkout, checks it out detached, runs the checks with `preferredLevels: ['L1']`, then returns to the task branch. The branch ref never moves, so a pinned human pass during evaluation is still safe; the runner then discards its result.
7. **Landing.** Write the candidate SHA to the evaluation row, re-check task state, mode and opt-out, then `update-ref` with the tested base and record both transitions. On restart, a candidate already in `ai/integration` is recorded as integrated.
8. **Structured review.** Ask for JSON `{"verdict":"pass"|"concerns","findings":[{"file","problem"}]}`. The prompt marks the diff and task text as untrusted data. Outside `full` mode the same verdict is stored and stays advisory.
9. **Routes.** Reuse the enable route and its passkey gate. `manual-review/clear` uses the same gate.
10. **Checks at creation.** Checks belong to an existing project, so `full` can be chosen first and waits. Only the first confirmation keeps `full`; any later change lowers it, which also stops a phone from weakening checks under `full`.
11. **CLI flag.** `--auto-integrate=full` is rewritten before `parseArgs`, so the bare flag keeps working.

### Built-in protected paths
Matched case-insensitively on any path segment or file name:
- CI and containers: `.github/`, `.gitlab-ci.yml`, `.circleci/`, `Jenkinsfile`, `Dockerfile*`, `docker-compose*`, `compose.y*ml`.
- Dependencies and build entry points: `package.json`, lock files, `.npmrc`, `Makefile`, `pyproject.toml`, `setup.py`, `setup.cfg`, `requirements*.txt`, `tox.ini`, `Cargo.toml`, `build.rs`, `go.mod`, `go.sum`, `pom.xml`, `build.gradle*`, `*.csproj`, `Gemfile`.
- Test and lint configuration: `conftest.py`, `pytest.ini`, and `jest|vitest|vite|playwright|eslint|tsconfig` config files.
- Agent and editor instructions: `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.cursor/`, `.opencode/`, `.codex/`, `.agents/`, `.mcp.json`, `.vscode/`, `.devweft*`.
- Git and secrets: `.gitattributes`, `.gitmodules`, `.husky/`, `.env*`, `CODEOWNERS`.
- Any file named in a confirmed check command, and directories named `migrations`.

## Platforms
- Linux: bubblewrap L1. macOS: Seatbelt L1.
- Native Windows has only L0, so `full` is unavailable and the UI points to WSL2. `after-review` works everywhere (ADR-023).
- The `agent-manager` backend is treated as unavailable for `full`.

## Risks / Trade-offs
- A worker can weaken tests inside test files or hide instructions for the reviewer. Limits, the retest, undo and the human merge to the target contain this; they do not remove it.
- Ignored files left in the checkout, such as installed dependencies, are reused by the retest.
- Protecting `package.json` sends many dependency tasks to a person. That is intended for a first version.
- Free reviewer models may often be unavailable or return malformed JSON. Those tasks fall back to review.
- The existing empty-queue rule "no task is auto-approved or auto-merged" concerns owner-only waits and stays true.

## Resolved questions
1. The owner approved the text in `amendments.md` on 2027-01-02.
2. The owner confirmed on 2027-01-02 that `full` requires WSL2 on Windows.
