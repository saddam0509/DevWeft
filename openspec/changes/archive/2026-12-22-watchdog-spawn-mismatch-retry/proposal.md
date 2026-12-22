## Why

OpenCode intermittently starts a dispatched worker on its last-used model (observed `qwen3:4b-instruct` on Ollama) even though the watchdog passes `--model omniroute/coding-free-fallback`. The watchdog log holds 21 spawn-phase mismatches since 2026-12-15; three of four spawns on 2026-12-22 were correct. Every mismatch parks the task as `escalated` and needs a manual dispatch remove/add, which stalls continuous development (MM-05) for a transient spawn fault. Owner decision 2026-12-22: retry automatically once.

## What Changes

- A **spawn-phase** model mismatch on an entry with no earlier mismatch re-queues the entry once (it relaunches through the normal launch gates: spacing, memory, load, max workers). The wrong-model session is still killed and archived first, and the mismatch is still logged and counted.
- A second mismatch on the same entry, or any **runtime** mismatch, escalates exactly as before and notifies the architect once.
- The architect notice on the first mismatch says it is retrying; the escalation notice is unchanged.

## Impact

- `scripts/ops/devweft_watchdog.py` (`_handle_model_mismatch`), `scripts/ops/test_devweft_watchdog.py`.
- Spec: `development-architect-lease` — "Spawned worker model is verified before work proceeds".
- Traces: ADR-039, ADR-040, MASTER-PROGRAMME MM-05/MM-07.
