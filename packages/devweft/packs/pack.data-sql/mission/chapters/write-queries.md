# Answer questions with queries

Goal: write clear queries with filtering, joins and grouping.

## The idea

Ask in plain words first, then translate. `SELECT` chooses columns, `FROM` and `JOIN` choose rows, `WHERE` filters rows, `GROUP BY` summarises.

## Steps

1. Create `queries.mjs`:

```js
export function bikesOut(db) {
  return db.prepare(`
    SELECT b.label, m.name, l.out_date
    FROM loans AS l
    JOIN bikes AS b ON b.id = l.bike_id
    JOIN members AS m ON m.id = l.member_id
    WHERE l.back_date IS NULL
    ORDER BY l.out_date`).all();
}

export function loansPerMember(db) {
  return db.prepare(`
    SELECT m.name, COUNT(l.id) AS loans
    FROM members AS m
    LEFT JOIN loans AS l ON l.member_id = m.id
    GROUP BY m.id
    ORDER BY loans DESC, m.name`).all();
}

export function loansFor(db, email) {
  return db.prepare(`
    SELECT l.out_date, l.back_date
    FROM loans AS l JOIN members AS m ON m.id = l.member_id
    WHERE m.email = ? ORDER BY l.out_date`).all(email);
}
```

2. Predict each result by reading the data, then run it and compare.
3. Change `LEFT JOIN` to `JOIN` and notice that Member C disappears. Change it back.

## Evidence

Verify checks that `queries.mjs` exists. Enter `queries.mjs`.

## Common mistakes

- `= NULL` never matches. Use `IS NULL`.
- Building SQL by joining strings with user input. Use `?` placeholders.
- `SELECT *` in application code, which changes meaning when columns change.
- `JOIN` when you needed `LEFT JOIN`, silently dropping rows.

## Recap

Say the question, write the query, check the answer by hand once.
