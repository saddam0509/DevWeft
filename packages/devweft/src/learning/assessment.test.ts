// R-Q10a task 2.1 (learning-assessment-portfolio; DW-022/DW-026; ADR-026):
// assessment records in the existing Store — rubric level + criterion +
// evidence hashes, the cap rule (no explain-back caps at `developing`),
// evidence-free levels refused fail-closed, and the QA-14 scenario (product
// checks passed but no explain-back, so the competency stays capped).
// Records are evidence-linked, never numeric scores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  RUBRIC_LEVELS,
  createLearningAssessments,
} from './assessment.ts';
import type { AssessmentOutcome, RecordAssessmentInput } from './assessment.ts';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-assessment-'));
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

function base(over: Partial<RecordAssessmentInput> = {}): RecordAssessmentInput {
  return {
    assessmentId: 'assess-1',
    competencyId: 'competency.git-basics',
    criterionId: 'criterion.explains-commit',
    level: 'developing',
    evidenceHashes: [HASH_A],
    ...over,
  };
}

function okValue<T>(outcome: AssessmentOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: AssessmentOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

test('rubric levels are the closed four-level set, never numeric (DW-022; ADR-026)', () => {
  assert.deepEqual([...RUBRIC_LEVELS], [
    'not-evidenced',
    'developing',
    'demonstrated',
    'independently-demonstrated',
  ]);
});

test('records a level with criterion and evidence hashes, retrievable by id and competency', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    const record = okValue(assessments.record(base({
      evidenceHashes: [HASH_A, HASH_B],
      productCheckStatus: 'passed',
    })));
    assert.equal(record.assessmentId, 'assess-1');
    assert.equal(record.competencyId, 'competency.git-basics');
    assert.equal(record.criterionId, 'criterion.explains-commit');
    assert.equal(record.level, 'developing');
    assert.deepEqual(record.evidenceHashes, [HASH_A, HASH_B]);
    assert.equal(record.productCheckStatus, 'passed');
    assert.equal(record.explainBackRef, null);

    assert.deepEqual(okValue(assessments.get('assess-1')), record);
    assert.deepEqual(assessments.listForCompetency('competency.git-basics').map((r) => r.assessmentId), ['assess-1']);
    assert.deepEqual(assessments.listForCompetency('competency.unknown'), []);
  });
});

test('QA-14: product checks passed but no explain-back caps the competency at developing', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    // The AI wrote the implementation: every product check passes, but the
    // learner submitted no explain-back, so `demonstrated` is refused.
    const refused = assessments.record(base({
      level: 'demonstrated',
      productCheckStatus: 'passed',
    }));
    assert.equal(refusedReason(refused), 'cap-exceeded');
    assert.match((refused as { detail: string }).detail, /explain-back/);
    // Nothing was stored for the refused level.
    assert.equal(okValue(assessments.get('assess-1')), null);
    assert.deepEqual(assessments.listForCompetency('competency.git-basics'), []);

    // The competency can be recorded at the cap, with the gap named.
    const capped = okValue(assessments.record(base({
      level: 'developing',
      productCheckStatus: 'passed',
    })));
    assert.equal(capped.level, 'developing');
    assert.equal(capped.productCheckStatus, 'passed');
    assert.match(capped.gapReason ?? '', /explain-back/);
  });
});

test('evidence-free levels are refused fail-closed, whatever the level (never numeric)', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    for (const level of ['demonstrated', 'developing', 'not-evidenced'] as const) {
      const outcome = assessments.record(base({
        assessmentId: `assess-empty-${level}`,
        level,
        evidenceHashes: [],
        explainBackRef: 'explain-1',
      }));
      assert.equal(refusedReason(outcome), 'missing-evidence', level);
    }
    assert.deepEqual(assessments.listForCompetency('competency.git-basics'), []);
  });
});

test('demonstrated requires a linked explain-back; with one it records', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    const whitespace = assessments.record(base({ level: 'demonstrated', explainBackRef: '   ' }));
    assert.equal(refusedReason(whitespace), 'cap-exceeded');

    const record = okValue(assessments.record(base({
      level: 'demonstrated',
      explainBackRef: 'explain-back-1',
      productCheckStatus: 'passed',
    })));
    assert.equal(record.level, 'demonstrated');
    assert.equal(record.explainBackRef, 'explain-back-1');
    assert.equal(record.gapReason, null);
  });
});

test('independently-demonstrated additionally requires a learner-authored change', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    const refused = assessments.record(base({
      level: 'independently-demonstrated',
      explainBackRef: 'explain-back-1',
    }));
    assert.equal(refusedReason(refused), 'cap-exceeded');
    assert.match((refused as { detail: string }).detail, /learner-authored/);

    const record = okValue(assessments.record(base({
      level: 'independently-demonstrated',
      explainBackRef: 'explain-back-1',
      learnerAuthoredChange: true,
    })));
    assert.equal(record.level, 'independently-demonstrated');
    assert.equal(record.learnerAuthoredChange, true);
  });
});

test('a failing product check caps the level at not-evidenced with the evidence linked', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    const refused = assessments.record(base({
      level: 'developing',
      productCheckStatus: 'failed',
    }));
    assert.equal(refusedReason(refused), 'cap-exceeded');

    const record = okValue(assessments.record(base({
      level: 'not-evidenced',
      productCheckStatus: 'failed',
      gapReason: 'chapter tests failing',
    })));
    assert.equal(record.level, 'not-evidenced');
    assert.equal(record.gapReason, 'chapter tests failing');
  });
});

test('invalid input is refused: unknown level, malformed hashes, blank ids, duplicate id', () => {
  withStore((store) => {
    const assessments = createLearningAssessments(store);
    assert.equal(
      refusedReason(assessments.record(base({ level: 'expert' as never }))),
      'invalid-input',
    );
    assert.equal(
      refusedReason(assessments.record(base({ evidenceHashes: ['not-a-hash'] }))),
      'invalid-input',
    );
    assert.equal(
      refusedReason(assessments.record(base({ competencyId: '  ' }))),
      'invalid-input',
    );
    assert.equal(
      refusedReason(assessments.record(base({ criterionId: '' }))),
      'invalid-input',
    );
    okValue(assessments.record(base()));
    assert.equal(
      refusedReason(assessments.record(base())),
      'invalid-input',
      'duplicate assessment id refuses without overwriting',
    );
    assert.equal(assessments.listForCompetency('competency.git-basics').length, 1);
  });
});

test('assessment records survive a store reopen with evidence links intact', () => {
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  try {
    const first = openStore(file);
    const record = okValue(createLearningAssessments(first).record(base({
      level: 'demonstrated',
      explainBackRef: 'explain-back-1',
      productCheckStatus: 'passed',
    })));
    first.close();

    const second = openStore(file);
    try {
      const reopened = createLearningAssessments(second);
      assert.deepEqual(okValue(reopened.get('assess-1')), record);
    } finally {
      second.close();
    }
  } finally {
    cleanup(dir);
  }
});

test('migration 23 records still work at latest schema 24 (forward-only chain)', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 35);
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');
  try {
    const v22 = openStore(file, { migrations: MIGRATIONS.slice(0, 22) });
    assert.equal(v22.schemaVersion(), 22);
    v22.close();

    const store = openStore(file);
    try {
      assert.equal(store.schemaVersion(), 35);
      const record = okValue(createLearningAssessments(store).record(base()));
      assert.equal(record.level, 'developing');
    } finally {
      store.close();
    }
  } finally {
    cleanup(dir);
  }
});
