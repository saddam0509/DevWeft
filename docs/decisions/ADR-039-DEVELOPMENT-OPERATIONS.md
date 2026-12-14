# ADR-039 — Development operations: Agent Manager queue, review-gated tasks, dynamic workers, architect lease, model allocation

Date: 2026-12-09 | Status: **Accepted** (owner instruction, 2026-12-09: "Use Agent Manager's native task-management capability as the persistent task queue"; "Use a dynamic worker pool rather than a fixed worker count"; "Do not claim automatic failover is operational unless it has been demonstrated") | Decision owner: lead architect under the owner's authorisation.

Amends ADR-036 (removes the "start with up to four workers" rule). Applies to **developing DevWeft**, not to the product. Product decisions are in [ADR-038](ADR-038-INTEGRATION-FIRST.md).

## Verified facts (2026-12-09)

Agent Manager 0.50.0 task list, probed with throwaway tasks that were deleted afterwards:
- Task states are `pending`, `in_progress` and `done`.
- Claiming a task whose dependency is unfinished is refused ("blocked on …"). `finish` unblocks dependents at once.
- Each task has one holder. The CLI (`agent-manager task … --json`) and MCP give the same result.
- Only the holding session can `finish` or `release` a task. Verified 2026-12-09: another session was refused with "task … is not yours to settle; <holder> holds it".
- No automatic dispatch and no quota detection.
- Lifecycle hooks exist (`session_state`, `task_finish`) but none is configured. Adding one is a global settings change, so it is not done.

Tool and model facts:
- Node 24.21 runs `.ts` files natively and `node:test` runs `.ts` tests, so M1 can start with no packages. `tsc` and lint wait for approval E2.
- Claude Code subagents can use opus, sonnet, haiku and fable.
- OpenCode workers use `omniroute/coding-free-fallback`, which routes only to free-tier providers: OpenRouter free, NVIDIA, Groq, Cloudflare Workers AI and Gemini Flash-Lite.
- Each provider account's billing state cannot be seen from the routing config. The route stays approved because the owner approved it (ADR-036). Every other model fails closed: not used.

## Decision

1. **Queue.** The Agent Manager task list is the development queue. Each unit of work is a pair of tasks:
   - `IMPL <id>: …` is claimed by a worker and finished by the worker when its checks pass.
   - `REVIEW <id>` depends on the IMPL task, is claimed only by the architect, and is finished only after review passes and the work is integrated.
   - Downstream tasks depend on the REVIEW task, so nothing unlocks before review passes.
2. **Workers claim by id.**
   - A worker lists tasks and claims the oldest unblocked `IMPL` task. It never claims `REVIEW` or `LEASE` tasks.
   - Corrections go back to the same worker session through `send_session`. The REVIEW task stays claimed until the work passes.
   - If a worker's context runs out, a fresh session continues from the saved files without claiming. The exhausted holder is then asked to `finish` only. If it cannot, the architect deletes and recreates the REVIEW task without the dependency and records why on the issue.
3. **Extended states** are kept on the GitHub issue (labels) and in the handover record, not in a second database. They map to the queue like this:

   | Extended state | Agent Manager |
   |---|---|
   | Planned, Blocked, Awaiting owner | Issue only, no task yet |
   | Ready | IMPL pending, unblocked |
   | Claimed, In progress | IMPL in progress |
   | Interrupted | IMPL in progress and its session is dead. It is revived or released |
   | Awaiting review | IMPL done, REVIEW pending |
   | Requiring correction | REVIEW in progress, correction sent |
   | Approved, Integrated | REVIEW done, merged |
   | Completed | Issue closed |

4. **Dynamic pool.** There is no fixed count. Start one worker per ready IMPL task, limited by:
   - the RAM and CPU actually free;
   - provider rate limits observed in sessions;
   - the review backlog (no more than about three tasks awaiting review).
   - One OpenCode session handles one IMPL task in that task's worktree. A session is bound to its directory, and widening it would need an OpenCode permission change, which is not made.
   - The architect starts a session for each newly ready task.
   - While the architect is away, running workers finish their tasks; the REVIEW gates hold dependent work anyway.
