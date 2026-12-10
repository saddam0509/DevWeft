# Proposal: M7-04 specialist integrations

## Why

ADR-034 and the living `specialist-integrations` spec require optional
specialist process-plugin adapters — design, research, media, simulation
and security tools — matched by capability tag to what a task declares,
approved and digest-pinned through plugin intake, activated only for the
leasing task's worker, and removed when the lease ends (DW-025). M7-01
delivered the plugin host and M7-02 the intake core, but nothing connects
a task's declared needs to an approved adapter: there is no `specialist`
manifest block, no matching or activation module, and no per-task tool
scope. This change implements that module on top of the existing host and
intake, reusing the one intake approval path (`verifyBeforeStart`).

## What Changes

- `packages/devweft/src/plugins/manifest.ts`: an optional additive
  `specialist` block (`category`, `provides`, `needsModel`) validated by
  `validateManifest` alongside the existing fields; a manifest that
  declares `specialist` must be a Kind 2 process plugin (living
  `specialist-integrations` "Specialist manifest block").
- New `packages/devweft/src/specialists/` module: `createSpecialistActivator`
  with `activateSpecialists(taskId, needs)` returning
  `{ active: [{ plugin, tools }], missing }`, `callTool(taskId, owner,
  token, plugin, tool, args)` fenced per lease, `recordFileOutput(...)`
  linking adapter file outputs to evidence of the producing attempt, and
  `deactivateAll(taskId)` (also per-lease via the fencing token). Selection
  processes needs lexicographically and picks the lowest plugin identifier
  per uncovered tag; candidates must be approved and digest-re-verified
  through `verifyBeforeStart`, and `needsModel: true` candidates require
  `eligible()` to return a model. Activation is lease-scoped: nothing is
  activated before a lease exists, calls are refused for another task or a
  stale token, and deactivation removes the tools, aborts in-flight calls
  (late results discarded, never evidence), then stops the adapters.
- `cli/serve.ts` (minimal wiring only): the dispatcher builds one
  activator over the shared store/data root, activates after the lease is
  granted and before `backend.start`, deactivates on attempt exit and
  shutdown, and reads task needs from `selectedSkills` tags of the form
  `specialist:<tag>` (absent ⇒ no activation). No new API routes; the
  loopback/plugin-route surface belongs to the parallel plugin-routes
  worker.

## Out of scope

- Any particular specialist tool, marketplace, or model-calling adapter
  behaviour (the model gate only checks eligibility; adapters use models
  themselves inside their sandbox).
- Per-origin network restriction: the sandbox exposes a boolean `network`
  only, so as at M7-02 a specialist declaring origins gets full network
  and is refused at approval unless the approver passed
  `acknowledgeFullNetwork: true`; activation adds no weaker path.
- API routes, CLI commands and UI for listing/activating specialists
  (plugin-routes worker / later task).
- A schema change for task needs: that is a store change owned elsewhere;
  until it lands, needs arrive via `selectedSkills` `specialist:<tag>`
  declarations.

## Capabilities

### Modified Capabilities

- (none — the behaviour is already specified in the living spec
  `openspec/specs/specialist-integrations/spec.md`; `skip_specs: true`.
  Every living-spec scenario is mapped to a named test in `design.md`.)

## Traceability

- PRD: DW-025 (design and specialist integrations), DW-012 (evolving
  capabilities library), DW-022 (professional quality), DW-023 (cost and
  privacy — redacted outputs, declared origins only).
- ADRs: ADR-034 (plugin interface and ports), ADR-024 (skill intake —
  shared approval path), ADR-017 (durable store — single writer; the
  controller runs activation), ADR-021 (model eligibility — `eligible()`),
  ADR-022 (worker isolation / sandbox levels), ADR-033 (logging/redactor).
- GitHub issue: #69.
- EXECUTION.md scenarios: none (no EXECUTION.md rows name specialist
  activation).
