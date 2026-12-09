# ADR-013 — Modular open-source component reuse

Date: 2026-12-07 | Status: **Accepted** | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

DevWeft must unify existing native coding agents, provider access, task scheduling, persistent recovery, shared skills and tools across Linux, Windows and macOS. Multiple existing projects implement useful portions but none has been established to meet the complete requirements. Previous workflow failures showed that adding routers or session managers without independent task authority is inadequate.

## Alternatives

A. Build all components from scratch. Maximum control, high duplicated effort.
B. Fork a whole existing application (Ordewell was the leading example). Faster access to existing functionality but inherits architectural decisions and constraints.
C. Create DevWeft as a modular application reusing compatible source, libraries, SDKs, protocols and adapters where practical. Select one authority for task state and dispatch. Retain freedom to replace components.

## Decision

Owner explicitly chose Option C. Use an open-source-first, component-based architecture; avoid wholesale fork or full rewrite. Evaluate Ordewell for substantial application reuse, Claw Orchestrator for execution, and Gas Town/Agetor for relevant scheduler, recovery and quota patterns. These are not approvals to embed any particular source. Keep native harnesses and external services independently replaceable, comply with licences and provider terms, and require source-level boundary review before selecting dependencies.

## Consequences

Potentially lower development effort than a rewrite, less inherited coupling than a full fork. DevWeft owns compatibility, integration, state model and security boundaries. A single scheduler/controller must prevent duplicate tasks and conflicting recovery. Prefer thin adapters or minimal extracted modules, not two competing control planes. Document attribution, pinned source versions and maintenance obligations. No core programming language or gateway chosen yet.

## Reversal

Individual components can be replaced behind stable contracts. Revisit the approved strategy only if evidence establishes a significant incompatibility or cost, with explicit owner approval. Do not automatically choose a full fork.

Evidence: [Foundation evaluation](../research/FOUNDATION-EVALUATION.md), [PRD](../requirements/PRD.md), [decision register](README.md).
