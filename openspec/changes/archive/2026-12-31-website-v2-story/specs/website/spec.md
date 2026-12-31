## MODIFIED Requirements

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

### Requirement: Home hero follows the brand guide

The home hero SHALL be centred: eyebrow, the headline "One workflow. Many agents." with the accent line "You stay in control.", a subhead naming free, local and paid subscriptions working as one team, the primary CTA "Install DevWeft" and the secondary "Watch it build", then the woven-thread logo animation and a real Web UI recording in a glass frame. (DW-001, DW-021; MM-16)

#### Scenario: Hero and flow order

- **WHEN** the home route is rendered
- **THEN** the eyebrow, headline, accent line, subhead and CTAs precede the hero visual, and the H1 text is the largest contentful paint candidate

#### Scenario: Brand wordmark in the nav

- **WHEN** the primary navigation is rendered
- **THEN** it shows the logo icon and the live wordmark with "Dev" in the ink colour and "Weft" in the theme-tuned accent gradient, legible in light and dark themes

## ADDED Requirements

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
