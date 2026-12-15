# Spec Delta: configuration

## ADDED Requirements

### Requirement: editor.command names the user's editor, user layer only
The schema SHALL declare an `editor.command` string key (default empty, meaning unset) holding the argv used to open project files in the user's editor; it SHALL be user-only — a project-file value is ignored and reported, like `gatewayBaseUrl` — and SHALL hold no credential. (ADR-031; DW-014, DW-023; UF-12)

#### Scenario: Defaults keep the editor unset
- **WHEN** no config file sets `editor.command`
- **THEN** `config explain editor.command` reports empty from source `default`

#### Scenario: Project file cannot set the editor
- **WHEN** the user config leaves `editor.command` unset and a project file sets it
- **THEN** the value is ignored and reported, the effective value stays empty, and Open-in-editor stays refused

#### Scenario: User value takes effect
- **WHEN** the user sets `editor.command` in the user file
- **THEN** `Config.explain` reports source `user` and the open endpoint accepts requests
