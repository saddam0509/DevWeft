# Proposal

## Why

M3-01 (GitHub #40) built the `KnowledgeIndex` port over per-project SQLite FTS5 files, but nothing exposes it: no API route, no CLI command, and no MCP tool can reach it. M3-02 (release 0.3, DEVELOPMENT-PLAN) exposes `knowledge.search` on the loopback API, the CLI and the task-tool MCP server — always scoped to exactly one project, admission-gated with the `read` scope, results labelled as data, and failing safe on an empty, missing or corrupt index — realising the living spec `openspec/specs/knowledge-search/spec.md` (8 requirements, 16 scenarios).

## What Changes

- The controller (`ServeHandler` in `packages/devweft/src/cli/serve.ts`) owns one `KnowledgeIndex`, constructed lazily by its own `knowledgeIndex()` method from the handler's data root and the registered project repository roots (`dispatch.repositories`), closed at shutdown. It is a separate method so parallel work (M4-02 onboarding) can reuse the same instance.
- New read-scope route `GET /v1/projects/:id/knowledge/search?q=…&kind=…&limit=…` in `packages/devweft/src/api/api.ts`, admitted by the existing `admit()` gate before any handler runs. The api module receives the search through an injected seam (declared in `api.ts`; the module never imports the knowledge module).
- New CLI command `devweft knowledge search --project <id> [--kind <k>] [--limit <n>] <query…>` (`packages/devweft/src/cli/knowledge.ts`, dispatched from `cli/index.ts`) that talks only through `LoopbackClient` (ADR-017: the CLI never opens the store or an index) and renders untrusted rows as data.
- New MCP tool `knowledge.search` in `packages/devweft/src/mcp/`, scoped to the calling task's project (derived from the store row; a mismatched or missing scope is refused), forwarded over the existing per-attempt socket so the stdio child never opens an index. Results carry a `source: 'data'` label on every surface.
- Fail-safe semantics: unknown or never-synced project → empty results; corrupt index → the port rebuilds synchronously from source (M3-01 behaviour) and the rebuild is recorded as a store event; an unwired or failing index never crashes the route and never returns another project's rows.
- No change to `KnowledgeIndex` behaviour (no bug fix needed), no store schema change, no new dependency (`Store: none`, Node built-ins only).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- (none — implements `knowledge-search` exactly as specified; `skip_specs: true` is set instead of a delta)

## Shared contracts

Exposed here (realising the living `knowledge-search` spec):

- `GET /v1/projects/:id/knowledge/search?q=…&kind=…&limit=…` (scope `read`) → `{ projectId, source: 'data', results: [{ path, kind: doc|spec|adr|task|code, snippet, score }] }`, ordered by descending score and bounded by `limit`.
- MCP tool `knowledge.search` with arguments `{ query, kind?, limit?, projectId? }`; the project is the calling task's project and `projectId`, when given, must match it.
- CLI `devweft knowledge search --project <id> [--kind <k>] [--limit <n>] <query…>`, returning the same rows as the API and MCP surfaces.

Consumed (by name, through their `index.ts` only):

- `createKnowledgeIndex` / `KnowledgeIndex` (capability `knowledge-index`, ADR-025) — the port behind all three surfaces.
- `admit()` / `Scope` (capability `client-api`, ADR-018) — the single admission gate; the route declares scope `read`.
- `LoopbackClient` (ADR-017/018) — the CLI's only path to the controller.
- The per-attempt socket forwarding (capability `worker-execution`, M1-12) — the MCP child's only path to controller-side tool handling.

## Impact

- Code: `packages/devweft/src/cli/serve.ts` (knowledge ownership + dispatcher wiring, small separate edits), `packages/devweft/src/api/api.ts` (route + seam), `packages/devweft/src/mcp/index.ts` (tool), new `packages/devweft/src/cli/knowledge.ts` + dispatch line in `packages/devweft/src/cli/index.ts`, plus tests next to each. No edits to `api/types.ts` or `api/index.ts`: the seam type lives in `api.ts` and is passed structurally by serve.
- Store: none. No migration; the index keeps its own per-project files and layout version (`LATEST_SCHEMA_VERSION` is never pinned or touched).
- Dependencies: none. No network or model call on the default path.

## Traceability

- PRD: DW-013 (task-specific context, shared indexes), DW-004 (project isolation), DW-023 (privacy / secrets) — as cited in the living spec.
- ADRs: ADR-025 (knowledge backend and the `knowledge.search` surface), ADR-017 (single writer: only the controller process opens the index), ADR-018 (loopback admission with the `read` scope).
- GitHub issue: #45.
- EXECUTION.md scenarios: 5 (no cross-project leakage).

## Out of scope

- The UI surface of `knowledge.search` (web UI is M5; the API route is the surface it will consume). Recorded as a design deferral with reason.
- Wiring the `task-completed` sync trigger and the store-backed `documents()` provider into the controller (both seams exist from M3-01; search before first sync returns empty, per spec).
- Optional adapters (XERJ, Graphify), embeddings and model calls (ADR-025, ADR-021; owner approval required to install anything).
- Persisting the trigram setting as a config key (deferred in M3-01; the injected callback seam stays).

## Owner approval required

None: no new dependency, ADR change, spend, install or settings change. `node:sqlite` FTS5 was already accepted in ADR-025.

## Acceptance criteria

1. Every scenario in `openspec/specs/knowledge-search/spec.md` has a named `node:test` test, except the UI half of *Search via CLI and UI returns the same rows* and the two optional-adapter scenarios, which are deferred by design note (see design.md).
2. `npm run check` is green and `openspec validate m3-02-knowledge-search --strict` passes.
3. `tasks.md` is ticked except the final lead-architect item.
