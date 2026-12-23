# Build a page with meaningful HTML

Goal: write a page whose structure makes sense before any styling.

## The idea

HTML describes meaning. A `button` can be pressed with the keyboard; a `div` styled like a button cannot. Headings, lists, tables and labels let browsers, search tools and screen readers understand your page for free.

You are building a "library book request" page for an invented school library.

## Steps

1. Create `index.html`:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book requests</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main>
    <h1>Book requests</h1>
    <form id="request-form">
      <label for="title">Book title</label>
      <input id="title" name="title" required maxlength="80">
      <button type="submit">Request book</button>
    </form>
    <p id="message" role="status"></p>
    <h2>Requested</h2>
    <ul id="requests"></ul>
  </main>
  <script type="module" src="app.mjs"></script>
</body>
</html>
```

2. Open it in a browser. It should be readable already.
3. Click the label text: the cursor should jump into the field.

## Evidence

Verify checks that `index.html` exists. Enter `index.html`.

## Common mistakes

- Using `div` for everything, then re-creating button behaviour by hand.
- Placeholder text instead of a `label`; it vanishes when you type.
- Skipping heading levels to get a certain size. Size is CSS's job.
- Missing `lang`, so screen readers may pronounce text wrongly.

## Recap

Choose the element for what it is, not how it looks.
