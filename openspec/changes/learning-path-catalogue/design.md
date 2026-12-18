# Design: learning-path-catalogue

- D1: Reuse `learning/career-paths.ts` (reference graphs, shared registry, goal-only
  switching); add a built-in catalogue of five paths over existing skills and pack ids.
- D2: Availability is derived only from locally installed packs, never a network lookup;
  missing packs are named, matching the install-profile missing-pack rule.
- D3: Surfaces read the same catalogue shape (API/CLI/TUI/Web) so figures agree.
- D4: Packs remain optional components; the Essential profile downloads nothing.
