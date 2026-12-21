# Design: default-quality-stack-and-deploy-lifecycle

## Architecture
1. **Default quality-stack prompt injection (`packages/devweft/src/execution/quality-stack.ts`):**
   - Pure builder composed into `buildTaskPrompt(...)` for *every* provider/runner (never provider-specific, never edits global configs).
   - Detects project capabilities (`hasOpenSpec`, `hasGraphify`, `approvedSkills`) and appends concise, bounded guidance:
     - Follow the linked OpenSpec change and tick only verified tasks.
     - Query `graphify query` before broad source reads when `graphify-out/graph.json` exists.
     - Apply minimal-change / clean-engineering discipline (Ponytail) and list `Skills applied:` + exact test commands/results in completion evidence.
   - Configurable per project (default ON, transparent in UI so users can inspect what is sent).
2. **Release / Deploy Readiness Panel (`packages/web/src/release-lifecycle.tsx` + read-only `/v1/projects/:id/readiness`):**
   - Reports verified gates from real repo/store facts: spec validated, tasks reviewed, test command status, build command, preview status, Git branch/clean state, and human-approved deploy checklist.
   - Keeps protected-branch merge and production deploy strictly human-triggered and explicitly disclosed (never fakes a one-click auto-deploy).

## Platform notes
- Windows/macOS/Linux: identical pure prompt builder and readiness report; commands execute via existing platform-aware checkout/sandbox ports.
