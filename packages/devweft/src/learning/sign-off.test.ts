// R-Q10f task 3.3 (learning-assessment-portfolio; DW-022/DW-026; ADR-026;
// design D6): optional sign-off (signer + date + optional note), displayed
// apart from — never merged into — deterministic check results, and
// structurally unable to override a failing check or raise a rubric level.
// The QA-13-adjacent scenario: a sign-off is recorded while a deterministic
// check still failed, and the failing check and the level are unchanged.
// Sign-off over zero evidence is recorded as evidence-free explicitly — it
// can never certify an evidence-free level, because it carries no level and
// no write path into checks or levels exists (proven below by deep-equal
// snapshots of real assessment/check records across a sign-off).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningAssessments } from './assessment.ts';
import type { LearningAssessments, RecordAssessmentInput } from './assessment.ts';
import {
  SIGN_OFF_LABEL,
  createSignOff,
  createMemorySignOffStore,
  signOffDisplayView,
} from './sign-off.ts';
import type {
  SignOff,
  SignOffOutcome,
  RecordSignOffInput,
} from './sign-off.ts';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);
const SIGN_DATE = '2026-12-15';

function signOffBase(over: Partial<RecordSignOffInput> = {}): RecordSignOffInput {
  return {
    signOffId: 'signoff-1',
    subjectId: 'assess-1',
    signer: 'mentor@example.test',
    signedAt: SIGN_DATE,
    ...over,
  };
}

function okValue<T>(outcome: SignOffOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: SignOffOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

function assessmentBase(over: Partial<RecordAssessmentInput> = {}): RecordAssessmentInput {
  return {
    assessmentId: 'assess-1',
    competencyId: 'competency.git-basics',
    criterionId: 'criterion.explains-commit',
    level: 'developing',
    evidenceHashes: [HASH_A],
    ...over,
  };
}

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-signoff-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function withStore(fn: (store: Store) => void): void {
  const dir = tmpDir();
  const store = openStore(join(dir, 'devweft.db'));
  try {
    fn(store);
  } finally {
    store.close();
    cleanup(dir);
  }
}

test('records signer + date (+ optional note), retrievable by id and subject, deep-copied', () => {
  const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
  const record = okValue(signOffs.record(signOffBase({ note: 'looked solid overall', evidenceHashes: [HASH_A] })));
  assert.equal(record.signOffId, 'signoff-1');
  assert.equal(record.subjectId, 'assess-1');
  assert.equal(record.signer, 'mentor@example.test');
  assert.equal(record.signedAt, SIGN_DATE);
  assert.equal(record.note, 'looked solid overall');
  assert.equal(record.label, SIGN_OFF_LABEL);
  assert.equal(record.hasEvidence, true);
  assert.deepEqual(record.evidenceHashes, [HASH_A]);

  assert.deepEqual(okValue(signOffs.get('signoff-1')), record);
  assert.deepEqual(signOffs.listForSubject('assess-1').map((r) => r.signOffId), ['signoff-1']);
  assert.deepEqual(signOffs.listForSubject('unknown-subject'), []);

  // Stored records are copies: mutating a returned record cannot rewrite history.
  record.signer = 'tampered';
  assert.equal(okValue(signOffs.get('signoff-1'))?.signer, 'mentor@example.test');
});

test('display view keeps sign-off apart from deterministic results, labelled as non-authoritative', () => {
  const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
  const record = okValue(signOffs.record(signOffBase()));
  const view = signOffDisplayView(record);
  assert.equal(view.label, 'sign-off (human judgement, not a deterministic check)');
  assert.equal(view.signer, 'mentor@example.test');
  assert.equal(view.signedAt, SIGN_DATE);
  assert.match(view.note, /does not override/);
  // The display surface is a separate shape: no check status, no level.
  assert.deepEqual(Object.keys(view).sort(), ['hasEvidence', 'label', 'note', 'signedAt', 'signer']);
});

test('QA-13-adjacent: sign-off recorded while a check failed — check stays failed, level unchanged', () => {
  withStore((store) => {
    const assessments: LearningAssessments = createLearningAssessments(store);
    const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });

    // A competency whose product check failed: recorded at not-evidenced,
    // with the failing check and its retest path shown (design D2/D6).
    const before = ((): ReturnType<LearningAssessments['record']> => assessments.record(assessmentBase({
      level: 'not-evidenced',
      productCheckStatus: 'failed',
      gapReason: 'chapter tests failing; retest path: run tests-pass check again',
    })))();
    if (before.status !== 'ok') assert.fail(`setup record failed: ${before.detail}`);
    const assessmentBefore = before.value;
    assert.equal(assessmentBefore.productCheckStatus, 'failed');
    assert.equal(assessmentBefore.level, 'not-evidenced');

    // The mentor signs off anyway — the record is accepted, as optional
    // human judgement, and it must change nothing deterministic.
    const signOff = okValue(signOffs.record(signOffBase({ subjectId: 'assess-1' })));
    assert.equal(signOff.subjectId, 'assess-1');

    // Level and check outcome are byte-for-byte what they were.
    const after = assessments.get('assess-1');
    if (after.status !== 'ok') assert.fail('assessment vanished');
    assert.deepEqual(after.value, assessmentBefore);
    assert.equal(after.value?.productCheckStatus, 'failed');
    assert.equal(after.value?.level, 'not-evidenced');
    assert.match(after.value?.gapReason ?? '', /retest path/);

    // And the assessment record function still refuses a raise over the
    // failing check — the sign-off opened no side door into the level.
    const raised = assessments.record(assessmentBase({
      assessmentId: 'assess-2',
      level: 'developing',
      productCheckStatus: 'failed',
    }));
    assert.equal(raised.status, 'refused');
    if (raised.status === 'refused') assert.equal(raised.reason, 'cap-exceeded');
  });
});

