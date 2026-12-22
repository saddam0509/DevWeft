## Context

The home page is static Astro output with about 116 KB of JavaScript, mostly the docs search. The home scripts are small vanilla modules (`board.ts`, `home.ts`, `site.ts`). Brand tokens come from `brand.tokens.json` through `site.css`.

## Decisions

- **Claims are checked against code.** Every product statement on the home page names behaviour that exists on `docs/foundation`: worker execution (`execution/index.ts`), custom agents (`cli/agents.ts`), limit recognition (`architect/profiles.ts`), account pause on a limit line (`cli/serve.ts`, provider stop detection), a limit pause that uses no retry (`controller/controller.ts` `limitPause`), architect hand-over and hand-back (`architect/failover.ts`), providers (`cli/providers.ts`), detection (`discovery/detect.ts`) and learning (`learning/path-catalogue.ts`, `learning/apartment-fixtures.ts`).
- **The section order follows the owner's story:** hero, why this exists, the method, how it works, see it run, when a limit hits, free gateways, starter setups, learning, who it's for, trust and status, get started.
- **Glass only where it does a job:** the sticky header, the hero board over the aurora, and the cards on dark bands. `backdrop-filter` sits behind `@supports`, and the fallback is the solid surface colour. Text stays on surfaces that are at least 60% opaque, so contrast stays at 4.5:1 or better.
- **Motion:** CSS transitions and keyframes, plus small scripts for the board story, the reveals, the tab indicator, tilt (fine pointers only) and parallax (transform only, frames only, never text). Under `prefers-reduced-motion` every element shows its final state.
- **Command name:** `devweft`, the package's `bin`. A source build gives it to you through an alias with that name, so the docs stay correct once a release installs the real command.

## Risks

- A product change could make a statement stale. Mitigation: the code references above are recorded in this change.
- Glass on older browsers falls back to solid panels.
