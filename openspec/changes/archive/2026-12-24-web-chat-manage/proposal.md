# Web chat management

## Why
Owner review (2026-12-24) of the rebuilt Chat page (`#/p/<project>/chat`): "Need chat conversation renaming option, delete option as well." The assistant avatar used a generic bot icon instead of the DevWeft logo, and the new chat screens used slightly different colours from the rest of the app. Follow-up review items: a reload lost the open chat, and Retry after a provider error stored the user message twice. Traces to PRD DW-021 (web UI), DW-011 (free-only cost policy), ADR-019 (inert rendering), ADR-020 (brand) and ADR-036 (OpenSpec).

## What Changes
- Additive API: `POST /v1/ideation/sessions/:id/title` renames a chat (1–120 characters after trim, else 400; unknown 404).
- Additive API: `DELETE /v1/ideation/sessions/:id` deletes a chat and its messages in one transaction (unknown 404). Files already written to the project (BRS, OpenSpec change) are never touched.
- `POST /v1/ideation/sessions/:id/messages` does not store the user turn again when it repeats the last, still-unanswered user turn (Retry after a provider error).
- Web: every chat in the list has Rename and Delete buttons. Rename edits the title inline (Enter or blur saves, Escape cancels). Clicking the thread title also renames. Delete asks for confirmation inline (no browser dialog), says that saved BRS and OpenSpec files are kept, and opens New chat when the deleted chat was open.
- Web: the open chat is in the URL (`#/p/<project>/chat/<sessionId>`), so reload and Back reopen it; `#/p/<project>/chat` still opens a new chat.
- Web: assistant avatar and empty state use the DevWeft logo mark (the shell's `BrandIcon`); the chat styles use the app's design tokens only, and the user bubble uses the primary-button colour.

## Impact
- Specs: web-ui (ADDED chat management, chat URL, chat brand and tokens), client-api (ADDED ideation rename, delete, retry without duplicate).
- Code: packages/devweft/src (store/store.ts, ideation/seam.ts, api/api.ts and tests); packages/web/src (ideation-panel.tsx, ideation.ts, main.tsx, styles.css chat block) and test/chat-workspace.test.ts.
- No new dependency; no schema migration.
- GitHub issue: owner design review 2026-12-24 (to file).
