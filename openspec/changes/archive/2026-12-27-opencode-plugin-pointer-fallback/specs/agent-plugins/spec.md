## MODIFIED Requirements

### Requirement: OpenCode plugin install copies when symlink creation is refused with EPERM
When installing TokenEconomizer for OpenCode, if creating the plugins-folder symlink throws `EPERM` (Windows without Developer Mode or admin), the install SHALL write a pointer module that re-exports the pinned clone's plugin via a `file:///` URL, SHALL report a pointer file was written, and SHALL NOT run any extra command. Any other symlink error SHALL still refuse the install and write nothing. (ADR-042; DW-005, DW-022, DW-023)

#### Scenario: EPERM symlink failure falls back to copy
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with code `EPERM`
- **THEN** a pointer module is written to `<config>/opencode/plugins/tokeneconomizer.ts`, the result is `ok: true`, and its detail says a pointer file was written

#### Scenario: A non-EPERM symlink error refuses without copying
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with a code other than `EPERM`
- **THEN** the result is `ok: false` naming the error, and no file is written

#### Scenario: An existing non-symlink file is never replaced
- **WHEN** `tokeneconomizer.ts` already exists in the OpenCode plugins folder as a plain file that is not a DevWeft pointer
- **THEN** the install is refused before any symlink or write runs, as before
