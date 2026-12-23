# Learn: choose any installed mission in the TUI, remember it on the web, ship packs in the single binary

## Why
After learning-path-packs, six more missions install locally, but the TUI Learn frame is fixed to the flagship mission, the web forgets the open mission on reload, and the single-binary (SEA) build does not embed the bundled packs so install is refused there.

## What Changes
- TUI Learn: a mission picker listing every installed mission (and bundled, not-installed ones with an install key); enrol, read, verify on the chosen mission.
- Web Learn: the open mission is kept in the URL (e.g. #/learn/<missionId>) so reload and back/forward keep it.
- SEA: bundled packs are embedded and installable from the single binary.

## Impact
- Specs: learning-support (ADDED). Code: tui/model.ts Learn frame, tui/app.ts, cli/tui.ts; web router/main.tsx/learn views; scripts/sea.ts and the pack source resolution.
