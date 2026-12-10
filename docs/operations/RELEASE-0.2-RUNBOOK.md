# Release 0.2 runbook (owner)

M2-08 (#39). This runbook is the owner's steps for scenarios 1–4
(EXECUTION.md) against the integrated `docs/foundation` build after the
M2-08 serve wiring lands, plus the gate commands. The owner tags and
publishes; no agent does.

## Gate commands (run from the repository root)

```bash
npm run check
openspec validate --all --strict
node scripts/release.ts check
node scripts/release.ts build <out>
```

Expected evidence:

- `npm run check` — boundary check ok, all tests pass.
- `openspec validate --all --strict` — no errors.
- `node scripts/release.ts check` — `release check: ok (… bundled
  component(s), THIRD-PARTY-NOTICES.md fresh, SBOM matches)`. A stale or
  mismatched notices file exits 1 naming each unmatched component.
- `node scripts/release.ts build <out>` — prints the artefact list and the
  `SHA256SUMS` contents. `<out>` holds the package tarball, `sbom.cdx.json`
  (deterministic: no timestamp, no serial number) and `SHA256SUMS` (sorted,
  `sha256sum` format). Verify with `sha256sum -c SHA256SUMS` inside `<out>`.

Also confirm the licence view:

```bash
node packages/devweft/src/main.ts about --licences
node packages/devweft/src/main.ts about --licences --json
```

With zero bundled components the first prints
`No third-party components are bundled.` and the second prints `[]`; both
exit 0.

Attach the four gate outputs (and the `about` outputs) to GitHub #39.

## Common setup

Prerequisite for every scenario: an eligible architect and at least two
eligible worker runners (scenario 4 needs only one). `allowedRunners`
alone never makes a model eligible: each allowed runner needs stored
evidence — a free-priced catalogue entry, a reviewed overlay access class
and a live listing — or the candidate stays ineligible and the task stays
`ready` (see the 0.1 runbook's overlay steps). Account state matters too:
a candidate whose stored account is signed out or limit-paused is
ineligible regardless of its evidence.

Exact owner steps (adjust `provider`/`model` to your runners):

1. Put each runner in your user config (`allowedRunners`): `devweft config
   set allowedRunners '["<provider>/<model>", …]'` (verify with `devweft
   config get allowedRunners`).
2. Create `<config root>/reviewed-overlay.json` (the config root printed by
   `devweft doctor`; with `DEVWEFT_HOME=<dir>` it is `<dir>/config/`) with
   one entry per runner, following the 0.1 runbook's shape: explicit zero
   `cost` for free runners, `access` of `local` or `free`, `toolCall: true`,
   `trainsOnPrompts: false`, `reviewedBy`, `reviewedAt` and `evidence`.
3. Make it owner-only: `chmod 600 <config root>/reviewed-overlay.json` (the
   file is refused wholesale while any group/other permission is set).
4. Record each runner's native sign-in (DevWeft never signs in for you):
   `devweft account add --id <account-id> --provider <provider>` then
   `devweft account sign-in --id <account-id>`, and confirm with
   `devweft account status --id <account-id>`.
5. Confirm with `devweft doctor`: the `Reviewed overlay` section must show
   `reviewed-overlay: ok` and every entry; a refusal prints its reason and
   doctor exits 1.
6. Start the controller in a scratch `DEVWEFT_HOME` (`devweft serve`). The
   overlay, catalogue snapshot and account state are read at startup.
7. Optionally name the architect order. Named mode uses your order exactly;
   automatic mode ranks successors. Candidates are owner ids:
   `<provider>/<model>/<account-id>` (the account segment drops when the
   runner has no bound account).

   ```bash
   devweft leader set --project <project-id> <provider>/<model>/<account-id> <deputy-owner-id>
   devweft leader show --project <project-id>
   devweft leader auto --project <project-id>   # back to ranked succession
   ```

   `leader show` prints the current holder (or `vacant`) and the candidate
   list; `--json` emits the same view as one object. The CLI is a loopback
   client only: with no controller running it exits 4 with
   `controller unreachable: no live controller at … (start one with:
   devweft serve)` and never opens the store itself.

Note on listings: a refreshed catalogue may contact models.dev itself
(that is the runner's behaviour, not a credential use); DevWeft attaches
no credentials to listing refreshes or gateway calls beyond the owner-
supplied, loopback-only gateway token. No credentials, hostnames or
personal paths belong in this runbook or its evidence.

## Scenario 1 — architect plans tasks; two independent workers commit

Setup: common setup with two eligible worker runners on distinct
providers/models, plus one eligible architect candidate.

1. Confirm the architect is leading: `devweft leader show --project
   <project-id>` names a holder (automatic mode acquires one on the first
   tick; named mode uses your order).
2. Plan at least two independent tasks (`devweft task plan …`) with
   distinct assignments; confirm each task's lease names a different
   eligible worker (`devweft task status <id>`).
3. Let both workers run to completion and confirm each produced an actual
   commit on its own task branch (`git log` on both branches) and reached
   review.

Expected evidence: the two task ids, their worker assignments, both branch
logs showing commits, and `leader show` output naming the holder. Pass
criteria: two distinct eligible workers, two real commits, no paid call.

## Scenario 2 — architect quota exhaustion transfers leadership

Setup: common setup with at least two eligible architect candidates. Leadership is opt-in per project, so configure it first: either `devweft leader set --project <project-id> <candidate-a> <candidate-b>` (named order) or `devweft leader auto --project <project-id>` (ranked automatic selection). A project with no leadership configuration has no architect gate, and this scenario cannot be shown on it.

1. Record the incumbent: `devweft leader show --project <project-id>`.
2. Simulate quota exhaustion on the leader's account only — no real quota
   is spent:

   ```bash
   devweft account pause --id <leader-account-id> --until <epoch-ms> --source official-store
   ```

   The controller joins live account state onto its candidates each tick,
   so the paused leader reads `limit-paused` immediately.
3. Wait for the next tick (or plan a task to force one) and re-run
   `devweft leader show --project <new-id>`: the holder must now be the
   ranked deputy. A human review attempted while vacant stays queued
   (`recordReview` is refused with `no-leader`); ready tasks still lease.
4. To exercise the no-deputy path, pause the deputy's account too (or run
   with a single candidate) and confirm the lease goes vacant and a
   `leadership.vacant` event is recorded once — a second tick adds no
   duplicate. Ready work still completes and queues for review.

Expected evidence: pre/post `leader show` output, the
`leadership.transferred` event (from/to holders, `limit-paused` reason) or
the single `leadership.vacant` event, and — for the vacant path — a task
that still reaches `ready`/`leased`. Pass criteria: leadership transfers
to the ranked deputy when one exists; both unavailable still lets ready
tasks finish and queue for review.

## Scenario 3 — interrupted worker resumes without losing work

Setup: common setup with two eligible worker runners.

1. Plan a task and let a worker lease it and make progress (checkpoints
   persisted).
2. Interrupt the worker midway (kill its runner process).
3. Confirm another eligible worker resumes the same task from persisted
   state: the task returns to `ready`/`retryable`, is re-leased to the
   other worker, and completes — no lost work, no duplicate writes on the
   branch (one recoverable commit sequence).

Expected evidence: the task's attempt history, the resuming worker's
assignment, and the branch log. Pass criteria: resume from persisted
state without losing work or duplicating writes.

## Scenario 4 — free-only single-model setup, sequentially, no paid calls

Setup: exactly one allowed runner, verified free, with
`spendPolicy` `free-only` (the default) in your user config:

```bash
devweft config set spendPolicy free-only
devweft config set allowedRunners '["<provider>/<model>"]'
```

1. Plan two tasks sequentially (not concurrently) so the single runner
   serves one at a time.
2. Confirm both complete in turn on the single allowed runner, each with
   a reviewable diff/commit on its task branch.
3. Confirm no paid call was made: the model's cost/price class shows free
   and no unknown-price candidate was leased.

Expected evidence: both task ids and their sequential lease times, the
single runner's identity in both leases, and the free price class.
Pass criteria: sequential completion on the one free runner, zero paid
calls.

## Publishing (owner only)

After the gate and the four scenarios pass, the owner tags and publishes
the artefacts from `build <out>`. No agent tags, publishes or signs.
