# DevWeft — Brand & Experience Design System
**Version 1.0 | 13 December 2026 | Proposed design standard**

This is the design authority for the marketing website, Web UI and terminal UI. It is based on the supplied DevWeft logo and the product's orchestration mission. Visual examples are illustrative design targets, not evidence of implemented product capabilities. Reconcile these standards with the existing architecture and OpenSpec; do not create an incompatible second design system.

## 01. Brand strategy
- **Positioning:** An open-source AI development orchestration platform that coordinates agents, tasks, providers and reviews while keeping humans in control.
- **Brand promise:** Intelligent orchestration. Human simplicity.
- **Tagline:** One workflow. Many agents. You stay in control.
- **Personality:** precise, composed, capable, inclusive, transparent. Futuristic through structure and motion, not through visual clutter.
- **Audiences:** beginners and students need clear first-run guidance; experienced developers need a keyboard-first workspace, inspectable evidence and dense controls; engineering leads need reliable progress, security and recovery visibility.
- **Voice:** active verbs, plain language, concrete outcomes. Explain unfamiliar terms at first use. Avoid hype, “unlimited AI,” unsupported performance claims, and presenting agent autonomy as unconditional. Prefer “3 tasks ready for review” over “AI magic is happening.”
- **Visual concept:** the woven pathways in the logo symbolize cooperation, the nodes represent agents and checkpoints, and the convergent D represents one coordinated development workspace.

## 02. Logo and brand assets
Use the supplied transparent PNG as the expressive primary mark in marketing, launch and about experiences. Keep the original artwork untouched. It contains a dark wordmark and bright glow, so use it primarily on a light neutral surface. Do not put dark lettering directly on dark backgrounds. Create a separately approved simplified vector emblem and light/white wordmark for dark mode, app navigation and small icons; do not merely trace the complex glow automatically. Until that is available, use a text wordmark on dark surfaces and the supplied logo in a light inset.

| Asset | Specification |
|---|---|
| Expressive logo | Original transparent PNG; hero/about/splash, minimum suggested width 200px |
| Horizontal lockup | Simplified emblem + DevWeft wordmark; header/sidebar, target width 128–180px |
| App icon | Simplified woven D, square, optical padding; 16/24/32/48/64/128/256/512px exports |
| Monochrome | One-color dark and light variants, legible at 16px |
| Terminal wordmark | `DevWeft` in text; optional compact ASCII emblem; no image or custom icon font required |

Clear space: at least 25% of the simplified emblem height on all sides. Never stretch, recolor the original, apply additional glow, place on noisy imagery or reduce the detailed artwork to a favicon. Future asset acceptance: legibility at 16px, light/dark surfaces, grayscale and high contrast. The supplied asset is not an editable SVG; do not misrepresent it as one.

## 03. Color architecture
The palette is a design proposal derived from the logo's visual direction, not a claim of exact source-pixel sampling. Brand accents and semantic status colors are separate systems. Use deep navy and cool neutral surfaces for structure; reserve electric blue for primary action, cyan for active connections, violet for AI/architecture accents. Aim for roughly 80% neutral surfaces, 15% structure, 5% emphasis. Use gradients only for marketing artwork, selected brand details and one hero emphasis; never for body text, data or every card.

| Brand token | Hex | Use |
|---|---|---|
| Midnight | #0B1026 | Brand ink, dark foundation |
| Electric | #2563EB | Primary brand action |
| Cyan | #22D3EE | Connected pathways and emphasis |
| Teal | #14B8A6 | Collaboration accent |
| Violet | #8B5CF6 | AI/architect accent |
| Frost | #F5F8FF | Light foundation |

Theme tokens (CSS and JSON accompany this guide):

| Role | Dark | Light |
|---|---|---|
| Canvas | #090E1C | #F5F7FC |
| Surface | #111A2C | #FFFFFF |
| Raised | #18243B | #EAF0FA |
| Border / decorative | #2A3852 | #CFD8E8 |
| Control border | #687B9B | #64748B |
| Text primary | #F1F5FF | #101B30 |
| Text secondary | #A9B7D0 | #46566F |
| Text muted | #8597B5 | #586A83 |
| Action fill | #2563EB | #2458CC |
| Action foreground | #FFFFFF | #FFFFFF |
| Interactive link | #80B2FF | #1D4ED8 |
| Focus | #67E8F9 | #1D4ED8 |

### Semantic status mapping
Always combine label, symbol and color. A session's process state is distinct from a task's lifecycle and a provider's quota state. Never infer readiness or completion from color or process existence alone.

