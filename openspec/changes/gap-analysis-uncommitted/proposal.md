## Why

Three uncommitted changes sit on `docs/foundation` without an OpenSpec change, which ADR-036 requires before commit:

1. **`packages/devweft/src/api/api.ts` — bootstrap TTL**: `BOOTSTRAP_TTL_MS = 60 * 60_000` (1 hour) plus `bootstrapCreatedAt` tracking, so the single-use UI bootstrap token stays valid for an hour or more (DW-003). Previously it expired much sooner.
2. **`packages/devweft/src/execution/index.ts` — opencode testedRange**: extended from `'>=2.4.0 <2.5.0'` to `'>=2.4.0 <2.6.0'` (M8-06), reflecting the verified opencode 2.5.x compatibility.
3. **`packages/website/src/styles.css` — overlay fix**: forces `opacity: 1 !important; transform: none !important;` under `[data-motion-gate="paused"]` and `[data-motion-gate="reduced"]`, so nothing stays hidden behind an unfinished animation ("the layer") when motion is paused or reduced (R-H20, R-N01–R-N06).

None of these adds a dependency, changes an ADR, or requires install/spend — but all three touch behaviour and need an OpenSpec change before they can be committed per ADR-036.

## What Changes

- **`packages/devweft/src/api/api.ts`**: add `BOOTSTRAP_TTL_MS` constant, `bootstrapCreatedAt` field on `ApiInternals`, initialise it in `createApiServer`, set it in `mintBootstrapToken`, and treat a token older than `BOOTSTRAP_TTL_MS` as stale (serves the expiry guidance page instead of the UI).
- **`packages/devweft/src/execution/index.ts`**: change `testedRange` to `'>=2.4.0 <2.6.0'`.
- **`packages/website/src/styles.css`**: append `opacity: 1 !important; transform: none !important;` to the paused and reduced motion-gate rules.

## Capabilities

- `api` MODIFIED: bootstrap token TTL 1 hour with staleness check.
- `execution` MODIFIED: opencode testedRange extended to `<2.6.0`.
- `website` MODIFIED: motion-gate overlay fix.

## Impact

- **Code:** 3 files, additive/small.
- **Dependencies:** no new dependency.
- **Tests:** existing tests cover these paths; no new test file required (behaviour already exercised by `api` bootstrap tests and `execution` opencode definition tests).

## Traceability

- **PRD:** DW-003 (UI bootstrap token), DW-024 (opencode agent CLI), R-H20/R-N01–R-N06 (website motion).
- **ADRs:** ADR-018 (API), ADR-020 (CLI), ADR-036 (OpenSpec mandatory).
- **GitHub issue:** none yet.

## Sequencing and approvals

- **Sequence:** none — three independent small behavioural changes.
- **Owner approval required:** none (no new dependency, no ADR change, no install, no spend).

## Out of scope

- Committing without OpenSpec (this change is the OpenSpec for all three).