# browser-manager Specification

## Purpose
Provides capability-routed browser engines for worker UI checks on loopback, with per-task isolation, a declared-origin allowlist, and honest unsupported outcomes. (DW-017, ADR-026)

## Requirements

### Requirement: Engine capability declaration

The system SHALL treat each installed engine as declaring its capabilities (DOM, JavaScript, forms, request routing, cookies, faithful screenshot, PDF, layout, cross-browser), and SHALL NOT route a task to an engine for a capability it has not declared. (DW-017, ADR-026, ADR-023)

#### Scenario: Undeclared capability is not routed

- **WHEN** a task needs PDF and the only installed engine does not declare PDF
- **THEN** the manager does not select that engine for the task

#### Scenario: Capability claimed only where verified

- **WHEN** an engine release and OS combination has no verification record for a capability
- **THEN** that capability is not claimed for routing on that combination

### Requirement: Cheapest qualifying engine is selected

The system SHALL select, among installed engines whose declared capabilities cover every need declared by a task, the cheapest such engine. (DW-017, ADR-026)

#### Scenario: DOM-only task uses the light engine

- **WHEN** a task needs only DOM, JavaScript and forms, and both a qualifying light engine and a full engine are installed
- **THEN** the light engine is selected

#### Scenario: Only full engine installed for a DOM task

- **WHEN** a DOM-only task needs DOM, JavaScript and forms, and only a qualifying full engine is installed
- **THEN** the full engine is selected

### Requirement: Visual and full-fidelity checks always use a full engine

Visual, faithful-screenshot, layout, PDF and E2E checks SHALL always use a full engine (Chromium through Playwright, or Firefox/WebKit for cross-browser checks) and SHALL NOT use the light engine. (DW-017, ADR-026)

#### Scenario: Visual check uses Chromium, not the light engine

- **WHEN** a task needs a faithful screenshot and both engines are installed
- **THEN** Chromium through Playwright is selected and the light engine is not used

#### Scenario: Layout, PDF and E2E checks use a full engine

- **WHEN** a task needs layout, PDF or E2E capability
- **THEN** a full engine is selected for that task

#### Scenario: Cross-browser check uses an optional full engine

- **WHEN** a task needs cross-browser capability and Firefox or WebKit through Playwright is installed
- **THEN** that full engine is selected for the cross-browser check

### Requirement: No qualifying engine means unsupported

If no installed engine qualifies for a task's needs, the system SHALL mark the check unsupported with a reason, and SHALL NOT report it passed or silently skip it. (DW-017, ADR-026, DW-024)

#### Scenario: PDF needed but only the light engine is installed

- **WHEN** a task needs PDF and no installed engine declares PDF
- **THEN** the check result is unsupported and the reason names the missing capability

#### Scenario: Cross-browser needed but no cross-browser engine installed

- **WHEN** a task needs cross-browser capability and neither Firefox nor WebKit is installed
- **THEN** the check result is unsupported with that reason

### Requirement: Fallback after error is DOM-only and logged

Falling back to another engine after an error or crash is allowed only for DOM tasks, SHALL be logged with its reason, and SHALL NOT be used for visual, layout, PDF or E2E checks. (DW-017, ADR-026, DW-024)

#### Scenario: DOM task falls back after light-engine failure

- **WHEN** the light engine errors during a DOM-only check and a full engine qualifies
- **THEN** the check is rerun on the full engine and the fallback and its reason are logged

#### Scenario: Visual check never falls back to the light engine

- **WHEN** a full engine crashes during a visual check
- **THEN** the check is not rerun on the light engine

#### Scenario: DOM fallback exhausted

- **WHEN** both engines fail during a DOM-only check
- **THEN** the check result is failed with a reason and is not reported passed

### Requirement: Engine crash mid-check ends the attempt without passing

If an engine process crashes during a check, the system SHALL end that attempt without marking it passed, discard its context, and apply only the DOM fallback rule. (DW-024, ADR-026)

#### Scenario: Crash during a visual check

- **WHEN** the engine crashes mid-way through a visual check
- **THEN** the attempt ends as failed with the crash as its reason, and no passed result is recorded for it

#### Scenario: Crash during a DOM check with no fallback available

- **WHEN** the engine crashes during a DOM check and no other qualifying engine is installed
- **THEN** the attempt ends as failed with a reason and the crashed context is discarded

### Requirement: Per-task isolation with no shared cookies

Each task SHALL receive a fresh browser context or temporary profile, deleted on release, and SHALL NOT share cookies or storage with any other task; test credentials SHALL come only from the task's approved scope. (DW-017, ADR-026, ADR-022, DW-023)

#### Scenario: Cookies do not carry over between tasks

- **WHEN** task A sets a cookie and a later task B opens the same origin in its own context
- **THEN** task B sees none of task A's cookies

#### Scenario: Release deletes the task context

- **WHEN** a task is released
- **THEN** its context or temporary profile is deleted and a subsequent task on the same origin starts empty

#### Scenario: Crashed task context is not reused

- **WHEN** an engine crashes during task A's check
- **THEN** task A's context is discarded and the next task receives a fresh context

