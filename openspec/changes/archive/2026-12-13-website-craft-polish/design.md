# Design

## Context

See `proposal.md` — Why. M14 left a working hash SPA under `packages/website` with locked pine/ochre DESIGN.md, eight routes, TerminalStage (static lines + CSS cursor), ArchitectureDiagram (hover/focus steps), and real product PNGs. Gaps: thin terminal education, PlaceholderPage still in tree, duplicated `.placeholder-panel` CSS, provider/platform pages mostly static copy, craft below the owner’s developer-tool bar. Constraints unchanged: ADR-019 React/Vite, ADR-029 private marketing package (not SEA), ADR-035 no telemetry/Google Fonts, ADR-028 no new dependency without owner approval, ADR-021/023 vision-honest provider and OS claims.

## Goals / Non-Goals

**Goals:**

- Raise craft and interactivity inside the locked token system so the site teaches what / whom / how / why with progressive terminal + interactive provider/platform/architecture surfaces.
- Delete dead placeholder scaffolding and CSS merge residue.
- Keep deterministic `website:test` / `website:build` green; encode new behaviours in tests.
- Continue website-only work on `website/premium-redesign`, then merge into `docs/foundation`.

**Non-Goals:**

- New npm dependencies, animation libraries, GIF CDNs, analytics, or font CDNs.
- Redesigning brand colours away from pine/ochre or inventing a second design system.
- Public host publication; product `packages/web` or SEA changes.

## Decisions

1. **Progressive terminal via CSS + minimal React, not GIF**  
   Prefer CSS staggered `@keyframes` on `.terminal-line` (or a tiny `useEffect` line index) with a `data-motion="static"` / `prefers-reduced-motion` path that shows all lines. Alternative considered: hosted GIF — rejected (ADR-035, third-party, offline broken). Alternative: canvas typing — rejected (overkill, harder a11y).

2. **Provider lanes as pressed buttons updating one detail panel**  
   Mirror ArchitectureDiagram’s aria-pressed + `aria-live` pattern for free / subscription / metered / local. Dynamic worker selection copy cites unknown-price=paid; no free-forever promise. Alternative: tabs library — rejected (new dep).

3. **Platforms as structured honesty matrix**  
   Three OS columns/cards with isolation level callouts; Windows explicitly L0 / reduced. Interactive highlight optional; keyboard focus required.

4. **App-frame chrome without fake metrics**  
   Optional status strip (“local · loopback”) and muted live pulse CSS on frames wrapping real PNGs. Never invent uptime/user/star numbers.

5. **Delete PlaceholderPage + unused placeholder CSS**  
   Router already points at real pages; remove module and both duplicated `.placeholder-panel` blocks (M14 merge residue around styles.css ~395 and ~1055).

6. **No new dependencies**  
   Stay on React 19 + Vite already in the website package. Motion is CSS-first.

7. **Branch strategy**  
   Implement on `website/premium-redesign` worktrees (website-only), push that branch, merge reviewed result to `docs/foundation`. Do not touch `main`.

8. **Skills for workers**  
   Mandatory: `frontend-ui-engineering` (compatible), OpenSpec apply when ticking tasks, `graphify` only if exploring product packages for claim accuracy. Do not enable taste-skill Stop hooks — DESIGN.md is the deal. Anti-slop: no violet, no emoji decoration, no pill CTAs, no invented metrics.

## Risks / Trade-offs

- [Risk] Progressive reveal fails a11y → Mitigation: full static content in reduced-motion; `role="img"` / aria-label summarises the sequence; never rely on colour alone.
- [Risk] Workers reintroduce PlaceholderPage or fake metrics → Mitigation: tasks name exact files; tests assert no placeholder panel and no star/testimonial strings; DESIGN.md anti-slop checklist in task acceptance.
- [Risk] CSS merge duplicates again → Mitigation: single styles.css edit task; grep for `.placeholder-panel` must be empty after delete.
- [Risk] Hallucinated product claims → Mitigation: copy MUST cite VISION.md/README only; worker briefs paste the messaging spine from DESIGN.md.

## Migration Plan

1. Propose/approve this change (lease holder).
2. Fast-forward / create website worktrees from `website/premium-redesign` (synced to foundation tip as needed for website files only).
3. Parallel OpenCode IMPL tasks (hygiene / terminal+home / interactive explainers / tests+DESIGN).
4. Architect review → `website:test` + `website:build` + `openspec validate website-craft-polish --strict`.
5. Push `website/premium-redesign`; merge into `docs/foundation`; archive OpenSpec; refresh status/handover.
6. Rebuild local preview on loopback for owner review. Rollback = revert merge commit on foundation; website branch tip remains recoverable.

## Platform notes

Marketing site is static HTML/CSS/JS — identical across Linux/macOS/Windows browsers. Product OS honesty (Windows L0) is **content**, not site runtime behaviour (ADR-023).

## Open Questions

None that block specs or tasks. Optional later (not M15): self-host Apache-2.0 IBM Plex woff2 under `public/fonts/` with licence notice.
