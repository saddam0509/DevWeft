# Tasks

## 1. Social preview metadata

- [x] 1.1 Add Open Graph (`og:title`, `og:description`, `og:type`) and Twitter Card (`twitter:card`, `twitter:title`, `twitter:description`) meta tags to `packages/website/index.html`, with `og:description` identical to the existing `meta name="description"` content and no free-forever claims. Verify: `rg 'og:description|twitter:card' packages/website/index.html` shows the tags; descriptions match.
- [x] 1.2 Extend `packages/website/test/landing.test.ts` with assertions for OG/Twitter tags, description equality, no free-forever strings in those tags, and no third-party script src. Verify: `npm run website:test` passes including the new cases.

## 2. CI gates

- [x] 2.1 In `.github/workflows/ci.yml` check job, after Web UI tests, add steps `npm run website:test` and `npm run website:build` (names clarifying marketing package; no publish/deploy). Verify: workflow YAML contains both commands and no pages/deploy action for website.
- [x] 2.2 Add a landing (or adjacent) test that reads `.github/workflows/ci.yml` from the repo root and asserts both `website:test` and `website:build` appear, and that no `peaceiris/actions-gh-pages` / `cloudflare/pages-action` / `actions/deploy-pages` string appears. Verify: `npm run website:test` green.

## 3. ROADMAP evidence

- [x] 3.1 Update `ROADMAP.md` website/brand completion-matrix row: current evidence cites M13 package + archive + living `website` spec + CI gates from this change; acceptance still lists owner publication and installed visual checks. Verify: matrix row no longer says "Implementation evidence pending".

## 4. Validation

- [x] 4.1 Run `npm run website:test`, `npm run website:build`, and `openspec validate m13-website-ci-og-metadata --strict`. Verify: all exit 0.
- [x] 4.2 Leave PROJECT-STATUS.md / SESSION-HANDOVER.md updates for the architect after review (worker must not edit them). Verify: those files unchanged in the worker worktree.

## Workflow follow-up

- Architect: create GitHub issue, IMPL/REVIEW tasks, worktree from `docs/foundation`, archive after review, merge, push, close issue.
