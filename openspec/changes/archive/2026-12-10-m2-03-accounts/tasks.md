# Tasks: Provider accounts (M2-03)

Worker skills: test-driven-development, security-and-hardening, api-and-interface-design, openspec-propose, openspec-apply-change.

## Approval and dependencies

- [x] Architect approval recorded: M2 opened (OA-13), GitHub issue #34. Dependencies: M1 integrated (models `eligible()`, store port, admission `Principal`). Migration v4 reserved for M2-01, v6 for M2-06; this change ships a marked no-op v4 placeholder (design D6).

## Implementation and evidence

- [x] Store migration version 5 (`accounts`, `limit_pauses`) and accessors in `packages/devweft/src/store/store.ts`, `types.ts`, `index.ts`; tests in `packages/devweft/src/store/accounts.test.ts` (fresh DB reaches v5, tables have no credential columns, FK enforced, placeholder v4 recorded). Run: `node --test packages/devweft/src/store/accounts.test.ts` — 8/8 pass.
- [x] Accounts module in `packages/devweft/src/accounts/` (`index.ts` port + implementation): add/sign-in/sign-out/pause/clear-pause/status and the eligibility join; human-principal gate. Tests in `packages/devweft/src/accounts/accounts.test.ts` covering every `provider-accounts` scenario this change settles and the `provider-eligibility` account-state scenarios via the join. Run: `node --test packages/devweft/src/accounts/accounts.test.ts` — 9/9 pass.
- [x] CLI `devweft account …` in `packages/devweft/src/cli/accounts.ts` (loopback client; registration lines in `packages/devweft/src/cli/index.ts`); account routes in `packages/devweft/src/api/api.ts` and handler in `packages/devweft/src/cli/serve.ts` (architect correction, ADR-017). Tests: `packages/devweft/src/cli/accounts.test.ts` (10/10, incl. controller-offline unreachable and stub-client outcomes) and `packages/devweft/src/cli/serve-accounts.test.ts` (6/6, incl. remote/non-local principal refused on every mutation).
- [x] `openspec validate m2-03-accounts --strict` green ("Change 'm2-03-accounts' is valid"; one INFO about converting the new human-principal block MODIFIED→ADDED at archive, design D7). `npm run check`: boundary check ok, 473/477 pass; the 3 failures are the pre-existing v3 schema pins in `store/ui-sessions.test.ts` (2) and `store/interruption.test.ts` (1) — outside this task's allowed files, bumped by the architect at integration (as M1-12 did for v3). All other tests pass.
- [x] Lead architect reviews the diff, replaces the v4 placeholder with M2-01 SQL, bumps schema-version pins (ui-sessions/interruption tests), archives the change and updates PROJECT-STATUS.md / SESSION-HANDOVER.md.
