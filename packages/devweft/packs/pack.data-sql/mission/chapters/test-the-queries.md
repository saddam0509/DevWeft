# Test queries and rules

Goal: make sure your answers stay right as the data model changes.

## The idea

Each test builds a fresh in-memory database from your scripts, so tests never affect each other.

## Steps

1. Create `club.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { openClub } from './db.mjs';
import { bikesOut, loansPerMember, doubleLent } from './queries.mjs';

test('one bike is out', () => {
  assert.deepEqual(bikesOut(openClub()).map((r) => r.label), ['Blue']);
});

test('members with no loans are still listed', () => {
  assert.equal(loansPerMember(openClub()).length, 3);
});

test('the database refuses a second open loan', () => {
  const db = openClub();
  assert.throws(() => db.exec("INSERT INTO loans (member_id, bike_id, out_date) VALUES (3, 1, '2026-03-07')"));
  assert.equal(doubleLent(db).length, 0);
});
```

2. Run `node --test`. All three should pass.
3. Add a test that an unknown `member_id` is refused.

## Evidence

Verify runs your test command. Enter `node --test`.

## Common mistakes

- Sharing one database across tests, so order changes results.
- Expecting a row order without `ORDER BY`.
- Asserting only that "something came back".

## Recap

Schema, data, queries, checks and tests: all in files, all repeatable.
