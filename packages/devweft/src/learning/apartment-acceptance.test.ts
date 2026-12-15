import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  APARTMENT_ACCEPTANCE_IDS,
  apartmentAcceptanceChapterGate,
  runApartmentAcceptanceCheck,
  runApartmentAcceptanceSuite,
  type ApartmentAcceptanceSuiteResult,
} from './apartment-acceptance.ts';

// Task 3.1 (apartment-maintenance-mission; DW-026, DW-022/023; design D7,
// QA-13): AM-01..AM-10 wired as deterministic offline checks backed by the
// chapter `tests-pass` gate. Honest results only — never faked green:
// AM-01..AM-05, AM-07 and AM-10 have real offline seams and must pass;
// AM-06 (complaint duplicate-idempotency is task 3.2's simulation), AM-09's
// disallowed-attachment-type rejection (not enforced by the 2.2 reference
// service) and AM-08's learner OpenSpec approval gate (a process gate, not a
// runtime seam) cannot be claimed passed by this suite today.

test('(AM-01..AM-05, AM-07, AM-10) offline suite passes the evidenced scenarios with zero network attempts, deterministically', () => {
  const suite = runApartmentAcceptanceSuite();
  assert.equal(suite.online, false);
  assert.equal(suite.networkAttempts, 0, 'no network seam was ever invoked');
  assert.equal(suite.simulatedOutageAttempts, 1, 'AM-10 used only the simulated-outage stub');
  assert.deepEqual(suite.results.map((r) => r.id), [...APARTMENT_ACCEPTANCE_IDS]);
  const byId = new Map(suite.results.map((r) => [r.id, r]));
  for (const id of ['AM-01', 'AM-02', 'AM-03', 'AM-04', 'AM-05', 'AM-07', 'AM-10'] as const) {
    const result = byId.get(id);
    assert.equal(result?.status, 'passed', `${id}: ${result?.detail}`);
    assert.equal(result?.passed, true);
    assert.match(result?.retest ?? '', /apartment-acceptance\.test\.ts/, `${id} carries a retest path`);
  }
  // Determinism: a second run is identical (synthetic clock, fixed fixtures,
  // no timestamps or temp paths leak into results).
  assert.deepEqual(runApartmentAcceptanceSuite(), suite);
});

test('(AM-06) honestly FAILED: expense duplicate-id is refused but a duplicate complaint submission still creates a second complaint (task 3.2 owns the simulation)', () => {
  const result = runApartmentAcceptanceCheck('AM-06');
  assert.equal(result.status, 'failed', result.detail);
  assert.equal(result.passed, false);
  assert.match(result.detail, /expense duplicate[^;]*refused/i);
  assert.match(result.detail, /second complaint/i);
  assert.match(result.detail, /3\.2/);
});

test('(AM-08) honestly NOT-EVIDENCED: suite-local rerun mechanics are shown, but the learner OpenSpec approval gate is not executable by this offline runtime', () => {
  const result = runApartmentAcceptanceCheck('AM-08');
  assert.equal(result.status, 'not-evidenced', result.detail);
  assert.equal(result.passed, false);
  assert.match(result.detail, /28249/, 'the amended-criterion rerun actually ran against the ledger');
  assert.match(result.detail, /not executable/i);
});

test('(AM-09) honestly FAILED: illegal transition and invalid attachment size are refused, but a disallowed attachment type is currently accepted', () => {
  const result = runApartmentAcceptanceCheck('AM-09');
  assert.equal(result.status, 'failed', result.detail);
  assert.match(result.detail, /illegal transition[^;]*refused/i);
  assert.match(result.detail, /invalid size[^;]*refused/i);
  assert.match(result.detail, /disallowed type[^;]*accepted/i);
});

test('(QA-13) forced failure shows a true failed result with a retest path and no false pass; the single-check retest then passes', () => {
  const forced = runApartmentAcceptanceSuite({ forcedFailureIds: ['AM-01'] });
  const am01 = forced.results.find((r) => r.id === 'AM-01');
  assert.equal(am01?.status, 'failed', am01?.detail);
  assert.match(am01?.detail ?? '', /forced failure/i);
  assert.match(am01?.retest ?? '', /runApartmentAcceptanceCheck\('AM-01'\)/);
  assert.equal(forced.passed, false);
  assert.ok(forced.failedIds.includes('AM-01'));
  const gate = apartmentAcceptanceChapterGate(forced);
  assert.equal(gate.check, 'tests-pass');
  assert.equal(gate.passed, false);
  assert.equal(gate.reason, 'tests-failed');
  assert.match(gate.detail, /AM-01/);
  assert.match(gate.detail, /retest/i);
  // The retest path works: rerunning just AM-01 without the injected fault passes.
  const retest = runApartmentAcceptanceCheck('AM-01');
  assert.equal(retest.status, 'passed', retest.detail);
});

test('(QA-13) a throwing check is reported failed with its error as evidence, never swallowed as a pass', () => {
  const result = runApartmentAcceptanceCheck('AM-03', { clockStart: 'not-a-date' });
  assert.equal(result.status, 'failed', result.detail);
  assert.match(result.detail, /not-a-date|invalid/i);
});

test('chapter gate maps a fully passed suite to a passing tests-pass check, and unknown check ids fail closed', () => {
  const fake = {
    passed: true,
    online: false,
    networkAttempts: 0,
    simulatedOutageAttempts: 1,
    failedIds: [],
    retestPath: 'node --test packages/devweft/src/learning/apartment-acceptance.test.ts',
    results: APARTMENT_ACCEPTANCE_IDS.map((id) => ({
      id,
      title: id,
      status: 'passed' as const,
      passed: true,
      detail: 'ok',
      evidence: 'ok',
      retest: 'node --test packages/devweft/src/learning/apartment-acceptance.test.ts',
    })),
  } satisfies ApartmentAcceptanceSuiteResult;
  const gate = apartmentAcceptanceChapterGate(fake);
  assert.deepEqual([gate.check, gate.passed, gate.reason], ['tests-pass', true, null]);

  const full = runApartmentAcceptanceSuite();
  assert.equal(full.passed, false, 'honest non-passed ids keep the suite unpassed');
  assert.deepEqual(full.failedIds, ['AM-06', 'AM-08', 'AM-09']);

  const unknown = runApartmentAcceptanceCheck('AM-99' as never);
  assert.equal(unknown.status, 'failed');
  assert.match(unknown.detail, /unknown/i);
});

test('suite results never leak the export passphrase', () => {
  const suite = runApartmentAcceptanceSuite({ passphrase: 'suite-fixture-passphrase-do-not-leak' });
  assert.equal(JSON.stringify(suite).includes('suite-fixture-passphrase-do-not-leak'), false);
});