| Meaning | Dark foreground | Light foreground | Symbol / label |
|---|---|---|---|
| Running | #60A5FA | #1D4ED8 | > Running |
| Ready | #67E8F9 | #0E7490 | + Ready |
| Verified / done | #34D399 | #047857 | v Verified |
| Review required | #C4B5FD | #6D28D9 | ? Review |
| Waiting / blocked / quota | #FBBF24 | #92400E | ! Waiting (specific reason) |
| Failed | #FDA4AF | #BE123C | x Failed |
| Idle / archived | #A9B7D0 | #586A83 | - Idle / Archived |
| Unknown / stale | #A9B7D0 | #586A83 | ? Unknown / Stale |

Status tint backgrounds may be lightly mixed with the surface but contrast must be checked after mixing. No red/green-only distinctions. Show quota deadline, source, verification timestamp and next action. Never show optimistic “Healthy” when telemetry is unavailable.

## 04. Typography, layout and component system
- **UI:** Geist Sans (OFL, verify provenance), fallback Inter if already approved, then system-ui/sans-serif. **Code and metrics:** Geist Mono or JetBrains Mono, fallback ui-monospace, monospace. Terminal uses the user's terminal font. No compulsory external fonts; package approved assets locally and respect the existing dependency/licensing policy.
- Marketing: display 64/70 desktop, 44/50 small screens; H1 48/54; H2 36/44; lead 18/28; body 16/26. Use responsive clamping. UI: page title 28/36, section 20/28, heading 16/24, body 14/22, labels 12/18. Avoid sub-12px essential text. Tabular numbers for metrics, monospace for identifiers and commands only.
- 4px base spacing: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96. Corners 6px controls, 10px panels, 16px marketing cards, pills only for compact tags. Prefer borders and hierarchy over heavy shadows.
- Website: max content 1240px, 12-column desktop grid, 24–32px gutter, 80–112px section rhythm. Tablet 8 columns, mobile 4, min viewport 320px; no horizontal overflow.
- Web UI: 224–256px left navigation (collapsed 64px), 56px top bar, flexible workspace, optional 320–400px inspector. Use 24px desktop workspace padding, 16px compact. At narrow widths, nav becomes drawer, inspector becomes dedicated view. Compact and comfortable density modes; 36/44px row heights. Default action targets 40–44px, at least WCAG 2.2 AA minimum or qualifying exception.
- Component library: buttons (primary/secondary/ghost/destructive), inputs, selects, checkbox/radio, segmented controls, tabs, command palette, tooltips, dialogs, drawers, tables, tree views, cards, banners, toasts, progress, skeletons, breadcrumbs, timeline, graph nodes, chat blocks, diff viewer, quota meter and evidence links. Every component has default, hover, focus-visible, pressed, disabled, loading, error and applicable selected states; maintain keyboard and screen-reader behavior.
- Design tokens are the authority: primitive → semantic → component. Avoid hardcoded hex in feature components. Use existing React/Vite components and Ink TUI; evaluate a new dependency only if the existing stack cannot meet a requirement.

## 05. Website — narrative and motion
**Hero:** “One workflow. Many agents. You stay in control.” Subhead: “Coordinate AI coding agents, manage development tasks and inspect progress from one workspace.” Primary CTA: Get started; secondary: See it in action. Link to verified documentation or a real install flow. Include a real product capture, with a short controllable demo. Do not claim unverified features or invent adoption numbers.

Recommended page sequence:
1. Minimal header: product, how it works, docs, GitHub, get started. Clear mobile menu.
2. Hero: brand mark, concise copy and product demonstration. One ambient woven-flow accent, no competing background loops.
3. Problem/solution: fragmented terminals, blocked tasks, quota interruptions → coordinated work.
4. How it works: connect → define → delegate → review → verify. Show a small labeled graph and step-by-step explanation; preserve controls and actual limitations.
5. Interactive product tour: tabs for Overview, Tasks, Agents, TUI, Review; actual screenshots or recordings with accessible descriptions. Clearly label concept demos until real captures replace them.
6. Evidence-based capability sections: parallel workers, task dependencies, provider availability/recovery, human approvals, logs, skills and knowledge. Use supported features only; label planned ones separately.
7. Quick start: OS selector, copy exact verified commands, prerequisites, version and docs. Do not fabricate installation syntax.
8. Security and transparency: credential handling, sandboxing, audit evidence, provider cost boundaries and known limits. No unsupported security claims.
9. Open source: real repository, licence, contribution guide, roadmap, changelog. Show live metrics only if accurate and timestamped.
10. Final CTA and compact footer. Dedicated pages: How it works, Features, Docs, Security, Changelog/Community as justified. Avoid giant repetitive bento grids and excessive copy.

