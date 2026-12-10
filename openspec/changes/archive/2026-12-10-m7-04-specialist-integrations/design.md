# Design: M7-04 specialist integrations

## Context

This change implements the living `specialist-integrations` spec (DW-025)
on top of two landed capabilities; it does not restate their rules here:

- Plugin manifest, sandbox start, MCP tool surface: capability
  `plugin-host` (`packages/devweft/src/plugins/host.ts`, ADR-034/ADR-022).
- Intake, approval, quarantine, tree-digest pinning and re-verification:
  capability `plugin-intake` (`packages/devweft/src/plugins/intake.ts`,
  ADR-024). Specialists reuse this path unchanged — there is no second
  approval path.
- Model eligibility: capability `provider-eligibility` (`eligible()` in
  `packages/devweft/src/models/index.ts`, ADR-021).
- Task contract, leases and fencing tokens: capability `task-lifecycle`
  (`currentLease`/`assertFenced` on the Store port, ADR-017).
- Evidence recording: capability `test-evidence`
  (`EvidenceStore.record`, ADR-026).
- Redaction before every sink: capability `logging` (`redact()`, ADR-033);
  the host already redacts plugin outputs, and this module redacts again
  at its own boundary (evidence, events, returned values).

The matching rule and lease-tied activation sequence below follow the
archived design of `2026-12-09-specialist-integrations`, which the living
spec already encodes; where that design left open questions, this design
settles them.

## Goals / Non-Goals

**Goals:**

- Describe a specialist adapter in its existing plugin manifest
  (`specialist` block), without a new registration path.
- Match a task's declared capability tags to approved, digest-matching
  adapters deterministically, and activate only for that task's lease.
- Keep every living-spec scenario covered by a named test (mapping below).

**Non-Goals:**

- Choosing or building any particular specialist tool, or any marketplace.
- Per-origin network enforcement inside the sandbox (see Decisions).
- API routes, CLI commands or UI for specialists (plugin-routes worker).
- A store schema change for task needs (see Decisions).

## Shared contracts

From the living spec (owned here; unchanged by this change):

- The manifest block
  `specialist: { category: design|research|media|simulation|security, provides: string[], needsModel: boolean }`.
  Network needs use the existing `capabilities.origins`.
- `activateSpecialists(taskId, needs) -> { active: [{ plugin, tools }], missing }`.
  It activates only approved plugins with a matching digest, for that task
  only.

Consumed ports are referenced by capability name above; their contracts are
not restated.

## Decisions

### Specialist manifest block (manifest.ts)

`validateManifest` gains an optional `specialist` object: `category` must
be one of `design|research|media|simulation|security`; `provides` must be
a non-empty array of non-empty strings; `needsModel` must be a boolean.
Unknown fields inside the block are rejected, mirroring the top level.
When `specialist` is present the manifest must be Kind 2 (a `kind:
'manifest'` manifest declaring `specialist` is rejected): a data-only
manifest has no process to activate. This validation lives in
`manifest.ts` (the `plugin-host` schema rules), so intake, the host and
this module all see the same typed block; `PluginManifest` gains an
optional `specialist` field and `plugins/index.ts` exports
`SPECIALIST_CATEGORIES`/`SpecialistCategory`/`SpecialistBlock`.

### Matching rule (specialists/activate.ts)

Implements the archived algorithm verbatim:

1. Candidates come from intake rows of kind `plugin` whose manifest
   validates and declares a `specialist` block, are in approved state,
   and whose pinned digest re-verifies at activation
   (`verifyBeforeStart`). Unapproved, revoked, wrong-kind, invalid or
   digest-mismatched intakes are excluded — never activated, no fallback.
2. A candidate declaring `needsModel: true` is usable only when the
   injected `eligibleModels()` accessor returns at least one model for
   this task (the controller wires it to `eligible()` over the scheduler
   candidates); otherwise it is excluded for this activation. The
   accessor is called once; no model is called by this module.
