# ADR-029 — Source layout: two-package npm workspace

Date: 2026-12-08 | Status: **Accepted** (owner chose "Option 2" on 2026-12-08; resolves TECHNICAL-ARCHITECTURE §7 question 1) | Decision owner: DevWeft product owner.

> **Amended 2026-12-09 by [ADR-038](ADR-038-INTEGRATION-FIRST.md)** (integration-first). Where this record conflicts with ADR-038, ADR-038 applies.

## Context

- ADR-016: strict TypeScript, one Node process, SEA binary. Only Node code is bundled into the binary.
- ADR-019: the web UI is a React 19 + Vite browser build, embedded in the SEA as static files.
- ADR-020: the CLI and Ink TUI are Node code that runs in the same process as the core.
- TECHNICAL-ARCHITECTURE §2: every external dependency already sits behind a DevWeft-owned port, so module boundaries are code boundaries, not package boundaries.
- ADR-028: the per-PR licence check covers new dependencies; there is one maintainer.
- The plugin interface for community adapters arrives at M7 (§7 question 6).

## Alternatives

A. One package with folders and two TypeScript configs. Rejected: browser and Node dependencies share one manifest, so licence, size and bundle checks cannot separate them.
B. **Two-package npm workspace. Chosen.**
C. One package per module (core, store, CLI, TUI, web, each adapter). Rejected for now: build ordering, project references and version upkeep across many packages are disproportionate for one maintainer.

## Decision

- Root `package.json` declares npm workspaces (built into npm; no extra tool).
- `packages/devweft`: the published package and SEA entry. Holds core, CLI and TUI, Node types only. Modules are folders matching the §2 ports; a lint import rule forbids imports across modules except through their port files.
- `packages/web`: private (`"private": true`), browser types only, built by Vite. Its build output is copied into `packages/devweft` as SEA assets; it is never imported as code.
- Shared API types (request/response and event shapes) live in `packages/devweft` and are imported by `web` as type-only imports.
- `packages/website`: private (`"private": true`), browser types only, built by Vite for the public marketing site (M13; ADR-019, ADR-028, ADR-035). It reuses the exact React/Vite pins of `packages/web` (OA-16) and shares no runtime code with it. Its `dist/` output is published to free static hosting by the owner (`packages/website/docs/DEPLOY.md`) and is **not** SEA-embedded: SEA/release asset selection stays `packages/web` only, and `scripts/release.ts` names `packages/website` as excluded (`WEBSITE_WORKSPACE_REL_PATH`). The original "two-package" title is retained for history; this is the core two plus one optional private marketing package.
- `packages/plugin-api` is added only when M7 work starts (§7 question 6).
- CI runs typecheck, lint, tests and the dependency licence check per package.

## Consequences

- Browser dependencies never reach the runtime or the SEA bundle; each package's dependency list is checked separately.
- Two `package.json` files and two TypeScript configs to maintain; one lockfile at the root.
- Module boundaries inside `packages/devweft` depend on the lint rule, not on package isolation.

## Reversal

Moving a module folder into its own workspace package is mechanical, because cross-module imports already go through port files.
