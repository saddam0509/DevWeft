## MODIFIED Requirements

### Requirement: NOTICE text is carried where required

Where an Apache-2.0 component carries NOTICE text, that text SHALL appear in the component's notices entry; components without a NOTICE obligation omit the field. (DW-001; ADR-030; ADR-019)

#### Scenario: NOTICE text present for an Apache-2.0 component that carries one

- **WHEN** a fixture Apache-2.0 component has NOTICE text
- **THEN** its notices entry contains that text verbatim

#### Scenario: NOTICE text is detected on Windows

- **WHEN** the release gate reads a component tree on Windows and the component carries a `NOTICE`, `NOTICE.md` or `NOTICE.txt` file inside the workspace root
- **THEN** the default reader finds the file using the platform path rules, returns its text, and still refuses a path or symlink outside the workspace root

#### Scenario: No NOTICE text where none is required

- **WHEN** a fixture component has no NOTICE obligation
- **THEN** its entry is still listed with licence and source and carries no notice text