Motion: hero woven-path reveal once (500–800ms), tab transition 180–240ms, small entrance 200–350ms once, scroll reveals only for noncritical decoration; content visible before JS. Video muted by default, pause/play, captions/transcript, no automatic loud audio. No autoplay on reduced-motion or low-data mode where detectable. Lazy-load offscreen video, optimize images, reserve layout space. Target Core Web Vitals at p75: LCP <=2.5s, INP <=200ms, CLS <=0.1; measure production builds, not just dev server. Keep mobile usable without animation.

## 06. Web UI — the control center
**Design principle:** show what is happening, why it is happening, what happens next, and what the user can do. Default overview is actionable, not a wall of decorative statistics.

### Navigation
- Home / Overview: active project, setup status, next actions, verified task progress, current architect and queue.
- Projects: switch/create/register, local path, repository, status, recent activity.
- Work: task list/board, dependency graph, timeline, reviews and blocked tasks.
- Agents: active architect, standby priority, workers, session output, resource use, lifecycle, archived history.
- Providers: connection checks, models, eligibility, cost policy, quota reset, evidence freshness, no secret display.
- Knowledge: search, code graph, skills/plugins, approvals and source provenance.
- Learn: missions, current chapter, research, mentor, evidence checklist and portfolio (ADR-041 amendment 1, owner 2026-12-14).
- Activity: audit trail, events, logs, filters, evidence export.
- Settings: setup/doctor, roles, policies, security, appearance, diagnostics and version.

Keep existing routes compatible or provide migrations. Group sections progressively for beginner mode; advanced features remain accessible. Global command palette, project switcher, system connection state and contextual help. One persistent “needs attention” entry for blocked decisions, not a notification storm.

### Overview screen
Header: project, branch, controller connection and last refresh. Primary action: create task or complete setup (context dependent). Top metrics: verified/total scope, running workers, ready reviews, blocked tasks. Progress denominator comes from authoritative approved task scope; show unknown if scope missing. Main area: workstream table and orchestration flow, with right inspector for next actions and current architect. Lower area: recent event timeline, resource history and provider availability. No fabricated values. Clicking metrics drills into filtered evidence. Default view should remain usable at 1280x800.

### Tasks and review
Table defaults: ID, title, phase, dependencies, owner, state, age, evidence. Filter/sort/search; saved views; row actions only when authorised. Board is optional, graph and accessible list are alternative views. Review workspace: spec and acceptance checklist, diff, test output, evidence links, merge readiness, explicit approve/request changes controls and audit history. An implemented task is not verified until review and test gates pass. Preserve errors and blockers with next action.

### Agent and provider pages
Agent details: role, current task, tool/model, status freshness, session/attempt ID, elapsed time, last meaningful activity, resource sample, output, safe actions. Separate active, standby, blocked and archived; archive completed integrated workers without losing transcripts/worktrees. Show live lease epoch, current holder, next candidate, quota reset in local timezone + UTC tooltip, last successful probe and handover refusal reason. Avoid permanent “working” badges without fresh evidence. Commands for pause, resume, cancel or archive must honor backend permissions; confirm destructive actions and explain consequences.

### Onboarding and setup
Guided flow: environment check → connect existing tools/providers → select project → choose safe role/worker defaults → create first task → observe results. Every step has plain language, optional advanced fields, validation, retry, back and save/resume; never silently modify credentials or provider configuration. Provide a read-only diagnostics path if setup fails. Show free-only routing and cost boundaries honestly.

## 07. Graphs, charts and AI conversations
### Orchestration graph
Use a directed, zoomable, pannable graph with stable node positions and meaningful grouping. Nodes: owner goal, architect, task, worker, review, verified result, provider; edges: assigned-to, depends-on, review, recovery/handover. Edge labels and legends distinguish meanings; use animated edge motion only for real current activity, never imply work from decorative animation. For larger graphs, collapse branches, search and focus neighbors. No layout jumps during updates; preserve selection/viewport. Keyboard-accessible node list and table alternatives are mandatory. Evaluate React Flow only if appropriate under current dependency policy; its accessibility guidance is a reference, not an instruction to add a package.

