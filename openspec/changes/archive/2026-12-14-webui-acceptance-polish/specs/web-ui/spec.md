## ADDED Requirements

### Requirement: Every section page carries an area eyebrow

Every section page SHALL show an "AREA / PAGE" eyebrow above its title, derived from the section's sidebar group and label, rendered once by the shell. Overview keeps its control-center eyebrow. (Brand guide section 02).

#### Scenario: Grouped section
- **WHEN** the Tasks page is shown
- **THEN** the eyebrow reads "Work / Tasks" exactly once

#### Scenario: Ungrouped section
- **WHEN** the About page is shown
- **THEN** the eyebrow reads "Settings / About"

### Requirement: Command palette reaches every section

The command palette SHALL list every section regardless of the task-result cap and SHALL keep the keyboard-highlighted row in view, so Plugins, Settings and About are reachable.

#### Scenario: Many tasks loaded
- **WHEN** more tasks are loaded than the task cap
- **THEN** all fifteen sections are still listed and only task results are capped

#### Scenario: Arrow-key navigation
- **WHEN** the highlight moves below the visible list area
- **THEN** the highlighted row scrolls into view
