// Founder path (learning-career-and-specialist tasks 3.1+3.2, DW-026;
// EDU-20, EDU-04; ADR-026/041; design D3): discovery, competition, MVP,
// business model, cost, feedback, metrics, privacy and pitch as checkable
// primitives whose claims carry evidence or an explicit assumption status,
// rendered distinctly; the MVP completes as a local build record distinct
// from launch/customer/revenue, and the pitch stays rehearsal with no
// posting path. Offline against a counting network seam.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCountingNetworkSeam } from './no-upload.ts';
import {
  FOUNDER_CLAIM_KINDS,
  FOUNDER_ASSUMPTION_LABEL,
  FOUNDER_EVIDENCE_LABEL,
  LOCAL_PROTOTYPE_LABEL,
  createFounderCase,
} from './founder-case.ts';
import type { FounderCaseOutcome } from './founder-case.ts';

function okValue<T>(outcome: FounderCaseOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: FounderCaseOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

function founder() {
  const network = createCountingNetworkSeam(() => 1_700_000_000_000);
  return { network, cases: createFounderCase({ network, now: () => 1_700_000_000_000 }) };
}

test('closed claim kinds name the founder-case shapes (spec vocabulary)', () => {
  assert.deepEqual([...FOUNDER_CLAIM_KINDS], [
    'discovery', 'competition', 'mvp', 'business-model', 'cost',
    'feedback', 'metrics', 'privacy', 'pitch',
  ]);
});

test('scenario: claim without evidence is labelled an assumption, never rendered as a market fact', () => {
  const { cases } = founder();
  const claim = okValue(cases.recordClaim({
    caseId: 'case-1', claimId: 'c-revenue', kind: 'metrics',
    text: 'The market will pay 40 EUR/month within a year',
  }));
  assert.equal(claim.status, 'assumption');
  assert.deepEqual(claim.evidenceRefs, []);

  const view = okValue(cases.presentClaim({ caseId: 'case-1', claimId: 'c-revenue' }));
  assert.equal(view.status, 'assumption');
  assert.equal(view.statusLabel, FOUNDER_ASSUMPTION_LABEL);
  assert.match(view.render, /ASSUMPTION — unverified/);
  assert.match(view.render, /40 EUR\/month/);
  assert.doesNotMatch(view.render, /\[evidence\]/);
});

test('claim with linked evidence renders as evidence, distinctly from an assumption', () => {
  const { cases } = founder();
  const claim = okValue(cases.recordClaim({
    caseId: 'case-1', claimId: 'c-interviews', kind: 'discovery',
    text: '3 of 5 interviewed tenants log repairs in chat',
    evidenceRefs: ['interview-notes:run-2'],
  }));
  assert.equal(claim.status, 'evidence');
  const view = okValue(cases.presentClaim({ caseId: 'case-1', claimId: 'c-interviews' }));
  assert.equal(view.statusLabel, FOUNDER_EVIDENCE_LABEL);
  assert.match(view.render, /\[evidence\]/);
  assert.match(view.render, /interview-notes:run-2/);
  assert.doesNotMatch(view.render, /ASSUMPTION/);
});

test('linking evidence upgrades an assumption; empty refs refuse and change nothing', () => {
  const { cases } = founder();
  okValue(cases.recordClaim({ caseId: 'case-1', claimId: 'c-cost', kind: 'cost', text: 'Hosting costs 0 EUR/month (local only)' }));

  assert.equal(
    refusedReason(cases.linkEvidence({ caseId: 'case-1', claimId: 'c-cost', evidenceRefs: [] })),
    'evidence-required',
  );
  const still = okValue(cases.getClaim({ caseId: 'case-1', claimId: 'c-cost' }));
  assert.equal(still.status, 'assumption');

  const upgraded = okValue(cases.linkEvidence({ caseId: 'case-1', claimId: 'c-cost', evidenceRefs: ['budget-sheet:2026-12'] }));
  assert.equal(upgraded.status, 'evidence');
  assert.deepEqual(upgraded.evidenceRefs, ['budget-sheet:2026-12']);
});

test('unknown claim kinds refuse naming the closed set — a launch is not a founder primitive', () => {
  const { cases } = founder();
  const outcome = cases.recordClaim({
    caseId: 'case-1', claimId: 'c-launch', kind: 'launch' as never,
    text: 'Launched to 1000 customers',
  });
  assert.equal(refusedReason(outcome), 'invalid-input');
  if (outcome.status !== 'refused') return;
  assert.match(outcome.detail, /closed set/);
  assert.match(outcome.detail, /discovery/);
});

test('scenario: local prototype is not a launch — MVP completes as a local build record, no external action', () => {
  const { cases, network } = founder();
  const record = okValue(cases.completeLocalPrototype({
    caseId: 'case-1', buildRef: 'local-build:apartment-1.0.0', testRef: 'local-test:42-passed',
  }));
  assert.equal(record.kind, 'local-prototype');
  assert.equal(record.label, LOCAL_PROTOTYPE_LABEL);
  assert.match(record.label, /local prototype/);
  assert.equal(record.deployed, false);
  assert.equal(record.launched, false);
  // Customers/revenue stay unknown — a local build claims neither.
  assert.equal(record.customers, null);
  assert.equal(record.revenue, null);
  assert.equal(record.buildRef, 'local-build:apartment-1.0.0');
  assert.equal(record.testRef, 'local-test:42-passed');
  assert.equal(network.count(), 0, 'completing the MVP made no network call');
});

test('local prototype refuses without a test record — a build alone is not evidence it works', () => {
  const { cases } = founder();
  assert.equal(
    refusedReason(cases.completeLocalPrototype({ caseId: 'case-1', buildRef: 'local-build:x' })),
    'evidence-required',
  );
});

test('pitch stays rehearsal: no posting path exists on the port or the record', () => {
  const { cases, network } = founder();
  const pitch = okValue(cases.recordPitch({ caseId: 'case-1', pitchRef: 'rehearsal:pitch-v1' }));
  assert.equal(pitch.rehearsal, true);
  assert.equal(pitch.postingPath, false);
  assert.deepEqual(Object.keys(pitch).sort(), [
    'caseId', 'label', 'pitchRef', 'postingPath', 'recordedAt', 'rehearsal',
  ]);
  // The port exposes no deploy/post/publish/submit operation at all.
  assert.deepEqual(Object.keys(cases).sort(), [
    'completeLocalPrototype', 'getClaim', 'linkEvidence', 'listClaims',
    'presentClaim', 'recordClaim', 'recordPitch',
  ]);
  assert.equal(network.count(), 0, 'recording a pitch rehearsal posts nothing');
});

test('unknown case/claim refuse naming the missing record', () => {
  const { cases } = founder();
  assert.equal(refusedReason(cases.getClaim({ caseId: 'nope', claimId: 'c1' })), 'no-claim');
  assert.equal(refusedReason(cases.linkEvidence({ caseId: 'nope', claimId: 'c1', evidenceRefs: ['e1'] })), 'no-claim');
});
