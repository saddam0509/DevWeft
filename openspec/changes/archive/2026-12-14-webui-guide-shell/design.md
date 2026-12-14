# Design

## Area / tab mapping

| Area (sidebar) | Tabs (SectionId → tab label) | Landing |
|---|---|---|
| Overview | dashboard (no tabs) | dashboard |
| Projects | projects (no tabs) | projects |
| Tasks & reviews | tasks → Tasks, approvals → Approvals | tasks |
| Agents | agents → Agents, roles → Roles | agents |
| Providers | providers → Providers, vault → Keys | providers |
| Knowledge | skills, plugins, recipes | skills |
| Activity | logs (no tabs) | logs |
| Settings | setup → Setup, settings → Settings, about → About | setup |

`AREAS` in `sections.ts` is the single table; `areaOf(id)` derives the area, `tabLabel(id)` the tab text (Vault reads "Keys"; the palette keeps "Vault" and shows "Providers / Keys" as its detail, so either word finds it).

## Route compatibility

The app's routing state stays a `SectionId` (no hash routes exist). Sidebar and bottom bar send the area's first section; tabs, the command palette (`goToSection(id)`), the Overview drill-downs and in-page links (`setSection('vault')`, `'setup'`, `'tasks'`) keep sending SectionIds, and the shell derives the selected area and tab from them. No id, endpoint or stored key is renamed. The collapsed-rail preference key (`devweft-sidebar-collapsed`) is simply no longer read.

## Shell

- `nav.ts` (JSX-free, server-renderable in tests): `Sidebar`, `AreaTabs` (a labelled `nav` with `aria-current`, not a partial ARIA tabs pattern).
- Eyebrow: `<area> / <tab>`; when they are equal ("Agents / Agents") the area reads "Workspace". Overview renders its own heading.
- A page's outer `.panel` becomes the workspace (frameless) so title and content sit on the canvas as in the guide; nested panels keep the 10 px frame.
- CSS lives in the `/* R-H16 guide shell */` block at the end of `styles.css`; superseded shell, panel and table rules were deleted, not overridden.
- Phone breakpoint stays at 720 px (existing clearance contract); the bar holds four areas + More.
