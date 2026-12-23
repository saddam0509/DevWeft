# Tasks

- [ ] 1.1 Draft parser + bounds + escaping (packages/devweft/src/ideation/index.ts); tests: valid, malformed, oversized, hostile text
- [ ] 1.2 Renderer for proposal/design/spec/tasks from a parsed draft (index.ts); test: rendered change passes `openspec validate --strict` shape rules (fake validator + one real-CLI test if openspec is on PATH, skipped otherwise)
- [ ] 1.3 draftOpenSpec asks the route, falls back with reason, reports `drafted` (seam.ts); tests: fake reply ok / garbage / failure / policy refusal (no call)
- [ ] 1.4 Task sync sets objective + acceptance criteria from the draft (seam.ts); test: created tasks not held for missing detail
- [ ] 1.5 Web + TUI show "Drafted from the conversation" vs "Template draft — <reason>" (ideation-panel.tsx, tui workspace chat); tests
- [ ] 1.6 `openspec validate draft-from-conversation --strict`; PROJECT-STATUS.md and SESSION-HANDOVER.md