3. Needs are processed in lexicographic order. Per uncovered tag, among
   usable candidates providing that tag, the lowest plugin identifier
   (the manifest `name`) wins; the tag is covered and the adapter becomes
   active for this task. Tags with no usable candidate go to `missing`.
   An empty needs list activates nothing.

Activation returns `[plugin, tools]` only for adapters selected and
successfully started: `startApprovedPlugin` (which re-verifies first)
starts each selected adapter through the host sandbox, `listTools()`
names its tools, and a tool name already exposed to this activation by an
earlier adapter is skipped so the per-task surface stays unambiguous. If
an adapter fails to start or to list tools, its tags move to `missing`
and the other selected adapters still activate; there is no fallback to
an unapproved, digest-mismatched or ineligible adapter at any step.

The `PluginHost` keeps one running plugin per port and several specialist
adapters may share a port (the tool surface). Starting the second adapter
on a port would evict the first, so this module starts adapters through
the host but tracks them by `RunningPlugin` handle and never relies on
the host's per-port registry: each adapter is stopped by its own handle.
Two tasks activating two adapters on one port is a host limitation of
M7-01 (one process per port); recorded as a known limitation, not worked
around by starting unapproved code.

### Activation scope and deactivation (lease-tied)

State is in-memory in the activator, keyed by `(taskId, token)` — the
task's current fencing token from `store.currentLease(taskId)`:

- `activateSpecialists(taskId, needs)` refuses (throws `SpecialistError`)
  when the task holds no live lease for the caller-supplied owner/token,
  or when the task row does not exist. Nothing is activated before a
  lease ("Tools are not exposed before lease").
- `callTool(taskId, owner, token, plugin, tool, args)` re-checks the
  fence (`assertFenced`) and the activation registration before touching
  the adapter: another task, a stale token, an unknown plugin or an
  unlisted tool is refused (`NOT_LEASED`/`STALE_TOKEN`/`NOT_ACTIVE`/
  `TOOL_NOT_EXPOSED`) and the adapter receives no call. Successful calls
  return the host's redacted `McpToolOutcome` unchanged — outputs are
  data, never instructions acted on by the host (the host delivers them as
  text/`structuredContent` only; this module executes nothing from them).
- `deactivateAll(taskId, owner, token)` (and the token-exact internal
  form used when the lease has already ended) removes the task's tool
  registrations first, then aborts in-flight calls: the pending call
  promises are rejected with `ABORTED_AT_LEASE_END` and any late adapter
  result is discarded via a per-call generation check (never accepted,
  never recorded as evidence). Only then are the adapters stopped by their
  handles. A later call to a removed tool fails `NOT_ACTIVE`.
- A new lease re-runs activation from scratch: digests re-verified,
  eligibility re-checked, adapters restarted. No activation carries over
  between leases or fencing tokens (a second activation for the same
  `(taskId, token)` is refused with `ALREADY_ACTIVE`).
- Partial start failure: handled per above — that adapter's tags go to
  `missing`, others still activate.

Outcomes are recorded as store events (`specialist.activated`,
`specialist.deactivated`, `specialist.unavailable` with the `missing`
tags — the "capability unavailable" surface) so the task record shows
redacted data only, never raw adapter output.

### Task needs declaration (no schema change)

The living spec says a task "MAY declare" its needs; no store field exists
for them and this change owns no store migration. Needs therefore enter
`activateSpecialists(taskId, needs)` as an explicit argument, and the
serve wiring derives them at dispatch time from `selectedSkills` tags of
the form `specialist:<tag>` (the same `selectedSkills` the existing skill
activation precedent reads; a tag beginning with `specialist:` is never a
skill id). A task with no such tags activates nothing. When a task-field
for needs lands in a later store change, only the serve derivation
changes; the module contract is unchanged.

### Network: declared origins, full-network approval (settles the open rule)

