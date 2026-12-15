# specialist-integrations Specification

## Purpose
Defines how optional specialist process-plugin adapters are described in their manifest, matched to the capability needs a task declares, activated only for that task's lease, and removed when the lease ends.

## Requirements

### Requirement: Specialist manifest block

A specialist adapter SHALL be a Kind 2 process plugin (capability `plugin-host`) whose manifest declares a `specialist` block with `category`, `provides` and `needsModel`; `category` SHALL be one of `design`, `research`, `media`, `simulation` or `security` (DW-025; ADR-034; ADR-024).

#### Scenario: Valid specialist block is a matching candidate

- **WHEN** a stub adapter manifest declares category `research`, `provides: ["literature-search"]` and `needsModel: false`
- **THEN** the manifest is accepted as a specialist candidate under the `plugin-host` manifest rules

#### Scenario: Invalid category is rejected

- **WHEN** a stub adapter manifest declares a category outside the listed set
- **THEN** the manifest is rejected and the adapter is not a specialist candidate

#### Scenario: Missing specialist field is rejected

- **WHEN** a stub adapter manifest omits `provides` or `needsModel` from its `specialist` block
- **THEN** the manifest is rejected and the adapter is not a specialist candidate

### Requirement: Capability matching from task needs

A task MAY declare the specialist capability tags it needs (capability `task-lifecycle`); the system SHALL treat a tag as covered only when an approved, digest-matching adapter lists that tag in `provides` (DW-025; ADR-034; ADR-024).

#### Scenario: Fully covered needs activate the adapter

- **WHEN** a task needs tags `["diagram", "prototype"]` and a stub approved, digest-matching adapter provides both
- **THEN** activation returns that plugin with its tools in `active` and an empty `missing` list

#### Scenario: Partly covered need lists the missing tags

- **WHEN** a task needs tags `["diagram", "prototype", "motion"]` and stub adapters cover only `diagram` and `prototype`
- **THEN** activation returns the covering adapters in `active` and `missing` lists exactly `["motion"]`

#### Scenario: No approved adapter reports capability unavailable

- **WHEN** a task needs a tag that no approved adapter provides
- **THEN** activation returns the tag in `missing`, the task shows `capability unavailable` for that tag, and no other tool is substituted

### Requirement: Deterministic adapter selection

When several approved, digest-matching adapters provide the same uncovered tag, the system SHALL select one deterministically: needs are processed in lexicographic order and, per uncovered tag, the adapter with the lowest plugin identifier is selected (DW-025; ADR-034).

#### Scenario: Repeated activation selects the same adapter

- **WHEN** stub adapters `plugin-b` and `plugin-a` both provide a needed tag and activation runs twice with the same inputs
- **THEN** `plugin-a` is selected both times

#### Scenario: Selection does not depend on listing order

- **WHEN** the same stub adapters are listed in reverse order and activation runs again
- **THEN** the same adapter is selected as before

### Requirement: Approval and digest gate, off by default

The system SHALL activate a specialist adapter only if it entered through plugin intake with user approval (capability `plugin-intake`) and its digest re-verifies at activation; unapproved or digest-mismatched adapters SHALL never be activated (DW-025; ADR-024; ADR-034).

#### Scenario: Unapproved adapter is never activated

- **WHEN** a stub adapter provides a needed tag but was not approved through plugin intake
- **THEN** it is absent from `active`, its tag is in `missing` unless another adapter covers it, and no fallback to it occurs

#### Scenario: Digest mismatch is never activated

- **WHEN** an approved stub adapter's digest differs from its pinned digest at activation
- **THEN** it is absent from `active`, its tag is in `missing` unless another adapter covers it, and the mismatched copy is not started for the task

#### Scenario: Adapters are off when no task needs them

- **WHEN** no leased task declares a tag an approved stub adapter provides
- **THEN** the adapter is not activated and its tools are exposed to no worker

### Requirement: Per-task activation scope

Activation SHALL expose an adapter's tools only to the worker of the task that declared the needs and holds the lease, and SHALL NOT expose them to another task's worker (DW-025; DW-022; ADR-034).

#### Scenario: Leased task worker can call the tool

- **WHEN** a task holding a lease has a stub adapter activated for its declared needs
- **THEN** that task's worker can call a tool listed for the active plugin

#### Scenario: Another task cannot call the tool

- **WHEN** a worker for a different task attempts to call that adapter's tool
- **THEN** the call is refused and the stub adapter receives no call from that worker

#### Scenario: Tools are not exposed before lease

- **WHEN** a task declares specialist needs but holds no lease
- **THEN** no specialist tool is exposed to any worker for that task

### Requirement: Deactivation at lease end

When a task's lease ends for any reason, the system SHALL deactivate adapters activated for that task and remove their tools; a call in flight at lease end SHALL be aborted and its result SHALL NOT be accepted for the task (DW-025; ADR-034; ADR-022).

#### Scenario: Lease end removes tools

- **WHEN** a lease ends after a stub adapter was activated for the task
- **THEN** the adapter is deactivated, its tools are removed, and later calls to them are refused

#### Scenario: Lease ending mid-call aborts the call

- **WHEN** a stub adapter call is held in flight by the test harness and the task lease expires
- **THEN** the call is aborted, no result from it is accepted for the task, and the adapter's tools are removed

### Requirement: Model eligibility gate

If an adapter declares `needsModel: true`, the system SHALL activate it only when `eligible()` (capability `provider-eligibility`) returns at least one eligible model, and the adapter SHALL use only eligible models (DW-025; DW-012; ADR-021).

