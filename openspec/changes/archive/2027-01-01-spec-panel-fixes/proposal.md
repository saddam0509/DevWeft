# Spec panel fixes

## Why
Users of the web Chat & spec panel got stuck (owner report, 2027-01-01): Save requirements refused because DevWeft's own draft files counted as "unrelated" dirty files; Draft OpenSpec change refused when the change existed with no way forward; a failed validation showed no reason; `<br>` in model tables showed as literal text. Traces to PRD DW-003, DW-010; ADR-036, ADR-019.

## What changes
- Saving the BRS commits this chat's own uncommitted draft (`openspec/changes/<slug>/`) with it; truly unrelated dirty files still refuse and are named.
- Draft OpenSpec change honours "Overwrite existing" and redrafts; without it the refusal says how to continue.
- A failed validation shows openspec's first 10 output lines in the panel.
- Chat Markdown renders `<br>` as a line break; all other HTML stays escaped.

## Impact
packages/devweft/src/ideation/seam.ts, packages/devweft/src/api/api.ts (route passes `overwrite`), packages/web/src/{api.ts,ideation.ts,ideation-panel.tsx,chat-markdown.ts}; tests in ideation.test.ts and web/test/chat-workspace.test.ts.
