// AI-engineering surface presentation (learning-ai-engineering task 5.2,
// DW-026/DW-025/DW-023/DW-022; EDU-09/EDU-10; AC-28/AC-40; ADR-041; design
// D2/D3/D6): the canonical surface view-model both surfaces consume — brief
// completeness with named gaps, claim/code verification state in words,
// eligibility reasons verbatim, and the Arena comparison under its standing
// one-sample label. Pure derivation over settled records; viewing advances
// nothing and calls no model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aiEngineeringBriefView,
  aiEngineeringPlainLines,
  aiEngineeringSurfaceView,
} from './ai-engineering-surface.ts';
import type { ConstrainedBriefInput } from './constrained-brief.ts';
import type { ClaimVerification, AiCodeReview } from './claim-review.ts';
import type { ModelChoiceView } from './model-choice.ts';
import type { ArenaReport } from './model-arena.ts';
import { ARENA_ONE_SAMPLE_LABEL } from './model-arena.ts';

const COMPLETE_BRIEF: ConstrainedBriefInput = {
  goal: 'Fix the failing login test in the auth module',
  filesAllowed: ['src/auth/login.ts'],
  permissions: ['read', 'write'],
  spendBound: { freeOnly: true },
  acceptanceChecks: [{ check: 'tests-pass' }],
  generationLimits: { maxIterations: 3, maxOutputChars: 20000 },
  assistanceLevel: 'practice-with-hints',
};

const REFUTED_CLAIM: ClaimVerification = {
  exerciseId: 'claim-1',
  claim: {
    claimId: 'claim-1',
    workspaceId: 'ws-1',
    claimText: 'All tests pass.',
    check: 'tests-pass',
    assertedStatus: 'passed',
    copyEvidenceHash: null,
  },
  verdict: 'refuted',
  check: { check: 'tests-pass', status: 'failed', reason: '2 failed' },
  refutedByEvidence: 'a'.repeat(64),
  detail: 'recorded evidence shows failed; the claim is refuted',
};

const UNVERIFIED_REVIEW: AiCodeReview = {
  reviewId: 'review-1',
  status: 'unverified',
  verified: false,
  checks: [{ check: 'tests-pass', status: 'failed', reason: '2 failed', evidence: null }],
  failingChecks: 1,
  attribution: {
    artefactId: 'review-1',
    learnerContribution: 'none',
    learner: [],
    aiGenerated: [],
    toolResult: [],
    unattributed: [],
  },
  detail: 'AI code stays unverified: host check(s) tests-pass failed',
};

const MODEL_VIEW: ModelChoiceView = {
  label: 'catalogue-explained-model-choice',
  spendPolicy: 'free-only',
  candidates: [
    {
      key: 'acme/tool-1', provider: 'acme', model: 'tool-1',
      priceClass: 'free', access: 'api-key', listed: true, contextLimit: 128000,
      eligible: true, reasons: [], contextShown: true, trainingConsent: 'not-required',
    },
    {
      key: 'acme/paid-1', provider: 'acme', model: 'paid-1',
      priceClass: 'paid', access: 'api-key', listed: true, contextLimit: 128000,
      eligible: false, reasons: ['spend-paid'], contextShown: true, trainingConsent: 'not-required',
    },
  ],
};

const ARENA_REPORT: ArenaReport = {
  label: ARENA_ONE_SAMPLE_LABEL,
  pinnedPack: { id: 'arena-pack-1', version: '1.0.0', digest: 'b'.repeat(64) },
  samplesPerModel: 1,
  winner: null,
  pausedAtCheckpoint: false,
  deterministicWorkAvailable: true,
  quotaShownBeforeRun: { remainingFreeQuota: 100, estimatedCost: 10, unit: 'calls' },
  runs: [
    {
      modelKey: 'acme/tool-1', provider: 'acme', model: 'tool-1', fixture: true,
      status: 'completed',
      promptDigest: 'c'.repeat(64), contextDigest: 'd'.repeat(64), packDigest: 'b'.repeat(64),
      testResults: [{ id: 'answer-present', path: 'answer.txt', status: 'passed', detail: 'contains expected text' }],
      reviewFindings: [], latencyMs: 5, tokens: { input: 3, output: 2 },
      filesWritten: ['answer.txt'], outputText: 'done',
      eligibility: { eligible: true, reasons: [] },
    },
    {
      modelKey: 'beta/tool-2', provider: 'beta', model: 'tool-2', fixture: false,
      status: 'completed',
      promptDigest: 'c'.repeat(64), contextDigest: 'd'.repeat(64), packDigest: 'b'.repeat(64),
      testResults: [{ id: 'answer-present', path: 'answer.txt', status: 'failed', detail: 'file does not contain the expected text' }],
      reviewFindings: [], latencyMs: 'not reported',
      tokens: { input: 'not reported', output: 'not reported' },
      filesWritten: [], outputText: '',
      eligibility: { eligible: true, reasons: [] },
    },
  ],
};

