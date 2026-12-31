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
- **THEN** it is an absolute HTTPS URL in the public repository (`https://github.com/saddam0509/DevWeft/blob/dev/README.md`) targeting the in-repository README on the integrated `dev` ref, not a paid upsell destination

#### Scenario: Secondary CTA points at in-repo guidance

- **WHEN** the secondary CTA (See it in action, linking the in-site how-it-works route) is activated or its href is read from the built home route
- **THEN** it resolves to `#/how-it-works` inside the marketing origin after a hash navigation, and the First 10 minutes guide stays linked from the get-started route as an absolute HTTPS URL to `docs/operations/FIRST-10-MINUTES.md` on the same integrated `dev` ref

#### Scenario: CTAs resolve from a dist-only hosted build

- **WHEN** the production website build output (`site/dist/`) is served alone — without the repository checkout, local Markdown files, or repo-relative asset paths — and either CTA href is resolved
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

The continuous-integration check job on the `website` branch and its pull requests SHALL run the documented marketing website test command and production build command after installing the site's dependencies, and SHALL fail the job when either command exits non-zero. CI SHALL NOT publish or deploy the marketing build. (DW-024; ADR-028, ADR-029)

#### Scenario: Website test runs in CI

- **WHEN** the CI check job runs on a pull request to `website` or a push to `website`
- **THEN** it executes the marketing package test script and fails the job if that script exits non-zero

#### Scenario: Website production build runs in CI

- **WHEN** the CI check job runs on a pull request to `website` or a push to `website`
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

The marketing site SHALL expose routes that teach why DevWeft exists, who it is for, how it works and how to start: home (story), product tour, how-it-works, for students, for professionals, security & honesty, get-started and open-source. Retired routes (audiences, architecture, providers, platforms) SHALL redirect to their new anchors, and no capability absent from VISION.md or README.md SHALL be claimed. (DW-001, DW-003, DW-021, DW-024; ADR-028)

#### Scenario: Core explainer routes exist in the production build

- **WHEN** the production website build output is inspected for route entry points or in-app route definitions
- **THEN** home, product tour, how-it-works, for students, for professionals, security & honesty, get-started and open-source are reachable from the site chrome without a 404

#### Scenario: Navigation reaches each explainer without leaving the marketing origin

- **WHEN** a visitor activates each primary nav link from the built site served alone from `packages/website/dist/`
- **THEN** each link resolves inside the marketing origin (path or hash) and does not 404

#### Scenario: Unverified capability claims are rejected

- **WHEN** marketing copy on any route is scanned for promises of permanent free third-party models, automatic protected-branch merge, or mandatory cloud accounts
- **THEN** none of those claims appear; tests fail if any are introduced

#### Scenario: Retired routes redirect

- **WHEN** a visitor opens a retired route such as audiences or architecture
- **THEN** the site navigates to the mapped new route or anchor instead of a 404

### Requirement: Design system contract for the marketing site

The marketing package SHALL ship a `DESIGN.md` that locks the shared brand design tokens (supplied primitives Midnight/Electric/Cyan/Teal/Violet/Frost, dark and light semantic roles, status colours, type stacks, radius, spacing and motion) from the single canonical token source shared with the Web UI and TUI, superseding the former pine/ochre lock and its violet ban. No third-party font CDN or analytics SHALL be used. (DW-001, DW-003, DW-021; ADR-019, ADR-028, ADR-035, ADR-036)

#### Scenario: DESIGN.md documents the locked tokens

- **WHEN** `site/README.md` is read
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

The site SHALL show the Web UI and terminal only through real recordings or screenshots of the integrated product made on a disposable demo project with the free route, scrubbed of private paths and secrets, and SHALL NOT invent customer logos, testimonials, metrics or third-party trademarks. Architecture, flows, user stories and work process MAY use designed animations labelled as illustrations. (DW-001, DW-003, DW-024; ADR-028, ADR-035)

#### Scenario: At least one verified product screenshot ships

- **WHEN** the marketing package public or src assets are listed
- **THEN** at least one image or video is present that derives from a repository evidence path under `docs/research/evidence/`, and the home or product-tour route references it

#### Scenario: Terminal or live-work visual is present

- **WHEN** the product-tour or home route markup is inspected
- **THEN** it includes a real terminal recording or capture whose accessible name describes ongoing agent work

#### Scenario: Invented social proof is absent

- **WHEN** marketing routes are scanned for testimonial quotes, star ratings, or customer company logos
- **THEN** none are present

#### Scenario: App frames may show developer chrome without fake metrics

- **WHEN** a product capture app frame includes a status strip or live-session cue
- **THEN** that chrome does not display invented uptime percentages, user counts, or star ratings

#### Scenario: Illustrations are labelled

- **WHEN** a module renders simulated content (quota relay, orchestration graph, steering chat, composer, storyboard)
- **THEN** a visible label marks it as an illustration, or as recreated from a linked real run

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

