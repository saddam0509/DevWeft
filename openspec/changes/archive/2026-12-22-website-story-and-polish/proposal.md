## Why

The owner reviewed the `site/` website (2026-12-22) and asked for fixes in a set order: false claims first, then the builder's story, the free-AI method, learning, limits and continuity, free gateways, install and small layout fixes, with a premium, restrained look (glass, motion) and no AI slop.

The current home page overclaims: it says "Claude Code, Codex, Cursor and others under one controller" and the hero board shows Codex building a task. In the product today, task workers run through OpenCode (`packages/devweft/src/execution/index.ts`, `opencodeDefinition`), plus any command-line agent the owner registers with `devweft agents add`. Claude Code, Codex, Gemini CLI, Grok and Cursor are detected, and their limit messages are recognised for the architect and fallback (`architect/profiles.ts`).

## What Changes

- **Credibility:** the hero board, home copy and docs say only what the product does. The architect is Claude Code with Codex as its backup. Workers are OpenCode on a free route, a free tier or a local Ollama model.
- **New home sections:** "Why this exists" (the builder's story), "The method" (before/after: one big request versus spec, small checked tasks, free agents and review), "Learning" (the first mission, its ten chapters, the five mapped paths), "When a limit hits" (pause, next model, architect backup, resume) and "Free gateways" (OmniRoute, Magpie, Ollama, LM Studio detected; any OpenAI-compatible gateway added with `devweft providers add --kind custom`).
- **Install:** the alias is named `devweft`, the real command name (`packages/devweft/package.json` `bin`), and every page uses `devweft` instead of `dw`.
- **Visual polish:** frosted header, slowly moving brand aurora behind the hero, glass panels with solid fallbacks, staggered reveals, a live hero story, an animated method diagram, a sliding tab indicator, gentle card tilt and screenshot parallax. All of it rests in its final state under reduced motion.
- **Phones:** starter-setup tabs become one horizontal scroll row. The hero headline takes at most three lines at 390px.

## Capabilities

### New Capabilities

- `website`: honest product claims, the story sections and the motion rules for the `site/` website.

## Impact

- **Code:** `site/` only (pages, components, styles, scripts, docs content).
- **Dependencies:** none added. The site uses CSS and small vanilla TypeScript.
- **Media:** the existing screenshots and recording file names stay. The architect supplies fresh captures later.

## Traceability

- **PRD:** DW-001, DW-003, DW-005, DW-007, DW-010, DW-021, DW-024.
- **ADRs:** ADR-028, ADR-035, ADR-036, ADR-040.
- **DESIGN.md:** §05, §09, §10.
- **GitHub issue:** none. **EXECUTION.md scenarios:** website build and link check.

## Out of scope

- Publishing or hosting the site.
- New screenshots or recordings.
- Invented quotes, metrics, testimonials or third-party logos.
