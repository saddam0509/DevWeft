## ADDED Requirements

### Requirement: Screenshots match their descriptions

Every product screenshot on the site SHALL show content that its alt text and caption describe, SHALL be labelled as a seeded demo when the data is synthetic, and SHALL NOT be described as agent runs that did not happen. (DW-001, DW-024; ADR-028)

#### Scenario: Alt text does not claim absent content

- **WHEN** the site source is scanned for the retired phrases "ten agent-run tasks", "five reviewed" and "real agents ran"
- **THEN** none are found, and the Overview alt text states the seeded demo and its verified, running and awaiting-review counts

### Requirement: Guided product walkthrough

The site SHALL offer a guided walkthrough that points at regions of the real screenshots with a ring, a cursor and a short caption, using only browser-side motion with no video, no network request and no new dependency. (DW-001, DW-021, DW-024; ADR-035)

#### Scenario: Every step points inside a shipped screenshot

- **WHEN** the walkthrough data is checked
- **THEN** each step names an image that exists in `public/product`, a non-empty caption, and a rectangle inside the 1920×1080 capture

### Requirement: Walkthrough playback is safe and accessible

The walkthrough SHALL play only while on screen and while the tab is visible, SHALL stop on its last step and offer Replay, and SHALL NOT auto-play under `prefers-reduced-motion`. Its controls SHALL be keyboard-operable buttons of at least 44px, and the caption SHALL carry the same information as the motion. (DW-021, DW-024)

#### Scenario: Reduced motion does not auto-play

- **WHEN** the visitor prefers reduced motion
- **THEN** the walkthrough does not advance by itself, its transitions are disabled, and Previous and Next still change the step

#### Scenario: It does not loop

- **WHEN** the last step is reached
- **THEN** playback stops and the primary control reads Replay

#### Scenario: Controls are operable without a pointer

- **WHEN** the player markup is inspected
- **THEN** Previous, Play or Pause, Next and each step are buttons with accessible names, and the ring and cursor are hidden from assistive technology