Primary get-started and GitHub CTAs on the explainer SHALL remain absolute `https://github.com/saddam0509/DevWeft/...` URLs on the integrated `dev` ref (or the documented public default branch once publication policy changes), and SHALL NOT introduce paid upsell destinations. (DW-001, DW-024; ADR-028, ADR-035)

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

- **WHEN** each route listed in `site/README.md` is activated in the built site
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

The site SHALL animate only with the §09 duration tokens plus a 900ms `story` token for scroll-linked reveals, using opacity, transform, SVG stroke and scroll-timeline with an IntersectionObserver fallback. It SHALL never capture scrolling, SHALL animate graph edges only in the section in view, and SHALL honour prefers-reduced-motion with static, fully visible content and operable controls. (DW-021, DW-024; ADR-035)

#### Scenario: Hero entrance runs once at hero duration

- **WHEN** the home route loads without a reduced-motion preference
- **THEN** the woven-thread hero completes once at the 650ms hero token and does not loop afterwards

#### Scenario: Reduced motion shows static content

- **WHEN** prefers-reduced-motion: reduce is set
- **THEN** every animation and transition is off, modules show their end state with a Play control, videos do not autoplay, and all selection controls still work

#### Scenario: Motion never gates content

- **WHEN** the built CSS is inspected for entrance rules
- **THEN** no rule hides content pending animation, so no-JS, print and assistive-tech reads see the full page

#### Scenario: Off-screen modules stay idle

- **WHEN** an animated module is scrolled out of view or the tab is hidden
- **THEN** its animation pauses and resumes only when visible again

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

The home hero SHALL be centred: eyebrow, the headline "One workflow. Many agents." with the accent line "You stay in control.", a subhead naming free, local and paid subscriptions working as one team, the primary CTA "Install DevWeft" and the secondary "Watch it build", then the woven-thread logo animation and a real Web UI recording in a glass frame. (DW-001, DW-021; MM-16)

#### Scenario: Hero and flow order

- **WHEN** the home route is rendered
- **THEN** the eyebrow, headline, accent line, subhead and CTAs precede the hero visual, and the H1 text is the largest contentful paint candidate

#### Scenario: Brand wordmark in the nav

- **WHEN** the primary navigation is rendered
- **THEN** it shows the logo icon and the live wordmark with "Dev" in the ink colour and "Weft" in the theme-tuned accent gradient, legible in light and dark themes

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

### Requirement: Website code lives only on the website branch
The marketing site (`site/`) SHALL exist only on the `website` branch, which Cloudflare Pages builds. The product branches `dev` and `main` SHALL carry no `site/` folder, no website scripts and no website CI steps; product docs link to the live site instead. (DW-024; ADR-028)

#### Scenario: Product branch has no website code
- **WHEN** `dev` or `main` is checked out
- **THEN** there is no `site/` folder and no `website:` script in the root `package.json`

### Requirement: Story-first home narrative

The home route SHALL tell, in order: the problem (AI tools work alone, limits stop work, students cannot pay), a "Why DevWeft" maintainer note without a personal name, the idea (one team of agents), a real product run, a for-students path, a for-professionals path, trust and honesty, and start. Real tools MAY be named in text, but third-party logos SHALL NOT be used. (DW-001, DW-021, DW-023)

#### Scenario: Chapter order

- **WHEN** the home route headings are listed in DOM order
- **THEN** they follow problem, why, idea, see it work, students, professionals, trust, start

#### Scenario: No third-party logos

- **WHEN** website assets are scanned
- **THEN** no third-party brand logo files are present; tool names appear only as text

### Requirement: Interactive explainer modules

The site SHALL provide these keyboard-operable modules: quota relay, orchestration graph, steering chat, product tour, TUI recording, subscriptions composer, student storyboard and install picker. Each SHALL have a text or table alternative, and none SHALL make network requests other than loading its own static assets. (DW-003, DW-010, DW-021; DESIGN §07, §10)

#### Scenario: Graph has an accessible alternative

- **WHEN** the orchestration graph renders
- **THEN** an ordered list describing each node and edge is present and every node is reachable by keyboard

#### Scenario: Modules are offline-safe

- **WHEN** the built site runs with the network disabled after load
- **THEN** every module still works using bundled assets only

### Requirement: Accessible captioned media

Every recording SHALL be muted by default with a play/pause control, WebVTT captions, a poster, lazy loading, an explicit aspect ratio and a size under 4 MB. Autoplay SHALL happen only when in view and motion is allowed. (DW-021; DESIGN §05, §10)

#### Scenario: Media attributes

- **WHEN** each video element in the build is inspected
- **THEN** it has muted, playsinline, preload="none", a poster, a captions track and width/height or aspect-ratio set

#### Scenario: Budget enforced

- **WHEN** the media files are measured in CI
- **THEN** a test fails if any video exceeds 4 MB or any GIF exceeds 1.5 MB

### Requirement: Verified install commands

The install picker SHALL show only commands present verbatim in the repository's README or install documentation, per operating system, with a copy control that reports success. (DW-002; ADR-028)

