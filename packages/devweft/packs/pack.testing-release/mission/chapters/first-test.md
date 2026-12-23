# Write your first automated test

Goal: replace "I tried it and it looked fine" with a check anyone can rerun.

## The idea

You maintain the price calculator of an invented community bakery. A test gives a function known input and states the expected answer. Write what **should** happen, then let the computer compare.

## Steps

1. Create `price.mjs`:

```js
export function total(items) {
  const cents = items.reduce((sum, i) => sum + i.cents * i.count, 0);
  return cents >= 2000 ? Math.round(cents * 0.9) : cents;
}
```

The rule: 10% off orders of 20.00 or more. Money is kept in whole cents to avoid rounding surprises.

2. Create `price.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { total } from './price.mjs';

test('adds items', () => {
  assert.equal(total([{ cents: 250, count: 2 }]), 500);
});

test('discounts at exactly 20.00', () => {
  assert.equal(total([{ cents: 2000, count: 1 }]), 1800);
});

test('no discount at 19.99', () => {
  assert.equal(total([{ cents: 1999, count: 1 }]), 1999);
});
```

3. Run `node --test`.
4. Change `>=` to `>`. Which test fails? Put it back.

## Evidence

Verify runs your test command. Enter `node --test`.

## Common mistakes

- Testing only easy middle values and missing the boundary.
- Copying the function's formula into the expected value, which repeats its bugs.
- Using decimals for money.

## Recap

Test the boundary on both sides. That is where bugs live.
