# Design: leak scan fails closed (R-M04, #115)

See `proposal.md` for why. This settles how the completion leak guard
distinguishes "scanned, clean" from "scan unavailable" and refuses
completion on the latter.

## Context

- `vault/leak-guard.ts:scanBranchDiff` returned `[]` (no findings) when the
  base ref was null/blank, the checkout did not exist, the injected runner
  threw, or git exited non-zero. Its doc comment even codified this: "the
  guard never invents a leak it cannot see."
- `cli/serve.ts:1663-1666` wires `scanBranchDiff` into the controller's
  `leakGuard` seam; `controller/controller.ts:504-534` (`completeTask`)
  refuses `running → awaiting-review` only when findings are non-empty,
  appending a `transition-refused` event with reason `secret-detected`
  (file/line/kind only) and throwing `IllegalTransitionError` before the
  transition transaction. An empty result therefore completed the task.
- Tasks created through serve/API normally have `baseRef: null` (it is an
  optional field; checkout creation defaults the branch start point to the
  repository HEAD). So today the guard silently scans nothing for most
  tasks.
- R-M03 (#114) added `validateCheckoutGitDir(checkoutPath, repositoryPath)`
  in `checkout/index.ts`, which throws a clear error when a checkout's
  `.git` entry is a symlink, a bad `gitdir:` pointer, or a `.git` directory
  whose alternates do not point at the main object store. It is currently
  called only on checkout resume (`checkout/index.ts:316`).

## Goals / Non-Goals

Goals: one discriminated scan result; every "could not scan" path refuses
completion with a recorded, secret-free reason; pointer validation before
host git on the checkout; byte-identical behaviour for clean and for
secret-bearing diffs.

Non-goals: no store schema change; no MCP/API surface change; no change to
how tasks record `baseRef` at creation; no scan at `integrate()` time
(completion is the single gate — see D5).

## Decisions

### D1. Discriminated result type, no throws from the scan

`scanBranchDiff` returns:

```ts
export type LeakScanResult =
  | { status: 'scanned'; findings: LeakFinding[] }
  | { status: 'unavailable'; reason: LeakScanUnavailableReason; detail: string };
```

`LeakScanUnavailableReason` is a closed union of safe codes:
`missing-checkout`, `missing-base-ref`, `git-failed`, `runner-threw`,
`invalid-checkout` (pointer validation), `no-repository`.

Rationale over throwing: `scanBranchDiff` is a pure report function called
from the controller seam; a returned value lets the controller record the
structured refusal (event payload + error message) in one place, and lets
each caller decide policy. Throwing would force the controller to catch
and reinterpret, and would leak raw git stderr (which can echo diff lines
containing secrets) into events.

The `detail` string is built only from safe facts: the checkout path, the
base ref, the git exit status, or the pointer-validation error message
(which names paths only). It never includes diff text, runner stdout, or
secret values. A thrown runner error contributes only its `name`, never
its message (a message could quote command output).

### D2. Recorded base at checkout creation; merge-base fallback for legacy rows (architect correction)

Review of the first implementation flagged a blocker: tasks created
through serve/API normally have `baseRef: null`, so refusing completion on
a null base ref breaks the core workflow. Revised:

1. **Record the resolved base at checkout creation.** The checkout
   provider already resolves the branch start point (explicit `baseRef`,
   else repository HEAD). It now resolves that start point to a commit
   SHA (`rev-parse --verify <ref>^{commit}` in the trusted repository)
   and returns it as `Checkout.baseSha`. The dispatcher persists it via
   `store.recordTaskBaseRef(taskId, baseSha)` into the **existing**
   `base_ref` column — no schema migration — guarded by
   `WHERE base_ref IS NULL` so an explicit caller-supplied base ref or a
   previously recorded SHA is never overwritten. Recording is
   best-effort at dispatch; failure falls through to (2).
2. **Legacy fallback.** A null/blank `baseRef` at scan time (rows created
   before recording existed, or a failed recording) derives the base from
   `git merge-base HEAD <repository HEAD>`: the repository HEAD is first
   resolved to a commit SHA in the trusted repository (a path is never
   passed where git expects a commit), then `merge-base` runs in the
   already-validated checkout through the hardened runner. Only when
   derivation also fails does the scan return
   `unavailable`/`missing-base-ref` — still fail-closed.

Ordinary completion therefore diffs a real range and behaves exactly as
before; only a diff that genuinely cannot be derived refuses.

### D3. Pointer validation runs inside `scanBranchDiff`, before host git

New optional option `repositoryPath?: string`. When supplied, the scan
calls `validateCheckoutGitDir(checkoutPath, repositoryPath)` before any git
invocation; a throw becomes `unavailable`/`invalid-checkout` with the
validator's path-only message as detail, and no git runs on the invalid
checkout. When `repositoryPath` is absent the scan keeps its current
hardened-argv/env behaviour (the injected-runner test seams that build
fake checkouts without a real repository keep working).

Rationale: the validator needs the repository path, which only serve knows
(it holds the project registry). Putting the call inside `scanBranchDiff`
keeps the ordering guarantee ("validate, then git") at the one place that
runs host git on the checkout, so future callers cannot forget it.

### D4. Controller seam returns the discriminated result; refusal mirrors `secret-detected`

`ControllerOptions.leakGuard` returns `LeakScanResult` (structural shape
defined in controller types so the controller module does not depend on
vault internals beyond the shared finding/result shapes — the shapes
already cross this boundary as inline `{file,line,kind}`).

In `completeTask`, after the existing findings refusal:

- `status: 'unavailable'` appends `transition-refused` with payload
  `{ from, to: 'awaiting-review', reason: 'leak-scan-unavailable',
  cause: <code>, detail: <sanitized detail> }`, then throws
  `IllegalTransitionError` naming the cause and detail. Task stays
  `running`; no reviews row. The MCP `task_complete` path surfaces the
  thrown message as a tool error, which is the existing notice path — no
  Web UI change needed.

### D5. Serve wiring: repository path from the store registry; no repository ⇒ unavailable

Serve's `leakGuard` closure now passes `repositoryPath` from
`this.store.getProject(projectId)?.repositoryPath`. When the project has
no registered repository row, serve returns
`unavailable`/`no-repository` itself (fail closed) rather than calling the
scan without validation. When `checkoutPath` is null (no checkout locator)
serve likewise returns `unavailable`/`missing-checkout` instead of `[]`.

This is the one place "scanned clean" can silently become "not scanned"
again, so every early return in the closure is an explicit unavailable
result.

### D6. Integration needs no second scan

`integrate()` (`controller.ts:729`) only moves `reviewed → integrated`;
work reaches `reviewed` only through the `awaiting-review` queue that the
completion gate now protects. Re-scanning at integration would need the
checkout to still exist and re-open the base-ref question; the single
chokepoint satisfies #115's "block the completion/integration transition".

## Risks / Trade-offs

- [Ordinary tasks with `baseRef: null` at creation] → resolved (architect
  correction, D2): the checkout provider returns the resolved base SHA and
  the dispatcher records it into the existing `base_ref` column at
  checkout creation, so ordinary completion diffs the real range. Legacy
  rows without a recorded SHA use the merge-base fallback; only a failed
  derivation refuses, loudly and recorded.
- [A worker removes its checkout before `task_complete`] → refusal with
  `missing-checkout`; the worker recreates/pushes work and retries. No
  silent pass.
- [Pointer validation rejects a legitimate checkout shape DevWeft did not
  anticipate] → refusal names the validation detail; `validateCheckoutGitDir`
  already runs on resume, so no new shape is introduced by this change.
- [Detail strings could grow to include paths an operator did not expect]
  → paths in details are checkout/repository paths already visible in the
  UI event stream; no secret values, diff text, or stderr are ever copied.

## Migration Plan

No migration. The resolved base SHA is recorded into the existing
`base_ref` column at checkout creation (guarded: only while null). Legacy
rows with a null `base_ref` scan via the merge-base fallback (D2);
mid-flight tasks whose checkout already exists resume without recording
(the provider returns no `baseSha` on resume, so a recorded value is
never overwritten) and use the fallback. Rollback is reverting the
touched modules; the event kind/reason strings are additive.

## Open Questions (non-blocking)

- None remaining from the architect correction: recording at creation plus
  the merge-base fallback settle the null-base-ref question.