The sandbox exposes only a boolean `network` (`SandboxSpec.network`):
there is no per-origin proxy or allowlist for plugins today, so the
living spec's "Declared origins only" cannot be enforced at connect time
by this module. Following M7-02, the rule is enforced at approval:
`describeForApproval` warns that DevWeft cannot restrict network to the
declared origins, and `approvePlugin` refuses unless
`acknowledgeFullNetwork: true`. Activation adds no weaker path: an
adapter with declared origins is active only when an approval carrying
that acknowledgement exists (the `plugin.approved` approval row), which
`verifyBeforeStart` already requires. The connect-time scenarios
(undeclared origin denied, declared origin succeeds) are covered at the
host/sandbox boundary the M7-01 tests already exercise (`network` is
enabled only when origins are declared — `host.test.ts` "Declared origins
enable network only when declared"); this module's test asserts the
approval-side rule and the sandbox-spec flag, and says so in the test
name. A future origin proxy can strengthen this without changing the
module contract.

### File outputs as evidence

`recordFileOutput(taskId, owner, token, plugin, path)` is the only path
from an adapter's files to evidence: it requires a live activation for
that `(taskId, token)` and plugin, reads the file, and records it through
`EvidenceStore.record` with the lease fence (owner/token), kind `other`
(binary) or a textual kind chosen by the caller, linked to the task and
the current attempt (from `store.openAttempt(taskId)`, falling back to
the task's `attempt`). Textual kinds are redacted by the evidence store
before hashing. A tool return's in-call text is never recorded as file
evidence by this module — only an explicit `recordFileOutput` call is
("In-call text is not claimed as file evidence"). Aborted (late) results
are discarded before any of this, so they never become evidence.

### ADR-034 open questions (settled)

The archived design asked whether a specialist needs recording as a
further ADR-034 port, and whether the additive manifest block needs an
ADR-034 amendment. This change assumes neither and records the assumption
for the lead architect: a specialist is a tool surface over MCP under the
existing ADR-034 clause ("Where the port is a tool surface, MCP is
used"), distinguished only by the additive `specialist` manifest block,
which is validated by the same `plugin-host` schema rules. No ADR is
edited by this change (workers never edit ADRs); if the lead architect
wants either recorded formally, that is an ADR amendment task, not a code
change.

### Serve wiring (minimal)

`cli/serve.ts` only: `createServeDispatcher` builds one activator when
`dataRoot` is known (reusing the shared store), activates after the lease
exists and before `backend.start` (after skill activation, so a
skill-refused attempt never starts a specialist), and deactivates on
attempt exit and on `shutdown()`. The activator is an optional dispatcher
option (tests inject a fake). No new API routes; the dispatcher never
starts a specialist for a task without a live lease.

### Platform differences

Per ADR-023 and capability `plugin-host`: on native Windows, Kind 2
specialist adapters run at L0 and are labelled reduced isolation wherever
that is shown (the host supplies the label; approval shows it via
`describeForApproval`). On Linux and macOS they run in the L1 sandbox
where available, with the L0 fallback offered and labelled by
`plugin-host`. The matching rule, lease sequence and origin rule are
identical on all three platforms. Tests inject a fake `SandboxBackend`
reporting L1 (mirroring `host.test.ts`), so they run on any platform
without spawning real plugins.

## Risks / Trade-offs

- [A tag is provided by several approved adapters with different
  behaviour] -> Deterministic lowest-identifier selection makes the choice
  reproducible and testable; unselected adapters are never started for
  the task.
- [Host keeps one running plugin per port] -> Adapters are tracked by
  handle and stopped individually; two tasks needing different adapters
  on one port concurrently is a known M7-01 limitation (the second start
  evicts the first in the host's per-port registry). Recorded, not worked
  around; a per-task host is a possible later change.
- [Lease ends while an adapter call is in flight; a late result could be
  mistaken for task output] -> Registrations are removed before stopping
  adapters, in-flight calls are aborted, late results discarded by
  generation check and never recorded as evidence.
- [Digest re-verification at every activation adds start latency] ->
  Accepted: it is the `plugin-intake` rule, and adapters start once per
  lease, not per call.
- [Adapter output carries instructions or secrets] -> Outputs are data
  (ADR-034): the host redacts them, this module redacts text it records
  (events/evidence) and executes nothing from them.
- [Declared origins imply full network] -> Enforced at approval with the
  mandatory `acknowledgeFullNetwork` gate (M7-02); a future origin proxy
  strengthens this without changing this module's contract.

## Migration Plan

No store migration and no dependency change. Rollback is removing
`packages/devweft/src/specialists/`, the `specialist` block in
`manifest.ts`, and the serve wiring. On archive, this change joins the
living `specialist-integrations` spec per ADR-036 and the main specs are
re-validated.

## Scenario → test mapping

Every living-spec scenario (10 requirements, 23 scenarios) is covered by a
named test in `packages/devweft/src/specialists/activate.test.ts` (test
names carry the scenario names) or, for the two connect-time origin
scenarios, by the existing host tests named in the network decision:

- Specialist manifest block: `manifest.test.ts` (in `plugins/`) — valid
  block accepted; invalid category rejected; missing `provides`/
  `needsModel` rejected; Kind 1 + `specialist` rejected.
- Capability matching from task needs: fully covered; partly covered
  (missing exactly `["motion"]`); no approved adapter (tag in `missing`,
  "capability unavailable" event, no substitution).
- Deterministic adapter selection: repeated activation selects the same
  adapter; listing order does not change the selection.
- Approval and digest gate: unapproved never activated; digest mismatch
  never activated and the copy not started; adapters off when no task
  needs them. (The mismatch test tampers the quarantine copy after
  approval, so `verifyBeforeStart` re-quarantines — the same fixture
  pattern as `intake.test.ts`.)
- Per-task activation scope: leased task's worker can call; another task
  cannot (adapter receives no call); no tools before lease.
- Deactivation at lease end: tools removed and later calls refused;
  lease ending mid-call aborts the call (held in-flight fake call), no
  result accepted, tools removed.
- Model eligibility gate: eligible stub allows activation (and the
  activator passes the eligible set nowhere else — the adapter's own model
  use stays inside its sandbox); no eligible model ⇒ not activated, tags
  in `missing`, no fallback.
- Declared origins only: adapter with origins required the
  full-network acknowledgement at approval and activation refuses
  without an acknowledged approval; the sandbox spec enables `network`
  only when origins are declared (connect-time behaviour itself is the
  M7-01 host tests, see network decision).
- Outputs are redacted data: secret-bearing output reaches the caller and
  the stored event only redacted; instruction-like output is delivered as
  data and the host takes no control action from it.
- File outputs linked as evidence: file output recorded and findable by
  task and attempt (`listForAttempt`); in-call text alone records no file
  evidence.

## Open questions

- None blocking. The two ADR-034 questions from the archived design are
  settled above as assumptions for the lead architect to confirm at
  review; neither changes the code contract either way.

## Architect review (2026-12-10)

Reviewed the diff. Activation goes only through `verifyBeforeStart` and `startApprovedPlugin`, so the plugin intake approval and digest pin are the only gate, and specialists are off by default. The model gate fails closed without eligibility evidence; outputs are redacted before any sink; file outputs are recorded as evidence under the lease fence. "Declared origins only" is enforced at approval through the full-network acknowledgement, because no per-origin proxy exists. Merged docs/foundation (M7-02b, M6-06, M1-16): removed duplicate `createPluginHost`/`PluginHost` imports in `serve.ts` and dropped needless spreads to satisfy lint. Integration fix: M7-02b's serve handler and this change each built their own plugin host, so revoking a plugin over the API would not have stopped a specialist adapter started by the dispatcher. The dispatcher now takes the handler's single host (`pluginHostForDispatch()`). Follow-up M7-04b: expose active specialist tools on the per-attempt MCP server (the fenced `callTool` path exists). Reran: lint clean; `tsc` 0 errors; `npm run check` (CI=true) 1460 pass / 0 fail / 5 skipped; `openspec validate --strict` valid.
