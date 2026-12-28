# Parallel workers: resources, claims and safe stops

DevWeft runs several workers at the same time when the machine has room. This
page states the rules and what each part of the system is allowed to do.

## How many workers run

The controller asks the device on every tick and leases only below the result:

- the `maxWorkers` config cap;
- the workers already running plus free RAM minus a 2048 MB reserve, at
  `workerMemoryMb` (default 1024 MB) per worker; a shortfall below the reserve
  lowers the count;
- at most `cpus - 1` workers;
- a load cap that engages after sustained high load (about 0.9 per CPU for 30 s)
  and releases below 0.75. It caps new leases at what already runs, never
  below one.

Each change is recorded as `concurrency-changed {from, to, reasons}`. A shrink
stops no running worker; it only withholds new leases. `devweft device` shows the
current reading and the reason.

**GPU.** Worker count does not use the GPU. Workers make model calls and run
small local commands. GPU and VRAM only decide which local models fit; two local
models on one GPU will slow each other down.

## File-scope claims

A task may name the files it expects to touch, in its in-scope text:

```
Files: src/store/portable.ts, packages/web/src/main.tsx
```

or a glob:

```
Files: src/store/*.ts
```

While such a task is leased or running in a project, another ready task in the
same project that claims an overlapping path waits. The wait is recorded once:

```
scope-conflict { holderTaskId, path, holderPath }
```

Rules:

- The claim is advisory. There is no lock file and no path lease. The holder is
  a real attempt that expires, finishes or is stopped, so a stale claim cannot
  deadlock the queue.
- The first ready task in id order wins, so a tick is repeatable.
- A task with no path token in its scope is never blocked and never blocks. All
  existing tasks keep today's behaviour.
- A directory claim (`src/store`) covers files below it. A bare file name
  (`portable.ts`) matches that file name anywhere.

The architect should declare the scope when it plans the task. Two workers that
would edit the same file should be sequenced, or the work should be split.

## Worker states

| State | Meaning | Who acts |
| --- | --- | --- |
| `working` | Output is normal progress | Nobody |
| `needs-input` | The worker asks a real question (`(y/n)`, "please confirm", "which branch…?") | The architect answers |
| `provider-stop` | A published limit line, including a disguised purchase or wait offer | The scheduler fails over; the account is paused until the reset |
| `unknown` | No output line yet | Nobody |

`serve` records one `worker-needs-input` event per attempt, and one
`provider-stop-detected` event per provider stop. A limit line is never recorded
as a question.

## Who launches and who stops

- **Architect:** plans tasks, writes the objective, acceptance criteria, skills
  and file scope, reviews results, and requests a stop through the lifecycle
  commands (`task pause`, `task cancel`).
- **Controller:** the only launcher. It owns the store, the lease and the
  device limit (single writer, ADR-017).
- **Controller/watchdog:** the only process stopper. A stop happens after a
  checkpoint; the checkout and branch are always kept, so a stop costs time,
  not work. The watchdog already watches memory, orphans and stalls.

Do not let an agent start or kill workers directly. Two launchers mean double
dispatch and a second writer.

## Token use, honestly

Parallel workers save wall-clock time. They do not save tokens by themselves:
more agents mean more context and more retries. The token savings come from:

- the architect tier ladder (cheap model for easy work, deep model for hard
  work);
- small tasks with fresh context;
- stopping a worker that loops or goes idle (`stallMinutes`, default 15);
- review before the next task, not after;
- the scope guard, which prevents two workers from paying for the same file and
  a later merge conflict.

## Quality rules

- The task's skills are activated at dispatch from the approved registry; a
  refused skill blocks the task rather than launching a partial attempt.
- The repository instruction file sets the conventions; lint, typecheck and the
  task's tests enforce them.
- The architect reviews the diff and reruns the checks. A worker's report is not
  evidence.
- The protected branch merge stays a human action.
