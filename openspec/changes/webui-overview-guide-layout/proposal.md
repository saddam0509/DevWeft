# Proposal

## Why

Owner review on 2026-12-13: the installed Web UI did not look like the supplied brand guide
(`brand-guide.html` §03 Web UI, `DESIGN.md` §06). Two causes. First, the theme followed the OS
light preference, so the owner saw the light palette while the guide is dark-first. Second,
the Overview was a single column of panels. The guide shows a main column with an
orchestration flow and a right inspector for "Needs attention". MASTER-PROGRAMME MM-14 (R-H03),
issue #29.

## What Changes

- With no stored choice, the Web UI opens dark. The OS preference no longer picks light. The
  toggle still switches and remembers.
- The Overview gets the guide's layout:
  - an eyebrow and a "Development overview" title;
  - the four real-count metric tiles;
  - an "Orchestration flow" panel showing Plan → Implement → Review → Verified, counted from
    real task states (unknown stays "—"); each stage drills into Tasks;
  - a right inspector holding Needs attention and Provider health, which moves to the top on
    narrow screens.
- No API change and no fabricated values. The current architect and lease are not shown,
  because the dashboard API does not expose them yet.

## Impact

`packages/web/src/theme.ts`, `dashboard.ts`, `dashboard-view.tsx` and `styles.css`, with their
tests.
