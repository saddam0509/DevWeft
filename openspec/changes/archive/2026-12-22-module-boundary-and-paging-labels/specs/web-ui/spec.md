## MODIFIED Requirements

### Requirement: Every section page carries an area eyebrow
Every section page SHALL show an "AREA / TAB" eyebrow above its content, from the section's area and tab label, rendered once by the shell. No tab SHALL repeat its area's name (Agents › Workers, Providers › Connections, Settings › General, Projects › All projects); only a single-page area named like its page reads "Workspace". Palette entries keep their section names and show "Area / Tab". Overview renders its own heading. (Brand guide §03; R-H19).

#### Scenario: Grouped section
- **WHEN** the Approvals tab is shown
- **THEN** the eyebrow reads "Tasks & reviews / Approvals" exactly once

#### Scenario: Ungrouped section
- **WHEN** the About tab is shown
- **THEN** the eyebrow reads "Settings / About"

#### Scenario: Renamed first tab
- **WHEN** the Settings section is shown
- **THEN** its tab reads "General", the eyebrow reads "Settings / General", and typing "settings" in the palette still finds it

#### Scenario: Projects first tab
- **WHEN** the Projects area is shown
- **THEN** its first tab reads "All projects", the eyebrow reads "Projects / All projects", and its section id and route are unchanged

### Requirement: Every list is server-paginated with a keyboard pager

Every list view SHALL fetch server-paginated pages via the shared `client-api` contract (default page size 25) and render a pager showing total count, current page and page size with previous/next controls operable by keyboard; when the current page holds only part of the list, the count SHALL read "N of TOTAL items" (for example "25 of 42 items"); changing page, page size or filter SHALL reset to the first page; loading, empty and error states SHALL render as specified for lists; an offset past the end SHALL render the empty page with the true total. (UF-05; DW-003, DW-024; ADR-018, ADR-019).

#### Scenario: Second page loads from the server
- **WHEN** the Tasks list holds more rows than one page and the user activates Next
- **THEN** exactly one paginated request is sent, the new rows render, and the pager reads the correct page and total

#### Scenario: Filter change resets to first page
- **WHEN** the user is on page 3 and changes the state filter
- **THEN** the first filtered page renders and the pager shows page 1 of the filtered total

#### Scenario: Pager works by keyboard alone
- **WHEN** the pager is operated with Tab, Enter and arrow keys only
- **THEN** every control is reachable, visible focus is shown, and page changes match the pointer path

#### Scenario: Partial page says so
- **WHEN** 42 tasks exist, the page size is 25 and page 1 is shown
- **THEN** the count reads "25 of 42 items"; on page 2 it reads "17 of 42 items"; when the whole list fits on one page it reads "14 items"
