// Diff line classification (M5-02, DW-003/DW-024; ADR-019): pure — no DOM,
// no packages. Markup in a line stays inert text data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyDiff, diffSummary, type DiffLine } from '../src/diff.ts';

const SAMPLE = [
  'diff --git a/src/a.ts b/src/a.ts',
  '--- a/src/a.ts',
  '+++ b/src/a.ts',
  '@@ -1,2 +1,3 @@',
  ' context line',
  '-removed <b>gone</b>',
  '+added <script>alert(1)</script>',
  '+ok',
].join('\n');

test('lines classify by leading marker (scenario: Diff content with markup stays inert)', () => {
  const lines = classifyDiff(SAMPLE);
  const kinds = lines.map((l: DiffLine) => l.kind);
  assert.deepEqual(kinds, ['context', 'file', 'file', 'hunk', 'context', 'del', 'add', 'add']);
});

test('markup in an added line is inert text data (scenario: Diff content with markup stays inert)', () => {
  const lines = classifyDiff(SAMPLE);
  const evil = lines.find((l) => l.text.includes('<script>'));
  assert.ok(evil);
  assert.equal(evil.kind, 'add');
  assert.equal(evil.text, '+added <script>alert(1)</script>');
});

test('summary counts additions and removals, excluding file headers', () => {
  const summary = diffSummary(SAMPLE);
  assert.equal(summary.added, 2);
  assert.equal(summary.removed, 1);
  assert.equal(summary.files, 2);
});

test('empty diff has no lines and a zero summary (explicit empty state)', () => {
  assert.deepEqual(classifyDiff(''), []);
  assert.deepEqual(diffSummary(''), { added: 0, removed: 0, files: 0 });
});

test('a bare + or - line with no content still counts as a change', () => {
  const summary = diffSummary('+\n-\n');
  assert.equal(summary.added, 1);
  assert.equal(summary.removed, 1);
});
