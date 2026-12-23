# Add behaviour with JavaScript

Goal: handle the form, keeping the rules separate from the screen.

## The idea

Put decisions in small **pure functions** (same input, same output, no page access). Put page updates in another file. Pure functions are easy to test.

## Steps

1. Create `requests.mjs`:

```js
export function addRequest(list, rawTitle) {
  const title = rawTitle.trim();
  if (title === '') return { list, error: 'Type a book title.' };
  if (list.some((t) => t.toLowerCase() === title.toLowerCase())) {
    return { list, error: 'That book is already requested.' };
  }
  return { list: [...list, title], error: '' };
}
```

2. Create `app.mjs`:

```js
import { addRequest } from './requests.mjs';

let requests = [];
const form = document.querySelector('#request-form');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = form.elements.title;
  const result = addRequest(requests, input.value);
  requests = result.list;
  document.querySelector('#message').textContent = result.error || 'Request added.';
  document.querySelector('#requests').replaceChildren(...requests.map((t) => {
    const item = document.createElement('li');
    item.textContent = t;
    return item;
  }));
  if (!result.error) input.value = '';
});
```

3. Modules do not load from `file://`. Create `serve.mjs`:

```js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const files = { '/': 'index.html', '/style.css': 'style.css', '/app.mjs': 'app.mjs', '/requests.mjs': 'requests.mjs' };
const types = { html: 'text/html', css: 'text/css', mjs: 'text/javascript' };

createServer(async (req, res) => {
  const name = files[req.url];
  if (!name) return res.writeHead(404).end('Not found');
  res.writeHead(200, { 'content-type': types[name.split('.').pop()] });
  res.end(await readFile(name));
}).listen(8080, '127.0.0.1', () => console.log('http://127.0.0.1:8080'));
```

4. Run `node serve.mjs` and try the page.

## Evidence

Verify checks that `requests.mjs` exists. Enter `requests.mjs`.

## Common mistakes

- `innerHTML` with user text, which lets typed markup run. Use `textContent`.
- Forgetting `preventDefault()`, so the page reloads and the list vanishes.
- A server that serves any path it is given. Here only four named files are allowed.

## Recap

Logic in functions, page updates in the event handler.
