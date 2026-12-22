# website Specification

## Purpose

Public marketing website and original brand assets for DevWeft: a private React static build suitable for free hosting, not embedded in the SEA product binary.

## Requirements

### Requirement: Private marketing package builds a static site

The repository SHALL provide a private npm workspace package dedicated to the public marketing website whose production build emits static files suitable for free static hosting, and whose output SHALL NOT be copied into the SEA product binary. (DW-001, DW-024; ADR-019, ADR-028, ADR-029)

#### Scenario: Production build succeeds locally

- **WHEN** a developer runs the documented website production build command from a clean install of the workspace
- **THEN** the command exits 0 and writes an `index.html` entry under that package's build output directory

#### Scenario: SEA does not embed the marketing build

- **WHEN** the SEA packaging path selects browser assets to embed
- **THEN** it selects only the product web UI package output and does not include the marketing website build output

### Requirement: Original brand assets ship with the site

The marketing package SHALL include original brand assets identifying "DevWeft" under Apache-2.0 with no third-party trademarks. The first viewport SHALL present the brand as a hero-level signal rather than nav-only text, and dark surfaces SHALL use the light wordmark derivative or a text wordmark, never the PNG's dark wordmark directly on a dark background. (DW-001, DW-003; ADR-028, MASTER MM-12)

#### Scenario: Brand is visible without relying on navigation alone

- **WHEN** the built landing page's first viewport markup is inspected
- **THEN** the product name "DevWeft" appears as a primary brand element outside of a sole navigation label, backed by an inline or linked original brand asset from the package (simplified emblem or light wordmark derivative, or the expressive PNG inside a light inset)

#### Scenario: No third-party logo dependency

- **WHEN** brand image sources on the landing page are listed
- **THEN** every brand mark resolves to a path inside the marketing package (or its public assets), not an external logo CDN

### Requirement: The supplied logo PNG stays untouched

Brand assets SHALL be derived honestly from the supplied original logo PNG, which SHALL remain byte-for-byte untouched in the repository and SHALL NOT be recoloured, re-glowed, stretched or reduced to a favicon. (DW-001, DW-003; ADR-028)

#### Scenario: Expressive PNG is untouched and light-surface only

- **WHEN** brand assets in the repository are inventoried after adoption
- **THEN** the original PNG's recorded SHA-256 is unchanged, and any use of it is confined to light neutral surfaces at hero/about sizes

### Requirement: Landing claims stay accurate and scoped

The landing page and every explainer route SHALL make only claims consistent with the product vision and README (local-first, open source, multi-provider, no mandatory paid DevWeft subscription), SHALL NOT promise permanent free third-party models or unverified capabilities, and SHALL lead with the centred brand-guide hero and Get started / See it in action CTAs resolving to in-repository docs from the static build. (DW-001, DW-024; ADR-028, ADR-035)

#### Scenario: Vision-aligned supporting copy

- **WHEN** the home route supporting sentence is read
- **THEN** it reflects local-first multi-agent development without claiming guaranteed free forever provider access

#### Scenario: CTA points at in-repo guidance

- **WHEN** the primary CTA (Get started) is activated or its href is read from the built home or get-started route
- **THEN** it is an absolute HTTPS URL in the public repository (`https://github.com/saddam0509/DevWeft/blob/docs/foundation/README.md`) targeting the in-repository README on the integrated `docs/foundation` ref, not a paid upsell destination

#### Scenario: Secondary CTA points at in-repo guidance

- **WHEN** the secondary CTA (See it in action, linking the in-site how-it-works route) is activated or its href is read from the built home route
- **THEN** it resolves to `#/how-it-works` inside the marketing origin after a hash navigation, and the First 10 minutes guide stays linked from the get-started route as an absolute HTTPS URL to `docs/operations/FIRST-10-MINUTES.md` on the same integrated `docs/foundation` ref

#### Scenario: CTAs resolve from a dist-only hosted build

- **WHEN** the production website build output (`packages/website/dist/`) is served alone — without the repository checkout, local Markdown files, or repo-relative asset paths — and either CTA href is resolved
- **THEN** the Get started CTA resolves to its public in-repository documentation URL on `github.com` and does not resolve to a same-origin 404 path such as `/README.md` or `/docs/operations/FIRST-10-MINUTES.md`

