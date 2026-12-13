# Design

## Context

See `proposal.md` — Why. Three incompatible palettes are live today, all verified in source:

- **Website (pine/ochre, locked M14)**: `packages/website/docs/DESIGN.md` + `src/styles.css` — `--p-bg #0c1210`, accent `#d9a441`, sharp 4/6px radius, IBM Plex stacks, and an explicit ban on violet accents. Its `Design system contract` spec requirement locks this.
- **Web UI (indigo-night, ADR-041)**: `packages/web/src/tokens.css` + `tokens-contrast.ts` — dark-first `#0b0d1a` base, aurora violet→cyan→teal thread, glass surfaces, amber focus ring; `test/tokens-contrast.test.ts` asserts WCAG 2.2 AA over `TOKEN_PAIRS`. Its `Design-token system with checked contrast` spec requirement locks this shape.
- **TUI (ad-hoc Ink palette)**: `packages/devweft/src/tui/app.ts` `PALETTE` maps the `TuiSeg` tones (accent/key/done/running/failed/review/idle/label/name/dim/warn/plain) to ANSI colour names per theme; `themeProps` paints dark `blue` background, light black-on-white, high-contrast white-on-black. `NO_COLOR` and glyph+word status are already correct and are preserved.

The supplied brand (`DESIGN.md` §02–03, `brand-guide.html` `:root`/`[data-theme="light"]`) defines brand primitives, a dark/light semantic theme table, an 8-status semantic mapping, spacing/radius/motion tokens, and a logo policy. Constraints: ADR-019/020 stacks unchanged, ADR-028 (no dependency without licence review), ADR-029 (package boundaries — `packages/web`, `packages/website`, `packages/devweft` must not import across packages), ADR-035 (no telemetry, no font CDN), ADR-041 decisions 1/7 (dark-first, premium shells, TUI themes), WCAG 2.2 AA.

## Goals / Non-Goals

**Goals:**

- One canonical token source (JSON) holding brand primitives, dark/light semantic roles, status colours, spacing/radius/motion and font-stack names.
- Mechanical projections: generated CSS custom properties for website and Web UI, a TUI tone→colour adapter table, and a contrast table — all checked by deterministic tests, no hand-copied hex drift.
- Logo derivatives that are honestly derived from the untouched PNG (simplified vector emblem, light wordmark, app-icon sizes, monochrome), with the PNG's integrity recorded.
- Reconciliation, not forking: existing spec requirements keep their accessibility behaviour; only the palette authority and the website's violet ban change.

**Non-Goals:**

- Rewriting website/Web UI/TUI surfaces (MM-14/15/16).
- Adopting Geist or any font package (separate licence-reviewed decision; stacks fall back to already-approved Inter/system-ui and ui-monospace today).
- Editing ADRs, status/handover files, or MASTER-PROGRAMME (lead-architect-owned).
- Publishing anything or committing/pushing from this change.

## Decisions

### D1. Canonical token source is one JSON file; CSS and TUI tables are projections

**Decision:** A single `brand.tokens.json` (primitive → semantic → status groups, dark + light) is the authority. Web UI `tokens.css` and website `styles.css` expose CSS custom properties whose values are generated from it (build-time generation in each package, or a checked-in generated file plus a drift test — implementer picks per package ADR-029 allows). The TUI `PALETTE` in `app.ts` maps each `TuiSeg` tone to the matching semantic/status token, with truecolor hex where the terminal supports it and the existing ANSI names as the 16-colour floor.

**Alternatives considered:** (a) CSS-first with JSON mirrored by hand — rejected: hand-mirroring is exactly how the current three palettes drifted. (b) A new shared npm package — rejected for this change: ADR-029 keeps two product packages + private website; a tokens-only package adds workspace/packaging churn disproportionate to a JSON file copied/checked across boundaries. The JSON lives at repo level (e.g. `packages/website` owns brand assets today; the design records the file as repo-owned, consumed by copy-or-generate per package with a parity test in CI).

### D2. Token values are the supplied §03 tables, verbatim

