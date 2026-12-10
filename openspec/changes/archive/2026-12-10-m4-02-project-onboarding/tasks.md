# Tasks: Project onboarding (M4-02)

Worker skills: test-driven-development, security-and-hardening, api-and-interface-design, openspec-propose, openspec-apply-change.
Implements the living spec `openspec/specs/project-onboarding/spec.md` (already approved; `skip_specs: true` — no requirement change). Scenario → test mapping lives in `design.md`.

## Approval and dependencies

- [x] Architect approval recorded: M4 release 0.3, GitHub #47, base `30123a9`. Dependencies verified at base: `knowledge` `createKnowledgeIndex` port, `remote` `createRemoteService.githubOp` (scope gate before any `gh` call), `store` `insertTask/listTasks/getTask/appendEvent`, `accounts` `requireHumanPrincipal`, `api` admission (`local` scope), `cli` `LoopbackClient` — all read from source (graphify queries returned no nodes for the two factory functions; verified directly in `knowledge/index.ts` and `remote/index.ts`).

## Implementation and evidence

- [x] Onboarding module in `packages/devweft/src/onboarding/` (`index.ts`, `onboarding.ts`, `onboarding.test.ts`): five explicit choices; analyse = `KnowledgeIndex.sync` only; spec import (OpenSpec folders + Markdown) and issue import (only via `remoteService.githubOp` `read-issues`) create `draft` tasks with deterministic ids and `source_requirement` source records; manual/skip/defer start nothing beyond one draft/recorded choice; every choice appends one `onboarding-choice` event. Tests first; every living-spec scenario has a named test (see design.md map). Run: `node --test packages/devweft/src/onboarding/onboarding.test.ts` — 16/16 green.
- [x] API route `POST /v1/projects/:id/onboarding` (local scope) in `packages/devweft/src/api/api.ts`; serve dispatch branch + `handleOnboardingCommand` (human-principal gate, named-fields-only body) + private `knowledgeIndex()` factory and `repositories` wiring in `packages/devweft/src/cli/serve.ts`. Keep shared-file edits small and in separate functions (M3-02 parallel).
- [x] `devweft onboard --project <id> analyse|import|skip|defer` in `packages/devweft/src/cli/onboard.ts` (+ `onboard.test.ts`) via LoopbackClient only; registration lines in `packages/devweft/src/cli/index.ts`. Run: `node --test packages/devweft/src/cli/onboard.test.ts` — 7/7 green (incl. end-to-end HTTP import + non-human refusal + unreachable exit 4).
- [x] Run targeted tests, then `npm run check` and `openspec validate m4-02-project-onboarding --strict`; tick this list except the architect item. Evidence: `npm run check` exit 0 (boundary check ok; 831 pass, 1 skipped, 0 fail); `openspec validate m4-02-project-onboarding --strict` valid.
- [x] Lead architect reviews, archives and updates status.
