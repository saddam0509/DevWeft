# Tasks: ai-requirements-chat-and-spec-pipeline

- [x] 1.1 Add store migration and repository methods for `ideation_sessions` and `ideation_messages` with unit tests.
- [x] 1.2 Create `packages/devweft/src/ideation/` port with dual adapters (`http-openai`/`http-anthropic` + `native-cli`), free-only policy check, BRS Markdown exporter, and OpenSpec change scaffolder/validator (with deterministic mock tests).
- [x] 1.3 Wire `/v1/ideation/*` routes in `packages/devweft/src/api/api.ts` and `packages/devweft/src/cli/serve.ts` with route tests (auth, policy refusal, traversal refusal, export, draft-openspec).
- [x] 1.4 Build Web UI **Idea & Spec** chat panel (`packages/web/src/ideation-panel.tsx` + `ideation-view.ts`) with provider/model picker, **Save as BRS**, **Draft OpenSpec**, and **Validate & Sync Tasks** actions.
- [x] 1.5 Add TUI `idea` overlay wired to `/v1/ideation/*` in `packages/devweft/src/tui/` and `cli/tui.ts`.
- [x] 1.6 Verify live end-to-end flow on a disposable project (idea → BRS → validated OpenSpec → synced task).
- [x] 1.7 Run `openspec validate ai-requirements-chat-and-spec-pipeline --strict` and update `PROJECT-STATUS.md` and `SESSION-HANDOVER.md`.
- [x] 1.8 Make task sync create and link controller tasks for `tasks.md` items, update linked task titles, and commit checkbox updates from task status (focused test).
