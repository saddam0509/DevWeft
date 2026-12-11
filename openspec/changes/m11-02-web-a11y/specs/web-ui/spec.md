## MODIFIED Requirements

### Requirement: Accessibility baseline

Every view SHALL provide labelled controls, landmark regions (header/nav/main), live regions (`aria-live`) for streamed content, visible focus, and full keyboard operation (Tab/Shift-Tab, Enter/Space, Escape, Ctrl/Cmd-K) with state never conveyed by colour alone; automated axe-core checks are part of implementation verification. (DW-021, DW-003; ADR-019, ADR-041).

Wave 9/10 premium surfaces (dashboard, setup wizard, providers hub, vault, roles, recipes, command palette) SHALL meet the same baseline; an audit evidence folder SHALL record pass/fail per surface for landmarks, labels, keyboard path, contrast tokens and reduced-motion. (DW-021; ADR-041; GitHub #99).

#### Scenario: Keyboard-only task approval path

- **WHEN** a keyboard-only user tabs to the review queue, opens an item, and activates Approve
- **THEN** every step is reachable and operable by keyboard with visible focus at each stop

#### Scenario: Stream announced without focus theft

- **WHEN** a streamed summary updates while focus is on another control
- **THEN** `aria-live` announces summaries without moving focus or interrupting the current control

#### Scenario: Landmarks and labels present

- **WHEN** an automated axe check (or equivalent landmark/label assertion) runs on a shipped view
- **THEN** landmarks, headings in order, and labels on all controls are discoverable (automated check passes)

#### Scenario: Premium shell audit evidence

- **WHEN** the M11-02 accessibility audit runs against dashboard, setup wizard, providers, vault, roles, recipes and the command palette
- **THEN** each surface has a recorded pass or fail with remediation for material AA failures before the change is archived