#### Scenario: Relative or non-repo CTA hrefs are rejected

- **WHEN** the landing CTA hrefs in source or built output are inspected
- **THEN** neither external CTA uses a repo-relative href (`../../README.md`, `../../docs/operations/FIRST-10-MINUTES.md`), a same-origin absolute path, or a non-`github.com` external destination; the documented test suite fails if either regresses

#### Scenario: Explainer routes stay vision-scoped

- **WHEN** copy on how-it-works, audiences, architecture, providers, platforms, and open-source routes is sampled
- **THEN** each route’s claims remain within VISION.md/README.md and do not introduce unpaid-upsell destinations

#### Scenario: Product imagery is labelled by capture origin

- **WHEN** a product screenshot caption or adjacent note on the home route is read
- **THEN** it states the capture comes from the current build (real capture, not a fabricated mock), and no caption claims a version, OS exclusivity, or metric the capture does not show

### Requirement: Free-host instructions without publication

The repository SHALL document how to deploy the marketing build to at least one free static host (for example GitHub Pages or Cloudflare Pages) as owner-operated steps, without performing publication from CI or agents. (DW-024; ADR-028, ADR-035)

#### Scenario: Documented deploy steps exist

- **WHEN** an owner follows the free-host instructions after a successful website production build
- **THEN** the document names the build artifact directory, the host option(s), and that publication remains an owner action

#### Scenario: No telemetry on the marketing site

- **WHEN** the marketing site source and built HTML are scanned for third-party analytics or telemetry scripts
- **THEN** none are present (ADR-035)

### Requirement: Accessible document structure

The marketing site SHALL expose a single main landmark per document view, a descriptive document title including "DevWeft", text alternatives for meaningful brand and product images, and keyboard-reachable primary navigation. (DW-003, DW-024; ADR-019)

#### Scenario: Main landmark and title

- **WHEN** the built home document is inspected
- **THEN** it has exactly one `main` landmark (or `role="main"`) and a `title` containing "DevWeft"

#### Scenario: Brand image alternative text

- **WHEN** a meaningful brand `<img>` is present
- **THEN** it has non-empty alternative text; decorative SVGs MAY use an accessible name via `aria-label` or be marked decorative explicitly

#### Scenario: Primary navigation is keyboard reachable

- **WHEN** a keyboard user tabs through the home document
- **THEN** primary nav links receive visible focus and can be activated without a pointer

### Requirement: CI gates marketing package test and production build

The continuous-integration check job for `docs/foundation` and pull requests SHALL run the documented marketing website test command and production build command after installing workspace dependencies, and SHALL fail the job when either command exits non-zero. CI SHALL NOT publish or deploy the marketing build. (DW-024; ADR-028, ADR-029)

#### Scenario: Website test runs in CI

- **WHEN** the CI check job runs on a pull request or a push to `docs/foundation`
- **THEN** it executes the marketing package test script and fails the job if that script exits non-zero

#### Scenario: Website production build runs in CI

- **WHEN** the CI check job runs on a pull request or a push to `docs/foundation`
- **THEN** it executes the marketing package production build and fails the job if that build exits non-zero

#### Scenario: CI does not publish the marketing site

- **WHEN** the CI workflow definition is inspected for publish or deploy actions targeting the marketing package
- **THEN** none are present (publication remains an owner action per free-host documentation)

### Requirement: Social preview metadata matches accurate landing claims

The marketing document head SHALL include Open Graph and Twitter Card meta tags whose title and description stay consistent with the document title and existing meta description (local-first, multi-agent, no free-forever provider promise), and SHALL NOT introduce third-party analytics or social SDKs. (DW-001, DW-003, DW-024; ADR-035)

#### Scenario: Open Graph title and description are present

- **WHEN** the marketing `index.html` head is inspected
- **THEN** it includes `og:title` and `og:description` meta properties whose values contain "DevWeft" and do not claim guaranteed free forever provider access

#### Scenario: Twitter Card tags are present without external scripts

- **WHEN** the marketing `index.html` head and scripts are inspected
- **THEN** it includes a `twitter:card` meta name and matching title/description content, and no third-party social or analytics script tags are present

#### Scenario: Social tags stay aligned with the page description

- **WHEN** `og:description` and the existing `meta name="description"` content are compared
- **THEN** they are identical (single source of truth for the short claim)