test('5.2 brief completeness: complete brief names every element recorded; incomplete brief names each gap', () => {
  const complete = aiEngineeringBriefView(COMPLETE_BRIEF);
  assert.equal(complete.complete, true);
  assert.deepEqual(complete.gaps, []);
  assert.equal(complete.elements.length, 7);
  assert.ok(complete.elements.every((e) => /\(recorded\)/.test(e.stateLabel)));
  assert.match(complete.label, /Brief complete/);

  const incomplete = aiEngineeringBriefView({ goal: 'fix the bug' });
  assert.equal(incomplete.complete, false);
  assert.ok(incomplete.gaps.length >= 6, 'every missing element is a named gap');
  assert.match(incomplete.gaps.map((g) => g).join('\n'), /Files allowed/);
  assert.match(incomplete.gaps.map((g) => g).join('\n'), /Spend bound/);
  assert.match(incomplete.label, /Brief incomplete/);
  assert.match(incomplete.label, /nothing is dispatched/);
});

test('5.2 surface: verification state in words, eligibility reasons verbatim, arena one-sample + fixture label, no winner', () => {
  const exercise = { brief: COMPLETE_BRIEF, claim: REFUTED_CLAIM, review: UNVERIFIED_REVIEW };
  const view = aiEngineeringSurfaceView(exercise, {
    modelChoice: MODEL_VIEW,
    arenaReport: ARENA_REPORT,
    reducedMotion: true,
  });

  // Verification state in words — never colour, never a merged verdict.
  assert.match(view.verification.claimState, /Refuted/);
  assert.match(view.verification.claimState, /tests-pass/);
  assert.match(view.verification.codeState, /Not verified/);
  assert.match(view.verification.codeState, /tests-pass failed/);

  // Eligibility reasons verbatim from the settled catalogue seam.
  assert.deepEqual(view.eligibility, [
    { key: 'acme/tool-1', eligible: true, verdictLabel: 'eligible' },
    { key: 'acme/paid-1', eligible: false, verdictLabel: 'ineligible: spend-paid' },
  ]);

  // Arena: standing one-sample label, fixture flag labelled, no winner.
  assert.equal(view.arenaLabel, ARENA_ONE_SAMPLE_LABEL);
  const joined = view.arenaLines.join('\n');
  assert.match(joined, /one sample on one task; not a benchmark/);
  assert.match(joined, /acme\/tool-1 \(fake fixture\)/);
  assert.doesNotMatch(joined, /beta\/tool-2 \(fake fixture\)/);
  assert.doesNotMatch(joined, /\bwinner\b[^.]*declared(?!.*no winner)/i);
  assert.match(joined, /no ranking, no winner/);
  assert.equal(view.arenaRuns[0]?.fixtureLabel, 'fake fixture');
  assert.equal(view.arenaRuns[1]?.fixtureLabel, '');

  // Announce + stops: keyboard reachable, state in words, motion collapsed.
  assert.equal(view.reducedMotion, true);
  assert.equal(view.motionDurationMs, 0);
  assert.ok(view.stops.every((s) => s.keyboardReachable === true));
  assert.deepEqual(view.focusOrder, view.stops.map((s) => s.stopId));
  assert.match(view.announce, /Brief complete/);
  assert.match(view.announce, /one sample on one task; not a benchmark/);
  assert.match(view.announce, /fake fixture/);
  assert.match(view.announce, /never reads as real provider evidence/);
  // Forged self-declared labels never render.
  assert.doesNotMatch(view.announce, /real provider evidence recorded/);
});

test('5.2 plain lines: same labels and state in words for the TUI, no ANSI, malicious text stays data', () => {
  const lines = aiEngineeringPlainLines(
    { brief: { goal: 'fix the bug' }, claim: null, review: null },
    { arenaReport: ARENA_REPORT },
  );
  const joined = lines.join('\n');
  assert.match(joined, /▸ AI engineering/);
  assert.match(joined, /Brief incomplete/);
  assert.match(joined, /one sample on one task; not a benchmark/);
  assert.match(joined, /fake fixture/);
  assert.doesNotMatch(joined, /\x1b\[/);

  const evil = aiEngineeringPlainLines(
    {
      brief: COMPLETE_BRIEF,
      claim: { ...REFUTED_CLAIM, detail: '<script>alert(1)</script>' },
      review: null,
    },
    {},
  ).join('\n');
  assert.match(evil, /<script>alert\(1\)<\/script>/, 'record text is data, never parsed');
  assert.doesNotMatch(evil, /\x1b\[/);
});
