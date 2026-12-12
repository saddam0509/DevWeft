# Design

## Context

See proposal.md for motivation. Current state (base `57f1886`):

- `case 'status'` in `packages/devweft/src/cli/index.ts` (lines 411-446):
  with `--project`, it counts tasks from `GET /v1/tasks?project=…`, then
  derives `blockedAmbiguous` annotations by awaiting
  `client.followEvents({ lastId: 0, signal: <never-aborted>, retryWindowMs: 1500, onEvent })`,
  then aborts. Against a live controller the SSE stream stays open
  (`handleEvents`, `packages/devweft/src/api/api.ts:1159-1206` — replay,
  one `replay-complete` marker, subscriber, poll; never ends on its own),
  so the follow never resolves. Reconciliation: latest
  `attempt-ambiguous` per task wins unless a later
  `attempt-interrupted`/`attempt-exited` (higher event id) resolves it;
  only `leased`/`running` tasks are annotated.
- `LoopbackClient.readEventsOnce` (`packages/devweft/src/cli/client.ts:308-364`,
  M8-05 correction #79) already implements the bounded one-shot read: it
  replays stored events after `afterId`, ends deterministically when the
  server's id-less `replay-complete` marker arrives (aborting its own
  stream), and reports `interrupted: true` if the stream ends/errors
  before the marker. `logs` without `-f` uses it
  (`packages/devweft/src/cli/logs.ts:193-212`).
- Living `client-api` spec already contracts the marker: server sends
  exactly one named `replay-complete` `{"lastId": …}` with no `id:` line
  after replay; one-shot readers stop there, followers ignore it
  (`openspec/specs/client-api/spec.md:120-132`). No API change needed.

## Goals / Non-Goals

**Goals:**
- `status --project` (text and `--json`) terminates promptly with exit
  `0` against a live, idle controller, preserving counts, JSON fields,
  exit codes, and the existing annotation reconciliation rules.
- Degradation is annotation-loss only, never fabricated annotations and
  never a changed exit code for a display-only read.

**Non-Goals:**
- No change to `followEvents` semantics, `logs -f`, TUI streaming, the
  shared `/v1/events` API, admission/auth, or command aliases.
- No new `status` flags; no change to the ambiguity model itself.

## Decisions

1. **Replace `followEvents` with `readEventsOnce` in the status case.**
   The annotation pass needs only stored history, so it reads from
   `afterId: 0` and ends on the `replay-complete` marker — the same
   primitive one-shot `logs` uses. Alternative considered: abort the
   follow on the marker via a new `onReplayComplete` hook on
   `followEvents` — rejected: it grows the follow API for a one-shot
   caller and still needs a no-marker timeout; `readEventsOnce` is the
   existing, tested bounded reader (ADR-018/020: follow is for
   `logs -f`/TUI, replay-complete is for one-shot readers).
2. **Interrupted or absent marker ⇒ counts only, exit unchanged.**
   `readEventsOnce` resolves (never rejects) with `interrupted: true`
   when the stream ends before the marker; the status case then uses
   empty annotation maps. Partial-replay events must NOT contribute
   annotations: a `attempt-ambiguous` seen before the break could be
   resolved by a later event the reader never received, so annotating
   from a partial replay would fabricate certainty. The current code's
   display-only degrade (`.catch(() => …)`) already embodies this
   posture; the change preserves it, made explicit.
3. **No-marker peer still terminates.** `readEventsOnce` alone waits
   indefinitely for a peer that holds the connection open but never
   sends the marker and never ends the stream. The status case
   therefore passes a bounded abort (open question Q1 fixes the value)
   so the no-marker scenario exits `0` with counts only, instead of
   following forever. Abort of `readEventsOnce` is a clean stop
   (`interrupted: false`), but the status case treats any non-marker
   termination the same way: annotations only from a completed replay.
   Alternative considered: an idle-timeout inside `readEventsOnce` —
   rejected here because it would change one-shot `logs` semantics
   (slow replays must complete, per the #79 tests); the bound belongs
   to this display-only caller.
4. **Annotation reconciliation unchanged.** Same maps, same
   `amb.id > resolved.latest` comparison, same leased/running filter,
   same JSON `blockedAmbiguous` shape and human lines. No spec or
   output change beyond termination.

## Risks / Trade-offs

- [Annotation disappears against a non-compliant peer (no marker)] →
  Accepted: annotations are display-only; counts and exit `0` are the
  contract. A compliant server always sends the marker synchronously
  after replay (`api.ts:1187`).
- [Choice of no-marker bound too short for a slow legitimate replay] →
  The bound is an abort deadline for the whole read; a replay slower
  than it degrades to counts-only (safe) rather than hanging. Q1 picks
  the value with the architect; tests must not rely on wall-clock
  sleeps beyond this bound where avoidable (see tasks).
- [Behaviour differs if controller restarts mid-replay] → The replay
  either completes (marker) or interrupts; both paths exit `0` with
  counts. No resume attempt — one-shot semantics.

## Platform differences

None. The change is in the plain-Node CLI client over loopback
HTTP/SSE (ADR-018/020); no OS-specific APIs, TTY handling, or signal
behaviour is involved (Linux/macOS/Windows identical). AbortSignal
handling is already exercised cross-platform by `readEventsOnce`.

## Open Questions

- **Q1 (resolved at apply approval, fa4f344b):** no-marker abort bound
  for the status annotation replay is **10 s**, caller-only (same value
  as the one-shot HTTP request timeout in `client.ts`); compliant
  servers finish at the marker well before it. The degradation tests
  avoid waiting it out by firing the caller's own `AbortSignal`
  (`CliIo.signal`) immediately; the production timer exercises the same
  abort path. `readEventsOnce` reports a caller abort as a clean stop
  (`interrupted: false`), so the status case checks the abort signal
  explicitly and clears the annotation maps on any non-completed replay.
