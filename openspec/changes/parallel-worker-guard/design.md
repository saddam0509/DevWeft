# Design

## Context

Parallel dispatch exists: `serve` probes the device each tick, `recommendWorkers`
bounds the count, and the controller leases only while live attempts are below
it. Each task has its own checkout and branch. The gap is that nothing stops two
workers from planning the same file. The owner's other asks — the architect
assigns and stops work, and a worker question must not be confused with a
provider limit — build on this guard.

## Decisions

### D1. The claim lives in the existing in-scope text

Tasks already have `scope_in`. A new column would need a migration for a value
the architect can write today. `parseFileScope` reads tokens that look like
paths (a slash, a file extension or a glob) from `scope_in`, so
`Files: src/store/portable.ts, packages/web/main.tsx` becomes a claim, while
ordinary scope prose is ignored. A task with no path token has no claim.

### D2. The claim is advisory and one-sided

Only a task that is already leased or running holds a claim. A waiting task
stays `ready` and names the holder. There is no lock file, no lease on a path
and no expiry: a claim cannot deadlock the queue, because the holder is a real
attempt that expires, exits or is stopped by the existing supervision. The
first ready task in id order wins, so a tick is deterministic.

### D3. The guard reads live rows

Phase 4 uses the tick snapshot for order, but the guard reads `store.getTask`
for the holder's status. Without this, two tasks leased in the same tick would
both pass. The extra read is one indexed lookup per candidate and is dwarfed
by the SQLite work the tick already does.

### D4. One event per wait, with the holder

A wait records `scope-conflict {holderTaskId, path, holderPath}` once per
signature. A repeat tick with the same holder records nothing, so the stream
stays small. The task remains in `ready`; it is not moved to `blocked`, because
the reason is temporary and resolves itself.

### D5. A question and a limit are different states

`classifyWorkerOutput` checks the provider-stop rules first. A limit line that
offers an upgrade or a wait is `provider-stop`, never `needs-input`. Only a
line with a real prompt (`(y/n)`, "please confirm", "which branch…?") is
`needs-input`. `serve` records one `worker-needs-input` event per attempt, so
the architect can answer instead of waiting for the stall timer. A plain output
line is `working` and records nothing.

### D6. The architect plans; the controller launches and stops

The owner's wording ("architect launches workers, takes over and kills them")
would create a second launcher beside the controller and break the single-writer
rule (ADR-017). The implemented split:
- Architect: creates tasks with objective, acceptance, skills and file scope;
  reviews results; requests a stop through the existing lifecycle commands.
- Controller: leases only within the device limit and the scope guard.
- Controller/watchdog: the only process stopper, after a checkpoint. The
  checkout and branch are always kept, so a stop costs time, not work.

### D7. GPU only bounds local models

Workers make cloud model calls and run small local commands; they do not use
VRAM. GPU and VRAM continue to bound which local models fit
(`localmodels`), and the worker count stays CPU, RAM and load based. Two local
models on one GPU thrash, so a local-model worker is admitted only when its
model fits the remaining VRAM.

### Platform differences

- All logic is text and numbers; no platform-specific code.
- Windows path separators in `scope_in` are normalised (`\` becomes `/`), which
  matters because the architect may paste a Windows path.
- The guard runs on the controller, so Linux, macOS and Windows share it.

## Risks / Trade-offs

- Scope parsing is a heuristic. A path without a slash, extension or glob is
  ignored; an owner can write `Files: <path>` to be explicit. A missed claim is
  today's behaviour, not a regression.
- A broad glob can serialise two tasks that would not actually collide. That
  costs wall-clock time, never correctness, and the architect can narrow it.
- One extra live-row read per lease candidate.

## Migration Plan

No schema change. Existing tasks have no path tokens, so no existing task
blocks or is blocked.
