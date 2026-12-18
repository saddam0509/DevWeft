# Release 0.1 runbook (owner)

Owner action OA-11. M1-13 (#29) closes M1 (ADR-028). This runbook is the
owner's steps for scenarios 8, 9 and 10 (EXECUTION.md) against the
integrated `docs/foundation` build, plus the gate commands. The owner tags
and publishes; no agent does.

For a hands-on walkthrough of the whole product (CLI, web UI, TUI and a real agent task), see [MANUAL-TEST-GUIDE](MANUAL-TEST-GUIDE.md).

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

`allowedRunners` alone never makes a model eligible. A runner with no price or access
evidence stays `ready` and no worker launches. A worker can launch only after the owner
writes the user-level reviewed overlay file described below (provider-eligibility
spec; M1-14, #31). Scenario 8 can use a fake local runner. For scenario 10, a gateway
alias such as an OmniRoute combo also needs every upstream member verified free (M2
priced-candidate resolution); before M2, run scenario 10 only with a runner whose cost
you have verified yourself, such as a local model.

Exact owner steps (fake local runner; adjust `provider`/`model` to your runner):

1. Put the runner in your user config (`allowedRunners`): `devweft config set
   allowedRunners '["local/fake-runner"]'` (verify with `devweft config get
   allowedRunners`).
2. Create `<config root>/reviewed-overlay.json` (the config root printed by
   `devweft doctor`; with `DEVWEFT_HOME=<dir>` it is `<dir>/config/`) with exactly:

```json
{
  "schema": "urn:devweft:schema:reviewed-overlay:v1",
  "entries": [
    {
      "provider": "local",
      "model": "fake-runner",
      "access": "local",
      "cost": { "input": 0, "output": 0 },
      "limit": { "context": 32000 },
      "toolCall": true,
      "trainsOnPrompts": false,
      "reviewedBy": "owner",
      "reviewedAt": "2026-12-09",
      "evidence": "Local fake CLI used for release scenario 8; no network."
    }
  ]
}
```

   The zero cost must be stated explicitly — omitting `cost` leaves the price
   `unknown`, which free-only mode refuses. DevWeft never writes this file.
3. Make it owner-only: `chmod 600 <config root>/reviewed-overlay.json` (the file is
   refused wholesale while any group/other permission is set).
4. Confirm with `devweft doctor`: the `Reviewed overlay` section must show
   `reviewed-overlay: ok` and the `local/fake-runner` entry; a refusal prints its
   reason and doctor exits 1.
5. Restart `devweft serve` (the overlay is read once at startup).

## Scenario 8 — main/target branch unchanged until human approval

Setup: the integrated `docs/foundation` build, `devweft serve` running
with `DEVWEFT_HOME` in a scratch directory, and a scratch repository.

1. Start the controller in a scratch `DEVWEFT_HOME`.
2. Register the scratch repository with the controller
   (`devweft project add <id> <absolute-path-to-scratch-repo>`; it prints the
   onboarding choices — pick one with `devweft onboard` or skip). Real
   `devweft serve` always builds its dispatcher and dispatches planned
   tasks for registered projects without a restart (M8-04, #76).
3. Plan a task in the scratch repository (`devweft task plan …`) and let the
   worker produce a commit on its task branch.
4. Confirm `main` (the target branch) is unchanged
   (`git log` / `git diff` show no new commits there) and that the recoverable
   commit exists on the approved task branch.
5. Attempt a protected-merge approval (`devweft approve <gate-id>` or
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

A `v*` tag runs `.github/workflows/release.yml`: it runs lint, typecheck,
web build, licence and secret gates, builds the release artefacts and the
SEA binary, smoke-tests the binary, writes one `SHA256SUMS` and attaches
the files to a GitHub Release marked **unsigned**.

Still owner-held and not automated:

- code signing and notarization (OA-9);
- npm publication — `packages/devweft/package.json` is `private: true` and
  there is no publish job or registry token;
- acceptance sign-off (OA-11/OA-15/OA-17) before the tag.

Supported platforms: full checks run on Ubuntu CI only; macOS and Windows
CI jobs cover the sandbox, vault and ACL subsets (Windows is L0 only).
Release artefacts are built and smoke-tested on Linux. The source and npm
paths need Node 24+; the SEA build needs Node 26. See
[BACKUP-RESTORE](BACKUP-RESTORE.md) for the pre-upgrade backup and rollback
steps.
