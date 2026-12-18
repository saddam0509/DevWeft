# Tasks

## 1. Catalogue data and port

- [ ] 1.1 Built-in path catalogue (five paths: web-foundations, data-and-sql,
  testing-and-release, security-foundations, ai-engineering) over shared pack/skill
  references using `career-paths.ts`; tests for shared pin, missing pack and goal switch
- [ ] 1.2 Read-only API/CLI path list (`GET /v1/learning/paths`, `devweft learn paths`)
  with installed/missing availability; no network, no mutation on read

## 2. Surfaces

- [ ] 2.1 Web Learn area path cards with honest availability and goal selection
- [ ] 2.2 TUI plain-text path list and selection

## 3. Verification and docs

- [ ] 3.1 `openspec validate learning-path-catalogue --strict`, `openspec validate --all --strict`,
  targeted tests, web build/typecheck/lint
- [ ] 3.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
