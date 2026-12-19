# Proposal

## Why

DevWeft already runs more than one worker when the device allows it: the tick
probes free RAM, CPU count and load, and leases only under the recommended
count. What it does not do is protect the work itself when several workers run
at once. Two ready tasks can declare the same file, run in separate
worktrees, and only meet as a merge conflict after both spent tokens. The owner
also asked for the architect to assign and stop work, and for the difference
between a real question and a disguised provider limit to be visible per
worker.

## What Changes

- **Declared file scope becomes an admission rule.** A task's in-scope text can
  name files (`Files: src/store/portable.ts`) or globs. A ready task waits
  while a task already leased or running in the same project claims an
  overlapping path; the wait is recorded once as `scope-conflict` with the
  holder. A task with no declared scope is never blocked, so today's behaviour
  is unchanged for existing tasks.
- **The check sees this tick's leases.** The guard reads the live task row, not
  the tick snapshot, so two tasks leased in the same tick cannot both take the
  same file.
- **A worker's real question is recorded.** One `worker-needs-input` event per
  attempt when the output asks the user something. A provider limit line wins:
  it is never recorded as a question.
- **The architect does not launch or kill.** The controller keeps the single
  writer role: the architect plans tasks, writes the brief and scope, reviews
  results and requests a stop; the scheduler leases; the controller/watchdog
  stops after a checkpoint. This change adds no second launcher.
- **GPU is not a worker bound.** Worker count stays CPU/RAM/load based. GPU and
  VRAM bound only which local models fit, as before.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `continuous-scheduling`: declared file-scope admission for parallel workers.
- `controller`: the `scope-conflict` and `worker-needs-input` events.

## Impact

- **Code:** `src/workers/{scope,states,index}.ts`, `src/controller/controller.ts`
  (phase 4 guard), `src/cli/serve.ts` (needs-input event).
- **Tests:** `workers/workers.test.ts`, `controller/scope-guard.test.ts`.
- **Docs:** `docs/operations/PARALLEL-WORKERS.md`, README, status and handover.
- **No schema change, no new dependency, no network, no new paid service**
  (ADR-028, ADR-035).
- **No owner-only item.** The scope text is optional; a task without it behaves
  exactly as today.

## Traceability

- **PRD:** DW-016, DW-021 (adaptive concurrency), DW-025 (supervision), DW-011
  (roles), DW-002 (diagnostics).
- **ADRs:** ADR-017 (single writer), ADR-021 (no unexpected paid call), ADR-023
  (device and platforms), ADR-028, ADR-035, ADR-041 (skills and roles).
- **GitHub issue:** none yet.
- **EXECUTION.md scenarios:** two parallel tasks editing one file; a worker that
  asks a real question; a worker that hits a provider limit and looks like it
  asks a question.
- **Programme:** owner request 2026-12-19 (dynamic parallel workers; architect
  assigns and stops work; token savings with quality).

## Owner approval

None required. The owner chose "GPU only for local-model work".

## Out of scope

- A separate architect agent process that launches workers (a later change; the
  controller remains the only launcher).
- Automatic kill on memory pressure. The existing watchdog keeps that duty and
  stops only after a checkpoint.
- A hard lock on files. The claim is advisory so a stale claim can never
  deadlock the queue.
- Post-merge conflict resolution.
