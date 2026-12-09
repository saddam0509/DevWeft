# Release 0.1 runbook (owner)

Owner action OA-11. M1-13 (#29) closes M1 (ADR-028). This runbook is the
owner's steps for scenarios 8, 9 and 10 (EXECUTION.md) against the
integrated `docs/foundation` build, plus the gate commands. The owner tags
and publishes; no agent does.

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

Attach the four gate outputs (and the `about` outputs) to GitHub #29.

## Prerequisite for scenarios 8 and 10: an eligible runner

`allowedRunners` alone never makes a model eligible. Since the M1-11 review, a runner with no price or access evidence stays `ready` and no worker launches.
- A worker can launch only after the owner writes a reviewed local overlay entry for the runner (provider-eligibility spec). The loader for that file is M1-14 (#31).
- Scenario 8 can use a fake local runner.
- For scenario 10, a gateway alias such as an OmniRoute combo also needs every upstream member verified free (M2 priced-candidate resolution). Before M2, run scenario 10 only with a runner whose cost you have verified yourself, such as a local model.

## Scenario 8 — main/target branch unchanged until human approval

Setup: the integrated `docs/foundation` build, `devweft serve` running
with `DEVWEFT_HOME` in a scratch directory, and a scratch repository.

1. Start the controller in a scratch `DEVWEFT_HOME`.
2. Plan a task in the scratch repository (`devweft task plan …`) and let the
   worker produce a commit on its task branch.
3. Confirm `main` (the target branch) is unchanged
   (`git log` / `git diff` show no new commits there) and that the recoverable
   commit exists on the approved task branch.
4. Attempt a protected-merge approval (`devweft approve <gate-id>` or
   `devweft task approve-merge <id>`): the CLI shows the item, prints the
   refusal to stderr and exits 3; the task is unchanged.

Evidence to attach to #29: the `git log` output for `main` and for the task
branch, and the exit-3 refusal transcript.

## Scenario 9 — restart reconciliation

1. With the controller running, plan a task and let it reach a leased or
   running state (fixtures in the test suite cover this; run against the
   integrated build).
2. Restart the controller (`devweft serve` again with the same
   `DEVWEFT_HOME`).
3. Confirm leases, checkpoints and pending work reconcile: tasks resume
   from persisted state, no duplicate writes, and `logs -f` resumes with no
   gap or duplicate (see the `logs -f` restart test in
   `packages/devweft/src/cli/cli.test.ts`).

Evidence to attach to #29: the pre- and post-restart `task status` output,
and the `logs -f` id sequence across the restart.

## Scenario 10 — a real development task with bounded validation

1. Use a fake or approved free runner (free-only); do not deliberately exhaust
   subscriptions.
2. Give the controller a real development task in the scratch repository
   (not a synthetic connectivity check) with bounded validation
   (targeted tests, capped runtime).
3. Confirm useful output: a reviewable diff/commits on the task branch,
   the task reaching review, and the bounded-validation evidence recorded.

Evidence to attach to #29: the task id, the resulting diff summary, the
validation output, and the model's cost/price class showing no paid call.

## Publishing (owner only)

After the gate and the three scenarios pass, the owner tags and publishes
the artefacts from `build <out>`. No agent tags, publishes or signs.
