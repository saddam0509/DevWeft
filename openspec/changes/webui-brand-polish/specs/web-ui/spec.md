# web-ui delta

## MODIFIED Requirements

### Requirement: Design-token system with checked contrast
The web UI SHALL style itself through semantic CSS custom-property tokens projected from the single canonical `brand.tokens.json` source (R-G01), light and dark themes, with automated WCAG 2.2 AA contrast checks; glass tokens SHALL be tabled at composited ~72% alpha and state SHALL never be colour alone (symbol plus label). (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Token pairs meet AA contrast
- **WHEN** the token contrast test runs over the shipped token table
- **THEN** every text pair reports at least 4.5:1 and every non-text/large pair at least 3:1, glass pairs included at their new alphas

#### Scenario: Dark theme is the default, light theme selectable
- **WHEN** the UI loads without a stored preference
- **THEN** the dark theme applies, and the theme toggle switches to the light theme and back

#### Scenario: Wordmark gradient meets AA
- **WHEN** the wordmark gradient stops are checked against each theme's canvas
- **THEN** both the dark (#3B82F6→#22D3EE) and light (#1D4ED8→#0E7490) gradients report at least 4.5:1 at every stop

### Requirement: Premium shell chrome
The top bar SHALL show the brand lockup — cropped D icon at 28px before the live-text wordmark (“Dev” solid, “Weft” gradient) inside the page heading — plus project switcher, connection pill and theme toggle; favicon SHALL be the cropped icon; outcomes SHALL appear as toasts with live announcements; loading SHALL use shimmer skeletons keeping `role="status"` summaries. (DW-003, DW-021; ADR-041, ADR-019).

#### Scenario: Connection pill reflects controller reachability
- **WHEN** a fetch fails at the network level
- **THEN** the pill shows the unreachable state with an icon and label, and recovers when a fetch succeeds

#### Scenario: Brand lockup in the top bar
- **WHEN** any section renders at desktop width
- **THEN** the top bar shows the icon image immediately before the wordmark text, and the document favicon resolves to the cropped icon

#### Scenario: Skeleton keeps the live summary
- **WHEN** a view loads its data
- **THEN** shimmering skeleton placeholder blocks render while the existing status summary text remains available to assistive technology

### Requirement: Motion respects reduced-motion
Animations SHALL use DESIGN §09 durations (fast 120, normal 180, panel 240, reveal 320 ms), easing `cubic-bezier(.2,.8,.2,1)`, transform/opacity only; under `prefers-reduced-motion` durations SHALL be 0 and no pulse/shimmer/dash SHALL run; rows SHALL animate once on mount only, never on SSE refresh. (DW-021; ADR-041, ADR-019).

#### Scenario: Reduced motion disables animation
- **WHEN** the user prefers reduced motion and navigates or a list renders
- **THEN** transitions are instant or absent, counters show their final values with no tween, and the stylesheet zeroes animation durations

#### Scenario: Navigation animation stays within budget
- **WHEN** navigation animation constants are inspected
- **THEN** every navigation duration is at most 400 ms and the four §09 tokens are 120/180/240/320 ms

## ADDED Requirements

### Requirement: Glass chrome with solid fallbacks
Chrome (top bar, sidebar, phone bottom bar/More sheet, palette, task sheet, new-task dialog, toasts, project-switcher menu, Overview tiles, dependency-flow panel and rail) SHALL use glass fills, 16px blur at 140% saturate, over a static ambient layer of electric/violet/cyan radial gradients at 14–20% alpha, `pointer-events: none`; unsupported, reduced-transparency or forced-colors SHALL fall back to solid surfaces; tables/forms/data stay solid. (DW-021; ADR-019).

#### Scenario: Glass visible in both themes
- **WHEN** the Overview renders at 1440px in dark and in light theme (screenshot crop of top bar, sidebar and a stat tile)
- **THEN** every glass surface shows perceptible frosting over the ambient gradients, while the workstream table stays solid

#### Scenario: Solid fallback under reduced transparency
- **WHEN** the OS requests reduced transparency (emulated in the browser)
- **THEN** every glass surface renders solid surface colour with no backdrop blur and all text stays legible

### Requirement: One status-tone authority with guide symbols
Every task status SHALL resolve through the single pure `status-tone` mapping to {tone, symbol, label} per DESIGN §03 (`>` running, `+` ready, `v` verified, `?` review/unknown, `!` waiting, `x` failed, `-` idle); tables SHALL show symbol plus coloured label with a visible gap, rail/filter chips SHALL be tinted (tone ~14% tint, ~40% border, mono 12px), and the symbol SHALL be the only glyph (no second icon); no hard-coded state hex SHALL remain in feature components. (DW-021, DW-024; ADR-019).

#### Scenario: Every status maps completely
- **WHEN** the status-tone unit test enumerates draft, ready, leased, running, checkpointed, blocked, retryable, awaiting-review, reviewed, integrated, approved-merge, rejected, failed and cancelled
- **THEN** each returns its §03 tone, symbol and label, and an unlisted status returns the unknown tone with `?` and its raw label

#### Scenario: States read without colour
- **WHEN** the Tasks and Approvals tables render
- **THEN** each state cell shows its symbol with its label in the tone colour, and the source grep finds no state hex in feature components

### Requirement: Brand icon assets from the supplied logo
The shipped brand icon SHALL be derived only by `scripts/brand/crop-icon.py` from the ICON (D) band of the supplied logo on a transparent square canvas with ~4% padding (tighter at 16px), exported at 512/256/128/64/32px plus 32px and 16px favicons under `packages/web/public/brand/`; the original artwork SHALL stay untouched and SHALL never be recoloured, retouched, given additional glow, stretched, or reduced directly to a favicon. (DW-003; ADR-019).

#### Scenario: Icon exports exist and are square
- **WHEN** the brand assets are listed after running the crop script
- **THEN** all seven PNGs exist, are square with transparent padding, and the source logo's bytes are unchanged

#### Scenario: Welcome screen shows the icon large
- **WHEN** no project is registered (empty-project welcome/setup state)
- **THEN** the 96px icon renders above the welcome copy

### Requirement: Spacing and control geometry follow the guide
Workspace padding SHALL be 24px at ≥1024px and 16px below; page headers SHALL put the eyebrow 4px above a 32px-line title, 16px to content; inputs SHALL be 36px, labels above, 6px radius; buttons SHALL be one family (primary/secondary/ghost/destructive) with hover, focus-visible, pressed, disabled and loading (`aria-busy` plus spinner) states; targets ≥40px desktop, 44px coarse pointers. (DW-021; ADR-019).

#### Scenario: Desktop spacing at 1440px and compact at 390px
- **WHEN** a page renders at 1440×900 and again at 390px wide
- **THEN** the workspace padding is 24px and 16px respectively, with no horizontal page overflow at either width

#### Scenario: Loading button announces busy
- **WHEN** project registration or a review decision is in flight
- **THEN** its button carries `aria-busy`, shows a spinner, and stays disabled until the request settles