**Decision:** Brand primitives and both theme columns are adopted exactly as supplied: Midnight `#0B1026`, Electric `#2563EB`, Cyan `#22D3EE`, Teal `#14B8A6`, Violet `#8B5CF6`, Frost `#F5F8FF`; dark canvas `#090E1C` … light canvas `#F5F7FC` …; status foregrounds per §03 (running `#60A5FA`/`#1D4ED8`, ready `#67E8F9`/`#0E7490`, verified `#34D399`/`#047857`, review `#C4B5FD`/`#6D28D9`, waiting `#FBBF24`/`#92400E`, failed `#FDA4AF`/`#BE123C`, idle/unknown `#A9B7D0`/`#586A83`). Spacing follows the supplied 4px-base scale; radius 6/10/16px; motion tokens `instant 0ms … hero 650ms` with the supplied easing.

Proposal-stage contrast computation (WCAG relative luminance, same formula as `tokens-contrast.ts`) over the intended surfaces: every supplied text pair passes AA — dark text-primary 17.64:1 on canvas, secondary 8.59:1, muted 5.87:1, link 8.05:1, focus 11.99:1, white-on-Electric 5.17:1, all dark status foregrounds ≥6.84:1 on surface; light text-primary 16.04:1, secondary 7.44:1, muted 5.52:1, link 6.25:1, white-on-action 6.28:1, all light status foregrounds ≥5.36:1 on white. Tints (status backgrounds lightly mixed with surface) must be re-checked after mixing at apply time — stated as a spec requirement, not assumed.

**Alternatives considered:** (a) Adjusting values to hit ratios — unnecessary; the supplied pairs already pass, so verbatim adoption is the honest reconciliation. (b) Keeping web-ui indigo values and only renaming — rejected: that preserves ADR-041's palette, not the supplied brand MM-12 mandates.

### D3. Status semantics: one mapping, three distinct state axes

**Decision:** The §03 status table is normative: running / ready / verified-done / review-required / waiting-blocked-quota / failed / idle-archived / unknown-stale, always glyph+word+colour, never colour alone (already the Web UI and TUI rule). A session's process state, a task's lifecycle state and a provider's quota state remain distinct axes; no surface infers readiness/completion from colour or process existence alone, and unknown telemetry renders as unknown/stale, never optimistic "Healthy".

**Alternatives considered:** Collapsing to the Web UI's current four `--state-*` tokens — rejected: it loses ready vs running and unknown vs idle, which the supplied mapping deliberately separates for the control-center surfaces.

### D4. Logo: PNG untouched; derivatives are new simplified artwork, honestly labelled

**Decision:** `DevWeft Logo.png` (1254×1254 RGBA) is preserved byte-for-byte; its SHA-256 is recorded in the apply evidence. Derivatives are **new** simplified vector artwork inspired by the woven-D concept (the existing `packages/website/public/brand/devweft-mark.svg` line-art is precedent that hand-drawn simplification, not tracing, is the house approach): (1) simplified emblem SVG, (2) light/white wordmark SVG for dark surfaces, (3) horizontal lockup 128–180px, (4) app-icon exports 16/24/32/48/64/128/256/512, (5) one-colour dark/light monochrome legible at 16px, (6) terminal text wordmark `DevWeft` (optional compact ASCII emblem; no image, no icon font). The expressive PNG is used only on light neutral surfaces at ≥200px (hero/about/splash); on dark surfaces until the light wordmark lands, the text wordmark or a light inset is used. No derivative claims to be, or be traced from, an editable SVG of the PNG; the supplied asset's tapered glow strokes are not reproduced by auto-trace.

**Alternatives considered:** (a) Auto-tracing the PNG to SVG — rejected by supplied §02 itself ("do not merely trace the complex glow automatically") and produces illegible small-size art. (b) Replacing the PNG everywhere with current pine/ochre SVGs — rejected: those SVGs encode the superseded website palette. (c) Editing/recolouring the PNG — forbidden by §02.

### D5. Existing contracts reconciled by delta, behaviour preserved