#### Scenario: Stub eligible model allows activation

- **WHEN** a stub adapter declares `needsModel: true` and `eligible()` returns a stub eligible model
- **THEN** the adapter may be activated and any model use is by that stub eligible model only, with no other model call

#### Scenario: No eligible model reports unavailable

- **WHEN** a stub adapter declares `needsModel: true` and `eligible()` returns no model
- **THEN** the adapter is not activated, its tags are in `missing` unless another adapter covers them, and no ineligible or paid model is used as a fallback

### Requirement: Declared origins only

Specialist network access SHALL be limited to the origins declared in the existing `capabilities.origins` (capability `plugin-host`); attempts to reach an undeclared origin SHALL be denied (DW-025; DW-023; ADR-034; ADR-022).

#### Scenario: Undeclared origin is denied

- **WHEN** a stub adapter attempts to connect to an origin not in its declared `capabilities.origins`
- **THEN** the connection is refused and the target origin receives nothing

#### Scenario: Declared origin succeeds

- **WHEN** a stub adapter connects to an origin declared in its `capabilities.origins`
- **THEN** the connection succeeds within the `plugin-host` sandbox limits

### Requirement: Outputs are redacted data

Adapter outputs SHALL be treated as data, SHALL pass through `redact()` before reaching a worker, the task record, or the evidence store, and SHALL NOT be acted on by the host as instructions (DW-025; DW-023; ADR-034).

#### Scenario: Secret-bearing output is redacted

- **WHEN** a stub adapter returns output containing a registered secret or token shape
- **THEN** the worker, task record and evidence store receive only the redacted form

#### Scenario: Instruction-like output is not executed by the host

- **WHEN** a stub adapter returns text instructing the host to run a command or call another tool
- **THEN** the host takes no control action from that text and delivers it only as redacted data

### Requirement: File outputs linked as evidence

File outputs produced by an activated adapter SHALL pass through the redactor where textual and be recorded via `Evidence.record` (capability `test-evidence`) linked to the task and attempt that produced them (DW-025; DW-012; ADR-034).

#### Scenario: File output is linked to task and attempt

- **WHEN** an activated stub adapter produces a file output during a leased task attempt
- **THEN** the output is recorded as evidence findable by that task and attempt

#### Scenario: In-call text is not claimed as file evidence

- **WHEN** a stub adapter returns only in-call text and produces no file
- **THEN** no file evidence is recorded for that return

### Requirement: Design companion catalogue with honest labels

The system SHALL list the design companions OpenDesign, Excalidraw, Penpot, Open CoDesign, Pencil.dev and the built-in Mermaid, plus approved candidates, each with its licence, cost class and role. Free and open companions SHALL be ordered first with OpenDesign as default; a companion with proprietary terms or unknown price SHALL be labelled "may be paid" and never be the default. (DW-025, DW-023; ADR-021, ADR-028)

#### Scenario: Ordering and labels

- **WHEN** the catalogue is listed with no companion installed
- **THEN** OpenDesign is first and marked default, and Pencil.dev is last with the label "proprietary · may be paid"

#### Scenario: Unknown terms count as paid

- **WHEN** a catalogue entry has no verified cost class
- **THEN** it is labelled "may be paid" and sorted after every free entry

### Requirement: Companions are detected, never installed

The system SHALL detect each companion with read-only local probes (loopback URL, install path or PATH binary) and report found, not found or unknown with the evidence used. It SHALL NOT download, install or update a companion; a missing companion SHALL show owner-run install steps and its licence. (DW-025; ADR-028, ADR-023)

#### Scenario: Missing companion

- **WHEN** no OpenDesign server answers and no install is found
- **THEN** the panel shows "not found", the owner-run install steps and the Apache-2.0 licence, and no process or network download starts

#### Scenario: Probe failure is unknown, not absent

- **WHEN** a probe times out or the path cannot be read
- **THEN** the companion shows "unknown" with the reason, never "not found"

### Requirement: Launch, MCP and evidence go through specialist gates

Opening a companion SHALL require an explicit user action. Connecting a companion's MCP server SHALL use the specialist approval and digest gate, off by default and scoped to one task. Design files saved into the task checkout SHALL be linked as task evidence. (DW-025, DW-024; ADR-018, ADR-035)

#### Scenario: MCP stays off until approved

- **WHEN** Penpot is detected and a task needs design
- **THEN** its MCP server is offered but not connected until the user approves it for that task

#### Scenario: Saved screens become evidence

- **WHEN** the user saves exported screens under the task checkout's design folder
- **THEN** the task detail lists them as evidence files

### Requirement: Companion model use is eligible or refused

Before dispatching work to a companion that calls a model, the system SHALL confirm the companion's model route is eligible under the spend policy. An unknown, paid or unverifiable route SHALL be refused before dispatch, with the reason and the eligible alternatives shown. (DW-025, DW-023; ADR-021)

#### Scenario: Unknown provider is refused

- **WHEN** a companion is configured to use a provider with no verified free entry
- **THEN** the dispatch is refused before any request is sent, and the panel names the reason and the eligible alternatives

### Requirement: A manual design route always works

When no companion is found, the system SHALL still offer a manual route: importing exported design files into the task checkout and Mermaid diagrams. It SHALL never trigger an installer. (DW-025, DW-003)

#### Scenario: No companion installed

- **WHEN** a task needs a design and no companion is detected
- **THEN** the panel offers file import and Mermaid, the status says "no companion found", and no install starts
