# Test the rules

Goal: prove the request rules work, without opening a browser.

## The idea

A test runs your function with a known input and checks the output. Node has a test runner built in, so there is nothing to install.

## Steps

1. Create `requests.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { addRequest } from './requests.mjs';

test('adds a trimmed title', () => {
  assert.deepEqual(addRequest([], '  Dune ').list, ['Dune']);
});

test('refuses an empty title', () => {
  assert.equal(addRequest([], '   ').error, 'Type a book title.');
});

test('refuses a duplicate, ignoring case', () => {
  assert.equal(addRequest(['Dune'], 'dune').list.length, 1);
});
```

2. Run `node --test`.
3. Break the duplicate rule on purpose, run again, and read the failure. Restore it.
4. Add one test of your own.

## Evidence

Verify runs your test command. When asked, enter `node --test`.

## Common mistakes

- Never seeing a test fail. A test that cannot fail proves nothing.
- Testing the page's wording everywhere, so every text change breaks tests.
- One giant test with many unrelated checks; the failure tells you little.
- Skipping the empty and duplicate cases and testing only the happy path.

## Recap

Happy path, edge case, refusal: three small tests catch most early bugs.