test('a sign-off over a passing assessment leaves its level untouched too', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
    const record = assessments.record(assessmentBase({
      level: 'demonstrated',
      explainBackRef: 'explain-back-1',
      productCheckStatus: 'passed',
      evidenceHashes: [HASH_A, HASH_B],
    }));
    if (record.status !== 'ok') assert.fail(`setup record failed: ${record.detail}`);
    const before = record.value;

    okValue(signOffs.record(signOffBase({ subjectId: 'assess-1' })));

    const after = assessments.get('assess-1');
    if (after.status !== 'ok') assert.fail('assessment vanished');
    assert.deepEqual(after.value, before);
    assert.equal(after.value?.level, 'demonstrated');
    assert.equal(after.value?.productCheckStatus, 'passed');
  });
});

test('sign-off over zero evidence is recorded evidence-free explicitly — never an evidence-free level', () => {
  const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
  const record = okValue(signOffs.record(signOffBase({
    evidenceHashes: [],
  })));
  assert.equal(record.hasEvidence, false);
  assert.deepEqual(record.evidenceHashes, []);
  assert.match(record.note ?? '', /no evidence|evidence-free/);
  // The separate display view carries the evidence-free flag out in the open.
  const view = signOffDisplayView(record);
  assert.equal(view.hasEvidence, false);
});

test('invalid input is refused: blank signer/subject/id, bad date, malformed hashes, duplicate id', () => {
  const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
  assert.equal(refusedReason(signOffs.record(signOffBase({ signer: '   ' }))), 'invalid-input');
  assert.equal(refusedReason(signOffs.record(signOffBase({ subjectId: '' }))), 'invalid-input');
  assert.equal(refusedReason(signOffs.record(signOffBase({ signOffId: ' ' }))), 'invalid-input');
  assert.equal(refusedReason(signOffs.record(signOffBase({ signedAt: 'not-a-date' }))), 'invalid-input');
  assert.equal(refusedReason(signOffs.record(signOffBase({ signedAt: '2026-13-40' }))), 'invalid-input');
  assert.equal(refusedReason(signOffs.record(signOffBase({ evidenceHashes: ['nope'] }))), 'invalid-input');
  assert.deepEqual(signOffs.listForSubject('assess-1'), []);

  okValue(signOffs.record(signOffBase()));
  assert.equal(refusedReason(signOffs.record(signOffBase())), 'invalid-input', 'duplicate id refuses');
  assert.equal(signOffs.listForSubject('assess-1').length, 1);
});

test('optional note: absent/blank stays null (with evidence), long notes truncated; evidence-free gets the flag note', () => {
  const signOffs = createSignOff({ store: createMemorySignOffStore(), now: () => Date.parse(SIGN_DATE) });
  const bare = okValue(signOffs.record(signOffBase({ signOffId: 's-bare', evidenceHashes: [HASH_A] })));
  assert.equal(bare.note, null);
  const blank = okValue(signOffs.record(signOffBase({ signOffId: 's-blank', note: '   ', evidenceHashes: [HASH_A] })));
  assert.equal(blank.note, null);
  const long = okValue(signOffs.record(signOffBase({ signOffId: 's-long', note: 'x'.repeat(3000), evidenceHashes: [HASH_A] })));
  assert.equal((long.note ?? '').length, 2001);
  // Evidence-free with no note: the flag becomes the note, so the absence is explicit.
  const free = okValue(signOffs.record(signOffBase({ signOffId: 's-free' })));
  assert.match(free.note ?? '', /evidence-free/);
});

test('sign-off records survive a store reopen through the memory store copy contract', () => {
  // The in-memory store is the dev/test default seam; persistence lives
  // behind ExplainBackStore-shaped load/save, so a fresh port over the same
  // store sees the same records (restart-resume posture, design D7).
  const store = createMemorySignOffStore();
  const first = createSignOff({ store, now: () => Date.parse(SIGN_DATE) });
  const record = okValue(first.record(signOffBase({ note: 'restart me' })));

  const reopened = createSignOff({ store, now: () => Date.parse(SIGN_DATE) });
  assert.deepEqual(okValue(reopened.get('signoff-1')), record);
  assert.deepEqual(reopened.listForSubject('assess-1').map((r: SignOff) => r.signOffId), ['signoff-1']);
});
