# Proposal

## Why

A user who picks Opus for the architect role gets Opus for every turn, even a
one-line rename, until the 5-hour limit stops the whole run. Other managers
(`magpie`, Agent Manager) pool providers at the request layer, but they still
leave three gaps this project exists to close:

1. **One model for every task weight.** The owner's choice names a family, not
   one model. Easy architect work should use the light model in that family.
2. **A plan limit stops the process.** When the architect's allowance runs out,
   nothing takes over, or the hand-back is never recorded.
3. **A limit can look like a question.** Claude, Codex, Cursor, Grok and
   Antigravity end on lines such as "purchase more credits or try again at
   3:42 PM" or "Individual quota reached. Resets in 143h57m55s." A manager that
   treats these as a request for user input waits forever.

## What Changes

- **Pre-built architecture.** A shipped `architecture.json` shape names an
  architect (Claude), ordered backups (Codex), free/open workers (OpenCode free
  route) and reviewers, each with a `light` / `standard` / `deep` model ladder.
  Claude as primary and Codex as backup is the default; every key is editable.
- **Task-weight routing.** A deterministic classifier scores the task's
  objective, acceptance criteria, skills, dependencies, retries and labels.
  The weight selects a ladder step, so a trivial task on "Opus" runs Haiku and a
  heavy one runs Opus. No model call decides the weight.
- **Architect failover with a hand-back time.** When the primary architect's
  provider is limit-paused, the first available backup takes the role, the plan
  records the reset time and the note says when DevWeft hands the role back.
  Once the clock passes that time the primary is active again.
- **Provider stop recognition.** A pure detector reads the published limit
  lines of Claude, Codex, Cursor, Grok, Antigravity and Gemini, resolves the
  reset time forms the providers print (`resets 3:45pm`, `try again at Dec 7th,
  2026 10:03 AM`, `Resets in 143h57m55s`, `resets Mon 12:00am`, days), and marks
  a purchase or wait offer as `disguised` — a limit, never user input.
- **Runtime pause.** `serve` runs the detector on worker output. A matched
  limit records one `provider-stop-detected` event and pauses every matching
  account until the named reset, so the existing scheduler fails over instead of
  waiting for a person. A line with no reset does not invent one.
- **Read-only view.** `devweft architect status [--weight <w>] [--json]` prints
  the active architect, backup, workers, reviewer, model step and hand-back
  time. It opens the store read-only and writes nothing.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `controller`: architecture tiers, task-weight routing and architect failover.
- `provider-accounts`: provider stop detection and the recorded pause.

## Impact

- **Code:** `src/architect/{profiles,tiers,failover,index}.ts`,
  `src/cli/architect.ts`, `src/cli/index.ts`, `src/cli/serve.ts` (output
  detector), `src/store/portable.ts` (a conflicting import row is refused
  unless `--replace-conflicts`), `src/cli/store.ts`, `src/store/index.ts`.
- **Tests:** `architect/architect.test.ts`, `store/recovery.test.ts` (conflict
  row), `cli/serve-recovery-start.test.ts` (real serve restores a damaged
  store).
- **Docs:** `docs/operations/ARCHITECT-TIERS.md`,
  `docs/research/architect-tiers-provider-stops.md`, status and handover.
- **No schema change.** The pause uses the existing `limit_pauses` table; the
  plan is computed, not stored.
- **No new dependency**, no network, no new paid service (ADR-028, ADR-035).
- **No owner-only item.** The default model keys are placeholders the owner can
  edit; nothing is billed by this change.

## Traceability

- **PRD:** DW-006, DW-008, DW-009, DW-010, DW-011, DW-025.
- **ADRs:** ADR-015, ADR-017, ADR-021 (no unexpected paid call), ADR-023
  (cross-platform), ADR-028, ADR-035, ADR-041 (roles).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** architect hits a 5-hour limit mid-task; the run
  continues on the backup and returns to the primary; a provider asks for a
  purchase in place of a result.
- **Research:** `docs/research/architect-tiers-provider-stops.md` (magpie docs
  and the providers' published limit messages, with links).

## Owner approval

None required for the code. Owner input needed before real use: confirm the
`allowedRunners` model keys and edit `architecture.json` if the default ladder
keys differ from the owner's plans.

## Out of scope

- A model-traffic gateway or API translation (magpie's layer); DevWeft keeps its
  existing agent processes and free-model route.
- Automatic account purchase, credit top-up or plan change.
- Changing the provider's own retry behaviour inside the agent process.
- Sending work to a paid provider that the owner did not list (ADR-021).