#### Scenario: Commands are verified

- **WHEN** the site test suite runs
- **THEN** every command in the picker data appears verbatim in README.md or the install documentation, or the test fails

### Requirement: Website performance budget

The production build SHALL meet at p75 LCP ≤ 2.5s, INP ≤ 200ms and CLS ≤ 0.1 on the owner's Ubuntu laptop, measured with Lighthouse on the built site, with JavaScript per route ≤ 120 KB gzip excluding media. (DESIGN §05, §10)

#### Scenario: Bundle budget

- **WHEN** the production build is analysed
- **THEN** a test fails if any route's JavaScript exceeds 120 KB gzip

### Requirement: Learn chapter with an honest apartment demo

The website SHALL have a Learn/Missions route linked from home, audiences and get-started, with Learn, Build and Engineer paths shown equally. Its apartment demo SHALL be browser-only and deterministic, with reset and replay. It SHALL make no network request, keep no personal input, be keyboard and touch operable, work with reduced motion, and be labelled "Illustrative learning demo" until missions ship. (DW-026, DW-021, DW-003; ADR-035)

#### Scenario: Demo with network blocked

- **WHEN** the demo is completed with all network access blocked and reduced motion on
- **THEN** every step works, no request is made, and the "Illustrative learning demo" label is visible

#### Scenario: Planned missions are labelled

- **WHEN** the mission catalogue preview lists a mission that has not shipped
- **THEN** it is labelled "planned" and links to the roadmap, not to a command or a download

### Requirement: One typeface across the site

The site SHALL draw all text in the self-hosted Geist family and all code in Geist Mono, including buttons, inputs, `code`, `kbd`, `samp` and `pre`. It SHALL NOT load fonts from another origin.

#### Scenario: Controls and code inherit the site fonts

- **WHEN** the stylesheet is checked
- **THEN** `@font-face` rules point at files under `public/fonts`, `button, input, select, textarea` use `font-family: inherit`, and `code, kbd, samp, pre` use the mono token

### Requirement: Charts show their data

Each chart SHALL draw the values in its data. The page-wide motion gate SHALL leave the "paused" state when any part of the page is visible.

#### Scenario: The motion gate fires on a long page

- **WHEN** `useMotionGate` creates its observer
- **THEN** the threshold is 0

#### Scenario: Quota relay checkpoint matches its lane

- **WHEN** the quota relay data is checked
- **THEN** each beat's checkpoint x equals the right end of the fill of the lane that holds it, and a lane in standby has an empty bar

#### Scenario: Orchestration graph is even

- **WHEN** the graph geometry is checked
- **THEN** all five nodes share one y and one width, gaps are equal, and the worker chips share one x centred under Workers

### Requirement: Screenshots are legible

The screenshot gallery SHALL show each capture wide enough to read its text, and SHALL link each image to its full-size file.

#### Scenario: Gallery columns and links

- **WHEN** the gallery source is checked
- **THEN** the grid minimum column is 30 rem and each image sits inside a link to its full-size file

### Requirement: Screenshots match their descriptions

Every product screenshot on the site SHALL show content that its alt text and caption describe, SHALL be labelled as a seeded demo when the data is synthetic, and SHALL NOT be described as agent runs that did not happen. (DW-001, DW-024; ADR-028)

#### Scenario: Alt text does not claim absent content

- **WHEN** the site source is scanned for the retired phrases "ten agent-run tasks", "five reviewed" and "real agents ran"
- **THEN** none are found, and the Overview alt text states the seeded demo and its verified, running and awaiting-review counts

### Requirement: Guided product walkthrough

The site SHALL offer a guided walkthrough that points at regions of the real screenshots with a ring, a cursor and a short caption, using only browser-side motion with no video, no network request and no new dependency. (DW-001, DW-021, DW-024; ADR-035)

#### Scenario: Every step points inside a shipped screenshot

- **WHEN** the walkthrough data is checked
- **THEN** each step names an image that exists in `public/product`, a non-empty caption, and a rectangle inside the 1920×1080 capture

### Requirement: Walkthrough playback is safe and accessible

The walkthrough SHALL play only while on screen and while the tab is visible, SHALL stop on its last step and offer Replay, and SHALL NOT auto-play under `prefers-reduced-motion`. Its controls SHALL be keyboard-operable buttons of at least 44px, and the caption SHALL carry the same information as the motion. (DW-021, DW-024)

#### Scenario: Reduced motion does not auto-play

- **WHEN** the visitor prefers reduced motion
- **THEN** the walkthrough does not advance by itself, its transitions are disabled, and Previous and Next still change the step

#### Scenario: It does not loop

- **WHEN** the last step is reached
- **THEN** playback stops and the primary control reads Replay

#### Scenario: Controls are operable without a pointer

- **WHEN** the player markup is inspected
- **THEN** Previous, Play or Pause, Next and each step are buttons with accessible names, and the ring and cursor are hidden from assistive technology
