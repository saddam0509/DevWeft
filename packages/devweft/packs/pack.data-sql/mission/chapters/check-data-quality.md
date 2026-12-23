# Check data quality

Goal: find rows that are allowed by the structure but wrong in real life.

## The idea

Constraints cannot express everything. "A bike cannot be lent twice at once" spans several rows. A **quality check** is a query that should return nothing; any row it returns is a problem to look at.

## Steps

1. Add to `queries.mjs`:

```js
export function doubleLent(db) {
  return db.prepare(`
    SELECT bike_id, COUNT(*) AS open_loans
    FROM loans
    WHERE back_date IS NULL
    GROUP BY bike_id
    HAVING COUNT(*) > 1`).all();
}
```

2. Add a second open loan for bike 1 to `seed.sql`, run the check, and see it report the problem. Remove the row again.
3. Now stop it happening: add to `schema.sql`

```sql
CREATE UNIQUE INDEX one_open_loan_per_bike ON loans(bike_id) WHERE back_date IS NULL;
```

4. Try the bad insert again: the database refuses it.
5. Write `quality-notes.md`: each rule, who enforces it (database or query), and one rule you cannot enforce yet.

## Evidence

Verify checks that `quality-notes.md` exists. Enter `quality-notes.md`.

## Common mistakes

- Deleting bad rows without finding how they got in.
- Treating empty text and `NULL` as the same thing.
- Running checks once and never again. Put them in tests.

## Recap

Prevent what you can, detect the rest.
