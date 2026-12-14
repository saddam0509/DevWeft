# Proposal

## Why

The watchdog spawns workers with `--model omniroute/coding-free-fallback`, but at 21:10 OpenCode ran session 3c2ae347 on "Qwen3 4B Instruct (local) Ollama" instead. The session failed on its first compaction, the watchdog treated it as ended and relaunched, and the stray session stayed alive until the architect killed it. AGENTS.md requires: "Workers use only omniroute/coding-free-fallback; any other model fails closed." The watchdog requested the right model but never verified the session actually ran it.

## What Changes

- After each `am_spawn_worker`, the watchdog verifies the session's model within a bounded wait and fails closed on mismatch: kill and archive the session, log `dispatch-model-mismatch` with the observed model, do not relaunch automatically, notify the architect once with an escalation, and count it toward the recovery limit.
- No structured model field exists in `agent-manager sessions --json` or `read --json` (verified 2026-12-14: keys are id, name, tool, group, directory, status, running, archived, agent_session_id, branch, self), so verification matches the exact model label OpenCode shows in `agent-manager read`. An unobservable model within the bounded wait is also a mismatch (fail closed), never a pass.
- Before any relaunch or revive, any earlier session for the same task that is still alive is killed first, so no two live sessions exist for one IMPL task.
- Fixture mode keeps working, with fixture tests for a correct model, a wrong model (killed, archived, logged, no relaunch), and a stale earlier session killed before relaunch.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `development-architect-lease`: worker auto-dispatch gains post-spawn model verification with fail-closed handling and a single-live-session rule for relaunches and revives (ADR-039, ADR-040).

## Impact

- Code: `scripts/ops/devweft_watchdog.py` (dispatch spawn/verify path, relaunch/revive guards, new `am_archive`), tests in `scripts/ops/test_devweft_watchdog.py`.
- No changes to agent-manager, OpenCode, OmniRoute, DSH, or any global configuration. The live watchdog is not restarted by this change; the architect reloads it after review.
- Behaviour: a mismatched worker is stopped and archived instead of running unverified or being duplicated; verification adds a bounded read loop after spawn.
