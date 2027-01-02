# Design: checks-ui-fixes

- `PUT /v1/projects/:id/checks` already accepts an empty list and the store then clears the confirmation, so this is web only.
- In `web/src/project-checks.ts`, when the saved list is non-empty and no drafts remain, the save button is enabled and reads **Turn off checks**. On success the message is `Automatic checks are off.` With nothing saved and no drafts it stays disabled.
- Add scoped classes in `web/src/styles.css` using existing spacing tokens. Output `pre` elements wrap (`white-space: pre-wrap; overflow-wrap: anywhere`) and scroll vertically past a bounded height. Shared `.qs-row` rules stay unchanged so other cards are unaffected.
- No platform differences. No ADR conflict.
