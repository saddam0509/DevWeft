# plugin-host Specification

## Purpose

Hosts two plugin kinds — declarative manifests and out-of-process plugins implementing one port — under sandbox isolation, capability limits, and fail-closed termination (DW-005; ADR-034).

## ADDED Requirements

### Requirement: Two plugin kinds, no in-process code

The system SHALL support exactly two plugin kinds (DW-005; ADR-034): Kind 1 manifests with no code, and Kind 2 separate process plugins implementing exactly one port. Plugin code SHALL NOT run inside the controller process.

#### Scenario: Kind 1 manifest is data only

- **WHEN** a valid Kind 1 runner, model-overlay, or gate manifest is submitted
- **THEN** it is validated as data only and no plugin executable is started for it

#### Scenario: Kind 2 plugin runs as a separate process

- **WHEN** an approved Kind 2 plugin starts
- **THEN** its code runs in its own process started by the host, never loaded into the controller

### Requirement: Manifest schema validation before use

Before use, Kind 1 manifests SHALL pass their JSON Schema and every `devweft-plugin.json` SHALL declare name, version, licence, port, protocol, entry, and capabilities (paths, origins, maxMemoryMb, maxTimeMs) and pass the plugin-api schema (DW-005; ADR-034).

#### Scenario: Kind 1 manifest failing schema validation is rejected

- **WHEN** a Kind 1 manifest fails its JSON Schema
- **THEN** it is rejected with the validation reason and nothing is registered from it

#### Scenario: Manifest with a missing field or invalid port is rejected

- **WHEN** a `devweft-plugin.json` is missing its licence, or its port is outside `SkillScanner|KnowledgeIndex|BrowserEngine|Gateway`
- **THEN** validation fails, the plugin is not approved or started, and the reason is reported

### Requirement: Unsupported protocol major version is refused

The host SHALL refuse a Kind 2 plugin whose declared protocol major version is not supported, before starting its process (ADR-034; DW-005).

#### Scenario: Unsupported major version

- **WHEN** a plugin declares protocol `2.x` while the host supports protocol `1.x`
- **THEN** the plugin is refused, no process is started for it, and it is not marked running

#### Scenario: Supported major with a different minor

- **WHEN** a plugin declares protocol `1.1` while the host supports protocol `1.x`
- **THEN** the version check passes and startup is governed only by approval and digest checks

### Requirement: JSON-RPC envelope, MCP for tool surfaces

Kind 2 plugins SHALL speak JSON-RPC 2.0 over stdio with requests `{ jsonrpc: "2.0", id, method: "<port>.<operation>", params }` and error codes `-32600..-32603` plus `-32000 capability-denied`, using MCP where the port is a tool surface (ADR-034; ADR-018).

#### Scenario: Well-formed request is answered under its id

- **WHEN** the controller sends a well-formed JSON-RPC 2.0 request with method following the `<port>.<operation>` pattern
- **THEN** the plugin responds over stdio with a result or an error carrying the same `id`

#### Scenario: Tool-surface port uses MCP

- **WHEN** a port is exposed as a tool surface, as `knowledge.search` is for `KnowledgeIndex` (capability `knowledge-search`)
- **THEN** that port is served over MCP rather than a bespoke tool protocol

### Requirement: Secrets, bearer token, and store never reach a plugin

Process plugins SHALL NOT receive secrets, the CLI bearer token, session tokens, or store access; every input to and output from a plugin SHALL pass through the controller (DW-023; ADR-034).

#### Scenario: No secret reaches the plugin

- **WHEN** the controller calls a plugin, including its process environment
- **THEN** the recorded plugin input and environment contain no registered secret, bearer token, or session token

#### Scenario: Plugin has no store access

- **WHEN** a running plugin attempts to reach the DevWeft store directly
- **THEN** it has no store handle or credentials and receives nothing from the store

### Requirement: Only declared paths, origins, and limits are allowed

The sandbox specification for a Kind 2 plugin SHALL allow only its manifest-declared read/write paths and network origins and SHALL enforce `maxMemoryMb` and `maxTimeMs`; undeclared access SHALL be denied (ADR-034; ADR-022; DW-023).

#### Scenario: Undeclared path access is denied

- **WHEN** a plugin attempts to read or write a path not declared in its `capabilities.paths`
- **THEN** the access is denied, the target file is unchanged, and any declared-path-only operation still succeeds

#### Scenario: Undeclared network origin is denied

- **WHEN** a plugin attempts to connect to an origin not declared in its `capabilities.origins`
- **THEN** the connection is refused and the target origin receives nothing

#### Scenario: Declared access succeeds

- **WHEN** a plugin reads a declared read path or connects to a declared origin
- **THEN** the operation succeeds within the declared limits

### Requirement: Windows runs plugins at L0, labelled reduced isolation

On native Windows, Kind 2 plugins SHALL run at L0 only and SHALL be labelled "reduced isolation" wherever the isolation level is shown, including at approval (ADR-022; ADR-034).

#### Scenario: Native Windows shows the reduced-isolation label

- **WHEN** a plugin is approved or started on native Windows
- **THEN** its level is shown as L0 with the "reduced isolation" label, never as L1

#### Scenario: Linux and macOS run plugins at L1 where available

- **WHEN** a plugin starts on Linux or macOS where L1 is available (capability `worker-sandbox`)
- **THEN** the whole plugin process runs confined at L1 with only its declared paths and origins mounted or allowed

#### Scenario: L1 unavailable on Linux: plugin not started, L0 offered with label

- **WHEN** a plugin is started on Linux or macOS and L1 cannot start (capability `worker-sandbox`)
- **THEN** the plugin is not started, its port reports unavailable with the reason, and L0 is offered under the "reduced isolation" label; no silent fallback occurs

#### Scenario: Explicit local opt-in runs the plugin at L0

- **WHEN** a local principal records an explicit opt-in to run a plugin at L0, per plugin and digest, after L1 is reported unavailable
- **THEN** that plugin digest may start at L0 labelled "reduced isolation", and a plugin or digest without that opt-in still does not start at L0

### Requirement: Crash, timeout, and malformed JSON-RPC stop the plugin and fail the port

On crash, timeout past `maxTimeMs`, or malformed JSON-RPC, the host SHALL terminate the plugin process, mark the plugin `failed`, report the failure, and mark its port unavailable with no silent fallback (DW-022; ADR-034).

#### Scenario: Plugin crash

- **WHEN** a running plugin process exits unexpectedly mid-call
- **THEN** the process is gone, the plugin state is `failed`, the port reports unavailable, and no other implementation is silently substituted

#### Scenario: Plugin exceeds its time limit

- **WHEN** a plugin does not answer within its declared `maxTimeMs`
- **THEN** the host terminates it, marks it `failed`, and the port reports unavailable with no silent fallback

#### Scenario: Malformed JSON-RPC

- **WHEN** a plugin sends output that is not a well-formed JSON-RPC 2.0 message for its pending call
- **THEN** the host terminates it, marks it `failed`, reports the malformation, and no result is delivered to the caller

### Requirement: Plugin outputs pass through the redactor

Every plugin output SHALL pass through the shared redactor before being stored, logged, or returned to a caller (DW-023; ADR-033; ADR-034).

#### Scenario: Secret-bearing output is redacted

- **WHEN** a plugin returns text containing a registered secret or the bearer token value
- **THEN** the caller and any log or stored copy receive `[REDACTED:<kind>]` in its place, never the raw value

#### Scenario: Clean output passes unchanged

- **WHEN** a plugin returns output containing no secret and no known token shape
- **THEN** the output is delivered unchanged
