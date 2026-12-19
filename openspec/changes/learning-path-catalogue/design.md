# Design: learning-path-catalogue

- D1: Reuse `learning/career-paths.ts` (reference graphs, shared registry, goal-only
  switching); add a built-in catalogue of five paths over existing skills and pack ids.
- D2: Availability is derived only from locally installed packs, never a network lookup;
  missing packs are named, matching the install-profile missing-pack rule.
- D3: Surfaces read the same catalogue shape (API/CLI/TUI/Web) so figures agree.
- D4: Packs remain optional components; the Essential profile downloads nothing.
- D5: Goal selection uses the career-paths goal-only record over a durable single-row
  store table (migration 29). `GET/POST /v1/learning/goal` reads and writes only that
  record; Web and TUI selection both call it and a test proves mission progress and
  evidence survive a switch.
- D6: The interactive TUI Learn overlay loads the catalogue and goal, toggles focus with
  Tab, and sets the goal with Enter on a path; the non-TTY `tui --mission` one-shot
  prints the same catalogue lines with the saved goal marked.
