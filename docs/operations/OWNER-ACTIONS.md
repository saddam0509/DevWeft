# Owner-action register

Items only the owner can decide ([ADR-039](../decisions/ADR-039-DEVELOPMENT-OPERATIONS.md) §7). None blocks independent work; the "Blocks" column names what waits.

| Id | Action needed | Why reserved | Blocks | Status |
|---|---|---|---|---|
| OA-1 | Approve dev dependencies: `typescript` (Apache-2.0) and one lint tool | New dependency | Typecheck and lint gates (M1-02 parts). Code runs without them on Node 24 | Open |
| OA-2 | Approve GitHub Actions on the repository | External service, settings | M1-02 CI | Open |
| OA-3 | Approve Agent Manager as an optional runtime integration of the product (Apache-2.0, already installed for development) | Application dependency | M2 `agent-manager` adapter | Open |
| OA-4 | Optional `main` ruleset and a scoped agent token | Security setting | Nothing in M1 | Open |
| OA-5 | Rewrite published history to remove a local home path from commit 4b5deb3 (fixed in 6cf04bf) | Destructive, force-push | Nothing | Open; default is leave as is |
| OA-6 | Optional hook in Agent Manager `hooks.toml` to record session states | Global tool settings | Nothing; manual monitoring works | Open |
| OA-7 | `@ordewell/core` install check | Dependency | Deferred by ADR-038 | Parked |
| OA-8 | OpenSpec 2.3.0 upgrade | Owner kept 1.16.1 | Nothing | Parked |
| OA-9 | SkillSpector, XERJ, Lightpanda (AGPL), remote transport, code signing, keychain | Dependencies, licence, spend | M3–M7 items | Parked (PROJECT-STATUS) |
| OA-10 | Stage transition to application development | Stage gate | — | **Granted 2026-12-09** under the integration-first strategy |
