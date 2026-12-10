## Why

ADR-019 chose a React 19 + Vite single-page UI served same-origin by the controller behind ADR-018 admission, and `devweft serve` already performs the one-time UI cookie bootstrap (`GET /ui?t=…` → `dw_session` cookie → redirect to `/`). Today the controller serves JSON/SSE only, so the bootstrap redirect lands on a 404 error envelope: there is no user interface at all. This change delivers the first slice of the living `web-ui` spec: a buildable SPA package, same-origin static serving behind the existing admission gate with a strict CSP, and the task, live-log and approvals views. Mermaid, the diff viewer and the remaining views land in later slices (see `design.md`).

## Traceability

- PRD: DW-003 (local dashboard), DW-021 (accessibility), DW-022 (security), DW-024 (management UI).
- ADRs: ADR-019 (web UI framework), ADR-018 (loopback API + admission + UI bootstrap), ADR-017 (single writer — serving is read-only).
- GitHub: #57.
- EXECUTION.md: scenario 8 (approval refusal reaches the user as the error envelope).
- Living spec: `web-ui` (this slice implements its admission, CSP, task/log/approval, failure-state and inert-content requirements in part; deferred scenarios are named in `design.md`).

## What Changes

- New workspace package `packages/web`: React 19.3.1 + ReactDOM 19.3.1 + Vite 8.4.2 + TypeScript, strict CSP-friendly build (no inline script/style) to `packages/web/dist`. All dependencies exact-pinned with licences recorded in `design.md`.
- The controller serves `packages/web/dist` same-origin behind the existing `admit()` gate (read scope; the one-time UI cookie bootstrap is unchanged) with a strict Content-Security-Policy (`default-src 'self'`, `script-src 'self'`, `connect-src 'self'`, no inline script/style, no eval, `frame-ancestors 'none'`). Serving happens only when the dist directory exists and contains `index.html`; when absent, behaviour is byte-for-byte the current API-only behaviour (404 error envelope).
- Views in this slice: task list and task detail (status, events), live logs with a virtualised list over the existing `GET /v1/events` SSE route, and an approvals list whose approve controls are absent without `local`/`approve` scope. Explicit failure states (controller unreachable, not admitted, empty) replace any blank screen or perpetual spinner.
- Markdown renders with raw HTML disabled (`html: false`) and links confined to http/https; all other untrusted content renders as text.
- Accessibility baseline in every view: landmarks (header/nav/main), labelled controls, ordered headings, visible focus, full keyboard operation, `aria-live` summaries for streamed events without focus theft.
- Root scripts `npm run web:build` and `npm run web:test`. The web package tests are not part of root `npm run check` and skip cleanly when web dependencies are not installed.

## Out of Scope

- Mermaid diagrams and the diff viewer (later slices; named deferred scenarios in `design.md`).
- Remaining views (projects, evidence, providers/accounts, skills, doctor) beyond the nav shell.
- Automated axe-core checks and Playwright browser tests (follow-up slices; OA-14 approved Playwright).
- Any change to the `/v1/` contract, admission rules, or the UI bootstrap flow.

## Owner Approval

Granted under the owner's 2026-12-10 core rule (`docs/operations/OWNER-ACTIONS.md`): new dependencies are exact-pinned, their licences recorded in `design.md`, installed only into this worktree, and no paid service is used.

## Capabilities

### Modified Capabilities

- `web-ui`: ADDED requirements for built-asset serving, admission + CSP on static responses, task views, virtualised SSE logs, the scope-gated approvals view, explicit failure states, and inert Markdown. No existing requirement text changes.
- `client-api`: no contract change — static serving reuses the existing `admit()` gate and error envelope.