### Requirement: Multi-route product explainer

The marketing site SHALL expose distinct navigable routes (or equivalent hash routes) that together teach what DevWeft is, who it is for, how it works, why local-first open source, supported platforms, providers/worker selection, and how to get started — without inventing capabilities absent from VISION.md or README.md. (DW-001, DW-003, DW-024; ADR-028)

#### Scenario: Core explainer routes exist in the production build

- **WHEN** the production website build output is inspected for route entry points or in-app route definitions
- **THEN** at least the following destinations are reachable from the site chrome without a 404: home (what it is), how-it-works, audiences (for whom), architecture, providers, platforms (OS), open-source, and get-started

#### Scenario: Navigation reaches each explainer without leaving the marketing origin

- **WHEN** a visitor activates each primary nav link from the built site served alone from `packages/website/dist/`
- **THEN** each link resolves inside the marketing origin (path or hash) and does not 404

#### Scenario: Unverified capability claims are rejected

- **WHEN** marketing copy on any route is scanned for promises of permanent free third-party models, automatic protected-branch merge, or mandatory cloud accounts
- **THEN** none of those claims appear; tests fail if any are introduced

### Requirement: Design system contract for the marketing site

The marketing package SHALL ship a `DESIGN.md` that locks the shared brand design tokens (supplied primitives Midnight/Electric/Cyan/Teal/Violet/Frost, dark and light semantic roles, status colours, type stacks, radius, spacing and motion) from the single canonical token source shared with the Web UI and TUI, superseding the former pine/ochre lock and its violet ban. No third-party font CDN or analytics SHALL be used. (DW-001, DW-003, DW-021; ADR-019, ADR-028, ADR-035, ADR-036)

#### Scenario: DESIGN.md documents the locked tokens

- **WHEN** `packages/website/docs/DESIGN.md` is read
- **THEN** it lists the brand primitive hex values, dark/light background, surface, ink, muted and accent values, display/body/mono font stacks with approved fallbacks, radius and spacing steps, and an explicit ban on third-party font CDNs and analytics — and no longer bans violet brand accents

#### Scenario: No third-party font or analytics network calls in source

- **WHEN** marketing HTML/CSS/JS sources and the production build are scanned for `fonts.googleapis.com`, `fonts.gstatic.com`, and common analytics script hosts
- **THEN** none are present

### Requirement: Built marketing CSS carries the canonical tokens

The built CSS SHALL define custom properties generated from or mechanically checked against the canonical token source, and the shared automated contrast check SHALL cover the website's rendered text pairs in both themes. (DW-021; ADR-036)

#### Scenario: Built CSS carries the design tokens

- **WHEN** the production CSS for the marketing site is inspected
- **THEN** it defines CSS custom properties matching the canonical source's background, surface, ink and accent values (allowing equivalent hex/rgb notation), and the former pine/ochre values (`#0c1210`, `#d9a441`) no longer appear as brand tokens

#### Scenario: Contrast holds on the marketing surface

- **WHEN** the shared automated contrast check runs over the website's rendered text pairs in both themes
- **THEN** every normal-text pair meets 4.5:1 and every large-text/UI-boundary pair meets 3:1 (WCAG 2.2 AA)

### Requirement: Real product and terminal visuals

The marketing site SHALL show the product using verified local screenshots inside developer-chrome app frames (status strip and/or live-session cue allowed) and/or CSS/SVG terminal and UI mock surfaces that depict coding or agent work in progress, and SHALL NOT invent customer logos, testimonials, fake metrics, or third-party trademarks. (DW-001, DW-003, DW-024; ADR-028, ADR-035)

#### Scenario: At least one verified product screenshot ships

- **WHEN** the marketing package public or src assets are listed
- **THEN** at least one image file is present that is copied from a repository evidence path under `docs/research/evidence/` (or a documented derivative of such evidence), and the home or how-it-works route references it

#### Scenario: Terminal or live-work visual is present

- **WHEN** the how-it-works or home route markup is inspected
- **THEN** it includes a terminal-styled or UI-frame visual (CSS/SVG/HTML mock or screenshot) whose accessible name describes ongoing development or agent work

#### Scenario: Invented social proof is absent

- **WHEN** marketing routes are scanned for testimonial quotes, star ratings, or customer company logos
- **THEN** none are present

