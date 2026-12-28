## 1. Fix

- [x] 1.1 Host global `core.excludesFile` passed to the leftover commit (`cli/serve.ts`); test in `cli/serve-attempt-exit.test.ts` (fails without the fix)
- [x] 1.2 TUI client keeps `skipped`; `mergeToast` names unapproved tasks (`tui/workspace/client.ts`, `tui/workspace/app.ts`); test in `tui/workspace/keys.test.ts`
