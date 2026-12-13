## Why

Owner review and the brand guide (`brand-guide.html` #webui, DESIGN.md §06 Overview screen) show a "Current architect" block in the Overview inspector. The product already stores a per-project leadership lease, but the dashboard does not expose it (MM-14).

## What Changes

- `GET /v1/dashboard` gains `architects[]`: one entry per project with a leadership lease row (holder, epoch = lease token, expiresAt, renewedAt, live).
- The Overview inspector shows a "Current architect" panel between Needs attention and Provider health, with an honest empty state and an optional field for older controllers.

## Impact

- Code: `packages/devweft/src/cli/serve.ts` (dashboardView), `packages/web/src/dashboard.ts`, `dashboard-view.tsx`, `styles.css`.
- Specs: web-ui (ADDED requirement). Read-only; no new dependency.
