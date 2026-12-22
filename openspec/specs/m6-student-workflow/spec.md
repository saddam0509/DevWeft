# m6-student-workflow Specification

## Purpose
Ensure students can run DevWeft in a completely free, guided environment with reliable single-executable packaging.

## Requirements

### Requirement: Free-only providers in student mode

The system SHALL restrict provider usage to free endpoints when student mode is active.

#### Scenario: Student mode blocks paid providers

- **WHEN** student mode is active
- **THEN** only free endpoints are used

### Requirement: Standalone executable build

The build pipeline SHALL create a standalone executable for supported platforms.

#### Scenario: Build produces an executable

- **WHEN** the build pipeline runs for a supported platform
- **THEN** a standalone executable is produced

### Requirement: Accurate installation guide

The installation guide SHALL accurately describe the setup process.

#### Scenario: Guide matches setup

- **WHEN** a student follows the installation guide
- **THEN** the setup completes as described
