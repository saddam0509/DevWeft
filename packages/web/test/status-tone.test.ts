// Status-tone authority (R-H20 webui-brand-polish; DESIGN §03):
// every task status resolves through the one pure mapping to
// {tone, symbol, label}; an unlisted status is honest unknown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statusToneOf } from '../src/status-tone.ts';

const CASES: Array<[string, string, string, string]> = [
  // [status, tone, symbol, label]
  ['draft', 'idle', '-', 'Draft'],
  ['ready', 'ready', '+', 'Ready'],
  ['queued', 'ready', '+', 'Queued'],
  ['pending', 'ready', '+', 'Pending'],
  ['leased', 'running', '>', 'Leased'],
  ['running', 'running', '>', 'Running'],
  ['checkpointed', 'waiting', '!', 'Checkpointed'],
  ['blocked', 'waiting', '!', 'Blocked'],
  ['retryable', 'waiting', '!', 'Retryable'],
  ['awaiting-review', 'review', '?', 'Awaiting review'],
  ['review', 'review', '?', 'In review'],
  ['reviewed', 'verified', 'v', 'Reviewed'],
  ['integrated', 'verified', 'v', 'Integrated'],
  ['approved-merge', 'verified', 'v', 'Approved for merge'],
  ['done', 'verified', 'v', 'Done'],
  ['completed', 'verified', 'v', 'Done'],
  ['rejected', 'failed', 'x', 'Rejected'],
  ['failed', 'failed', 'x', 'Failed'],
  ['cancelled', 'idle', '-', 'Cancelled'],
];

test('every controller status maps to its DESIGN §03 tone, symbol and label', () => {
  for (const [status, tone, symbol, label] of CASES) {
    const got = statusToneOf(status);
    assert.equal(got.tone, tone, `${status} tone`);
    assert.equal(got.symbol, symbol, `${status} symbol`);
    assert.equal(got.label, label, `${status} label`);
  }
});

test('unlisted statuses fall back to unknown with the raw key as label', () => {
  const got = statusToneOf('some-new-state');
  assert.equal(got.tone, 'unknown');
  assert.equal(got.symbol, '?');
  assert.equal(got.label, 'some-new-state');
});

test('empty and whitespace statuses are unknown, never a guessed tone', () => {
  assert.equal(statusToneOf('').tone, 'unknown');
  assert.equal(statusToneOf('   ').tone, 'unknown');
});

test('dashboard state helpers delegate to the same authority', async () => {
  const dash = await import('../src/dashboard.ts');
  for (const [status, , , label] of CASES) {
    assert.equal(dash.stateMeta(status).label, label, `stateMeta(${status}).label`);
  }
  // stateTone keeps its legacy vocabulary for existing consumers.
  assert.equal(dash.stateTone('running'), 'running');
  assert.equal(dash.stateTone('leased'), 'running');
  assert.equal(dash.stateTone('awaiting-review'), 'review');
  assert.equal(dash.stateTone('blocked'), 'waiting');
  assert.equal(dash.stateTone('checkpointed'), 'waiting');
  assert.equal(dash.stateTone('retryable'), 'waiting');
  assert.equal(dash.stateTone('failed'), 'failed');
  assert.equal(dash.stateTone('rejected'), 'failed');
  assert.equal(dash.stateTone('ready'), 'ready');
  assert.equal(dash.stateTone('reviewed'), 'ok');
  assert.equal(dash.stateTone('cancelled'), 'idle');
  assert.equal(dash.stateTone('mystery'), 'idle');
});
