# Proposal

## Why

On 2026-12-14 the owner rejected the Web UI: "the webUI is not same as the html I shared with you … Fix this properly." The shell (top bar, sidebar, page frame, density) drifted from the brand guide's §03 Web UI mock (`brand-guide.html` `#webui`) and from DESIGN.md §04 (type scale, 56 px top bar, 224–256 px nav, 24 px workspace) and §06 (eight navigation areas). The sidebar listed fifteen sections under five group headings with icons and a bordered button row in the top bar; the guide shows eight text areas under a "WORKSPACE" label and a quiet mockbar. Task R-H16.

## What Changes

- Sidebar lists exactly the eight DESIGN §06 areas (Overview, Projects, Tasks & reviews, Agents, Providers, Knowledge, Activity, Settings) in the guide's `.nav` style, text only, under a mono "WORKSPACE" label; the icon rail / collapse control is removed.
- The fifteen sections fold into the areas; areas with several sections show quiet text tabs (2 px link underline). Every `SectionId` stays reachable (sidebar → area → tab, palette, phone bar/More).
- Top bar follows the guide mockbar: 56 px, "DevWeft / <project>" breadcrumb (project = switcher), connection state as coloured text, quiet "Search / commands ⌘K" and theme buttons.
- Page frame: 24 px workspace, cyan mono "AREA / PAGE" eyebrow, 28/36 titles; global density: body 14/22, 10 px flat panels, 13 px tables with muted 500-weight heads and hairline rows, statuses as guide `.status`.
- Phone bottom bar: four areas + More (remaining four areas).

Traceability: DW-003, DW-021; ADR-019, ADR-041; brand guide §03; DESIGN.md §04/§06; GitHub issue: none filed (owner rejection relayed by the lead architect).

## Capabilities

### Modified Capabilities
- `web-ui`: responsive shell, grouped navigation and the area eyebrow requirements now describe the eight-area, tabbed, guide-matching shell; adds "Shell matches the brand-guide Web UI mock".

## Impact

`packages/web/src` shell modules (`sections.ts`, `palette.ts`, `shell.tsx`, new `nav.ts`, `bottom-bar.ts`, `section-icons.ts`, `project-switcher.ts`, `styles.css`) and their tests. No SectionId, endpoint, dependency or token value changes. The Overview page content is out of scope (separate task).