### Operational chart catalog
| Chart | User question | Required evidence |
|---|---|---|
| Stacked task bars | What remains by workstream? | Current scope, task state, filters |
| Throughput line | How many verified tasks over time? | Verified timestamps, time range |
| Worker state timeline | Where are workers waiting? | State intervals, unknown gaps |
| Provider quota meter / timeline | Who can work and when? | Provider-reported limits, timestamps, reset, unknown state |
| CPU/RAM/thermal line | Can more workers launch? | Real sampled units, thresholds, stale indication |
| Recovery timeline | Did leadership transfer? | Lease epochs, evidence, acknowledged events |

Use SVG or existing chart library; no new library solely for decorative graphs. Explicit axes, units, timeframe, legends, empty/loading/error/stale states, data table alternative and keyboard/tooltips. Do not invent smooth trends for missing observations or use percentages without denominators. Sampling may be throttled; no model calls for routine charts.

### Chat and agent interaction
Conversation is task-scoped and role-labelled (Owner, Architect, Worker, System). Split view with task context and evidence inspector. Structured blocks for messages, tool output, command results, diff, approval request, failure and handover. Long logs collapsed by default, expandable and searchable. Display timestamps, model/tool, message delivery state, and error recovery. Composer distinguishes steer agent, create task, and shell command; preview target role/scope. Show attachment handling only when supported. Confirm consequential actions through real backend authorisation. Streaming updates do not steal scroll or focus; offer jump to latest, cancel if supported, and retry only when safe. Never present simulated agent messages as actual events. Chat should complement the task register, not replace it.

## 08. Terminal UI — DevWeft Mission Control
Take Agent Manager's project tree, persistent sessions, grouped workers, split panes and keyboard-first control as baseline. Extend with task lifecycle, actual provider availability, actionable reviews, leadership history and clean archive management. Aim for measurable improvements, not unsupported claims of superiority.

### Proposed screen layout
At >=120 columns: top header (project, branch, controller, lease holder/epoch), left project/agent/task tree 28–36 columns, main live session/output or task/review panel, optional right inspector 28–34 columns, bottom contextual keys and resource strip. At 80–119 columns hide inspector by default; below 80 use single-view navigation. Minimum supported viewport target 80x24, verify 120x30 and 160x48; gracefully handle smaller terminals. Resizing never loses selected item or active session.

Views: Overview, Tasks, Agents, Providers, Review, Activity, Setup, Settings. Search and command palette, tree expand/collapse, filters, focus mode, raw terminal attach/detach where backend supports it. Review diff shows per-file/hunk navigation and evidence. Provider table displays status, reset date/time, next check, source and verification age. Finished integrated workers go to archive view, not active list. Empty groups disappear when safe. Distinguish session closed from task done and preserve audit history. Resource bar includes CPU, RAM, optional temperature, and sample age; unknown values show `--`.

### Proposed keymap (check existing conflicts; maintain actual bindings in Help)
| Key | Purpose |
|---|---|
| Tab / Shift+Tab | Cycle panes |
| Up/Down or j/k (navigation mode) | Select item |
| Enter | Open selected item / focus |
| Esc | Close overlay / return one level |
| / | Search current view |
| : | Command palette |
| ? | Contextual help |
| 1–8 | Switch main views in navigation mode |
| f | Toggle focus mode |
| r | Review selected task (navigation mode only) |
| q | Exit UI, not terminate running workers |

Never intercept ordinary typing in a focused agent or shell. Detect conflicts with tmux, terminal emulator, OS and existing bindings; provide configurable detach action. Destructive commands use explicit confirmation and authority checks. Support keyboard-only interaction; mouse is optional. Respect NO_COLOR, terminal truecolor/256/16-color capability, light/dark themes, ASCII fallback and screen-reader-friendly plain CLI output. Avoid emoji width dependencies. Preserve readable contrast on user terminal background; do not require Nerd Fonts.

Terminal motion is state-driven: brief spinner only during real pending operations; no busy animation on idle panes, no blinking status or continuously repainting full screens. Batch updates with bounded refresh; keep input latency responsive. Resource/notification updates should never require AI inference. Verify with actual PTY interaction and resizing, not screenshots alone.

## 09. Motion & interaction language
| Token | Duration | Example |
|---|---|---|
| instant | 0ms | Focus, keyboard state, reduced motion |
| fast | 120ms | Hover/press |
| normal | 180ms | Tabs, tooltips |
| panel | 240ms | Drawer, inspector |
| reveal | 320ms | Nonessential entry |
| hero | 650ms | Marketing-only intro |

