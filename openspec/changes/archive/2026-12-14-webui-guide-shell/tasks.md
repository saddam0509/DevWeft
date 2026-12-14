# Tasks

## 1. Navigation model
- [x] 1.1 Add `AREAS`, `areaOf`, area-based `BOTTOM_BAR_PRIMARY/REST` in `sections.ts`; drop `SECTION_GROUPS`/pinned lists
- [x] 1.2 `tabLabel` and area-based `sectionEyebrow`; palette detail shows area / tab

## 2. Shell
- [x] 2.1 `nav.ts` Sidebar (WORKSPACE + 8 text areas) and AreaTabs
- [x] 2.2 Guide mockbar top bar (crumb + switcher, text status, quiet search/theme)
- [x] 2.3 Bottom bar and More sheet on areas
- [x] 2.4 R-H16 CSS block: 56 px bar, 224 px nav, 24 px workspace, eyebrow, tabs, panels, tables, statuses; delete superseded rules

## 3. Verification
- [x] 3.1 Tests: area mapping, legacy id → (area, tab), palette, sidebar render, tab strip; update R-H01/R-H06/R-H12 tests
- [x] 3.2 Screenshots 1440 (Tasks, Approvals, About, Agents) and 390, side-by-side with the guide
- [x] 3.3 `npm run typecheck`, web tests, `npm run check`