5. **Architect lease, a single leader.** *Amended 2026-12-10 by [ADR-040](ADR-040-ARCHITECT-FAILOVER.md): the lease is a watchdog-managed lease file with deterministic failover and handback; the queue-task lease below is retired once ADR-040 is live.*
   - A queue task `LEASE architect` is claimed by the active architect session. A second claim is refused and names the holder.
   - Handover means: update [ARCHITECT-HANDOVER](../operations/ARCHITECT-HANDOVER.md), then `release` the lease.
   - The standby architect (Codex CLI 0.174.0 through Agent Manager) is activated **manually**: the owner starts it, or tells the active architect to hand over. It claims the lease and resumes from the handover record.
   - Automatic failover is **not** claimed. It has not been demonstrated.
6. **Model allocation** (Claude Code, `Agent` tool `model`):
   - opus: architecture, security, hard debugging, high-risk review.
   - sonnet: routine planning, standard review, supervision.
   - haiku: log reading, documentation checks, administration.
   - Deterministic tools first: `openspec validate`, `node --test`, `graphify`, `git`.
   - The architect session's own model is whatever the owner launched. It is not switched from inside.
7. **Owner actions** go to the [owner-action register](../operations/OWNER-ACTIONS.md). They never stop independent work.

8. **Non-blocking supervision (2026-12-12).** The watchdog surfaces independent ready work and reviews while other workers wait, tracks continuation wake-ups durably (delivery ≠ acknowledgement), and never treats an empty queue as roadmap completion. Empty-queue wake requires architect-recorded `roadmap-evidence.json`; worker cleanup alerts require architect-recorded `completion-evidence.json` and never auto-kill unarchived workers. See living `development-architect-lease` and archive `2026-12-12-ops-nonblocking-development`.

## Consequences

- AGENTS.md and DEVELOPMENT-PLAN.md drop the four-worker cap.
- Workers need the Agent Manager MCP tools, which sessions it spawns already have.
- If the architect is absent, running workers finish their IMPL tasks. Starting new sessions waits for an architect, and dependent work waits at the REVIEW gates by design.

## Reversal

Go back to architect-dispatched tasks only (Point 3 mode). The queue tasks can simply be deleted.

## Codex native allocation

Project settings in `.codex/config.toml` specify Sol low for new Codex threads and Luna low for unnamed native subagents. Named roles in `.codex/agents/` pin both model and reasoning. Use native subagents only when the task benefits from a second bounded pass. Keep free OpenCode workers as the implementation workforce. Check the authenticated model list and rate limits when eligibility or remaining allowance matters. Never add model tiers by guessing identifiers. Escalate reasoning for a specific risk, failed check or unresolved decision.

The native model picker supports an explicit in-session operator choice. Task-based allocation uses named delegation. Keep the live architect session and its lease. OpenAI documents role settings taking precedence over explicit spawn settings, which precede subagent defaults and parent inheritance. [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) · [CLI commands](https://learn.chatgpt.com/docs/developer-commands?surface=cli)

## Resource-gated dispatch (owner instruction 2026-12-14)

The owner asked for an OpenCode task list that launches by laptop resource availability, continues while the architect is out of time or quota, and frees idle sessions. Concurrency stays the architect's decision, expressed in two places:
- **the dispatch list:** which IMPL tasks may run;
- **`max_workers`:** the cap, default 4.

The watchdog, not the architect, then launches a free-route OpenCode worker when memory, load and spacing allow. It continues released or stalled tasks, at most twice each. It stops the processes of idle `impl-*` sessions without archiving them. It never claims, releases, finishes or approves tasks. Change: `watchdog-auto-dispatch` (R-B08).
