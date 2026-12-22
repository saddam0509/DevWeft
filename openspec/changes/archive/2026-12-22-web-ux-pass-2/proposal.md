## Why
Pass 2 of the owner-requested web UI/UX work (2026-12-22). The audit was extended to phone width and the light theme and found clipped tables and logs on phones, a log flood caused by merely viewing Knowledge, an overlong Learn page, raw detection text and a low-contrast badge (findings V01–V06 in `docs/research/evidence/web-ux-audit-2026-12-22/FINDINGS.md`). (DW-021, DW-026; ADR-041.)

## What Changes
- Learn: compact path cards (shared packs listed once, quieter availability badge, details collapsed); no console error before enrolment.
- Viewing Knowledge never records a sync event.
- Setup glossary collapsed; detection detail summarised with `~` paths and full text on demand.
- Workers state-history labels never overlap.
- Phone: tables scroll horizontally with a visible cue or stack as cards; log lines wrap; the tab row scrolls.
- Light-theme warning badge meets 4.5:1 contrast.

## Impact
`packages/web/src/*` and `styles.css`; whichever web call or route records the sync (V02); tests. No new dependency, no brand token change beyond the badge's light-theme contrast.