#### Scenario: App frames may show developer chrome without fake metrics

- **WHEN** a product screenshot app frame includes a status strip or live-session cue
- **THEN** that chrome does not display invented uptime percentages, user counts, or star ratings

### Requirement: Interactive architecture and provider education

The marketing site SHALL include at least one interactive or animated infographic that explains the local controller weaving plan/build/review workers, and at least one section that explains provider-neutral / dynamic worker selection using only vision-aligned claims. (DW-001, DW-024; ADR-021, ADR-023)

#### Scenario: Architecture explainer is interactive or animated

- **WHEN** the architecture or how-it-works route is loaded with motion allowed
- **THEN** the architecture visual exposes a user-visible state change (hover, step control, or CSS animation) that is disabled or static under `prefers-reduced-motion: reduce`

#### Scenario: Provider section names neutrality without free-forever promises

- **WHEN** the providers route supporting copy is read
- **THEN** it states that free, subscription, metered, and local models are supported in principle and does not claim guaranteed permanent free third-party access

#### Scenario: Platforms section names Linux, macOS, and Windows

- **WHEN** the platforms route is read
- **THEN** it names Linux, macOS, and Windows as considered targets and discloses Windows sandbox limits consistent with the README (L0 only / reduced isolation) without inventing unverified Mac hardware proof

### Requirement: Open-source and get-started CTAs stay on GitHub docs

Primary get-started and GitHub CTAs on the explainer SHALL remain absolute `https://github.com/saddam0509/DevWeft/...` URLs on the integrated `docs/foundation` ref (or the documented public default branch once publication policy changes), and SHALL NOT introduce paid upsell destinations. (DW-001, DW-024; ADR-028, ADR-035)

#### Scenario: Get-started primary CTA is a public repo URL

- **WHEN** the get-started route primary CTA href is read from the production build
- **THEN** it is an absolute `https://github.com/saddam0509/DevWeft/` URL targeting in-repository guidance

#### Scenario: GitHub repository link is present in chrome or footer

- **WHEN** the site footer or primary nav is inspected in the production build
- **THEN** it includes a link whose href is `https://github.com/saddam0509/DevWeft` or a documented subdirectory under that repository

### Requirement: Progressive terminal work-in-progress education

The marketing home (or a dedicated home section) SHALL present a terminal education surface that progressively reveals a local serve → lease → status → human-merge sequence depicting coding/agent work in progress, and under `prefers-reduced-motion: reduce` SHALL show the full sequence statically without progressive animation. (DW-001, DW-003, DW-024; ADR-019, ADR-035)

#### Scenario: Progressive reveal when motion is allowed

- **WHEN** the home route is rendered without a reduced-motion preference
- **THEN** the terminal education surface reveals the serve → lease → status → human-merge lines in order (CSS and/or small React), ending with a visible cursor cue, and does not load third-party GIF or video hosts

#### Scenario: Reduced-motion shows the full static sequence

- **WHEN** the home route is rendered with `prefers-reduced-motion: reduce`
- **THEN** every educational terminal line is visible at once with no progressive typing or staggered reveal animation

#### Scenario: Terminal copy stays vision-scoped

- **WHEN** the terminal education lines are inspected
- **THEN** they describe only local controller / lease / review / human merge behaviour consistent with VISION.md and README.md and do not invent metrics or paid upsells

### Requirement: Interactive provider and platform explainers

The providers route SHALL expose an interactive lane or step control that teaches free / subscription / metered / local provider classes and dynamic worker selection using only vision-aligned claims (unknown price counts as paid; no free-forever third-party promise). The platforms route SHALL expose an interactive or clearly structured OS honesty surface covering Linux, macOS, and Windows with Windows L0 / reduced-isolation stated explicitly. (DW-001, DW-024; ADR-021, ADR-023)

#### Scenario: Provider lane selection updates the explanation

- **WHEN** a keyboard or pointer user activates a provider class control (free, subscription, metered, or local)
- **THEN** the adjacent explanation updates to that class and states dynamic worker selection without promising permanent free third-party model availability

#### Scenario: Platforms state Windows honesty

- **WHEN** the platforms route is read
- **THEN** Linux, macOS, and Windows are all named, and Windows sandbox isolation is described as L0 / reduced relative to Linux L1 where that difference applies

