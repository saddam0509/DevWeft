# Proposal

## Why

On 2026-12-14 the owner rejected the Web UI as not matching `brand-guide.html` ("It has a lot of issues. This is not acceptable. Fix this properly."). R-H16 and R-H17 rebuilt the shell and Overview to the guide; the Agents, Roles, Projects, Knowledge and Settings pages still used the old boxed-card language, tabs repeated their area ("Agents / Agents", "Workspace / Settings"), and Setup showed a wall of model ids. Task R-H19.

## What Changes

- Eyebrows follow one rule, "AREA / TAB"; first tabs are renamed so no tab repeats its area: Agents › Workers, Providers › Connections, Settings › General. Palette entries keep their old searchable names and show "Area / Tab".
- Agents › Workers: Architect, Running workers, history and incidents as guide `.label` entries separated by hairlines; running workers as a Task | Role | Model | Elapsed | Last activity table; history window buttons as quiet chips, table toggle as a text button.
- Agents › Roles: one Role | Resolution | Active model | Budget table with a quiet Edit action that expands an inline editor row holding the existing controls; same API calls.
- Projects: Active as coloured text, Selected muted, home-relative mono paths, row click selects.
- Knowledge: Skills/Plugins empty states as a muted line plus one sentence; recipe cards in guide `.panel` style; import as a form row.
- Settings › Setup: steps as quiet mono tabs; detection results as tables; model lists collapsed to "N models" with a Show models disclosure. Settings › General: `.label` sections, checks as rows with coloured status, paths mono and home-relative (`~/`). About: one-line package count.

Traceability: DW-003, DW-021; ADR-041; brand guide §03; DESIGN.md §04/§06; GitHub issue: none filed (owner rejection relayed by the lead architect).

## Capabilities

### Modified Capabilities
- `web-ui`: eyebrow rule, Agents workers table, Roles designer and preview, setup wizard detect step; adds "Agent, knowledge and settings pages use the guide's language".

## Impact

`packages/web/src` (`palette.ts`, `agents-*`, `history-view.ts`, `projects-*`, `roles-view.ts`, `recipes-view.ts`, `plugins-view.ts`, `setup-view.ts`, `settings*`, `main.tsx` skills/about blocks, `styles.css`) and tests. No SectionId, endpoint, dependency or token change.
