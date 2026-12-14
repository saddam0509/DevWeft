## MODIFIED Requirements

### Requirement: L1 exposes exactly the agent's declared folders and launch paths read-only
The system SHALL, at L1 only, expose inside the sandbox the agent definition's declared home folders (read-only config, writable sign-in/data folders that exist), the resolved agent executable's directory, the MCP launch runtime directory and the DevWeft program tree read-only, and nothing else under home. (ADR-022; PRD DW-016; PRD DW-022)

#### Scenario: Agent installed under home starts at L1
- **WHEN** an L1 worker on Linux starts with the agent executable, node runtime and DevWeft program tree installed under the user's home directory
- **THEN** the agent process starts, reads its config folder, writes its data folder, cannot write its config folder, and cannot read a sibling secret file under home

#### Scenario: Agent writable set is the declared folders only
- **WHEN** an L1 worker attempts a write inside the writable declared folder and a write just outside it under home
- **THEN** the declared-folder write succeeds and the outside write is refused with no file created

#### Scenario: L2 never exposes agent folders
- **WHEN** a run is requested at L2 with agent folders declared
- **THEN** no home folder is readable and the declared folders are never granted

#### Scenario: MCP binary under /tmp binds read-only after the mask (F1)
- **WHEN** an L1 attempt's MCP launch config points at a binary under `/tmp` and the `bubblewrapArgv` is built
- **THEN** the argv contains a `--ro-bind` of exactly that binary path after the `/tmp` tmpfs mask, never its parent directory, and the bind is read-only

### Requirement: Owner-chosen toolchain folders are visible read-only
At L1/L2 the sandbox SHALL bind each `sandboxToolchainPaths` folder read-only. The setting SHALL be user-only. An entry that is relative, missing, not a folder, or home or an ancestor of home SHALL refuse the start. `devweft doctor` SHALL suggest home-installed tool folders without exposing any. (ADR-022; R-L03; DW-009)

#### Scenario: Home-installed node runs inside the sandbox
- **WHEN** the owner lists their nvm Node.js folder and an L1 attempt starts
- **THEN** the agent can read and run the tools there, cannot write there, and the rest of home stays hidden

#### Scenario: npm runs inside L1 (F7)
- **WHEN** a declared toolchain folder contains `lib/node_modules/npm` and an L1 attempt runs `npm --version` and `npm test`
- **THEN** both succeed inside the sandbox, the binds stay read-only, and the rest of home stays hidden
