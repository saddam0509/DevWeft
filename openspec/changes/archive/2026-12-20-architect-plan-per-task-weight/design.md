# Design

## Approach

1. API route validates `?weight=` against the five task weights and passes it to the seam; unknown values return 400.
2. Serve seam `view(weight?)` builds the plan for the chosen weight (default `standard`).
3. TUI palette confirm parses an optional trailing weight token from the palette text and passes it to `getArchitecture(weight)`.
4. Web panel adds a `<select>` that refetches with `?weight=`.

## Platform differences

None; the weight list is the same on all platforms.

## ADR references

ADR-017, ADR-018, ADR-019, ADR-020, ADR-028.