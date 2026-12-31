## Context

- **Owner brief (2026-12-14):** premium, "wow", understandable by everyone. Interactive animations, GIFs, chat, graphs, video, flows and images. The site must explain why DevWeft matters for students (free and local AI) and professionals (many paid subscriptions working as one team).
- **Research basis:** Evil Martians, "We studied 100 dev tool landing pages" (2025-07, read 2026-12-14).
  - A centred hero with the product visual directly below and a specific primary CTA.
  - Lead features with the user's problem, not function lists.
  - Product visuals beat abstract art; video below the hero is a valid shortcut.
  - Avoid salesy language, flashy early interactions, cluttered bento grids and competing CTAs.
  - Open-source tools use honest stats instead of logos, and only if real.
- **Interaction patterns:** Mastra's orchestration explainer and AG2's run-and-watch demos show that letting a visitor *press Run and watch agents light up* explains orchestration faster than prose. DESIGN.md §05 already fixes the hero copy, the CTA set and the motion budget.

## Goals / Non-Goals

**Goals:**
- A first-time visitor understands, within 10 seconds, what DevWeft is and who it is for.
- Within 60 seconds of scrolling, they have seen the problem, the idea, a real product run and how to start.
- Every claim matches verified product behaviour. Illustrations are labelled.
- It passes the DESIGN §10 gates and Core Web Vitals (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1, measured on the production build).

**Non-Goals:** blog/CMS, pricing, account sign-up, analytics, hosting.

## Narrative (home, one scroll, 8 chapters)

1. **Hero.**
   - Eyebrow "Open source · free to start".
   - H1 "One workflow. Many agents." with accent line "You stay in control."
   - Sub: "DevWeft turns free models, local models and the AI subscriptions you already pay for into one development team, with an architect that plans, workers that build in parallel, and you approving what ships."
   - CTAs: "Install DevWeft" (primary) and "Watch it build" (scrolls to chapter 4).
   - Visual: the woven-thread hero (SVG). Three coloured threads (blue, cyan/green, violet, matching the logo) draw in once (650ms) and converge into the logo icon. Under it sits the real Web UI Overview recording in a glass app frame.
2. **The problem**, with three short cards and real terminal screenshots:
   - "Your AI tools work alone": five terminals, five contexts.
   - "Limits stop the work": a quota-reached banner.
   - "Students can't pay for any of it."
   - The quota relay module (M1) plays here.
3. **The idea.** The orchestration graph (M2), scroll-scrubbed: goal → architect plans → tasks with dependencies → workers on different providers in parallel → review → verified. Hover or click on a node explains its role in one sentence. A keyboard-accessible list alternative sits below.
4. **See it work.** The product tour (M4). Tabs: Overview, Tasks, Review, Agents, Providers, Terminal. Each tab plays a 10–20s real recording with captions and a play/pause control, plus a 2-line caption saying what to notice.
5. **For students** (M7 storyboard, illustrated):
   - Install → "free and local only" policy → first project → task → the explanation panel teaches what the agent did → review → commit.
   - Callouts: "No card needed", "Runs on your laptop with Ollama or LM Studio", "Explains every step".
6. **For professionals.**
   - The calculator (M6): tick the subscriptions you have (Claude Code, Codex, Gemini CLI, Grok, OpenCode + gateway, local). The graphic shows those providers as lanes feeding one queue, with roles (architect, coder, reviewer) assigned by merit and availability.
   - The simulated chat (M3) shows steering a worker mid-run.
   - It states plainly that DevWeft does not pool or share accounts and respects each provider's terms (DW-006).
7. **Trust and honesty:**
   - Local-first, no telemetry, secrets in the OS keychain/vault, sandboxed workers.
   - No unexpected spend: unknown price is treated as paid, and free-only mode fails closed.
   - Humans approve merges.
   - Known limits, linking to docs. A "What is verified" list links evidence files.
8. **Start.** The install picker (M8): OS tabs with exact verified commands (copied from README/INSTALL docs at build time; no invented syntax), prerequisites, "first 10 minutes" link, GitHub star/fork CTA, then the footer.

**"Why DevWeft" story strip** between chapters 2 and 3: a short first-person paragraph:

> I pay for five AI subscriptions because real software needs them. Students can't. I built DevWeft so one person can make them all work together, and so the next generation can start with nothing but free models and a laptop.

It is unattributed, with the signature "the DevWeft maintainer".

**Supporting routes:**
- Product tour: all recordings, longer.
- How it works (deep): the lifecycle state machine, leadership handover, scheduling and dependencies, each with an animated diagram.
- For students.
- For professionals.
- Security & honesty.
- Get started.
- Open source: licence, contributing, roadmap.

