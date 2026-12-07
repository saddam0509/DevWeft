# Research and component selection

Initial research is based on public repository documentation and selected licence/SDK inspection, not full source audits or runtime benchmarking. Register entries are candidates, not dependency approvals. Author-reported performance numbers are not DevWeft measurements.

## Method

For each candidate record canonical source, checked date/commit, licence and component boundaries, runtime/language, maintenance and release history, documented features, source evidence, operating systems, install size/resource demand, interface, security and provider-term implications, overlap and gaps, adoption option (reuse, adapter, fork, reference, defer), limitations and minimal practical validation. Pin selected versions.

Evaluate one representative real-task workflow rather than repeatedly probing models. Use local/mock failures for failover and recovery tests where possible. Do not exhaust subscriptions. Measure accepted task throughput and correct recovery rather than agent counts.

## Priority questions

- Can the execution foundation dispatch independent native harnesses and persist tasks without an architect session?
- Can it record actual model/provider/account identity and recover after quota errors, crash and restart? Can work continue with reviews pending?
- Does it handle Git isolation, worktree conflicts, no-spend and human merge rules?
- Are Windows/macOS/Ubuntu support native, conditional or absent?
- Can one scheduler own the state? Are skills, knowledge and browsers modular?
- Can provider catalogue entries be safely refreshed from official sources, with terms, free/paid eligibility, region and freshness?
- Can the chosen licence and distribution model remain genuinely open source?

## Priority research groups

Execution: Claw Orchestrator, Gas Town, Ordewell, OpenWorker, Omnigent, Agent Orchestrator, Paperclip, Agetor. Gateway: Magpie, OmniRoute, Free Claude Code. Task/standards: Beads, Agent OS, OpenSpec, Task Master (licence restricted). Skills: Agent Skills, Vercel Skills, SkillSpector. Knowledge: Graphify, XERJ, TurboVec, WeKnora. Efficiency: RTK, Ponytail, Caveman, agy-fast, Headroom. Local models: LLMFit, LLMRun, ODS. Browser: Lightpanda, Chromium, Playwright CLI, Agent Browser. See register for remaining specialists.

## Known failure pattern motivating design

A routing group with primary and backup both exhausted returned quota errors; multiple nominal subagents used the same lead route. Session recovery attempts repeatedly failed. This illustrates that model fallback alone does not distribute work or ensure persistent development. The exact share of usage by each worker and cause of every failed resume were not established. Use independent task dispatch, durable checkpoints and explicit model identity. No private operational data included.

## Current research checkpoint

[Selected foundation source evaluation](FOUNDATION-EVALUATION.md) records the inspected files and gaps. The owner approved [Option C](../decisions/ADR-013-MODULAR-REUSE.md). Resume from the unresolved integration boundary and gateway decisions in [PROJECT-STATUS.md](../../PROJECT-STATUS.md); do not restart broad technology discovery.
