## Decisions

- Eyebrow rendered by `AppShell` from `sectionEyebrow(section)` (palette.ts, using SECTION_GROUPS); Overview keeps its own richer eyebrow. Ungrouped About maps to Settings.
- The palette model never capped sections; the cut-off was the scrollable list, so the highlighted row is scrolled into view.
- Timeline details equal to the label or task id are emitted as empty and not rendered.
