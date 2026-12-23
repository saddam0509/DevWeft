# Learn: show chapter lessons, briefs and glossary; wire interviews and mentor hints

## Why
Owner 2026-12-24: the learning path still has issues in web and terminal. Audit found: the mission view lists chapters only as check ids and evidence ids — the installed lesson text (chapters/*.md, ~3,500 words), stakeholder briefs and glossary are never shown, so a learner cannot tell what to do. Stakeholder interviews, mentor hints and research imports are shown as "not connected". The Packs summary shows "unknown" for staging and user data (PRD learning ids; product purpose: learning for juniors).

## What Changes
- Route `GET /v1/learning/projects/:projectId/missions/:missionId/content` returns `{ chapters: [{ id, title, markdown }], briefs: [{ id, title, markdown }], glossary: markdown|null }` read from the installed mission folder, size-bounded, path-confined.
- Web mission view: each chapter has Read lesson (expanded for the current chapter) rendered with the existing markdown renderer; a Briefs and Glossary section.
- Stakeholder interviews: "Interview" per brief starts a chat (ideation session) seeded with that synthetic brief so the learner interviews the role; labelled synthetic; uses the person's configured chat route; nothing else is sent.
- Mentor hints: "Ask mentor" on a chapter starts a chat seeded with the chapter goal that gives hints, not answers.
- Research imports: a learner note saved locally with the mission (untrusted, never sent to a model).
- The "not connected" notes are removed for what is wired; the Packs "unknown" figures show real sizes or are hidden.
- TUI Learn frame: Enter (or r) opens a scrolling lesson reader for the selected chapter; tabs for briefs and glossary; `i` interview, `m` mentor open the same chats.

## Impact
- Specs: learning-support (ADDED). Code: learning/missions-api.ts (+route registration), web learn-view.ts, learn-mission.ts, main.tsx wiring, api.ts; tui/model.ts Learn frame, tui/app.ts, cli/tui.ts learn source.
