# Product screenshots refresh (R-J04, 2026-12-14)

The website's Overview, Tasks and command-palette images predated the
brand-guide redesign (R-H03 to R-H10). They were recaptured from the
integrated build (`79ff009`), 1440x900, dark.

- **Data:** the local test home from the real OpenCode end-to-end runs
  (`real-opencode-e2e-2026-12-13`): project `demo`, ten tasks that real
  agents ran through `omniroute/coding-free-fallback`, five reviewed and
  five awaiting review. No seeding or editing.
- **Capture:** headless Chromium (Playwright), a fresh one-time `devweft ui`
  link per capture. Tokens were never written to a file and no traces were kept.
- **Inspection:** every PNG was viewed before commit. None shows a token,
  an absolute home path, an email or a key. The Overview and Tasks pages
  show no file paths.

| file | shows |
| --- | --- |
| dashboard-1440-dark.png | Overview: tiles 5/0/5/0, orchestration flow, Workstream · demo (8 of 10), inspector |
| tasks-1440-dark.png | Tasks: ID, Title, State, Owner, Attempt, Updated, with ten one-line rows |
| command-palette-1440-dark.png | Ctrl+K palette over Tasks, with Projects and Agents sections listed |

Unchanged from R-J02: providers, settings and setup-detect, whose pages this work did not alter.
