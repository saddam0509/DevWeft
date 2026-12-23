# Style it for any screen

Goal: make the page comfortable on a phone and a large monitor with very little CSS.

## The idea

Browsers already lay out text well. Add only a few rules: a readable width, spacing, and clear focus. Start narrow, then add rules for wider screens only if needed.

## Steps

1. Create `style.css`:

```css
body { font-family: system-ui, sans-serif; line-height: 1.5; margin: 0; }
main { max-width: 36rem; margin: 0 auto; padding: 1rem; }
form { display: flex; flex-wrap: wrap; gap: 0.5rem; }
label { flex-basis: 100%; }
input { flex: 1; min-width: 12rem; padding: 0.5rem; font: inherit; }
button { padding: 0.5rem 1rem; font: inherit; }
:focus-visible { outline: 3px solid #1a5fb4; outline-offset: 2px; }
```

2. Reload. Shrink the window to phone width: nothing should scroll sideways.
3. Zoom to 200%. The form should wrap, not overlap.

## Evidence

Verify checks that `style.css` exists. Enter `style.css`.

## Common mistakes

- Fixed pixel widths such as `width: 800px`, which break phones.
- `outline: none` with no replacement, leaving keyboard users lost.
- Pale grey text on white. Aim for a contrast ratio of at least 4.5 to 1.
- Forgetting the `viewport` meta tag, so phones show a shrunken desktop page.

## Recap

A few fluid rules beat many fixed ones. Flexbox handles wrapping for you.
