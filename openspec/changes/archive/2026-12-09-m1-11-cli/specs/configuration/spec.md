## MODIFIED Requirements

### Requirement: Config commands validate before writing
`devweft config get|set|unset|explain [--project]` SHALL edit the user file, or the project file with `--project`, validating before writing; a rejected write SHALL leave the target file unchanged. Values SHALL be parsed per the schema kind (string, number, boolean, string-enum, string-array). (ADR-031; PRD DW-022)

#### Scenario: Setting a valid user value
- **WHEN** `devweft config set <key> <valid-value>` runs without `--project`
- **THEN** `<config>/config.json` holds the new value and `config get <key>` returns it as the effective value

#### Scenario: Setting with --project targets the project file
- **WHEN** `config set` runs with `--project` in a repository root
- **THEN** `.devweft/config.json` holds the new value and `<config>/config.json` is unchanged

#### Scenario: Invalid set is refused and the file is unchanged
- **WHEN** `config set` names an unknown key, an invalid value or a secret key
- **THEN** the command fails naming the target file and key path, and the target file content is unchanged

#### Scenario: Unset falls back to the next layer
- **WHEN** a key is unset from the user file and no project file sets it
- **THEN** `config get <key>` returns the built-in default

#### Scenario: Explain reports value, source and widening
- **WHEN** `config explain <key>` runs for a key whose project value widens a trust setting
- **THEN** output names the effective value, its source layer, and the ignored widening with its hash
