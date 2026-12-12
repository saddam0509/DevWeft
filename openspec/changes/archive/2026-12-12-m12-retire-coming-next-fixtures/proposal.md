# Proposal

## Why

After #103 every shell section is in `LIVE_SECTION_IDS`, but `packages/web` still ships `SECTION_FIXTURES` for providers/roles/recipes, a `PlaceholderView` / `.coming-next` path, and palette copy that claims some sections lack a backend. Living `web-ui` still describes coming-next placeholders for sections without backends; with no remaining non-live sections that path is dead product surface and confusing operator copy.

## What Changes

- Remove obsolete section contract fixtures and the coming-next placeholder view path (or make PlaceholderView unreachable with tests that prove every `SectionId` is live).
- Update palette tip / shell comments so they no longer claim wave-9 placeholders.
- Delta `web-ui` so coming-next is only for a future unknown section id (or remove the placeholder requirement if the shell can no longer navigate to a non-live section).
- Keep dashboard fixture-banner behaviour for absent `/v1/dashboard` unchanged (that is route degradation, not a section placeholder).

## Capabilities

### New Capabilities

- (none)

### Modified Capabilities

- `web-ui`: retire coming-next section placeholders now that Settings/Providers/Roles/Recipes/Vault are live

## Impact

- `packages/web/src/fixtures.ts`, `main.tsx`, `palette-view.tsx`, related tests and CSS
- Living `openspec/specs/web-ui/spec.md` delta
- No new dependencies, spend, ADR amendments, installs, or GitHub settings

## Out of scope

- OA-20 / M10-06 claim release
- Grok roster cutover (`ops-am-grok-status-delivery` 1.2–1.4)
- Dashboard 404 fixture banner
- New product sections

## Owner approval required

None (routine polish under continuous mandate).

## Traceability

- PRD: DW-003, DW-021, DW-024
- ADRs: ADR-019, ADR-041
- Follows: #103 Settings/doctor, M10-03…05 live sections
- EXECUTION.md: local web control surfaces without false “coming next” states
