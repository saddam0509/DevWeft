# Test the guards and report honestly

Goal: lock in the safety rules and state what your helper cannot do.

## Steps

1. Create `triage.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { triage, parseLabel } from './triage.mjs';
import { call } from './tool.mjs';
import { evaluate } from './evaluate.mjs';

test('unexpected text becomes other', () => {
  assert.equal(parseLabel('pizza'), 'other');
  assert.equal(parseLabel('Textile.'), 'textile');
});

test('a failing model is handled', async () => {
  assert.equal(await triage('x', async () => { throw new Error('limit'); }), 'other');
});

test('the tool refuses extra input', () => {
  assert.equal(call({ category: 'textile', delete: true }).isError, true);
});

test('evaluation counts misses', async () => {
  const report = await evaluate(async () => 'other');
  assert.equal(report.total - report.passed, report.misses.length);
});
```

2. Run `node --test`.
3. Write `model-report.md`: which model you tried (or "fake model only"), number of cases, passes, each miss, and when a person must check the answer.

## Evidence

Verify runs your test command. Enter `node --test`.

## Common mistakes

- Tests that call a live model, so results change and limits are used up.
- Claiming accuracy for a model you never ran.
- Hiding misses from the report.

## Recap

You have a checked prompt, guarded output, a narrow tool and a repeatable score.
