// TUI AI-engineering mission surface (learning-ai-engineering task 5.2,
// DW-026; ADR-020/041): the same brief completeness, claim/code verification
// state, eligibility reasons and one-sample Arena comparison the Web Learn
// view presents, as plain lines for the mission view — pure presentation
// over a settled exercise record shape: it steps nothing, calls no model
// and fetches nothing. Fixture labels come from each run record's `fixture`
// flag (provenance), never from a self-declared label; malicious record
// text stays inert data and no ANSI escapes reach the frame.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { learnAiEngineeringPlainLines } from './model.ts';
import type { TuiAiEngineeringExercise } from './model.ts';

const EXERCISE: TuiAiEngineeringExercise = {
  brief: { goal: 'fix the bug' },
  claim: {
    claimText: 'All tests pass.',
    check: 'tests-pass',
    status: 'failed',
    verdict: 'refuted',
    detail: 'recorded evidence shows failed; the claim is refuted',
  },
  review: {
    verified: false,
    checks: [{ check: 'tests-pass', status: 'failed', reason: '2 failed' }],
    detail: 'AI code stays unverified: host check(s) tests-pass failed',
  },
  candidates: [
    { key: 'acme/tool-1', eligible: true, reasons: [] },
    { key: 'acme/paid-1', eligible: false, reasons: ['price-paid'] },
  ],
  arenaRuns: [
    { modelKey: 'acme/tool-1', fixture: true, status: 'completed', tests: [{ id: 'answer-present', status: 'passed' }] },
    { modelKey: 'beta/tool-2', fixture: false, status: 'completed', tests: [{ id: 'answer-present', status: 'failed' }] },
  ],
  arenaPack: { id: 'arena-pack-1', version: '1.0.0' },
};

test('5.2 TUI AI-engineering lines: brief gaps named, verification in words, reasons verbatim, arena one-sample + fixture label', () => {
  const joined = learnAiEngineeringPlainLines(EXERCISE, { reducedMotion: true }).join('\n');
  assert.match(joined, /▸ AI engineering/);
  assert.match(joined, /Brief incomplete/);
  assert.match(joined, /Spend bound/, 'named brief gap rendered');
  assert.match(joined, /Refuted/);
  assert.match(joined, /Not verified/);
  assert.match(joined, /tests-pass failed/);
  assert.match(joined, /acme\/tool-1 eligible/);
  assert.match(joined, /acme\/paid-1 ineligible: price-paid/);
  assert.match(joined, /one sample on one task; not a benchmark/);
  assert.match(joined, /acme\/tool-1 \(fake fixture\)/);
  assert.doesNotMatch(joined, /beta\/tool-2 \(fake fixture\)/);
  assert.match(joined, /no winner declared|no ranking, no winner/);
  assert.match(joined, /never reads as real provider evidence/);
  assert.doesNotMatch(joined, /\x1b\[/);
});

test('5.2 TUI AI-engineering lines: forged labels never render; absent parts read honestly; malicious text inert', () => {
  const forged = learnAiEngineeringPlainLines(
    {
      ...EXERCISE,
      arenaRuns: [{ modelKey: 'acme/tool-1', fixture: false, fixtureLabel: 'fake fixture', status: 'completed', tests: [] }],
    },
    {},
  ).join('\n');
  assert.doesNotMatch(forged, /fake fixture/, 'a forged per-run label never renders; provenance decides');

  const absent = learnAiEngineeringPlainLines(
    { brief: null, claim: null, review: null, candidates: null, arenaRuns: null },
    {},
  ).join('\n');
  assert.match(absent, /Brief incomplete/);
  assert.match(absent, /Not verified/);
  assert.match(absent, /no report recorded|No Arena report recorded/);
  assert.doesNotMatch(absent, /\x1b\[/);

  const evil = learnAiEngineeringPlainLines(
    { ...EXERCISE, claim: { ...EXERCISE.claim!, detail: '<script>alert(1)</script>' } },
    {},
  ).join('\n');
  assert.match(evil, /<script>alert\(1\)<\/script>/, 'record text is data, never parsed');
  assert.doesNotMatch(evil, /\x1b\[/);
});
