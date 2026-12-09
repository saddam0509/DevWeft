# ADR-014 — Execution boundary: DevWeft controller, Ordewell runner layer as library

Date: 2026-12-08 | Status: **Accepted** | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

ADR-013 requires modular reuse under one authoritative controller. Ordewell and Claw Orchestrator were the leading application/task and execution candidates. Source-level evaluation ([evidence](../research/FOUNDATION-EVALUATION.md#execution-boundary-evaluation-2026-12-08)) found both contain a complete native-agent execution layer, so combining them would create duplicate runner, quota and session layers.

## Alternatives

A. Extend Ordewell so its orchestrator becomes DevWeft's controller. Rejected: Ordewell's design centres on the planner conversation (`createSession` binds planner, orchestrator and supervisor); cross-runner reassignment needs the user or AI supervisor; adapting it means a de facto fork of a single-maintainer, multi-release-per-day codebase.
A′. Drive Ordewell's daemon from a DevWeft controller. Rejected: two schedulers and task state machines.
B. DevWeft-owned controller; reuse Ordewell's separable runner layer as a pinned library. **Chosen.**
C. DevWeft controller with Claw Orchestrator `SessionManager`. Rejected as library: it loads 181/197 source files including its own orchestrator, autoloop and swarm; even base session classes import the swarm engine; CI is Ubuntu-only.
D. Combine Ordewell and Claw. Rejected: duplicate execution layer.

## Decision

DevWeft owns the controller: durable task store, scheduler, leases, merit-based assignment, deterministic reassignment, architect roles/handover, multi-project quotas and review queue. It reuses from `@ordewell/core` (Apache-2.0) only modules verified free of Ordewell's orchestrator, planner, plan store, supervisor and `createSession`:

- `StructuredRunner` / `RunnerRegistry` and built-in runner manifests (18 agents plus ACP);
- `OrdewellMcpServer` task tools (`task_complete`, `checkpoint`), hosted by DevWeft;
- runner accounts, sign-in checks and limit readers (`AccountLimitMonitor`);
- candidates still to confirm per use: `GitWorktreeIsolation` (not used for sandboxed workers; per-task shared clones instead, [ADR-022](ADR-022-WORKER-ISOLATION.md)), `SkillsService`.

Ordewell is wrapped behind a DevWeft-owned worker-adapter interface so it can be replaced or vendored. Claw Orchestrator (`engine-spawn.ts`, failover records, spend-cap ledger), Gas Town and Agetor remain references; small MIT extracts only with attribution and separate approval.

## Gate result

Passed 2026-12-08 on Ordewell `71e8bf062a3bf8332bc09d2af9acf4b9ae28f03b` (v0.16.0), local, no paid resources: 547/547 upstream runner contract tests, plus a DevWeft standalone test ([source](../research/evidence/ordewell-standalone.test.ts)) in which a host-owned `OrdewellMcpServer` and `StructuredRunner` complete a Claude Code task via `task_complete` over loopback HTTP, with no orchestrator/planner module in the import graph. A deliberately wrong assertion failed as expected.

## Consequences

- Pin exact Ordewell versions; upgrade deliberately (several releases per day; one maintainer wrote ~98% of commits).
- The worker layer runs on Node.js ≥20.3; the core-language decision (DW-ADR-009) must account for an in-process Node host or a Node worker sidecar.
- Ordewell UI packages depend on its daemon; UI reuse is not assumed. "Ordewell" name/brand is trademarked and not used.
- Preserve Apache-2.0 NOTICE/attribution. Not yet verified: real agent binaries, macOS, Windows at runtime, global state in the runner layer.

## Reversal

Replace the worker-adapter implementation (vendored Ordewell modules, Claw `engine-spawn.ts`, or own adapters) without changing the controller.
