# browser-manager Specification Delta

## ADDED Requirements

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
