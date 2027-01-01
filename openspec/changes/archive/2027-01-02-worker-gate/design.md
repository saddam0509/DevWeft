# Design

- Lives in `scripts/ops/` beside `devweft_watchdog.py` and `check-boundaries.ts`; Node 24 TypeScript run directly (ADR-016), so CI needs no extra setup.
- Changed files: `git diff --name-only <base>...HEAD` plus untracked files; base is `dev` locally and the push base in CI.
- Tests for changed files: `x.ts` -> sibling `x.test.ts`, web `src/x.ts(x)` -> `test/x.test.ts` when present; falls back to the package test script.
- Allowed files: parsed from the `## Files allowed` section of WORKER-TASK.md (globs). Skipped in CI (no task file).
- Docs UI strings: bold `**…**` and quoted button text in changed `.md`/`.mdx` must appear in `packages/*/src` (exact, literal). An allow-list file covers command names and paths.
- Route check: every `segments: ['v1', …]` literal added to handlers must exist in the `api.ts` route table, and a test must call the path through `createApiServer` (string match on the path in a test file).
- Secret scan: reuse the controller leak-guard patterns (ADR-041 decision 2) via the public module export.
- Browser smoke: `devweft serve` with a temporary `--home`, sign-in link via `devweft ui --no-open`, Playwright Chromium visits each section in `sections.ts`, fails on `console.error`/page errors. Linux and Windows CI runners differ: smoke runs on Linux only.
- Watchdog: on a new or changed WORKER-REPORT.md it runs the gate once and sends one message; it never approves or changes claims (ADR-039).
