# Check accessibility

Goal: confirm that people who do not use a mouse, or cannot see the screen well, can use your page.

## The idea

Accessibility is part of "working". Basic checks take minutes and catch common problems. Automated tools help but cannot judge whether a page makes sense, so you also try it yourself.

## Steps

1. Put the mouse away. Use Tab, Shift+Tab, Enter and Space to add two books.
2. Watch the focus outline: it should always be visible and move in reading order.
3. Submit an empty field. The browser should explain the problem.
4. Submit a duplicate. The message appears in the `role="status"` paragraph, which screen readers announce.
5. Zoom to 200% and repeat.
6. If your browser has a built-in audit tool (for example Lighthouse), run it and fix what you understand.
7. Create `accessibility-notes.md` listing each check, the result, and anything you changed.

## Evidence

Verify checks that `accessibility-notes.md` exists. Enter `accessibility-notes.md`.

## Common mistakes

- Relying on colour alone to show an error; add words.
- Adding ARIA attributes to fix what a native element already does.
- Treating a high automated score as proof. It is only a starting point.

## Recap

Keyboard, zoom, visible focus and spoken status messages: four checks you can do on every page.
