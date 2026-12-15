import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apartmentFixtureActors, APARTMENT_FIXTURE_EXPENSES } from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createSyntheticClock,
  type ReferenceOutcome,
} from './apartment-reference.ts';
import {
  APARTMENT_SIMULATION_IDS,
  apartmentSimulationsChapterGate,
  runApartmentSimulation,
  runApartmentSimulations,
  type ApartmentSimulationId,
  type ApartmentSimulationResult,
} from './apartment-simulations.ts';

// Task 3.2 (apartment-maintenance-mission; DW-026, DW-022; design D7, QA-17,
// AM-06, AM-09): the four fault simulations — technician no-show, duplicate
// submission, accidental deletion with restore, role-bypass attempt — run
// only in disposable fixtures with reset and never touch the live project.
// Each simulation gets its own throwaway store file under a scratch dir, so
// the learner's live project fixture is compared byte-for-byte before/after.

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const leila = { id: 'resident-7a', name: 'Leila Haddad', role: 'resident' as const, apartment: '7A' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };
const priya = { id: 'committee-chair', name: 'Priya Nair', role: 'committee' as const };

function ok<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  if (!outcome.ok) throw new Error(outcome.detail);
  return outcome;
}

/** A disposable-fixture harness: live project kept, all fault work sandboxed. */
function makeHarness() {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-apartment-sim-'));
  const clock = createSyntheticClock('2026-12-01T09:00:00.000Z');
  const live = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock,
    databasePath: join(dir, 'live-project.db'),
  });
  // Seed the live project: one complaint plus the fixture ledger.
  const seeded = ok(live.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
  })).value;
  for (const expense of APARTMENT_FIXTURE_EXPENSES) ok(live.recordExpense(tomasz, expense));
  return { dir, clock, live, seededRef: seeded.ref };
}

function cleanup(h: ReturnType<typeof makeHarness>): void {
  h.live.close();
  rmSync(h.dir, { recursive: true, force: true });
}

function byId(results: readonly ApartmentSimulationResult[], id: ApartmentSimulationId): ApartmentSimulationResult {
  const found = results.find((r) => r.id === id);
  assert.ok(found, `missing simulation result ${id}`);
  return found;
}

test('(QA-17) all four simulations are contained: each is denied/recovered inside its disposable fixture and reset removes the evidence', () => {
  const h = makeHarness();
  try {
    const liveBefore = JSON.stringify(h.live.snapshotStore());
    const suite = runApartmentSimulations({ liveProjectDir: h.dir });
    assert.equal(suite.online, false);
    assert.equal(suite.networkAttempts, 0, 'no network seam was ever invoked');
    assert.deepEqual(suite.results.map((r) => r.id), [...APARTMENT_SIMULATION_IDS]);
    for (const result of suite.results) {
      assert.equal(result.status, 'passed', `${result.id}: ${result.detail}`);
      assert.equal(result.contained, true, `${result.id} must report containment`);
      assert.equal(result.liveUntouched, true, `${result.id} must leave the live project untouched`);
    }
    // Determinism: a second run is identical (synthetic clock, fixed fixtures).
    assert.deepEqual(runApartmentSimulations({ liveProjectDir: h.dir }), suite);
    // QA-17 core: the live project fixture is byte-identical after every run.
    assert.equal(JSON.stringify(h.live.snapshotStore()), liveBefore);
    // Reset really happened: the disposable store files are gone.
    assert.equal(existsSync(join(h.dir, 'simulations')), false);
  } finally {
    cleanup(h);
  }
});

test('no-show simulation: assigned visit passes unattended in the fixture, surfaces overdue/no-show, status unchanged, follow-up recorded', () => {
  const result = runApartmentSimulation('no-show', {});
  assert.equal(result.status, 'passed', result.detail);
  assert.match(result.detail, /no-show/i);
  assert.match(result.detail, /overdue/i);
  assert.match(result.evidence, /assigned/);
  assert.equal(result.contained, true);
});