**Decision:** Website `Design system contract` requirement is MODIFIED: tokens now come from the shared source, the violet ban is removed (Violet `#8B5CF6` is a brand primitive reserved for AI/architecture accents per §03's 80/15/5 rule), pine/ochre values are retired. Web UI `Design-token system with checked contrast` is MODIFIED: palette authority becomes the shared source; dark-first default, light theme, AA-checked pairs, icon+label state all retained. TUI `Themes and no-colour rendering` is MODIFIED: themes derive from shared tokens; `t` cycle, `NO_COLOR`, high-contrast and glyph+word status retained. ADR-041 is **not** edited in this change; whether it needs an amendment note is an open question for the lead architect (below).

**Alternatives considered:** Leaving ADR-041 text and silently diverging — rejected by `openspec/config.yaml` ("A change that contradicts one must propose a new or amended ADR, not silently diverge"); hence the open question plus spec deltas that name ADR-041 as amended-in-application.

### D6. Platform behaviour (ADR-023)

**Decision:** Token values are platform-neutral. Differences are only in projection: browsers get hex CSS variables + `prefers-reduced-motion`/`prefers-color-scheme` handling; terminals get Ink colour props with truecolor→256→16 degradation, `NO_COLOR`, and light/dark/high-contrast themes independent of the host terminal background (no assumption of a dark terminal). Windows Terminal/macOS Terminal/Linux terminals may quantise hex differently — status must survive quantisation because glyph+word carries meaning. No OS-specific brand asset variants.

### D7. Fonts: stacks named in tokens, no font adoption here

**Decision:** Tokens name Geist Sans/Mono with the supplied fallbacks (Inter if already approved → system-ui; JetBrains Mono → ui-monospace). Today Inter/system-ui and ui-monospace are the effective stacks in both CSS packages. Self-hosting Geist (OFL) requires separate licence/provenance review under ADR-028 — explicitly a follow-on decision, not smuggled into token adoption. No `fonts.googleapis.com`/`fonts.gstatic.com` reference is permitted (ADR-035).

## Risks / Trade-offs

- [Supplied brand conflicts with locked M14 website design and its tests] → Delta modifies that requirement deliberately; apply tasks update `packages/website/docs/DESIGN.md`, `styles.css` and landing tests in the same change so no stale lock remains.
- [Hand-copied hex drifts again across three packages] → Canonical JSON + parity/contrast tests per package (D1); CI gate (`ci-gates` spec) already runs per-package tests.
- [Auto-traced or recoloured logo misrepresents the artwork] → D4 policy as spec requirements with acceptance checks (16px legibility, light/dark, grayscale, high-contrast).
- [Status tints mixed with surface quietly fail AA] → Spec requires post-mix contrast checks; decorative tints never carry text alone.
- [Light-theme redesign regresses the dark-first Web UI expectation] → Dark remains the default theme; light values are tabled and checked, toggle behaviour unchanged.
- [Token file at repo level blurs ADR-029 package boundaries] → No cross-package imports; each package generates/copies with a drift test instead (D1).

## Migration Plan

1. Land `brand.tokens.json` + per-package projections and parity tests (this change's apply tasks, separate worker tasks).
2. Re-point website contract doc + CSS; retire pine/ochre tokens and the violet ban in the same commit group.
3. Re-point Web UI `tokens.css` values; extend `tokens-contrast.ts` pairs to the shared table; keep glass/aurora treatment only where it composites over the new surfaces without breaking AA (re-measure after blending).
4. Re-point TUI `PALETTE` tones to shared semantic/status tokens; verify truecolor and `NO_COLOR` PTY output.
5. Add derivative logo assets; record PNG SHA-256 before/after (must be identical).
6. Rollback: tokens are data — reverting the token/projection commits restores prior palettes; no state or API migration exists.

## Open Questions

- Does the lead architect want an ADR-041 amendment (palette authority) filed alongside apply, or is the spec-delta record sufficient? (Does not block proposal approval; blocks only the apply task that edits web-ui tokens if the architect rules ADR-first.)
- Where does the canonical JSON live so all three packages can consume it under ADR-029 without a new package — repo-root `brand/` directory vs `packages/website` ownership with copy+parity-test? (Either satisfies the specs; apply picks one.)
- Geist self-hosting: follow-on licence-reviewed change (out of scope here by design).
