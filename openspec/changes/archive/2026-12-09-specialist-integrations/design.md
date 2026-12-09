# Design

## Context

See proposal.md - Why. This change adds a manifest block and per-task activation on top of existing capabilities; it does not restate their rules here:

- Plugin manifest, states, sandbox and MCP tool surfaces: capability `plugin-host` (ADR-034, ADR-022).
- Intake, approval, quarantine and tree-digest pinning: capability `plugin-intake` (ADR-024).
- Model eligibility: capability `provider-eligibility` (`eligible()`, ADR-021).
- Task contract, leases and fencing tokens: capability `task-lifecycle`.
- Evidence recording: capability `test-evidence` (`Evidence.record`).
- Redaction before every sink: capability `logging` (`redact()`, ADR-033).

## Goals / Non-Goals

**Goals:**

- Describe a specialist adapter in its existing plugin manifest, without a new registration path.
- Match a task's declared capability tags to approved adapters deterministically.
- Activate adapters only for the leasing task's worker, and deactivate them when the lease ends.

**Non-Goals:**

- Choosing or building any particular specialist tool, or any marketplace (proposal Out of scope).
- Changing `plugin-host` or `plugin-intake` rules.

## Shared contracts

Copied verbatim from proposal.md, Shared contracts (owned here):

- The manifest block `specialist: { category: design|research|media|simulation|security, provides: string[], needsModel: boolean }`. Network needs use the existing `capabilities.origins`.
- `activateSpecialists(taskId, needs: string[]) -> { active: [{ plugin, tools: string[] }], missing: string[] }`. It activates only approved plugins with a matching digest, for that task only.

Consumed ports are referenced by capability name above; their contracts are not restated.

## Decisions

### Matching rule

Process the task's needs in lexicographic order. A need (tag) is covered when an approved, digest-matching adapter lists that tag in its `provides`. Approved means the `plugin-intake` state is approved; digest-matching means the tree digest re-verifies against the pinned digest at activation time (`plugin-intake`).

Algorithm:

1. Candidates = adapters in approved state whose pinned digest re-verifies and whose manifest passes `plugin-host` validation, including the `specialist` block.
2. If a candidate declares `needsModel: true`, it is usable only when `eligible()` returns at least one model (`provider-eligibility`); otherwise it is excluded from candidates for this activation.
3. For each need in lexicographic order that is not yet covered: among usable candidates providing that tag, select the one with the lowest plugin identifier; mark the tag covered and the adapter active for this task. Tags with no such candidate go to `missing`.

This needs no scoring or ranking: the first covering adapter in identifier order wins per tag. Alternative considered — activating every covering adapter — rejected: it would expose tools beyond the needs declared and widen the attack surface for the task. Alternative considered — most-recently-approved tie-break — rejected: approval order is not stable across stores and is harder to test than identifier order.

Activation returns `[plugin, tools]` only for adapters selected above; `missing` lists every uncovered tag in the order processed. An empty `needs` list activates nothing.

### Activation and deactivation sequence

Tied to capability `task-lifecycle` leases; no specialist tool exists before a lease is granted or after it ends.

1. **Task created (draft/ready):** specialist needs, if any, are stored as part of the task declaration. Nothing is activated; no tool is exposed.
2. **Lease granted (`ready -> leased` / `retryable -> leased`):** after the lease and fencing token are issued, `activateSpecialists(taskId, needs)` runs the matching rule above (digest re-verification and, where needed, `eligible()`), starts each selected adapter under the `plugin-host` sandbox, and registers its MCP tools in the tool surface of that task's worker only, keyed by `(taskId, fencing token)`.
3. **Running:** only that worker, presenting that task's current fencing token, can call those tools. Calls from another task, or with a stale token, are refused before reaching the adapter. Adapter outputs are data: they pass through `redact()` (capability `logging`) before reaching the worker, and file outputs are recorded via `Evidence.record` (capability `test-evidence`) against `(taskId, attempt)`. Network and path access remain governed by the adapter's declared `capabilities` in `plugin-host`; undeclared origins are denied there.
4. **Lease ends** — expiry, completion, failure, checkpoint reschedule, limit pause, or worker loss (any exit from the leased/running states in `task-lifecycle`): the task's tool registrations are removed first, then in-flight calls for that task are aborted (the adapter process call is cancelled and its result, if it arrives later, is discarded and never accepted as evidence or output for the task), then the adapters started for that task are stopped. A later call to a removed tool fails as unknown for that worker.
5. **New lease / new attempt:** activation runs again from step 2 with the new fencing token; digests are re-verified and eligibility re-checked. No activation carries over between leases.

If activation fails partway (an adapter fails to start), that adapter's tags move to `missing` per the matching rule's covers; other selected adapters still activate. There is no fallback to an unapproved, digest-mismatched, or ineligible adapter at any step.

### Platform differences

Per ADR-023 and capability `plugin-host`: on native Windows, Kind 2 specialist adapters run at L0 and are labelled reduced isolation wherever that is shown, including at intake approval. On Linux and macOS they run in the L1 sandbox where available, with the same reduced-isolation fallback offered and labelled by `plugin-host`. The matching rule, lease sequence and origin limits are identical on all three platforms.

## Risks / Trade-offs

- [Lease ends while an adapter call is in flight; a late result could be mistaken for task output] -> Remove tool registrations before stopping adapters, abort in-flight calls, and discard any result arriving after lease end; it is never recorded as evidence.
- [A tag is provided by several approved adapters with different behaviour] -> Deterministic lowest-identifier selection makes the choice reproducible and testable; uncovered or unselected adapters are never started for the task.
- [Digest re-verification at every activation adds start latency] -> Accepted: it is the `plugin-intake` rule, and adapters start once per lease, not per call.
- [Adapter output carries instructions or secrets] -> Outputs are data (ADR-034): they pass through `redact()` and are never executed or followed by the host.

## Migration Plan

Documentation only (M0): no code, dependency, or store migration. On archive, the capability is added to `openspec/specs/specialist-integrations/` per ADR-036 and the main specs are re-validated. Rollback before archive is deleting this change folder; after archive, reverting the archive commit.

## Open questions

- ADR-034 lists the Kind 2 ports a process plugin implements (`SkillScanner`, `KnowledgeIndex`, `BrowserEngine`, `Gateway`) and notes "Where the port is a tool surface, MCP is used". A specialist adapter is a tool surface over MCP, but it is not yet named as one of those ports. Does a specialist adapter need to be recorded as a further port (amending ADR-034), or is `category` + `provides` sufficient under the existing tool-surface clause? The lead architect should confirm; this design assumes the latter and changes no ADR.
- ADR-034's manifest field list does not name the `specialist` block. The block is additive to the existing manifest and validated by `plugin-host` schema rules; confirm no ADR-034 amendment is required for additive, optional manifest blocks.
