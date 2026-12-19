# Design

## Context

DevWeft already has provider eligibility (`models/eligible`), roles with ordered
chains (`roles/previewRoles`), accounts with `limit_pauses`, and a scheduler
that leases the first eligible candidate. The missing pieces are: a model ladder
inside a chosen family, a recorded hand-back for the architect role, and a way to
see a plan limit that an agent prints as a question.

Research: `docs/research/architect-tiers-provider-stops.md`. magpie solves the
request layer (one local gateway, routing groups, per-turn intent routing). This
change solves the orchestration layer: DevWeft never proxies model traffic, so it
reads the agent's own output and records the same facts.

## Decisions

### D1. A tier is a profile with three model steps

`TierDefinition` holds `id`, `provider`, `label` and a ladder of full
`provider/model` keys: `light`, `standard`, `deep`. Default tiers are
`claude-code` (architect primary), `codex` (backup) and `opencode-free` (worker).
The owner edits `architecture.json` in the config root; a key that is not in
`allowedRunners` is never chosen, so the shipped placeholders cannot start a
model the owner did not list.

### D2. The task weight is deterministic and explainable

`classifyTaskWeight` sums plain signals (short/long objective, trivial and heavy
keywords, acceptance-criteria line count, selected skills, dependencies, retry,
critical/trivial labels) and returns `{weight, score, reasons}`. No model call,
no clock. `weights` maps each weight to a ladder step; the default maps
`trivial`/`small` to `light`, `standard` to `standard`, `heavy`/`critical` to
`deep`. This is the answer to "Opus is the architect, not the typist".

### D3. A step falls back along the ladder, never off a tier

`pickModelForStep` tries the requested step, then the nearest step
(deep→standard→light, light→standard→deep). If no ladder key is listed it returns
`not-listed` and the caller moves to the next tier. No model is ever invented.

### D4. Failover is a function of time, not a state machine

`planArchitecture(config, weight, {now, availableModels, pauses})`:
1. Statuses for the primary and each backup (model step, listed, pause).
2. Active architect: primary if available, else the first available backup.
3. `handbackAt` = the primary's recorded `pausedUntil` while a backup is active.
4. Once `now` passes that time the primary is available again and the plan
   returns to it — the same pure function, no stored state to repair.

Pauses come from `limit_pauses` (accounts), so a pause survives a restart.

### D5. Stop detection is narrow, then explicit

`detectStopSignal` matches one output line against a short per-provider rule
list built from the providers' published messages. It normalises curly
apostrophes, resolves the published reset forms and marks `disguised` when the
same line offers a purchase, upgrade or wait. A line without a limit phrase is
ignored: ordinary conversation and real questions never pause an account. The
detector returns the evidence line (bounded) so every pause is auditable.

### D6. `serve` records one stop per attempt, then the scheduler does the rest

In the existing per-attempt `onOutput` hook: on the first signal, record one
`provider-stop-detected` event, pause every account that matches the provider
family until the named reset, and continue. The attempt is not killed (the agent
may be wrapping up); the lease expiry, exit mapping and eligibility reasons take
over with the existing code. A stop with no reset time records the event but
does not invent a pause: the account keeps its current state.

### D7. Read-only surface, no second writer

`devweft architect status` reads `architecture.json`, `allowedRunners` and the
`limit_pauses` join with a read-only SQLite handle. It never writes. The running
controller remains the only store writer (ADR-017).

### D8. Import conflicts are refused, not replaced silently

The portable import previously used `INSERT OR REPLACE`, so a row that clashed
with a migration seed (for example a built-in install profile) was overwritten
with no report. The import now reads the primary key of each table, compares
every exported row with the target, skips identical rows and refuses when a row
with other values exists. The error names the table, key and differing columns;
`--replace-conflicts` allows the replacement and reports `replacedRows`. A
refused import leaves no store behind.

### Platform differences

- Windows: no `chmod`; the read-only SQLite handle and the pause write use the
  same Node built-ins as the rest of the store. Paths use `node:path`.
- macOS: same code path; no procfs is read by this change.
- Linux: unchanged. The detector reads stdout text only.

## Risks / Trade-offs

- A provider can change its wording. The rule list is data and gets a test per
  published message; an unrecognised line leaves behaviour as today (stall
  supervision still applies).
- Weight classification is a heuristic. It is explainable and never blocks a
  task; an owner can add a `critical` label to raise it.
- Pausing on a parsed local time uses the controller's clock and timezone, as
  the providers print local time. A wrong reset only shortens or lengthens the
  pause, never loses work.

## Migration Plan

No schema change. Existing configs keep working: an absent `architecture.json`
uses the built-in starting point, and `devweft architect status` says so.

## Open Questions

- None blocking. Whether the architect role should also *launch* a separate
  architect agent (rather than plan the lease) remains a product decision for a
  later change; this change wires the plan, the pause and the hand-back.
