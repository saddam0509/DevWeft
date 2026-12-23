# Design: free-recipe-runner

- Relies on ADR-041 (recipes, reviewed overlay, confirmation-gated apply), ADR-021 (unknown price = paid), ADR-017 (validated config setter). No ADR conflict.
- `runnerCandidates` reuses the `RecipeOverlayEntry` shape and `validateOverlayEntry`; schema validation rejects unknown keys as today.
- Discovery source: `DiscoveryReport.agents[].models` (already populated, e.g. OpenCode's `opencode models` listing). Match is exact on `provider/model`. Only agents listed in the recipe's `requires` are consulted.
- The chosen candidate is planned as an `overlay` change marked `runner`; apply (`handleRecipeApply`) writes the recipe's fixed entries plus only the marked candidate, through the same attestation stamp and allowedRunners merge. Planning stays pure and deterministic for unchanged discovery.
- Platform: identical on Linux, macOS, Windows (discovery already handles PATH and install-folder differences).
- Evidence: OpenCode Zen free model ids and the docs URL are verified at implementation time and recorded with the recipe evidence date; ids that cannot be verified are left out.
