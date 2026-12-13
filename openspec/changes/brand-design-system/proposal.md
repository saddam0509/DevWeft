# Proposal

## Why

The owner has supplied a complete brand (`DESIGN.md` v1.0, `brand-guide.html`, `DevWeft Logo.png` — MASTER MM-12) that is currently not the design system of any surface: the marketing site ships a locked pine/ochre direction (`packages/website/docs/DESIGN.md`, "banned: violet"), the Web UI ships ADR-041 indigo-night tokens, and the TUI ships a third ad-hoc palette. Root `DESIGN.md` itself instructs: "Reconcile these standards with the existing architecture and OpenSpec; do not create an incompatible second design system." This change makes the supplied brand the single adopted design system — one shared token source consumed by website, Web UI and TUI, plus honest derivative logo assets — so the follow-on redesigns (MM-14/MM-15/MM-16) build on one authority instead of forking.

## What Changes

- **Adopt the supplied brand as the single design system** for the marketing website, Web UI and TUI: brand primitives Midnight `#0B1026`, Electric `#2563EB`, Cyan `#22D3EE`, Teal `#14B8A6`, Violet `#8B5CF6`, Frost `#F5F8FF`, plus the supplied dark/light theme-token table and semantic status mapping from root `DESIGN.md` §03 — reconciled into one source, not copied as a second competing system.
- **One shared token source**: a single canonical JSON token file is the authority; CSS custom properties (website `--p-*` successors, Web UI `--dw-*`) and the TUI tone palette are generated or mechanically checked against it. No surface keeps a private competing palette for brand/semantic colour.
- **Logo asset policy**: the original transparent PNG stays untouched (SHA-256 recorded; never recoloured, re-glowed, stretched, or reduced to a favicon). A separately designed simplified vector emblem + light wordmark for dark surfaces, app icons at 16–512px, monochrome variants, and a terminal text wordmark are planned as derivatives — honest SVG adaptation, no auto-trace of the glow artwork, and no claim that the PNG is an editable SVG.
- **Reconcile existing contracts**: `packages/website/docs/DESIGN.md` (pine/ochre, violet banned) is superseded by the shared tokens; the Web UI "indigo-night/aurora" token requirement and the TUI palette are re-pointed at the shared source while preserving their accessibility contracts (dark-first default, checked contrast, state never colour-alone, `NO_COLOR`).
- **WCAG contrast commitments**: every text pair in the shared palette must meet WCAG 2.2 AA (4.5:1 normal text, 3:1 large text/UI boundaries) in both themes, enforced by the existing automated contrast check extended to the shared source. Voltages computed during proposal drafting confirm all supplied §03 pairs pass on their intended surfaces (see design.md).

Out of scope for this change: implementing the website/Web UI/TUI visual rewrites (MM-14/15/16 own those surfaces), committing, pushing, archiving OpenSpec, editing ADRs, PROJECT-STATUS.md, SESSION-HANDOVER.md or MASTER-PROGRAMME.md, and touching OmniRoute/DSH configuration.

## Capabilities

### New Capabilities
- `brand-design-system`: the shared design-token source, its CSS/JSON/TUI projections, the logo derivative asset policy, and the WCAG contrast commitments every surface inherits.

### Modified Capabilities
- `website`: the marketing design contract is re-pointed at the shared brand tokens (superseding the pine/ochre lock and its violet ban); original-brand-assets requirement gains the PNG-untouched and honest-derivative rules.
- `web-ui`: the design-token requirement's palette authority changes from indigo-night/aurora-local tokens to the shared brand token source, preserving dark-first default, light theme, checked contrast and never-colour-alone state.
- `tui`: the theme requirement gains a shared-palette binding — the dark/light/high-contrast themes derive from the shared tokens, `NO_COLOR` behaviour unchanged.

## Impact

- Affected (at apply time, under separate tasks): `packages/web/src/tokens.css` + `tokens-contrast.ts`, `packages/website/src/styles.css` + `docs/DESIGN.md`, `packages/devweft/src/tui/app.ts` palette, new shared token asset(s) and derivative logo files. This proposal edits only `openspec/changes/brand-design-system/` (optional evidence notes under `docs/research/evidence/brand-design-system/`).
- No new npm dependency, no paid service, no telemetry, no API/contract change. Font adoption (Geist) remains a separate licence-reviewed decision — the token source names font stacks with the existing approved fallbacks and does not self-host anything.

## Traceability

- **PRD**: DW-001 (one open-source product, one brand), DW-003 (terminal-first with local web UI — one system across surfaces), DW-021 (accessibility; WCAG 2.2 AA commitments), DW-024 (observability/status legibility across surfaces).
- **ADR**: ADR-019 (React/Vite web UI — token CSS delivery), ADR-020 (Ink TUI — palette adapter), ADR-028 (no new dependency without licence review; release gates), ADR-029 (two-package workspace — shared tokens must respect package boundaries), ADR-035 (no telemetry; no font CDN), ADR-036 (OpenSpec workflow), ADR-041 (premium UX decisions 1 and 7 — amended palette authority, recorded as open question for the lead architect).
- **MASTER-PROGRAMME**: MM-12 (requirement), workstream G, task R-G01 (this change), gate D (brand).
- **EXECUTION.md**: §Minimum end-to-end acceptance scenarios — scenario 1 (architect plans → workers produce commits) and scenario 10 (real development task demonstrates useful output) are exercised later through the redesigned surfaces; no EXECUTION scenario text changes here. Branding accuracy also traces to the website spec's existing accurate-claims requirement.
- **GitHub issue**: none yet (proposal-only task R-G01; issue to be opened by the lead architect at integrate time).

## Owner approval

None required to propose or apply the token-source adoption within existing rules. Owner approval **is** required before: (a) any new dependency (e.g. self-hosting Geist font files), (b) amending ADR-041 if the lead architect judges the palette-authority change needs an ADR amendment rather than a spec delta, (c) publishing the website or replacing the expressive PNG in public launch contexts, (d) any spend, install, or protected GitHub setting (recorded in OWNER-ACTIONS; independent work continues).
