# Design: ai-requirements-chat-and-spec-pipeline

## Architecture
1. **Store schema (next migration):** durable `ideation_sessions` (`id`, `project_id`, `title`, `mode`, `provider_id`, `model`, `artifact_path`, `openspec_change`, `created_at`, `updated_at`) and `ideation_messages` (`id`, `session_id`, `role`, `content`, `provider_id`, `model`, `created_at`). Single source of truth owned by `serve.ts`.
2. **Dual chat adapter port (`packages/devweft/src/ideation/`):**
   - `http-openai` / `http-anthropic` adapter: calls user-configured loopback/custom endpoints (OmniRoute, Ollama, LM Studio, or vault-keyed BYOK APIs) using built-in `fetch`, with fail-closed `free-only` policy enforcement (unknown price refused unless user explicitly picks a paid/BYOK route).
   - `native-cli` adapter: invokes an existing installed, user-authenticated CLI (`opencode`, `claude`, `codex`, `gemini`, `cursor-agent`, etc.) in non-destructive read-only / prompt mode through argv-only spawn (Windows `PATHEXT` aware, no credential copying).
   - Default system prompt instructs the assistant to act as a concise requirements architect producing structured BRS/PRD sections and identifying unknowns before proposing specs.
3. **Idea → BRS/PRD → OpenSpec pipeline:**
   - `Save as Doc / BRS`: writes the refined Markdown artifact cleanly inside the project's `docs/requirements/<slug>.md` (path-traversal safe, human-editable).
   - `Draft OpenSpec change`: scaffolds `openspec/changes/<slug>/{proposal.md,design.md,tasks.md,specs/<cap>/spec.md}` from the session/BRS using the default template rules (PRD/ADR/scenarios), runs `openspec validate <slug> --strict` locally, and surfaces exact validation feedback.
   - `Create Tasks`: converts approved `tasks.md` items into controller tasks through the controller create path (one linked task per dotted-decimal item, de-duplicated by change/spec id), updates linked titles from `tasks.md`, then reuses `specSync` so OpenSpec and DevWeft stay in sync.
4. **Loopback API routes:**
   - `GET /v1/ideation/sessions?project=<id>` / `POST /v1/ideation/sessions`
   - `GET /v1/ideation/sessions/:id` / `POST /v1/ideation/sessions/:id/messages`
   - `POST /v1/ideation/sessions/:id/export-doc`
   - `POST /v1/ideation/sessions/:id/draft-openspec`
   - `POST /v1/ideation/sessions/:id/sync-tasks`
5. **Surfaces:**
   - Web UI: new **Idea Chat** panel accessible from Overview "Start from an idea", Projects, and top nav (`Idea & Spec`), with provider/model selector (free/local/BYOK badges), conversation thread, **Save as BRS**, **Draft OpenSpec**, and **Validate & Sync Tasks** actions.
   - TUI: `chat` / `idea` palette overlay backed by the same `/v1/ideation/*` endpoints (with mouse scroll/click support once `tui-mouse-support` lands).

## Platform notes
- Windows/macOS/Linux: HTTP adapter identical everywhere; CLI adapter reuses Windows `PATHEXT` resolution.
