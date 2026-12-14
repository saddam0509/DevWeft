## MODIFIED Requirements

### Requirement: Mermaid diagrams sandboxed

Diagram source — however malicious — SHALL never run script, access the DOM, or navigate the page: fenced diagram blocks SHALL render as SVG on demand only, under the strict security level with HTML labels disabled, the SVG sanitised before insertion, and the unchanged strict CSP; the diagram source stays available as text and on parse or render error the inert source view with the error message SHALL show. (DW-003, DW-021, DW-025; ADR-019, ADR-028).

#### Scenario: Malicious diagram cannot run script
- **WHEN** a diagram source contains click handlers, `javascript:` URLs, or script-bearing labels
- **THEN** the diagram renders or fails inertly, no script runs in the UI origin, and the page is not navigated

#### Scenario: Diagram loads only when viewed
- **WHEN** a user opens evidence containing a diagram
- **THEN** the Mermaid library loads on demand for that view only, not in the initial bundle path

#### Scenario: Diagram renders to sanitised SVG
- **WHEN** a valid diagram block is viewed
- **THEN** only the sanitised SVG the renderer returns is inserted, following the dark or light theme

#### Scenario: Source stays reachable and editable
- **WHEN** the user toggles View source on a rendered diagram, or a parse or render error occurs
- **THEN** the editable source text shows, with the error message on failure, and no markup from the source reaches the DOM

## ADDED Requirements

### Requirement: Diagram source never reaches the DOM as markup

A `<script>` or `onerror` payload in diagram source SHALL never reach the DOM: rendered output is sanitised SVG only, and source is carried as text data. (DW-003, DW-021; ADR-019).

#### Scenario: Script payload stays out of the DOM
- **WHEN** diagram source contains `<script>` or an `onerror` handler
- **THEN** no script element or handler attribute derived from the source appears in the DOM
