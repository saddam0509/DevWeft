## Why

The owner (2026-12-14) wants design tools next to OpenCode, OmniRoute and the free LLM routes, so that newcomers can design an app before building it and professionals can bring the tools they already use. The technology register lists OpenDesign as an optional design tool whose canonical repository was unconfirmed; it is now confirmed as `nexu-io/open-design` (Apache-2.0). The owner chose five companions for the first release: OpenDesign, Excalidraw, Penpot, Open CoDesign and Pencil.dev (now pen.dev). The owner's product brief ([LEARNING-DESIGN-PRODUCT-EXPERIENCE](../../../docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md) §6, DX-01..DX-07) adds Mermaid (already rendered by the Web UI) and three evaluation candidates: OpenPencil, Pencil Project and Doop.

## What Changes

- A **design companion catalogue** inside the existing specialist-integration framework (DW-025). Each entry states its licence, cost class, how DevWeft detects it, how it is launched and what it produces.
- **Free and open first.** OpenDesign is the default. Excalidraw is the beginner sketch tool. Penpot is the professional design-system tool. Open CoDesign is the alternative desktop generator. Pencil.dev is listed last, labelled proprietary with possible paid tiers, and is never the default.
- **Detect, explain, launch; never bundle or install.** DevWeft finds an installed or running companion, explains what it is for in plain words, and opens it on request. Installing one is shown as owner-run instructions only.
- **Each companion's own AI path is checked.** A companion that calls a model must use an eligible route under the spend policy, or DevWeft refuses to dispatch to it (fail closed).
- **A manual route always works.** If no companion is installed, the user can import exported files or sketch by hand, and Mermaid remains available.
- **Design outputs become task evidence.** Screens, mockups or design files a companion produces are linked to the task, like other specialist outputs.
- **MCP connections stay gated.** Penpot and Pencil.dev expose MCP servers; connecting them uses the existing approval and digest gate, off by default.
- Web UI: a Design companions panel under Knowledge. TUI: the same list in the palette.

## Capabilities

### Modified Capabilities

- `specialist-integrations`: ADDED requirements for the design companion catalogue, detection, launch, evidence and labels.

## Impact

- **Code:** packages/devweft (catalogue data, detection probes, launch commands behind the existing specialist port) and packages/web (the panel). No new npm dependency.
- **Register:** docs/technology-register entries for the five companions and the three candidates, each with licence, source version and terms checked at implementation time (ADR-028).
- **Platforms:** detection and launch commands differ on Linux, macOS and Windows (design.md).

## Traceability

- **PRD:** DW-025, DW-023, DW-026.
- **ADRs:** ADR-021 (unknown price is paid), ADR-028 (licence review, no auto-install), ADR-035 (no telemetry), ADR-041.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** specialist activation checks.

## Owner approval

- Recorded 2026-12-14: the owner selected all five companions. Each still needs its register entry (licence and terms verified) before it ships. Pencil.dev ships only as a labelled, user-supplied option.

## Out of scope

- Bundling, auto-installing or auto-updating any companion.
- Paying for, or signing the user in to, any companion service.
- Building DevWeft's own design editor.
- Running a companion's installer that edits global agent configuration (OpenDesign's installer can). Project-scoped invocation or export/import only.
- Embedding or forking a companion's UI.
