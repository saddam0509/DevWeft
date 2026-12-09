# Tasks: M1-07 Loopback API module

## 1. OpenSpec change

- [x] 1.1 Proposal, design (settles archived client-api-admission Q1 421 status, Q2 version-endpoint admission, Q4 route prefix; Q3 terminal-input deferred), delta specs for `client-api` (mechanics), `task-lifecycle` (loopback endpoints) and `provider-catalogue` (prefix only) under `openspec/changes/m1-07-loopback-api/` — proven by `openspec validate m1-07-loopback-api --strict`

## 2. Tests first (RED, `node:test`)

- [x] 2.1 `packages/devweft/src/api/token.test.ts`: token file created 0600, reused on second read, empty file refused, parent dir 0700 — proven by failing against the absent module (RED: ERR_MODULE_NOT_FOUND)
- [x] 2.2 `packages/devweft/src/api/admit.test.ts`: pure `admit()` — Host 421, Origin 403, missing/wrong bearer 401, correct bearer `cli`+`local`, cookie mutation without own Origin 403, scope coverage/insufficient 403, no-scope route refused, remote principal never `local` — proven by failing against the absent module (RED)
- [x] 2.3 `packages/devweft/src/api/api.test.ts`: real server on an ephemeral loopback port — version endpoint, bad token/Host/Origin envelope refusals, task list/status reads, not-found envelope, SSE resume-only-missing + redaction + flushed headers, UI bootstrap exchange/reuse-refusal/session-restart, handler delegation and 501 without handler, loopback-only bind — proven by failing against the absent module (RED)

## 3. Implement (GREEN)

- [x] 3.1 `packages/devweft/src/api/types.ts`, `token.ts`, `admit.ts`, `api.ts`, `index.ts` (port): `createApiServer` over `node:http` bound to 127.0.0.1, single `admit()` gate, shared error envelope, `GET /v1/version`, store-backed task reads, SSE resumed by `Last-Event-ID`, hashed UI sessions in the store file, injected `TaskCommandHandler` for writes — Node built-ins only, erasable TypeScript
- [x] 3.2 Rerun the filtered api tests until green; refactor without changing behaviour

## 4. Checks

- [x] 4.1 `npm run check` passes (boundary check + full test suite)
- [x] 4.2 `openspec validate m1-07-loopback-api --strict` passes
- [ ] 4.3 Architect updates PROJECT-STATUS.md and SESSION-HANDOVER.md at review (worker does not edit them)
