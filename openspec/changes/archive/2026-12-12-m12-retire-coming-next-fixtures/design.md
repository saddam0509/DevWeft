# Design

## Context

Wave 9 introduced `SECTION_FIXTURES` + `PlaceholderView` for sections whose backends were not ready. Waves 10–12 promoted Providers, Roles, Recipes, Vault, and Settings to live views. `LIVE_SECTION_IDS` now lists every `SectionId`. The fixtures and placeholder path remain reachable only if `isLiveSection` fails — which never happens for the current enum — so the UI copy and dead modules mislead maintainers and any future test that asserts placeholder behaviour.

## Decisions

1. **Delete section fixtures, do not empty them.** Remove `SECTION_FIXTURES` / `sectionFixture` and `PlaceholderView` (and unused `.coming-next` styles if nothing else uses them). A regression test asserts every `SectionId` is live and that rendering each section never mounts coming-next copy.
2. **Keep dashboard route fixtures.** Dashboard 404/501 → fixture banner stays; it is seam degradation, not a shell-section placeholder.
3. **Spec wording.** Replace “sections without a backend yet SHALL show coming-next” with: every current shell section SHALL be live; if a future section is added without a backend, it MUST be added to a deliberate non-live list with a fixture — until then, no placeholder path ships.
4. **Palette tip.** Replace the tip about placeholders with navigation/help text that does not claim missing backends.

## Risks / Trade-offs

- Low: accidental removal of a still-needed fixture for a section that is live but falls through `renderSection`. Mitigate with an exhaustive switch/test over `SectionId`.
- Spec change is MODIFIED only (tighten existing requirement).

## Migration

None. Pure removal of unreachable UI + copy.