#### Scenario: Provider and platform controls are keyboard reachable

- **WHEN** a keyboard user tabs through the providers and platforms interactive controls
- **THEN** each control receives visible focus and can be activated without a pointer

### Requirement: Production marketing surface has no placeholder routes

The production marketing SPA SHALL NOT render a PlaceholderPage (or equivalent “route not filled” scaffold) for any navigable destination listed in DESIGN.md; every listed hash route SHALL render its dedicated explainer page component. Dead placeholder modules and unused placeholder-only CSS blocks SHALL be removed from the package. (DW-001, DW-003, DW-024; ADR-019)

#### Scenario: Every DESIGN.md hash route resolves to a real page

- **WHEN** each hash listed in `packages/website/docs/DESIGN.md` is activated in the built SPA
- **THEN** the document shows that route’s dedicated page content and does not show a generic placeholder panel labelled as unfinished scaffolding

#### Scenario: Placeholder module is absent from the package

- **WHEN** the marketing package source tree is inspected for a PlaceholderPage module used by the router
- **THEN** no such placeholder route component remains wired into the router, and unused placeholder-only CSS selectors are not required for any live page

### Requirement: Architecture hub remains keyboard-complete

The architecture interactive hub SHALL remain operable by keyboard alone (step buttons or equivalent), announce the active step accessibly, and under reduced-motion SHALL not run decorative thread animation while keeping step selection functional. (DW-001, DW-003, DW-024; ADR-019, ADR-035)

#### Scenario: Keyboard step selection

- **WHEN** a keyboard user focuses and activates architecture step controls in order
- **THEN** the detail panel updates for each step and the active control exposes pressed or selected state

#### Scenario: Reduced-motion keeps selection without decorative motion

- **WHEN** `prefers-reduced-motion: reduce` is set on the architecture route
- **THEN** step selection still updates the detail panel and decorative thread motion (if any) does not run

### Requirement: Verified product screenshot gallery

The marketing package SHALL ship at least six verified dark product screenshots under its public product assets directory, each captured from the current Control Center build on seeded local data (not invented or third-party stock), with captions that honestly describe what each image shows, and SHALL reference them from explainer pages via a single assets module so the production build includes every listed file. (DW-001, DW-024; ADR-028, ADR-029)

#### Scenario: Gallery inventory meets minimum count

- **WHEN** the marketing package public product directory is listed
- **THEN** it contains at least six `.png` files whose basenames match entries in the assets module

#### Scenario: Assets module paths resolve in the production build

- **WHEN** the website production build completes
- **THEN** every path declared in the product assets module exists under the build output product directory

#### Scenario: Missing evidence file fails the test suite

- **WHEN** a listed product asset path has no corresponding file on disk
- **THEN** the documented website test suite fails before publication prep

#### Scenario: Screenshots come from the current build

- **WHEN** a product screenshot is inspected on an explainer page
- **THEN** it shows the current Control Center UI (flat surfaces, grouped sidebar) rendered from seeded local data, with no token, home path, email, or key visible

### Requirement: Live HTML app-frame fragments

The marketing site SHALL include at least one live HTML UI fragment (not only a static image) inside an `app-frame` that shows recognisable product UI structure (task board, dashboard strip, or provider panel), with honest captions and no invented metrics, so developer visitors see working UI chrome without a running controller. (DW-003, DW-024; ADR-019)

#### Scenario: Live fragment marker present

- **WHEN** the home or how-it-works route markup is inspected
- **THEN** at least one element carries a `data-ui-fragment` attribute inside an `app-frame`

#### Scenario: Fragment stays readable under reduced motion

- **WHEN** `prefers-reduced-motion: reduce` applies
- **THEN** the live fragment remains fully visible in the DOM without requiring animation to reveal content

#### Scenario: No invented dashboard metrics

- **WHEN** text inside live UI fragments is sampled
- **THEN** it contains no star ratings, fake uptime percentages, or customer-count claims

### Requirement: TUI mission-control stage

The marketing site SHALL present a CSS/HTML TUI mission-control stage that visually communicates terminal/board work in progress (selection, tasks, local loopback), using only local package styles — no third-party GIF, video CDN, or external media host. (DW-003, DW-024; ADR-020, ADR-035)

#### Scenario: TUI stage ships in package source

