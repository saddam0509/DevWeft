## ADDED Requirements

### Requirement: The boundary check passes on the main tree

`node scripts/check-boundaries.ts` SHALL exit 0 on every commit, test files and the CLI included. A module that needs a symbol from another module SHALL get it through that module's `index.ts`, or through `pure.ts` where the symbol must stay free of Ink and React. (ADR-029; DW-022)

#### Scenario: CLI uses the Ink-free port of the TUI

- **WHEN** `cli/tui.ts` needs `recoveryLines` or `enableMouseMode`
- **THEN** it imports them from `tui/pure.ts`, and the boundary check passes

#### Scenario: Tests do not reach into another module's private files

- **WHEN** `ideation/ideation.test.ts` needs a store and a controller
- **THEN** it builds them from `store/index.ts` and `controller/index.ts`, and the boundary check passes
