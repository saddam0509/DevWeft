## ADDED Requirements

### Requirement: Design companion catalogue with honest labels

The system SHALL list the design companions OpenDesign, Excalidraw, Penpot, Open CoDesign and Pencil.dev, each with its licence, cost class and role. Free and open companions SHALL be ordered first with OpenDesign as default; a companion with proprietary terms or unknown price SHALL be labelled "may be paid" and never be the default. (DW-025, DW-023; ADR-021, ADR-028)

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