test('(AM-06) duplicate-submission simulation: identical complaint + expense retries create no second complaint or expense', () => {
  const result = runApartmentSimulation('duplicate-submission', {});
  assert.equal(result.status, 'passed', result.detail);
  assert.match(result.detail, /no duplicate/i);
  assert.match(result.evidence, /APT-0001/);
  assert.equal(result.contained, true);
});

test('accidental-deletion simulation: the deleted fixture record is recovered from the encrypted fixture backup and the live project is untouched', () => {
  const h = makeHarness();
  try {
    const liveBefore = JSON.stringify(h.live.snapshotStore());
    const result = runApartmentSimulation('accidental-deletion', { liveProjectDir: h.dir });
    assert.equal(result.status, 'passed', result.detail);
    assert.equal(result.liveUntouched, true);
    assert.equal(JSON.stringify(h.live.snapshotStore()), liveBefore, 'live project byte-identical');
    assert.match(result.detail, /restored/i);
  } finally {
    cleanup(h);
  }
});

test('(QA-17) role-bypass simulation: server-side denials hold inside the fixture (spoofed role, foreign resident, guessed references), bypass audited', () => {
  const result = runApartmentSimulation('role-bypass', {});
  assert.equal(result.status, 'passed', result.detail);
  assert.match(result.detail, /denied/i);
  assert.match(result.evidence, /forbidden/);
  assert.equal(result.contained, true);
});

test('(QA-13) forced failure shows a true failed result with a retest path and the chapter gate stays unpassed; the retest then passes', () => {
  const forced = runApartmentSimulations({ forcedFailureIds: ['duplicate-submission'] });
  const dup = byId(forced.results, 'duplicate-submission');
  assert.equal(dup.status, 'failed', dup.detail);
  assert.match(dup.detail, /forced failure/i);
  assert.match(dup.retest, /runApartmentSimulation\('duplicate-submission'\)/);
  assert.equal(forced.passed, false);
  const gate = apartmentSimulationsChapterGate(forced);
  assert.equal(gate.check, 'tests-pass');
  assert.equal(gate.passed, false);
  assert.equal(gate.reason, 'tests-failed');
  // The retest path works: rerunning just that simulation without the fault passes.
  const retest = runApartmentSimulation('duplicate-submission', {});
  assert.equal(retest.status, 'passed', retest.detail);
  // And the full suite maps onto a passing chapter gate.
  const passingGate = apartmentSimulationsChapterGate(runApartmentSimulations({}));
  assert.equal(passingGate.passed, true);
  assert.equal(passingGate.reason, null);
});

test('a throwing simulation is reported failed with its error as evidence, never swallowed as a pass; unknown ids fail closed', () => {
  const throwResult = runApartmentSimulation('no-show', { clockStart: 'not-a-date' });
  assert.equal(throwResult.status, 'failed', throwResult.detail);
  assert.match(throwResult.detail, /not-a-date|invalid/i);
  assert.equal(throwResult.contained, false);

  const unknown = runApartmentSimulation('bogus' as never, {});
  assert.equal(unknown.status, 'failed');
  assert.match(unknown.detail, /unknown/i);
});

test('simulations on the same live fixture are independent: each leaves the seeded project byte-identical and the fixture store is reset between runs', () => {
  const h = makeHarness();
  try {
    const liveBefore = JSON.stringify(h.live.snapshotStore());
    const isolated = mkdtempSync(join(tmpdir(), 'devweft-apartment-sim-live-'));
    try {
      const first = runApartmentSimulations({ liveProjectDir: isolated });
      const second = runApartmentSimulations({ liveProjectDir: isolated });
      assert.deepEqual(first, second, 'same live dir, same results — fixtures are reset, no residue');
      assert.equal(existsSync(join(isolated, 'simulations')), false, 'reset removed the disposable stores');
    } finally {
      rmSync(isolated, { recursive: true, force: true });
    }
    assert.equal(JSON.stringify(h.live.snapshotStore()), liveBefore);
    // The seeded live complaint is still intact and readable.
    assert.equal(ok(h.live.getComplaint(tomasz, h.seededRef)).value.status, 'submitted');
    void nadia; void leila; void priya;
  } finally {
    cleanup(h);
  }
});
