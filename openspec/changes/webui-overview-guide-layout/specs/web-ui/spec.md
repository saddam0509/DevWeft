## ADDED Requirements

### Requirement: Overview follows the brand guide layout

The Web UI SHALL open in the dark theme when no theme choice is stored, whatever the OS
preference. The Overview SHALL show the real-count metrics and an orchestration flow
(Plan, Implement, Review, Verified) counted from real task states, with unknown counts shown
as unknown. It SHALL also show a right inspector holding Needs attention and provider health,
which comes first on narrow screens.

#### Scenario: Dark by default

- **WHEN** no theme is stored and the OS prefers light
- **THEN** the Web UI opens dark, and the toggle can still select light

#### Scenario: Flow counts are real

- **WHEN** the dashboard reports task counts
- **THEN** each flow stage shows the sum of its states, or unknown when none is reported