- **WHEN** the marketing package components are listed
- **THEN** a TUI stage component exists and is rendered on the home or how-it-works route

#### Scenario: Progressive reveal respects reduced motion

- **WHEN** `prefers-reduced-motion: reduce` applies
- **THEN** the TUI stage shows its full static board content without staggered hide/show that would leave content empty for assistive tech

#### Scenario: No third-party media hosts

- **WHEN** TUI stage markup and linked resources are inspected
- **THEN** no `gif`, `giphy`, `tenor`, remote `mp4`/`webm` CDN, or external media URL is referenced

### Requirement: Dealt moments on explainer pages

Each non-home explainer route (how-it-works, audiences, architecture, providers, platforms, open-source, get-started) SHALL include exactly one dealt motion or interaction moment (pinned chapter, progressive reveal, or interactive lane/hub) that is disabled to a static equivalent under `prefers-reduced-motion: reduce`. (DW-024; ADR-035)

#### Scenario: Every explainer page declares a moment

- **WHEN** each explainer page source is inspected
- **THEN** it contains a `data-moment` attribute naming its dealt moment

#### Scenario: Reduced-motion static fallback

- **WHEN** the website CSS reduced-motion block is inspected
- **THEN** animations and transitions used by dealt moments are forced off and content remains in the DOM

#### Scenario: Home keeps hero enter without scroll-jacking

- **WHEN** the home route and global styles are inspected
- **THEN** hero entrance may use a one-shot enter attribute, and no scroll-jacking or parallax-on-text rules are present

### Requirement: Token-timed restrained motion

The marketing site SHALL animate only with the §09 duration tokens (fast 120ms hover, normal 180ms tabs/rails, reveal 320ms entrances, hero 650ms one-shot) and standard easing cubic-bezier(.2,.8,.2,1), preferring opacity/transform, and SHALL honour prefers-reduced-motion by disabling all animation and transition while keeping every control operable and all content in the DOM. (DW-021, DW-024; ADR-035, MASTER MM-16)

#### Scenario: Hero entrance runs once at hero duration

- **WHEN** the home route loads without a reduced-motion preference
- **THEN** the hero entrance completes once at the 650ms hero token and the woven-flow accent does not loop afterwards

#### Scenario: Reduced motion shows static content

- **WHEN** prefers-reduced-motion: reduce is set
- **THEN** every animation and transition is forced off, the hero and terminal/TUI sequences are fully visible and static, and step/lane/rail selection still works instantly

#### Scenario: Motion never gates content

- **WHEN** the built CSS is inspected for entrance rules
- **THEN** no rule hides content pending animation (no opacity:0 resting state on page content), so no-JS, print, and assistive-tech reads see the full page

### Requirement: Dark-surface text wordmark and light logo inset

The site chrome and hero SHALL present the brand on dark surfaces as a text wordmark ("DevWeft") in the display face, and SHALL confine the original expressive PNG to a light neutral inset card at hero/about size with clear space, never traced, recoloured, or reduced to a favicon. (DW-001, DW-003; ADR-028, MASTER MM-16)

#### Scenario: Header and footer use the text wordmark

- **WHEN** the built header and footer markup are inspected
- **THEN** each presents "DevWeft" as text (no pine/ochre mark SVG), and the header brand link still carries an accessible name

#### Scenario: PNG appears only in a light inset

- **WHEN** the home route is rendered
- **THEN** the original PNG, if present, sits inside a light neutral (Frost-surface) inset with padding, and the document favicon does not reference the PNG or the former mark SVGs

#### Scenario: Retired mark SVGs are listed for owner replacement

- **WHEN** the evidence note for this change is read
- **THEN** it names `public/brand/devweft-mark.svg` and `public/brand/devweft-wordmark.svg` as pending owner replacement by an approved simplified emblem / light wordmark

### Requirement: Home hero follows the brand guide

The home hero SHALL follow brand-guide section 02: a centred layout with an uppercase eyebrow, a heavy headline whose second line is accent-coloured, a CSS-only radial glow, then primary and secondary CTAs. A four-step ordered "How orchestration works" flow (Goal, Plan, Execute, Verify) and the product screenshot at full content width SHALL follow below. (MM-16)

#### Scenario: Hero and flow order

