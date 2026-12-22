## Decisions

- Detect from the last 30 screen lines of errored sessions holding a non-REVIEW claim; read-only except the nudge. Agent Manager carries no structured error field.
- Run before `assess()` so the first pass never emits a counted `worker-failed` for a provider error.
- Bounded: nudges every 10 min, one hour in total, then `expired` and normal recovery (two attempts, then escalation). No retry loop, no paid fallback.
- "(Free)" suffix: OpenCode labels free models this way (DSH, OpenCode Zen); local Ollama labels never carry it, so Ollama still fails closed.
