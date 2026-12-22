import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeFailureReason, describeReasonText } from '../src/failure-reason.ts';
import { logLine } from '../src/log-line.ts';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { TrendBars } from '../src/workstream-view.ts';
import { withVerdicts, catalogueRows } from '../src/models-catalogue.ts';
import { buildArchitectureView } from '../src/architecture-view.ts';
import { buildRecoveryView } from '../src/recovery-view.ts';

test('failure reasons read as a sentence; free text is kept', () => {
  const codes = ['completed', 'exited-without-report', 'completed', 'exited-without-report', 'retries-exhausted'];
  assert.equal(describeFailureReason(codes), '2 attempts ended without a report; retries used up');
  assert.equal(describeReasonText(codes.join(', ')), '2 attempts ended without a report; retries used up');
  assert.equal(describeFailureReason(['exit-code-2']), '1 attempt exited with code 2');
  assert.equal(describeFailureReason(['completed']), '1 attempt completed');
  assert.equal(describeReasonText('Blocked, waiting on you.'), 'Blocked, waiting on you.');
});

test('log lines carry time, task id and a summary, never the event id', () => {
  const line = logLine({ id: 987, projectId: 'p', taskId: 't1', kind: 'supervision.escalated', actor: 'scheduler', createdAt: 0,
    payload: { reasons: [{ reason: 'stalled' }, { reason: 'retries-exhausted' }] } });
  assert.match(line, /^\d\d:\d\d:\d\d  t1  escalated to you: 1 attempt stalled; retries used up$/);
  const bare = logLine({ id: 987, projectId: null, taskId: null, kind: 'queue-reconciled', actor: 'scheduler', createdAt: 0, payload: {} });
  assert.match(bare, /^\d\d:\d\d:\d\d  queue reconciled$/);
});

test('the scheduler verdict replaces the catalogue-only check', () => {
  const rows = catalogueRows([{ provider: 'omniroute', model: 'coding-free-fallback', entry: {} }]);
  assert.equal(rows[0]!.eligible, false);
  const [row] = withVerdicts(rows, [{ provider: 'omniroute', model: 'coding-free-fallback', eligible: true, reasons: [], toolCall: true }]);
  assert.deepEqual([row!.eligible, row!.reasons, row!.toolCall], [true, [], true]);
});

test('no architect: no state badge, no hand-back claim, reason stated once', () => {
  const view = buildArchitectureView({ plan: { activeArchitect: null, note: 'No architect model is listed. Add the ladder model keys to allowedRunners or edit architecture.json.' } });
  assert.equal(view.stateLabel, null);
  assert.equal(view.handbackLabel, null);
  assert.equal(view.headline, 'No architect model is listed');
  assert.equal(view.note, 'Add the ladder model keys to allowedRunners or edit architecture.json.');
  const paused = buildArchitectureView({ plan: { activeArchitect: null, note: 'No architect is available: a is limit-paused.' } });
  assert.deepEqual([paused.headline, paused.note], ['No architect is available', 'a is limit-paused.']);
});

test('store and snapshot paths under home are abbreviated', () => {
  const view = buildRecoveryView({ storeFile: '/home/x/.local/share/devweft/devweft.db', snapshots: [{ file: '/home/x/snap.db', version: 1 }] });
  assert.equal(view.storeFile, '~/.local/share/devweft/devweft.db');
  assert.equal(view.snapshots[0]!.file, '~/snap.db');
});

test('a single event reason reads as a phrase, not a count', () => {
  const ended = logLine({ id: 1, projectId: 'p', taskId: 't1', kind: 'attempt-exited', actor: 's', createdAt: 0, payload: { attempt: 2, reason: 'completed' } });
  assert.match(ended, /t1  attempt 2 ended \(completed\)$/);
  const moved = logLine({ id: 2, projectId: 'p', taskId: 't1', kind: 'transition', actor: 's', createdAt: 0, payload: { to: 'retryable', reason: 'exited-without-report' } });
  assert.match(moved, /moved to retryable \(ended without a report\)$/);
  const failed = logLine({ id: 3, projectId: 'p', taskId: 't1', kind: 'transition', actor: 's', createdAt: 0, payload: { to: 'failed', reason: 'retries-exhausted' } });
  assert.match(failed, /moved to failed \(retries used up\)$/);
});

test('an all-zero trend is one quiet line, not empty bars', () => {
  const days = Array.from({ length: 14 }, (_, i) => ({ day: `d${i}`, count: 0 }));
  const html = renderToStaticMarkup(createElement(TrendBars, { trend: days }));
  assert.doesNotMatch(html, /<svg/);
  assert.match(html, /No integrations in the last 14 days/);
  days[3]!.count = 2;
  assert.match(renderToStaticMarkup(createElement(TrendBars, { trend: days })), /<svg[^>]*aria-label="Integrations trend: 14 days, 2 integrations"/);
});
