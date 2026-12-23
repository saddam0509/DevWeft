# One-click merge into main

## Why
Owner decision 2026-12-23: "add the one-click merge into main button." The web-only journey ended with the person running a git command; a confirmed button is simpler (ADR-028 amendment 2026-12-23; PRD DW-003, DW-024).

## What Changes
- `POST /v1/projects/:id/merge-integration` (local human, approve scope): merge `ai/integration` into the target branch — fast-forward or merge commit in the checkout when the target is checked out (refused with tracked changes), plumbing otherwise; conflicts refused before writing; then approve every integrated task whose merge is in the target.
- Task page merge step: primary "Merge into <target>" with an inline confirmation; the manual git route stays behind "Merge by hand instead".

## Impact
- web-ui spec (ADDED); packages/devweft/src/checkout/merge-integration.ts, cli/serve.ts, api/api.ts; packages/web/src/merge-step.tsx, approvals-view.ts; ADR-028 amendment.
