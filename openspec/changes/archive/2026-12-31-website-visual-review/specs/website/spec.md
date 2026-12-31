## ADDED Requirements

### Requirement: One typeface across the site

The site SHALL draw all text in the self-hosted Geist family and all code in Geist Mono, including buttons, inputs, `code`, `kbd`, `samp` and `pre`. It SHALL NOT load fonts from another origin.

#### Scenario: Controls and code inherit the site fonts

- **WHEN** the stylesheet is checked
- **THEN** `@font-face` rules point at files under `public/fonts`, `button, input, select, textarea` use `font-family: inherit`, and `code, kbd, samp, pre` use the mono token

### Requirement: Charts show their data

Each chart SHALL draw the values in its data. The page-wide motion gate SHALL leave the "paused" state when any part of the page is visible.

#### Scenario: The motion gate fires on a long page

- **WHEN** `useMotionGate` creates its observer
- **THEN** the threshold is 0

#### Scenario: Quota relay checkpoint matches its lane

- **WHEN** the quota relay data is checked
- **THEN** each beat's checkpoint x equals the right end of the fill of the lane that holds it, and a lane in standby has an empty bar

#### Scenario: Orchestration graph is even

- **WHEN** the graph geometry is checked
- **THEN** all five nodes share one y and one width, gaps are equal, and the worker chips share one x centred under Workers

### Requirement: Screenshots are legible

The screenshot gallery SHALL show each capture wide enough to read its text, and SHALL link each image to its full-size file.

#### Scenario: Gallery columns and links

- **WHEN** the gallery source is checked
- **THEN** the grid minimum column is 30 rem and each image sits inside a link to its full-size file
