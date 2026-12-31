## Why

The owner rejected the current website (2026-12-14): "There is no way an user would understand the purpose of this solution by looking into the website." The current site is a set of explainer routes (home, how-it-works, audiences, architecture, providers, platforms, open-source, get-started). It describes mechanisms (lease, worker, overlay) before it tells a visitor *why DevWeft exists and what it does for them*.

The owner's intent, which this change makes the spine of the site:

- **Students:** the next generation must get used to building software with AI. Students cannot pay for AI subscriptions. DevWeft lets them start with free and local models: learn by building, with explanations and guard-rails, and no surprise bills.
- **Professionals:** they already pay for several subscriptions (the owner pays for five). Real development needs those paid tools, but each one runs out of quota, runs in its own terminal and forgets context. DevWeft makes them work as *one team*. An architect plans, workers build in parallel on whatever is available, and humans review. When one provider hits its limit, work continues on another.
- **One product, one workflow:** the same tool serves both, from a first free project to a multi-provider professional pipeline.

The owner wants a premium site with a "wow" feeling: interactive animations, GIFs, chat, graphs, video, flows and images. It must still be understandable by everyone and honest about what is verified.

## What Changes

- **New narrative and IA.** The home page becomes a single scroll story in eight chapters: Problem → Idea → How it works → See it → For students → For professionals → Trust → Start. Supporting routes are reduced to Product tour, How it works (deep), For students, For professionals, Security & honesty, Get started and Open source. Existing routes redirect (hash/path) so no link 404s.
- **Interactive modules** (detail in design.md):
  1. Quota relay: an animated timeline in which one provider hits its limit and the work hands over.
  2. Orchestration graph: goal → architect → parallel workers → review → verified, with scroll-scrubbed and click-to-explore states.
  3. Simulated chat: owner ↔ architect ↔ worker steering, clearly labelled "illustration".
  4. Real Web UI recordings: tabs Overview / Tasks / Review / Agents / Providers.
  5. Real TUI recording.
  6. "Free vs your subscriptions" calculator: inputs only; it computes nothing about prices and shows what routes where.
  7. Student journey storyboard.
  8. Install command picker.
  9. Learn/Missions (owner brief 2026-12-14, R-P07). A three-path selector (Learn, Build, Engineer), a `#/learn` route, and a browser-only apartment demo: chat → problems → MVP scope → sample OpenSpec → architecture → test evidence. The demo is labelled "Illustrative learning demo" until missions ship. It makes no network calls and keeps no personal input. See [brief §10](../../../docs/requirements/LEARNING-DESIGN-PRODUCT-EXPERIENCE.md).
- **Media policy (owner decision 2026-12-14).** Real recordings for everything showing the Web UI or terminal, made on a disposable demo project using only the free route, scrubbed of paths and secrets. Designed animations for architecture, flows, user stories and work process, labelled as illustrations.
- **Story section (owner decision).** "Why DevWeft" is written in the founder's voice without the founder's name ("a developer paying for five AI subscriptions…"). Real tools are named in text (Claude Code, Codex, OpenCode, Gemini CLI, Grok, Ollama, LM Studio, OmniRoute). No third-party logos.
- **Motion.** Richer than today but token-based: one hero sequence, scroll-linked chapter reveals, graph edge flow only in the section in view, and all of it paused or static under reduced motion. This replaces "Token-timed restrained motion".
- **Brand.** The logo icon (cropped from the owner's PNG, R-H20) with the live two-tone wordmark. The glass surfaces and status colours are the same as the Web UI after R-H20.

## Capabilities

### Modified Capabilities

- `website`: the story IA, the interactive modules, the media policy and motion, as delta requirements.

## Impact

- **Code:** packages/website only.
- **Dependencies:** no new dependency is expected (CSS, SVG, the Web Animations API and native `<video>`). If a module cannot meet its requirement without one (for example Lottie), the implementer stops and an OWNER-ACTIONS row is created (ADR-028).
- **Media:** recordings are WebM/MP4 (AV1/H.264) under 4 MB each, each with a poster image and captions (WebVTT). GIF is used only where a loop under 1.5 MB is clearer than video.

## Traceability

- **PRD:** DW-001, DW-003, DW-005, DW-007, DW-009, DW-010, DW-011, DW-021, DW-023, DW-024.
- **ADRs:** ADR-019, ADR-028, ADR-035.
- **DESIGN.md:** §05, §09, §10.
- **GitHub issue:** none yet. **EXECUTION.md scenarios:** website build/preview checks.

## Sequencing and approvals

- **Sequence:** implementation starts only after the Web UI (R-H20, R-N01–R-N06) and the TUI (R-I06) are integrated and owner-accepted, because recordings must show the final UI.
- **Owner approval required:** publishing the website externally (unchanged), and any new dependency.

## Out of scope

- Publishing or hosting.
- Analytics or telemetry (ADR-035).
- Pricing pages: DevWeft is free.
- Invented testimonials, metrics or logos.
- Narrated voice-over (the owner chose silent recordings with captions; it can be added later).
