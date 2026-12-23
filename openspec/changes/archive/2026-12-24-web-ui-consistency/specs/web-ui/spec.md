## ADDED Requirements

### Requirement: Every page uses one page-title style
The web UI SHALL render the top-level title of every page (Overview, Tasks, Reviews, Activity, Agents, Connections, Knowledge, Learn, Projects, Settings, Setup, a task page and a project page) with one shared style: the same font size, weight and line height and the brand gradient used by the Settings title, with a plain system colour under forced colours. A page inside a tabbed area SHALL show its own heading in one shared subtitle style below the area title. (DW-003, DW-024; ADR-019, ADR-041)

#### Scenario: Tasks and Reviews titles match
- **WHEN** a person opens the Tasks page and then the Reviews page
- **THEN** both titles render with the same size, weight and brand gradient

#### Scenario: Forced colours keep the title readable
- **WHEN** the browser runs in forced-colours mode
- **THEN** page titles render in the system text colour without the gradient

### Requirement: Page headers follow one structure
Each page header SHALL follow the order breadcrumb, title, lede, then tabs or actions, with the same spacing on every page, and a page SHALL NOT show two top-level titles. (DW-003, DW-024; ADR-019)

#### Scenario: Setup shows one title
- **WHEN** a person opens Setup
- **THEN** the page shows the single title "Get DevWeft ready" with one breadcrumb, and the wizard heading is available to screen readers only

### Requirement: Sections share the Settings card language
Section blocks across areas SHALL use the Settings card treatment (surface card, coloured uppercase heading) and list tables SHALL sit in a framed card with uppercase column headers, using design tokens only. (DW-003, DW-024; ADR-019)

#### Scenario: Agents sections are cards
- **WHEN** a person opens Agents → Workers
- **THEN** each section renders as a card with a coloured uppercase heading like Settings → General

### Requirement: Buttons use one button family
Every action button SHALL use the shared button family (base class plus a primary, secondary, ghost or destructive variant, small size in table rows), and a primary button in a form SHALL keep its natural width. (DW-003, DW-024; ADR-019)

#### Scenario: Save key is a normal primary button
- **WHEN** a person reaches the Setup "Add a key" step with local scope
- **THEN** "Save key for <provider>" renders as a normal-width primary button

### Requirement: Task conversation has room to read
The task Activity tab SHALL show the Conversation as a card whose message log scrolls within a height of up to the smaller of 60% of the viewport and 560 pixels, with Send as the primary action. (DW-003, DW-024; ADR-019)

#### Scenario: A long conversation scrolls inside its card
- **WHEN** a task has more conversation entries than fit in the card
- **THEN** the log scrolls inside the card and the composer stays below it
