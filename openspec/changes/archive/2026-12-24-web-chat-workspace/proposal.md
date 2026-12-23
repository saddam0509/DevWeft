# Web chat workspace

## Why
Owner review (2026-12-23): the project Chat screen (`#/p/<project>/chat`) is a form, not a chat. It should work like the Claude or ChatGPT apps: several chats, a model picker inside the chat, readable replies with formatted code. It should also do something those apps cannot: turn the conversation into a spec and tasks. Traces to PRD DW-021 (web UI), DW-011 (free-only cost policy), ADR-019 (inert rendering, strict CSP), ADR-020 (brand) and ADR-036 (OpenSpec).

## What Changes
- The Chat & spec page becomes a full-height workspace. On the left is a searchable chat list with a New chat button. In the centre is the thread: user and assistant bubbles, assistant Markdown rendered as React elements, and fenced code blocks with a language label, Copy button and horizontal scroll. A composer is pinned at the bottom: Enter sends, Shift+Enter adds a new line, and a provider/model picker pill shows the cost badge. On the right is a collapsible Spec panel with three steps: Save as BRS, Draft OpenSpec, and Validate & Sync Tasks. Each step shows its progress and result, and created tasks link to their task pages.
- A new chat is created on its first message, titled from that message, on the picked route.
- Additive API: `POST /v1/ideation/sessions/:id/route` switches an existing chat's adapter, model, base URL, command, cost class and policy. It uses the same parsing and free-only gate as session create. A refusal leaves the chat unchanged and makes no provider call.
- Below 900 px wide, the chat list and Spec panel collapse into toggled drawers. Every pane scrolls on its own with a thin, themed scrollbar.

## Impact
- Specs: web-ui (ADDED chat workspace, chat Markdown), client-api (ADDED ideation route switch).
- Code: packages/web/src (ideation-panel.tsx, chat-markdown.ts, chat-model.ts, ideation.ts, styles.css); packages/devweft/src (store/store.ts, ideation/seam.ts, api/api.ts).
- No new dependency: markdown-it (already a web dependency) is used for parsing only.
- GitHub issue: design review 2026-12-23 (to file).
