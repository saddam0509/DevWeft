## 1. API
- [x] 1.1 Store `renameIdeationSession` and `deleteIdeationSession` (one transaction); seam `renameSession` / `deleteSession`; routes `POST /v1/ideation/sessions/:id/title` and `DELETE /v1/ideation/sessions/:id`
- [x] 1.2 `sendMessage` does not re-store an unanswered identical last user turn (Retry)
- [x] 1.3 Tests: rename validation and 404, delete removes messages and keeps project files, retry without duplicate, route pass-through and auth

## 2. Web
- [x] 2.1 Chat list Rename (inline) and Delete (inline confirm); rename from the thread title
- [x] 2.2 Open chat in the URL (`#/p/<project>/chat/<id>`), followed on reload and Back
- [x] 2.3 DevWeft logo for the assistant avatar and empty state; chat CSS on design tokens; user bubble in the primary-button colour
- [x] 2.4 Tests: chat URL round trip, brand avatar, no browser dialogs, token-only chat colours
- [x] 2.5 Lead architect verifies in Chrome (dark and light) — 2026-12-24: rename, delete, logo, URL reopen, light theme checked
