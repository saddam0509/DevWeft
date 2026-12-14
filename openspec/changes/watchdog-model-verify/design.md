# Design

## Context

See proposal.md for motivation. Relevant current code: `am_spawn_worker` (fixed tool/model constants), `dispatch_decision` + `_apply_dispatch_decision` (launch/relaunch/revive/escalate/idle-release), `am_kill`, `_am_revive`. The relaunch branch already defers while a *known* previous session is running, but only sessions recorded in the dispatch entry; a session the watchdog believes has ended (the 3c2ae347 incident) can still be alive, and the revive branch never checks for a second live session.

Verified 2026-12-14 against the live agent-manager: `sessions --json` and `read --json` expose **no model field** (keys: id, name, tool, group, directory, status, running, archived, agent_session_id, branch, self). The model is visible only as the OpenCode footer label in `agent-manager read` output, e.g. `Build · Coding Free Fallback OmniRoute` (the free route), versus the incident's `Qwen3 4B Instruct (local) Ollama`.

## Goals / Non-Goals

**Goals:**

- Verify a spawned worker's model before it does substantive work; fail closed on any mismatch or unobservable model.
- Guarantee at most one live session per dispatched IMPL task across relaunch and revive.

**Non-Goals:**

- Changing how the model is requested, agent-manager, OpenCode, OmniRoute or DSH configuration (forbidden by the task).
- Restarting the live watchdog (architect reloads after review).
- Re-verifying long-running workers every check (verification is a spawn-time gate; a later model switch is out of scope).

## Decisions

### D1. Model identity comes from the on-screen footer label, matched exactly

No structured field exists, so the watchdog reads the session screen (`agent-manager read`) and matches the footer label `Build · Coding Free Fallback` — the display label of `omniroute/coding-free-fallback` — and, once observed, appends the provider segment (`OmniRoute`). Matching is anchored to the footer position (the last non-empty lines / the `· <model> ·` composer line), never to arbitrary screen text: the worker prompt itself contains the string `omniroute/coding-free-fallback`, so a naive substring search would pass a wrong-model session. A different observed label (e.g. `Qwen3 4B Instruct (local) Ollama`) is a mismatch carrying the observed label for the log.

Alternative rejected: parse `--model` back from the pane's process argv — the argv shows the spawn wrapper, not the resolved model, and OpenCode can silently fall back (the incident).

### D2b. Runtime re-verification on every check (review correction)

The spawn-time check alone misses a mid-session switch (compaction/failover) — the 21:10 incident may have been exactly that. So `check()` also runs `verify_runtime_worker_models` for every live session recorded on a `launched` dispatch entry: an observed wrong label fails closed with `phase=runtime`; an **unobservable** label on a periodic check does nothing (screens scroll; only the spawn check fails closed on `unobservable`). The `Plan ·` footer prefix is accepted alongside `Build ·`, same model-segment rule.

### D2. Bounded wait, then fail closed

After spawn, poll the screen until the footer label is observable or a bounded wait expires (default 60s, config `model_verify_timeout_s`, poll every 2s; the poll interval may reuse `event_poll_s`-scale pacing in code but is a module constant for testability). A correct label passes. A wrong label fails immediately. No label by the deadline also fails closed with observed model `unobservable`.

### D3. Mismatch handling: kill, archive, log, escalate once, spend a recovery

On mismatch the executor: (1) kills then archives the session (new `am_archive`, hook-compatible: `agent-manager archive <id>`); (2) logs `dispatch-model-mismatch` with impl, session, expected and observed model; (3) does **not** relaunch automatically — the entry keeps state `launched` with the mismatched session recorded, so the normal recovery counting applies; (4) increments a dedicated `model_mismatches` counter on the entry that counts toward `DISPATCH_MAX_RECOVERIES` alongside launches/revives, so repeated mismatches escalate instead of looping; (5) notifies the lease holder once per mismatched session with an escalation message (reusing the existing `dispatch_escalated` once-per-impl guard pattern via a per-session marker in state). No task claim is touched (the watchdog never claims/releases/finishes tasks).

### D4. Single live session: kill stale sessions before relaunch and revive

Before spawning a relaunch, and before reviving, the executor kills any earlier session recorded for the same entry that is still running (checked against a fresh `sessions --json` snapshot passed into the executor, matching the existing decision/execution split), logging `dispatch-stale-session-killed`. This closes the incident gap where a session believed ended was still alive. `dispatch_decision` keeps its existing deferral; the executor guard is defence in depth and also covers revive, where the claim holder may be a different session than the one revived.

### D5. Fixture mode

`am_archive` records to `archived.jsonl` in fixture mode, mirroring `am_kill`. Screen reads in fixture mode return `screen-<session-id>.txt` (the existing `am_screen_digest` fixture convention), so tests script correct/wrong/unobservable labels deterministically. Existing fixture tests must keep passing: the single existing `DispatchCheckIntegration` launch test reads no screen file, so fixture mode defaults an absent screen file to the correct label for backwards compatibility — **only** in fixture mode; live mode with no label fails closed. Wait/poll timing is injectable in tests (module-level constants patched by tests) so no test sleeps.

## Risks / Trade-offs

- [Risk] OpenCode changes its footer wording, so the expected label no longer matches → Mitigation: match on the model segment only, keep the expected label in one constant (`DISPATCH_MODEL_LABEL`) next to `DISPATCH_MODEL`, and fail closed loudly (escalation) rather than silently passing.
- [Risk] Footer not yet rendered when the wait expires on a slow start → Mitigation: 60s bounded wait is generous for a TUI footer; a false mismatch costs one recovery and an escalation, never an unverified worker.
- [Risk] Worker text on screen coincidentally contains the footer pattern → Mitigation: footer-anchored extraction (last lines / composer line), not whole-screen substring.
- [Risk] Killing a "stale" session that is actually the legitimate worker → Mitigation: only sessions already recorded on the dispatch entry for the same task are killed, and only immediately before a relaunch/revive replaces them.

## Migration Plan

Deploy: merge, then the architect reloads the watchdog (task instruction: do not restart the live watchdog). Entries, state and config are backward compatible (new optional config key with a default; new optional entry counter defaulting to 0). Rollback: revert the change; no state migration is required because the new entry/state keys are additive and ignored by older code.

## Open Questions

None. The model-observation method (whole-screen vs footer substring) is settled in D1 by the prompt-echo false-positive risk.