- **WHEN** the home route is rendered
- **THEN** the eyebrow, headline accent line and CTAs precede the flow list, and the screenshot frame follows the flow list

#### Scenario: Brand wordmark in the nav

- **WHEN** the primary navigation is rendered
- **THEN** the wordmark shows "Dev" in the ink colour and "Weft" in the accent colour in bold

### Requirement: Motion-gate forces entering content visible
`[data-motion-gate="paused"] *` and `[data-motion-gate="reduced"] *` SHALL force `opacity: 1 !important; transform: none !important;` so no content stays hidden behind an unfinished animation when motion is paused or reduced. (R-H20, R-N01–R-N06; ADR-019; gap-analysis-uncommitted)

#### Scenario: Paused motion shows all content
- **WHEN** `data-motion-gate="paused"` is set on the root
- **THEN** all entering content has `opacity: 1` and `transform: none`, nothing remains hidden

#### Scenario: Reduced motion shows all content
- **WHEN** `data-motion-gate="reduced"` is set on the root
- **THEN** all entering content has `opacity: 1` and `transform: none`, nothing remains hidden

### Requirement: Responsive layout at mobile breakpoints

The marketing site SHALL present a usable, non-overlapping layout at viewport widths of 320px, 390px, and 768px. Navigation SHALL collapse to a hamburger drawer on small screens; primary CTAs SHALL stack vertically and take full width on phones; hero and diagram visuals SHALL scale to fit the viewport without horizontal overflow; and container padding SHALL be consistent across breakpoints. (DW-001, DW-003, DW-024; ADR-019, ADR-028)

#### Scenario: Mobile navigation does not overlap

- **WHEN** the site is rendered at a viewport width of 390px
- **THEN** the logo, menu toggle, and theme toggle are visible without overlapping, and navigation links are hidden until the menu toggle is activated

#### Scenario: CTAs stack on phones

- **WHEN** the home route is rendered at a viewport width of 390px
- **THEN** the primary and secondary CTAs stack vertically and each takes the full available width

#### Scenario: No horizontal overflow at mobile widths

- **WHEN** any explainer route is rendered at viewport widths of 320px, 390px, and 768px
- **THEN** the document has no horizontal scrollbar and no element overflows the viewport width

#### Scenario: Hero visual scales

- **WHEN** the home route is rendered at a viewport width of 390px
- **THEN** the hero woven-thread SVG fits within the viewport and does not cause horizontal scroll

#### Scenario: Step pills wrap

- **WHEN** the how-it-works route is rendered at a viewport width of 390px
- **THEN** the step selector pills wrap to multiple rows instead of overflowing horizontally

### Requirement: Product claims match the code

The website SHALL describe only behaviour present on the integration branch. It SHALL NOT present Claude Code, Codex, Cursor or Gemini CLI as task workers. Workers SHALL be shown as OpenCode (or an agent the user registers). The architect SHALL be shown as Claude Code with a backup such as Codex, and illustrations SHALL be labelled.

#### Scenario: Hero board names only real workers

- **WHEN** the home page hero illustration is rendered
- **THEN** every worker lane names OpenCode with a free, free-tier or local model, and no lane names Codex, Claude Code or Cursor

#### Scenario: No multi-vendor worker claim

- **WHEN** the home page and docs text is searched for "Claude Code, Codex, Cursor and others under one controller"
- **THEN** the phrase is not found

### Requirement: Story sections explain purpose

The home page SHALL include sections for the builder's story, the free-AI method (one big request versus a spec, small checked tasks, free agents and review), learning, behaviour at a provider limit, and free gateways. Each section SHALL link to a docs page that shows how to do it.

#### Scenario: Visitor finds the method and the limit behaviour

- **WHEN** a visitor scrolls the home page
- **THEN** they find a before/after method section and a section stating that a limit pauses the provider, moves work to the next allowed model, hands the architect role to its backup and resumes after the reset

### Requirement: Motion respects reduced motion

Every animation on the home page SHALL use CSS or small vanilla scripts with no new dependency. Under `prefers-reduced-motion: reduce`, every animated element SHALL show its final state, and no content SHALL stay hidden.

#### Scenario: Reduced motion shows the finished board

- **WHEN** the home page loads with reduced motion requested
- **THEN** the hero board shows all tasks verified, reveal elements are visible, and no looping animation runs
