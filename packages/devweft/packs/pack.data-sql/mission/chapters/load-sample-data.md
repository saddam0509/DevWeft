# Load synthetic data

Goal: build the database from scripts so you can recreate it at any time.

## The idea

A database you edited by hand cannot be rebuilt. Keep structure and sample data in files. Node includes SQLite in `node:sqlite`, so nothing needs installing.

## Steps

1. Create `seed.sql` with invented rows:

```sql
INSERT INTO members (name, email) VALUES
  ('Member A', 'a@example.test'),
  ('Member B', 'b@example.test'),
  ('Member C', 'c@example.test');
INSERT INTO bikes (label) VALUES ('Blue'), ('Red');
INSERT INTO loans (member_id, bike_id, out_date, back_date) VALUES
  (1, 1, '2026-03-01', '2026-03-03'),
  (2, 1, '2026-03-05', NULL),
  (1, 2, '2026-03-06', '2026-03-06');
```

2. Create `db.mjs`:

```js
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

export function openClub() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(readFileSync('schema.sql', 'utf8'));
  db.exec(readFileSync('seed.sql', 'utf8'));
  return db;
}
```

3. Try it: `node -e "import('./db.mjs').then(m => console.log(m.openClub().prepare('SELECT * FROM loans').all()))"`. Some Node versions print an "experimental" warning; that is fine.

## Evidence

Verify checks that `db.mjs` exists. Enter `db.mjs`.

## Common mistakes

- Real email addresses. `example.test` can never receive mail.
- Forgetting `PRAGMA foreign_keys = ON` when your SQLite has it off, so orphan rows slip in.
- Inserting loans before the members they refer to.

## Recap

Scripts make data repeatable, and repeatable data makes tests possible.
