## ADDED Requirements

### Requirement: Owner-chosen toolchain folders are visible read-only
At L1/L2 the sandbox SHALL bind each `sandboxToolchainPaths` folder read-only. The setting SHALL be user-only. An entry that is relative, missing, not a folder, or home or an ancestor of home SHALL refuse the start. `devweft doctor` SHALL suggest home-installed tool folders without exposing any. (ADR-022; R-L03)

#### Scenario: Home-installed node runs inside the sandbox
- **WHEN** the owner lists their nvm Node.js folder and an L1 attempt starts
- **THEN** the agent can read and run the tools there, cannot write there, and the rest of home stays hidden
