# Tasks

## 1. Catalogue data and port

- [x] 1.1 Built-in path catalogue (five paths: web-foundations, data-and-sql,
  testing-and-release, security-foundations, ai-engineering) over shared pack/skill
  references using `career-paths.ts`; tests for shared pin, missing pack and goal switch
- [x] 1.2 Read-only API/CLI path list (`GET /v1/learning/paths`, `devweft learn paths`)
  with installed/missing availability; no network, no mutation on read

## 2. Surfaces

- [x] 2.1 Web Learn area path cards with honest availability and goal selection
- [x] 2.2 TUI plain-text path list and selection; wired into the interactive Learn view
  (Tab focus, Enter sets goal) and the non-TTY `tui --mission` output
- [x] 2.3 Goal selection writes the goal-only career-paths record through the durable
  store row (migration 29) and `GET/POST /v1/learning/goal`; Web panel and TUI use it;
  integration test proves mission progress and evidence survive a path switch

## 3. Verification and docs

- [x] 3.1 `openspec validate learning-path-catalogue --strict`, `openspec validate --all --strict`,
  targeted tests, web build/typecheck/lint
- [x] 3.2 Update PROJECT-STATUS.md and SESSION-HANDOVER.md
- [x] 3.3 Browser check of the Web learning-paths panel (real controller, goal switch,
  availability labels, 390px narrow width, reduced motion)
- [x] 3.4 Real-PTY regression test for the TUI Learn overlay against a live `serve`:
  palette `learn`, Tab focus, arrow movement, Enter sets the goal, API returns it,
  fresh TUI process shows the saved `*` marker
