## 1. API
- [x] 1.1 Store `updateIdeationSessionRoute`; seam `updateRoute` (create's parse + free-only gate); `POST /v1/ideation/sessions/:id/route`
- [x] 1.2 Tests: seam switch keeps messages, paid refusal stores nothing and calls no provider, unknown 404; route pass-through

## 2. Web
- [x] 2.1 Safe token-to-React chat Markdown with code blocks (language, Copy, horizontal scroll)
- [x] 2.2 Pure chat helpers: composer keys, chat filter, route matching, title and slug, spec step messages
- [x] 2.3 Workspace layout: chat list, thread, composer with model picker, Spec panel; responsive drawers; thin scrollbars; dark and light
- [x] 2.4 Tests for Markdown safety, helpers and layout CSS
- [x] 2.5 Lead architect verifies in Chrome (dark and light, 1440 / 1024 / 390) — 2026-12-24; fixed the narrow layout (0-width thread) and mid-width spec drawer