Easing: standard cubic-bezier(.2,.8,.2,1), exit ease-in. Prefer opacity/transform; avoid large layout animations and animation on every row. Graph flow animation only on active edges with pause controls; stop when hidden, disconnected or reduced motion. Never delay necessary feedback for visual effects. Honor prefers-reduced-motion, keep all functionality available without animation. Motion library optional; native CSS first, existing approved tooling second. No gratuitous 3D/parallax in the workspace.

## 10. Accessibility, security and performance gates
Target WCAG 2.2 AA across website and Web UI. Validate 4.5:1 normal text, 3:1 large text and relevant non-text UI boundaries, visible focus, focus not obscured, keyboard order, semantic landmarks, labels, dialog focus return, 200% zoom/reflow, reduced motion, accessible error messages and non-color status encoding. Test at 320, 390, 768, 1024, 1280, 1440px. Run axe plus manual keyboard and screen-reader smoke checks; automated checks alone cannot establish conformance. TUI accessibility requires plaintext alternative and no-color mode. Respect user preferences and locale/timezone. Never expose API keys, full credential-bearing URLs, private filesystem paths or unredacted logs in marketing/demo captures. Require backend authorisation and accurate disabled/denied states; no UI that silently circumvents approval.

Target fast first interaction, no unnecessary background work, bounded log buffers and virtualization where measured necessary. Preserve keyboard/scroll focus during streaming; test real datasets and slow/disconnected controller. Lazy-load heavy graph/chat views where appropriate. Measure baseline and after changes on the existing Ubuntu laptop; report actual metrics rather than claiming targets were met.

## 11. Implementation sequence for Claude and OpenCode
1. Inspect existing website/Web UI/TUI, actual routes and components, existing tokens/assets, ADRs, OpenSpec, installed package and screenshots. Identify compatibility constraints and create a scoped OpenSpec change using the existing workflow.
2. Adopt a single token source; map it to CSS, component theme and TUI color/status adapter. Do not build competing design systems. Obtain approval for any needed new dependency.
3. Inventory user journeys and existing functionality. Define low-fidelity layouts, then high-fidelity visual prototypes for onboarding, Overview, Task review, Agent/Provider views and TUI Mission Control. Validate with real users or owner review; continue independent work without waiting.
4. Implement shared components first, Web UI routes in dependency order, then coordinated TUI improvements. Work in isolated OpenCode tasks and review integration. Keep temporary branches scoped; preserve branch policy.
5. Rebuild marketing site from same tokens and real installed product imagery. Keep the website branch aligned via approved synchronization. Replace illustrative screenshots with real captures before publication.
6. Package and install the actual integrated revision using the supported user-local mechanism. Open real TUI and browser. Keep stable local preview links and give owner exact verified launch commands.
7. Run Playwright on installed Web UI and website, keyboard/responsive/accessibility/visual regression tests, real PTY interactions, task/provider/recovery flows and performance checks. Record pass/fail/evidence per task; fix and retest. Verify no paid fallback or provider/auth changes.
8. Review with owner. Maintain task register, design guide revision and acceptance evidence; stop/archive completed integrated workers. Do not publish without owner approval.

### Definition of done
Shared tokens; both themes; actual launchable install; responsive website and app; keyboard-first TUI; real user journeys; accurate state/evidence mapping; graphs and chat linked to actual backend; motion accessibility; no major defects; all applicable OpenSpec and CI checks; screenshot/trace/PTY evidence from integrated revision; known limitations explicitly documented. This guide sets targets, not verified implementation status.

## 12. Research references
Reviewed December 13, 2026. Inspirations are references for patterns, not copies or endorsement; exact product features can change.
- Linear UI refresh — scanability and navigation: https://linear.app/changelog/2026-03-12-ui-refresh
- Vercel Geist — accessible tokens and typography: https://vercel.com/geist/introduction
- Raycast — product-led marketing: https://www.raycast.com/
- Agent Manager — persistent sessions and grouped agent management: https://agent-manager.dev/docs/ and https://github.com/YoanWai/agent-manager
- Warp — structured terminal blocks and agent interactions: https://www.warp.dev/blog/block-model-behind-warps-agentic-development-environment and https://docs.warp.dev/agents/
- Lazygit — discoverable keyboard controls: https://github.com/jesseduffield/lazygit/blob/master/docs/keybindings/Keybindings_en.md
- Grafana — state timeline and operational charts: https://grafana.com/docs/grafana/latest/visualizations/panels-visualizations/visualizations/state-timeline/
- React Flow accessibility: https://reactflow.dev/learn/advanced-use/accessibility
- Motion accessibility: https://motion.dev/docs/react-accessibility
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
- Core Web Vitals: https://web.dev/articles/vitals (reference for proposed performance budgets)
