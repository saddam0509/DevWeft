// Task page pure model tests (web-premium-shell): transcript status and
// empty-diff state for the task page. node --test cannot import .tsx, so
// these test the pure model extracted from task-page.tsx
// (TranscriptView/ChangesView logic).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changesTaskDetail, EDIT_CHECKS_HREF, statusBanner, transcriptStatus, isEmptyDiff } from '../src/task-page-model.ts';
import { parseRoute } from '../src/router.ts';
import { type TranscriptResult } from '../src/api.ts';

test('statusBanner: a task blocked by checks explains the way out', () => {
  assert.deepEqual(statusBanner('blocked', 'checks-failed'), {
    tone: 'failed',
    title: 'Blocked by automatic checks',
    body: 'The checks failed too many times. Read the output below, then resume the task or edit the checks.',
  });
  assert.deepEqual(statusBanner('blocked', 'owner-hold'), { tone: 'waiting', title: 'Blocked', body: 'owner-hold' });
  assert.equal(statusBanner('ready', 'checks-failed').title, 'Queued');
});

test('Edit checks opens general Settings for the current project, focused on checks', () => {
  assert.deepEqual(parseRoute(EDIT_CHECKS_HREF, 'alpha'), { section: 'settings', projectId: 'alpha', query: { focus: 'checks' } });
});

test('transcriptStatus: null shows loading', () => {
  assert.equal(transcriptStatus(null), 'Loading transcript…');
});

test('transcriptStatus: 404/missing shows transcript not available yet', () => {
  const result: TranscriptResult = { ok: false, missing: true };
  assert.match(transcriptStatus(result) ?? '', /^Transcript not available yet\./);
});

test('transcriptStatus: non-404 error shows server message', () => {
  const result: TranscriptResult = { ok: false, missing: false, message: 'Server error' };
  assert.equal(transcriptStatus(result), 'Server error');
});

test('transcriptStatus: empty transcript shows no agent output yet', () => {
  const result: TranscriptResult = { ok: true, lines: [] };
  assert.equal(transcriptStatus(result), 'No agent output recorded yet.');
});

test('transcriptStatus: valid transcript returns null', () => {
  const result: TranscriptResult = { ok: true, lines: [{ at: null, role: '', text: 'hello' }] };
  assert.equal(transcriptStatus(result), null);
});

test('isEmptyDiff: null diff is not empty (loading state)', () => {
  assert.equal(isEmptyDiff(null), false);
});

test('isEmptyDiff: empty diff string is empty state', () => {
  assert.equal(isEmptyDiff(''), true);
});

test('isEmptyDiff: diff with parsed files is not empty state', () => {
  assert.equal(
    isEmptyDiff('diff --git a/foo.ts b/foo.ts\nindex 111..222 100644\n--- a/foo.ts\n+++ b/foo.ts\n@@ -0,0 +1 @@\n+hello\n'),
    false,
  );
});

test('changesTaskDetail: status transitions and completions refetch the task, log lines do not', () => {
  for (const kind of ['transition', 'task-complete', 'review-recorded']) assert.equal(changesTaskDetail(kind), true, kind);
  for (const kind of ['conversation', 'task-command', 'attempt-stalled']) assert.equal(changesTaskDetail(kind), false, kind);
});

test('parseTranscript prefers parsed turns over the raw JSON stream (no raw JSON on the task page)', async () => {
  const { parseTranscript } = await import('../src/api.ts');
  const lines = parseTranscript({
    lines: [{ ts: 'x', stream: 'stdout', text: '{"type":"step_start"}' }],
    turns: [
      { ts: 't1', role: 'tool', tool: 'read', args: { path: '/home/u/.local/share/devweft/checkouts/p/t-1/convert.py' } },
      { ts: 't2', role: 'tool', tool: 'execute', args: { code: 'await tools.devweft.task_complete({})' } },
      { ts: 't3', role: 'assistant', text: 'Both acceptance criteria pass.' },
    ],
  });
  assert.deepEqual(lines.map((l) => `${l.role}|${l.text}`), ['tool|read ./convert.py', 'tool|execute devweft task complete', 'agent|Both acceptance criteria pass.']);
});
