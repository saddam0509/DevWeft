# Proposal — website-branch-only

## Why

The owner decided (2026-12-31) that the marketing website lives only on the `website` branch. Cloudflare Pages builds the live site (https://devweft.pages.dev/) from that branch's `site/` folder. A copy on `dev` and `main` drifts, doubles every site edit, and adds an Astro install and build to product CI.

## What changes

- Delete `site/` from `dev` (and so from `main` at the next fast-forward). The `website` branch keeps it unchanged.
- Remove the website steps from `dev`'s CI check job, the `website:build`/`website:test` root scripts, the `site/` ignore lines and the unused `WEBSITE_WORKSPACE_REL_PATH` constant in `scripts/release.ts`.
- README: link to the live site's Install page and the `website` branch; move the Setup screenshot it embeds to `docs/assets/readme/`.
- Specs: the website CI gate applies to the `website` branch; product branches carry no website code.

## Traceability

- PRD: DW-024. ADR: ADR-028, ADR-029. GitHub issue: none (owner instruction).
