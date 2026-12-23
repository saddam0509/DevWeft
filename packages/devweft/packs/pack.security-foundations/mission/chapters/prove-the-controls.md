# Test the refusals

Goal: prove that the bad cases are refused, not only that good ones work.

## The idea

A security control without a refusal test can quietly stop working. Test what must **not** happen.

## Steps

1. Create `security.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hashPassword, checkPassword } from './auth.mjs';
import { can } from './access.mjs';
import { saveSheet } from './upload.mjs';

test('wrong password is refused', () => {
  const stored = hashPassword('practice-only-123');
  assert.equal(checkPassword('practice-only-124', stored), false);
});

test('a member cannot read another sheet', () => {
  assert.equal(can({ id: 'a', role: 'member' }, 'read', { owner: 'b' }), false);
  assert.equal(can({ id: 'a', role: 'constructor' }, 'approve'), false);
});

test('a path-like name stays inside the folder', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sheets-'));
  const result = saveSheet('../../x.csv', Buffer.from('a,b'), folder);
  assert.match(result.stored, /^[0-9a-f-]+\.csv$/);
});

test('large files are refused', () => {
  assert.equal(saveSheet('a.csv', Buffer.alloc(200000)).ok, false);
});
```

2. Run `node --test`.
3. Remove the ownership check, see the failure, and restore it.

## Evidence

Verify runs your test command. Enter `node --test`.

## Common mistakes

- Testing only success.
- Real passwords or secrets in test files.
- Believing passing tests mean "secure". They mean these cases are covered.

## Recap

Every threat you listed should have a control and a refusal test. Note any that do not.
