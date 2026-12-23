# Design the tables

Goal: turn a messy description into tables with clear keys and rules.

## The idea

An invented bike-share club lends bikes to members. A single spreadsheet repeats a member's name on every loan, so one typo creates a second "person". A **schema** stores each fact once: members, bikes, and loans that point to both.

A **primary key** identifies a row. A **foreign key** points to another table. **Constraints** make the database refuse bad data.

## Steps

1. Create `schema.sql`:

```sql
CREATE TABLE members (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);
CREATE TABLE bikes (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL UNIQUE
);
CREATE TABLE loans (
  id INTEGER PRIMARY KEY,
  member_id INTEGER NOT NULL REFERENCES members(id),
  bike_id INTEGER NOT NULL REFERENCES bikes(id),
  out_date TEXT NOT NULL,
  back_date TEXT,
  CHECK (back_date IS NULL OR back_date >= out_date)
);
```

2. In plain words, note why `back_date` may be empty: the bike is still out.
3. Store dates as `YYYY-MM-DD`, so text order equals date order.

## Evidence

Verify checks that `schema.sql` exists. Enter `schema.sql`.

## Common mistakes

- Copying the member's name into `loans`.
- No `UNIQUE` on things that must not repeat.
- Lists in one column (`"bike1,bike4"`); use one row per loan.
- Using the email as the key, then being unable to change it.

## Recap

One fact, one place. Let constraints enforce your rules.