Old routes map: audiences → students/professionals; architecture/providers/platforms → how-it-works anchors.

## Interactive modules

| # | Module | Behaviour | Honesty rule |
|---|---|---|---|
| M1 | Quota relay | A timeline of 3 provider lanes. Lane A runs, hits "limit reached · resets 15:00"; the task checkpoint moves to lane B and continues; at reset lane A resumes standby. A Play/Replay button is provided, and in-view autoplay happens once. | Labelled "Illustration of DevWeft's handover"; times are fictional and shown as such. |
| M2 | Orchestration graph | SVG; nodes appear as the user scrolls (scroll-timeline where supported, IntersectionObserver fallback). Edge dashes flow only on the active step. Click a node for a detail card. Arrow keys traverse the nodes. | Illustration label; no metrics. |
| M3 | Steering chat | Role-labelled bubbles (Owner, Architect, Worker, System) typed with a caret at a readable speed; a "skip animation" control. The content mirrors a real recorded steering run (R-K16 evidence). | "Recreated from a real run (evidence link)". |
| M4 | Product tour | Tabs, each with a `<video muted playsinline preload="none" poster>` with WebVTT captions, play/pause and a transcript toggle; lazy-loaded. | Real recordings only (owner decision). |
| M5 | TUI recording | A real PTY session (asciinema-style rendered to video or animated SVG frames) at 120x30. | Real only. |
| M6 | Subscriptions composer | Checkbox list of tools; an SVG lane diagram updates. Pure UI, no network. | Never shows prices or promises availability. |
| M7 | Student storyboard | Horizontal step cards with small looping illustrations (CSS/SVG) and a progress rail; keyboard and swipe. | Illustration label. |
| M8 | Install picker | OS tabs; copy button with "Copied" feedback; commands from a single build-time source file. | A test fails if a command is not in README/INSTALL docs. |

## Visual language

- **Brand:** the logo icon (R-H20 crop) and the live two-tone wordmark. Dark canvas by default with a light theme toggle, using the same tokens as the Web UI.
- **Ambient background:** woven-thread gradients (blue, cyan/green, violet) at low alpha. Glass cards (backdrop-filter 16px) for module frames, with a solid fallback.
- **Type:** DESIGN §04 marketing scale (display 64/70, H2 36/44, lead 18/28).
- **Imagery:** real captures in glass app frames with a subtle tilt on hover (≤2°, desktop pointer only). Illustrations are flat-vector with the logo's three thread colours.
- **Motion tokens:** §09 plus `story` 900ms for scroll-linked chapter reveals.
  - Allowed: opacity/transform, SVG stroke-dashoffset, scroll-timeline.
  - Not allowed: parallax on text, or scroll-jacking (scrolling is never captured).
  - Reduced motion: everything static and fully visible, videos do not autoplay, modules show their end state with a "Play" control.
- **Performance:**
  - Hero LCP is the H1 text (not video).
  - Videos are lazy with posters; images are AVIF/WebP with explicit sizes.
  - JS per route is ≤ 120 KB gzip, excluding video.
  - No layout shift from modules: reserved aspect ratios.

## Media production plan (after UI acceptance)

1. Create a disposable demo project with 6–8 small tasks and dependencies, and run it end to end on the free route (OmniRoute/OpenCode free, plus Ollama local if available).
2. Record Playwright videos of the Web UI flows (1440x900, dark) and PTY captures of the TUI. Script them so they are reproducible (`packages/website/media/record/*.mjs`).
3. Scrub: no home paths (use a `/home/demo` style user or crop), no tokens or URLs with secrets; check by OCR spot-check plus a leak scan of the transcripts.
4. Encode WebM AV1 plus an MP4 H.264 fallback, posters and WebVTT captions. Record the evidence README with the source revision.

## Decisions

- **No new dependency.** Native CSS scroll-timeline with an IntersectionObserver fallback, the Web Animations API and SVG. Lottie or GSAP would need owner approval; not proposed.
- **Simulated content is labelled** where real data cannot be shown live (M1, M2, M3, M6, M7). This keeps ADR-035 and the honesty rules.
- **Routes:** use the existing hash/path router; add a redirect map for removed routes.

## Risks / Trade-offs

- Heavy media could hurt LCP; mitigated by lazy video, posters and a text LCP.
- Free-route recordings depend on provider availability; recording is retried later, never faked.
- Scroll-timeline browser support varies; the fallback is tested in Firefox and WebKit.

## Open Questions

- Voice-over: the owner chose silent with captions for now.