### Requirement: Origin allowlist aborts undeclared origins

Every request to an origin not declared for a task SHALL be aborted at the routing layer before reaching its target; production origins SHALL require explicit approval. (ADR-026, DW-023)

#### Scenario: Undeclared origin request is aborted

- **WHEN** a page under test POSTs to an origin not declared for the task
- **THEN** the request is aborted at the routing layer and the target receives nothing

#### Scenario: Declared origin is allowed

- **WHEN** a page under test requests an origin declared for the task
- **THEN** the request proceeds to that origin

#### Scenario: Production origin without approval is not allowlisted

- **WHEN** a task declares a production origin with no recorded explicit approval
- **THEN** that origin is not allowlisted and requests to it are aborted

### Requirement: Engine bound to loopback only

Engines SHALL bind only to `127.0.0.1`, and workers SHALL be handed only that loopback endpoint for an acquired engine. (ADR-026, ADR-022, DW-023)

#### Scenario: Engine listens on loopback only

- **WHEN** an engine is running for a task
- **THEN** it is reachable at its `127.0.0.1` endpoint and is not reachable on a non-loopback interface

#### Scenario: Worker receives only the endpoint

- **WHEN** a task acquires an engine
- **THEN** the worker receives the loopback endpoint for that engine

### Requirement: No engine installed, no silent install

No browser engine SHALL be bundled or installed silently; if no engine is installed, the system SHALL offer installation and SHALL install only after the user agrees. (DW-016, DW-017, ADR-026)

#### Scenario: Engine missing offers installation

- **WHEN** a task needs an engine and no qualifying engine is installed
- **THEN** installation of a qualifying engine is offered, nothing is installed yet, and the check is unsupported until an engine is installed

#### Scenario: User declines installation

- **WHEN** the user declines the offered engine installation
- **THEN** no engine is installed or downloaded and the check remains unsupported with that reason

#### Scenario: User agrees to installation

- **WHEN** the user agrees to the offered installation
- **THEN** only the agreed engine is installed, after which the task can acquire it

### Requirement: Tasks run browser checks through the controller with evidence
A running task SHALL request a browser check only through a controller MCP tool scoped to its own task and attempt. The controller SHALL run it through its browser manager and record the result as evidence linked to that task and attempt. With no qualifying engine the result SHALL be unsupported with a reason. (DW-017; DW-024; ADR-026; ADR-017)

#### Scenario: No engine installed records unsupported evidence
- **WHEN** a task calls the browser check tool and no engine is installed
- **THEN** the tool returns unsupported with a reason, and an unsupported check result is recorded for that task and attempt

#### Scenario: Check is scoped to the calling task
- **WHEN** a task's tool call names another task or attempt
- **THEN** the call is refused and nothing is recorded

### Requirement: Packaged-mode absence reports not installed
When the optional Playwright package cannot be loaded because the running process is the packaged single executable in which the package is deliberately externalised, the system SHALL report the engine as `not-installed` with the existing install offer, exactly as it does when the package is absent under npm. (DW-017, ADR-026, ADR-020)

#### Scenario: Packaged serve starts with no engine registered
- **WHEN** the packaged executable starts `serve` and the optional-package import fails with the packaged-absence shape (`No such built-in module: playwright`)
- **THEN** `serve` continues to the loopback listener with an empty engine registry, and browser checks report `unsupported` with the install offer rather than passing or crashing startup

#### Scenario: Packaged absence is indistinguishable from npm absence
- **WHEN** the controller runs packaged and a task needs a browser capability no engine declares
- **THEN** the check result is `unsupported` with the same reason and offer as the npm absent-package case

### Requirement: Non-absence load failures fail closed
The system SHALL NOT classify import failures other than proven package absence as `not-installed`; every other loader error SHALL propagate and fail startup visibly. (DW-017, ADR-026, DW-024)

#### Scenario: Import-time error propagates
- **WHEN** the optional-package importer throws an error that is not a proven absence (for example a syntax or initialisation failure inside an installed package)
- **THEN** the error propagates out of the loader and `serve` startup fails with that error visible, instead of continuing with an empty registry

#### Scenario: Absence classification stays narrow
- **WHEN** the importer throws an ambiguous error whose text does not prove the package is absent
- **THEN** the system does not report `not-installed`; the failure remains visible as a startup error

### Requirement: Startup names browser availability honestly
At `serve` startup the system SHALL make the browser-availability outcome observable in its diagnostics (engine ready, or absent with the install offer) in both source and packaged modes; in packaged mode the diagnostic SHALL state that browser checks require the supported source/npm mode, because the single executable cannot load the optional package. (DW-024, ADR-026, DW-017)

#### Scenario: Absent engine is named at startup
- **WHEN** `serve` starts with no browser engine loaded
- **THEN** the startup diagnostics state that browser checks are unavailable and name the install offer, with no engine claimed ready; in packaged mode they additionally state that browser checks require the supported source/npm mode

#### Scenario: Ready engine is named at startup
- **WHEN** `serve` starts and the optional package loads successfully
- **THEN** the startup diagnostics state that the Chromium engine is ready, matching today's source-mode behaviour
