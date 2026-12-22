## ADDED Requirements

### Requirement: Viewing never writes

Opening or switching web views SHALL NOT record events or change stored state; a knowledge sync SHALL run only on the person's explicit action.

#### Scenario: Visiting Knowledge

- **WHEN** the person opens each Knowledge tab
- **THEN** no `knowledge.synced` event is recorded

### Requirement: Phone layouts keep content reachable

At 390 px width, wide tables SHALL scroll horizontally inside their card with a visible cue or stack as cards, live log lines SHALL wrap, and tab rows SHALL scroll so every tab is reachable.

#### Scenario: Providers on a phone

- **WHEN** the Providers table is wider than the screen
- **THEN** it scrolls inside its card and an edge cue shows more columns exist

### Requirement: Learning paths stay compact

Learning path cards SHALL list packs shared by several paths once, SHALL show availability with a quiet badge, and SHALL NOT log a console error before the person enrols in a mission.

#### Scenario: Not enrolled

- **WHEN** the person opens Learn without an enrolment
- **THEN** no request error appears in the console and shared packs are not repeated in every card

### Requirement: Badges are readable in both themes

Status badges SHALL meet a 4.5:1 text contrast ratio in the light and dark themes.

#### Scenario: Light theme warning badge

- **WHEN** a MISSING LOCALLY badge renders in the light theme
- **THEN** its text-to-background contrast is at least 4.5:1
