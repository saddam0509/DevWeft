# Design

- **Guard point:** reuse the controller completion guard chain (`leakGuard`, ADR-041 decision 2). A new `acceptanceGuard` runs after the leak guard; a failure refuses completion with reason `checks-failed` and the output tail, so no new task state is needed.
- **Retry:** on refusal the controller resumes the same agent session (existing resume path) with the failure appended to the prompt as "Checks failed:"; attempt count is kept on the task. After 2 refused retries the task moves to `blocked` with `checks-failed`.
- **Sandbox:** checks run through the existing sandbox backend with the task's level (Linux bubblewrap L1; Windows L0, noted in the UI as reduced isolation, ADR-023). Timeout per check, default 10 minutes, configurable.
- **Detection:** read-only file inspection (`packages/devweft/src/checks/detect.ts`, pure); proposals are shown for confirmation. The confirmed list, confirmation time, timeout and the AI-review flag are stored per project in the store (new migration, like the per-project Ponytail level, migration 32; ADR-017 single writer), served by `GET/PUT /v1/projects/:id/checks` and `GET /v1/projects/:id/checks/detect`. A changed command needs confirmation again.
- **Run records:** new store table `task_runs` (migration with pre-migration snapshot, existing pattern); output tail capped at 8 KB, secrets masked by the leak-guard patterns.
- **AI review:** reviewer role chain under the project spend policy (free-only refuses paid/unknown-price); its verdict is advisory and attached to the run record.
- **Model report:** aggregate query over `task_runs`; no network.
- **TUI (owner decision, 2027-01-01):** one summary line per task (checks passed/failed, attempts) with a key to expand it to the full run record (checks, exit codes, output tail).
