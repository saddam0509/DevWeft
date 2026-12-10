// Approval scope gate (M5-01, DW-024/DW-022): no approve control without
// local/approve scope. Pure function over the session scope set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canApprove } from '../src/scope.ts';

test('local scope may approve (scenario: Scoped approval confirms before mutating)', () => {
  assert.equal(canApprove(['local']), true);
});

test('approve scope may approve (scenario: Scoped approval confirms before mutating)', () => {
  assert.equal(canApprove(['approve']), true);
});

test('read-only session may not approve (scenario: No approve control without scope)', () => {
  assert.equal(canApprove(['read']), false);
});

test('empty scope set may not approve (scenario: No approve control without scope)', () => {
  assert.equal(canApprove([]), false);
});
