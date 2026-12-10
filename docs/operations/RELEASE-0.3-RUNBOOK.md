# Release 0.3 runbook (owner)

M3-08 (#49). This runbook is the owner's steps for scenarios 6 and 7
(EXECUTION.md) against the integrated `docs/foundation` build after the
M3-08 serve wiring lands, plus the gate commands. The owner tags and
publishes; no agent does.

Scenario 7 cannot fully pass until **OA-14** (a browser engine dependency
is approved): until then the controller's engine registry stays empty and
browser checks return `unsupported`. The runbook marks every OA-14-dependent
step plainly. The release stays owner-gated (OA-17).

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

Attach the four gate outputs (and the `about` outputs) to GitHub #49.

## Common setup

Prerequisite for every scenario: a running controller (`devweft serve`)
and at least one eligible worker runner, as in the 0.2 runbook's common
setup (candidates need stored evidence; `allowedRunners` alone never
makes a model eligible). Skills are selected on the task through the
task contract (`selectedSkills`); approvals happen only for a local human
principal (ADR-017 single writer), never for a remote or agent principal.

Note on listings: a refreshed catalogue may contact models.dev itself
(that is the runner's behaviour, not a credential use); DevWeft attaches
no credentials to listing refreshes or gateway calls beyond the owner-
supplied, loopback-only gateway token. No credentials, hostnames or
personal paths belong in this runbook or its evidence.

## Scenario 6 — a newly discovered skill is scanned, pinned, approved or quarantined; unsafe skills are never activated

Setup: common setup with one eligible worker runner. A skill folder to
intake (for example a locally authored one with a `SKILL.md`, reference
files and a `LICENSE`).

1. Add the skill through the controller: it lands in quarantine, the
   built-in inspector runs, any configured scanners run (built-in findings
   alone by default), and the risk decision is applied — returning the
   intake id, risk, status and verdict label. Nothing is promoted or
   activated by the add:

   ```bash
   devweft skill add <skill-dir>
   ```

   The folder name must match the `SKILL.md` `name:` (the inspector flags
   a mismatch as a high-risk finding). The inspected tree digest is pinned
   to the intake. Keep the returned intake id for the steps below.
2. Review the findings and approve or quarantine:

   ```bash
   devweft skill list [--status <status>]
   devweft skill show --id <intake-id>
   devweft skill approve --id <intake-id>            # low risk, one-click
   devweft skill override --id <intake-id> --reason <text>   # high risk: owner override, reason required
   devweft skill reject --id <intake-id>
   ```

   High-risk intakes are blocked until overridden with a reason; medium
   risk waits for human review; nothing is ever labelled safe. A changed
   tree re-enters quarantine as a new intake with a new digest.

3. Promote the approved digest into pinned registry storage (or use
   approve-promote in one step), then confirm the registry view:

   ```bash
   devweft skill registry promote --id <intake-id>
   devweft skill registry approve-promote --id <intake-id>
   devweft skill registry list
   devweft skill registry show --name <skill>
   devweft skill registry verify --name <skill>
   ```

4. Plan a task selecting the approved skill and dispatch it. At dispatch,
   after the checkout is created and before the worker starts, the
   controller activates the selected skills into the checkout's agent
   skill path (`.opencode/skills/<name>/` for the default runner). Confirm
   the launched attempt's checkout contains the copied skill and that the
   worker could use it.

5. Unsafe path: select a skill that is not approved (never intaked, or
   rejected) on another task and dispatch it. The launch is refused: an
   `attempt-refused` event with reason `skill-refused` and the per-skill
   reasons is recorded, the lease is released, and no worker process
   starts.

6. Revoked path: revoke a previously approved skill, then dispatch a task
   that still selects it:

   ```bash
   devweft skill registry revoke --name <skill> [--digest <digest>]
   ```

   The revocation is permanent for that digest. Dispatching a task that
   selects the revoked digest is refused exactly as in step 5, with the
   recorded reason naming the revocation, and no worker process starts.
   `rollback` returns a skill to a previous approved digest only; rolling
   back to an unapproved or revoked digest is refused.

Expected evidence: the intake id and tree digest, the approve/override or
reject outcome, the registry entry (`name`, `digest`, `status`), the
launched task whose checkout shows `.opencode/skills/<name>/SKILL.md`, and
for the unsafe and revoked paths the `attempt-refused` events (reason
`skill-refused` with per-skill reasons) plus confirmation that no worker
started (`attempt-launched` absent for those tasks). Pass criteria: the
approved skill is present in the checkout before the worker starts;
unapproved and revoked skills block launch with reasons recorded; a task
with no selected skills is unaffected.

## Scenario 7 — browser fallback is capability-aware; targeted real tests produce evidence; unsupported tests are explicitly marked

Until **OA-14** lands, the controller's browser manager has an empty
engine registry, so every `browser.check` returns `unsupported` with a
reason. That unsupported result is still recorded as evidence for the
calling task and attempt — it is never reported passed. Real engine checks
(arriving after OA-14) are marked **[OA-14]** below.

1. Plan and dispatch a task whose worker should run a browser check (for
   example, a task that serves a loopback page and checks it). The worker
   calls the controller MCP tool `browser.check` with arguments `kind`
   (`dom`, `visual` or `e2e`), `url`, and optional `needs` (capability
   list). The tool is scoped to the calling task and attempt: project,
   task and attempt come from the MCP context and the store row, never
   from arguments. A call naming another task or attempt is refused and
   records nothing.
2. **[pre-OA-14]** With no engine installed, confirm the tool returns
   `unsupported` with a reason (no installed engine declares the needed
   capability) and that an unsupported check result is recorded as
   evidence linked to that task and attempt. This is the correct,
   explicit outcome until OA-14 — not a failure of the wiring.
3. **[OA-14]** After OA-14 approves an engine dependency and an adapter is
   registered, repeat the same call: with a qualifying engine the check
   runs through the controller's browser manager (loopback-only origins;
   declared origins come from the task contract when present, otherwise
   only loopback origins are allowed) and the result (`passed` or
   `failed`, with engine and reason) is recorded as evidence for that task
   and attempt. Capability-aware fallback stays honest: a failed primary
   engine may fall back only where the manager declares it safe, and any
   outcome that is not a real pass is marked `failed` or `unsupported`,
   never passed.

Expected evidence: the task id and attempt, the `browser.check` arguments
(kind, url, needs), the returned status and reason, and the recorded
check-result event for that task and attempt. For refused calls (another
task or attempt named), evidence that nothing was recorded. Pass criteria
(now): unsupported with a reason, recorded as evidence for the calling
task and attempt; nothing recorded for cross-task/cross-attempt calls.
Pass criteria (after OA-14): real checks produce passed/failed/unsupported
evidence with the engine named, and unsupported remains explicit.

## Publishing (owner only)

After the gate and the two scenarios pass (scenario 7 to the extent OA-14
allows), the owner tags and publishes the artefacts from `build <out>`.
No agent tags, publishes or signs.
