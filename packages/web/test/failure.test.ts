// Failure-state mapping (M5-01): network failure, admission refusal,
// envelope passthrough, empty collections. Pure — no DOM, no packages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyFailure, type FailureInput } from '../src/failure.ts';

test('network failure is controller-unreachable with retry (scenario: Controller unreachable is shown with retry)', () => {
  const input: FailureInput = { kind: 'network' };
  const state = classifyFailure(input);
  assert.equal(state.kind, 'unreachable');
  assert.equal(state.retryable, true);
});

test('401 admission refusal is not-admitted with ui guidance and no retry loop (scenario: Not admitted directs to re-bootstrap)', () => {
  const state = classifyFailure({ kind: 'envelope', status: 401, code: 'unauthenticated', message: 'missing or invalid credentials' });
  assert.equal(state.kind, 'not-admitted');
  assert.match(state.message, /devweft ui/);
  assert.equal(state.retryable, false);
});

test('403 insufficient-scope is not-admitted (scenario: Not admitted directs to re-bootstrap)', () => {
  const state = classifyFailure({ kind: 'envelope', status: 403, code: 'insufficient-scope', message: 'principal lacks the required scope' });
  assert.equal(state.kind, 'not-admitted');
});

test('other envelope codes pass their message through (scenario: Task detail shows status and events)', () => {
  const state = classifyFailure({ kind: 'envelope', status: 404, code: 'not-found', message: 'not found' });
  assert.equal(state.kind, 'error');
  assert.equal(state.message, 'not found');
});

test('empty collection is an explicit empty state (scenario: Task list renders endpoint data)', () => {
  const state = classifyFailure({ kind: 'empty' });
  assert.equal(state.kind, 'empty');
  assert.equal(state.retryable, false);
});
