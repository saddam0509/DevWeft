## ADDED Requirements

### Requirement: OpenCode plugin install copies when symlink creation is refused with EPERM
When installing TokenEconomizer for OpenCode, if creating the plugins-folder
symlink throws an error with code `EPERM` (Windows without Developer Mode or
administrator rights), the install SHALL copy the pinned clone's plugin file
to the plugin path instead, SHALL report in the result detail that the file
was copied, and SHALL NOT run any extra command. Any other symlink error SHALL
still refuse the install, copy nothing, and return `ok: false` naming the
error. (ADR-042; DW-005, DW-022, DW-023)

#### Scenario: EPERM symlink failure falls back to copy
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with code `EPERM`
- **THEN** the plugin file is copied from the pinned clone to `<config>/opencode/plugins/tokeneconomizer.ts`, the result is `ok: true`, and its detail says the file was copied

#### Scenario: A non-EPERM symlink error refuses without copying
- **WHEN** a human confirms installing TokenEconomizer for OpenCode and `symlink` throws an error with a code other than `EPERM`
- **THEN** the result is `ok: false` naming the error, and no file is copied

#### Scenario: An existing non-symlink file is never replaced
- **WHEN** `tokeneconomizer.ts` already exists in the OpenCode plugins folder as a plain file
- **THEN** the install is refused before any symlink or copy runs, as before
