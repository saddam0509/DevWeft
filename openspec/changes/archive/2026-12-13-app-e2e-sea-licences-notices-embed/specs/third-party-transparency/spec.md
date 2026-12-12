# third-party-transparency Specification Delta

## MODIFIED Requirements

### Requirement: Licence view on CLI and web UI

Users SHALL be able to read the notices through `devweft about --licences` and the web UI About view, showing the same entries as the notices file — including from the packaged single executable, which SHALL carry the notices file embedded. (DW-001)

#### Scenario: CLI licence view lists the notices entries

- **WHEN** `devweft about --licences` runs against a fixture notices file of two entries
- **THEN** the output lists both entries with name, version and licence

#### Scenario: Web UI About view lists the same entries

- **WHEN** the web UI About view is opened with the same fixture notices file
- **THEN** it lists the same two entries with name, version and licence

#### Scenario: Packaged executable serves licence entries
- **WHEN** a user runs the SEA-built executable's `about --licences` from an arbitrary working directory with no notices file beside the binary
- **THEN** it prints the same name/version/licence entries as the shipped notices file and exits 0

#### Scenario: Packaged executable About view loads
- **WHEN** a user opens About in the UI served by the packaged executable
- **THEN** `GET /v1/about/licences` answers 200 with the licence entries and the view lists them, never a 501
