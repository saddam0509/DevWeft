# Tasks: Git remote (M4-01)

Worker skills: test-driven-development, security-and-hardening, api-and-interface-design, openspec-propose, openspec-apply-change.
Implements the living spec `openspec/specs/git-remote/spec.md` (already approved; `skip_specs: true` — no requirement change). Scenario → test mapping lives in `design.md`.

## Approval and dependencies

- [x] Architect approval recorded: M3/M4 release 0.3, GitHub #43, migrations 7–10 reserved (7=M3-03, 8=M3-06, 9=this task, 10=reserved). Dependencies: `checkout` GitRunner port, `api` admission (`Principal`/`local` scope), `store` port, `log` redactor — all verified at base `cfc8ca1`.

## Implementation and evidence

- [x] Store migration 9 (`remotes` table — no credential columns) + marked no-op placeholder migrations 7 (M3-03) and 8 (M3-06) (`SELECT 1;`), with `getRemote`/`upsertRemote`/`listRemotes`/`deleteRemote` accessors in `packages/devweft/src/store/store.ts`, `types.ts`, `index.ts`; tests in `packages/devweft/src/store/remotes.test.ts`. Run: `node --test packages/devweft/src/store/remotes.test.ts` — green.
- [x] Remote module in `packages/devweft/src/remote/` (`index.ts` port + `remote.ts`): connect/scopes (name/reference-only auth), `checkPush` gate (no-remote/protected/force/unknown-branch/scope-missing), FF-checked single-attempt `push` with redacted failure events and no retry, settings refusal before any remote call, scope-gated GitHub operations (stubbed `gh` in tests). Every living-spec scenario that is not deferred (see design §Deferred) has a named test here and in `store/remotes.test.ts`. Run: `node --test packages/devweft/src/remote/remote.test.ts` — green.
- [x] API + serve wiring: remote routes in `packages/devweft/src/api/api.ts` (store-served reads; delegated writes) and `ServeHandler` remote/push/github command handling in `packages/devweft/src/cli/serve.ts` (single writer, ADR-017; `local`-scope gate server-side). Tests in `packages/devweft/src/cli/serve-remote.test.ts`.
- [x] `devweft remote` CLI in `packages/devweft/src/cli/remote.ts` (loopback client only; registration lines in `packages/devweft/src/cli/index.ts`): connect/scopes/status/list/push/open-pr/issues/comment/disconnect/settings (refused). Tests in `packages/devweft/src/cli/remote.test.ts` (incl. controller-offline unreachable, injected-client outcomes, credential-flag refusal, settings refusal). Suites run green.
- [x] `openspec validate m4-01-git-remote --strict` green; `npm run check` green (boundary check ok; full test suite passes).
- [x] Lead architect reviews, archives and updates status
