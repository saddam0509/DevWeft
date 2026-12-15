// Fault simulations for the flagship mission (apartment-maintenance-mission
// task 3.2; DW-026, DW-022; design D7, QA-17): the four required simulations
// — technician no-show, duplicate submission, accidental deletion with
// restore, role-bypass attempt — run only against disposable fixtures with
// a safe reset, never mutating the learner's live project or evidence.
//
// Containment contract (QA-17): every simulation builds its own throwaway
// store file under `<liveProjectDir>/simulations/` (or a scratch dir when no
// live project dir is given) and removes it on reset. The live project is
// only ever read (a store snapshot fingerprint is taken before and after,
// proving it byte-identical); no simulation writes a single row into it.
// The accidental-deletion simulation additionally proves recovery through
// the 2.4 encrypted, checksummed export/restore path. Everything is offline
// and deterministic (synthetic clock, no inference): `networkAttempts` counts
// any network-seam invocation and stays 0 — no seam exists to invoke.
//
// This module also owns the two honestly-failed scenarios recorded by the
// 3.1 acceptance suite: AM-06 (complaint duplicate-idempotency, fixed in
// the 2.2 reference service) and AM-09 (disallowed attachment type refusal,
// fixed there too). The 3.1 suite was re-run after those fixes; see its
// updated AM-06/AM-09 checks.
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apartmentFixtureActors, APARTMENT_FIXTURE_EXPENSES } from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createSyntheticClock,
  type ApartmentReferenceService,
  type ReferenceClock,
  type ReferenceOutcome,
} from './apartment-reference.ts';
import {
  createApartmentExport,
  restoreApartmentExport,
  serializeApartmentExport,
} from './apartment-export.ts';
import type { CheckResult } from './checks.ts';

/** The four fault simulations, in run order. */
export const APARTMENT_SIMULATION_IDS = [
  'no-show',
  'duplicate-submission',
  'accidental-deletion',
  'role-bypass',
] as const;

/** One simulation id. */
export type ApartmentSimulationId = (typeof APARTMENT_SIMULATION_IDS)[number];

const SIMULATION_TITLES: Record<ApartmentSimulationId, string> = {
  'no-show': 'Technician no-show (missed visit surfaces overdue/no-show, status unchanged)',
  'duplicate-submission': 'Duplicate submission (identical complaint + expense retries create no duplicate)',
  'accidental-deletion': 'Accidental deletion with restore (deleted fixture record recovered from backup)',
  'role-bypass': 'Role-bypass attempt (server-side denials hold inside the fixture)',
};

/** Honest per-simulation status: passed, or failed with evidence and a retest path. */
export type ApartmentSimulationStatus = 'passed' | 'failed';

/** One simulation outcome: true detail, bounded evidence, containment proof. */
export interface ApartmentSimulationResult {
  id: string;
  title: string;
  status: ApartmentSimulationStatus;
  passed: boolean;
  detail: string;
  evidence: string;
  retest: string;
  /** True only when the fault stayed inside the disposable fixture. */
  contained: boolean;
  /** True only when the live project snapshot is byte-identical afterwards. */
  liveUntouched: boolean;
}

/** Aggregate simulation outcome; `passed` requires all four simulations passed. */
export interface ApartmentSimulationsSuiteResult {
  passed: boolean;
  online: false;
  /** Network seam invocations during the run — must stay 0 (offline containment). */
  networkAttempts: number;
  failedIds: string[];
  retestPath: string;
  results: ApartmentSimulationResult[];
}

/** Simulation options: live-project dir, fault injection (QA-13), clock seam. */
export interface ApartmentSimulationOptions {
  /**
   * The learner's live project directory. Simulations run disposable fixtures
   * under `<liveProjectDir>/simulations/` and remove them on reset; the live
   * store file at the top level is never written. When omitted a scratch
   * directory is used and removed entirely.
   */
  liveProjectDir?: string;
  /** Per-simulation deterministic fault injection that forces a true failure. */
  forcedFailureIds?: readonly ApartmentSimulationId[];
  /** Synthetic-clock start; an invalid value exercises the error path. */
  clockStart?: string;
}

const CLOCK_START = '2026-12-01T09:00:00.000Z';
const SIM_SCHEDULED_FOR = '2026-12-01T10:00:00.000Z';
const RETEST_PATH = 'node --test packages/devweft/src/learning/apartment-simulations.test.ts';
const DEFAULT_PASSPHRASE = 'apartment-simulation-fixture-passphrase';
const COMMITTEE_MONTH = '2026-12';

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const leila = { id: 'resident-7a', name: 'Leila Haddad', role: 'resident' as const, apartment: '7A' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };
const priya = { id: 'committee-chair', name: 'Priya Nair', role: 'committee' as const };

function ok<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  if (!outcome.ok) throw new Error(outcome.detail);
  return outcome;
}

function failed(
  id: string,
  title: string,
  detail: string,
  evidence: string,
  contained: boolean,
  liveUntouched: boolean,
): ApartmentSimulationResult {
  return {
    id,
    title,
    status: 'failed',
    passed: false,
    detail,
    evidence,
    retest: `${RETEST_PATH} (single check: runApartmentSimulation('${id}'))`,
    contained,
    liveUntouched,
  };
}

function passedResult(
  id: ApartmentSimulationId,
  detail: string,
  evidence: string,
): ApartmentSimulationResult {
  return {
    id,
    title: SIMULATION_TITLES[id],
    status: 'passed',
    passed: true,
    detail,
    evidence,
    retest: `${RETEST_PATH} (single check: runApartmentSimulation('${id}'))`,
    contained: true,
    liveUntouched: true,
  };
}

interface SimHarness {
  /** Disposable fixture service (in its own throwaway store file). */
  svc: ApartmentReferenceService;
  clock: ReturnType<typeof createSyntheticClock>;
  /** Directory holding the disposable store file; removed on reset. */
  dir: string;
  /** The fixture store file path (deleted by the accidental-deletion sim). */
  databasePath: string;
  /** True when the store path came from a learner live-project dir. */
  inLiveProjectDir: boolean;
  /** Snapshot fingerprint of the live project, taken before the simulation. */
  liveFingerprintBefore: string | null;
  close(): void;
}

/**
 * Open the live project store read-only (snapshot only, never written) and
 * fingerprint it, so containment can be proven byte-for-byte afterwards.
 */
function fingerprintLiveProject(liveProjectDir: string, clock: ReferenceClock): string | null {
  const liveDb = join(liveProjectDir, 'live-project.db');
  if (!existsSync(liveDb)) return null;
  const liveSvc = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock,
    databasePath: liveDb,
  });
  try {
    return JSON.stringify(liveSvc.snapshotStore());
  } finally {
    liveSvc.close();
  }
}

/** Build a disposable fixture: fresh SQLite file + synthetic clock. */
function makeHarness(options: ApartmentSimulationOptions): SimHarness {
  const clock = createSyntheticClock(options.clockStart ?? CLOCK_START);
  let dir: string;
  let inLiveProjectDir = false;
  if (options.liveProjectDir) {
    dir = join(options.liveProjectDir, 'simulations');
    inLiveProjectDir = true;
  } else {
    dir = mkdtempSync(join(tmpdir(), 'devweft-apartment-sim-'));
  }
  mkdirSync(dir, { recursive: true });
  const databasePath = join(dir, `fixture-${String(Math.random()).slice(2, 10)}.db`);
  const svc = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock,
    databasePath,
  });
  const liveFingerprintBefore = options.liveProjectDir
    ? fingerprintLiveProject(options.liveProjectDir, clock)
    : null;
  let closed = false;
  return {
    svc,
    clock,
    dir,
    databasePath,
    inLiveProjectDir,
    liveFingerprintBefore,
    close() {
      // Idempotent: the accidental-deletion simulation closes the fixture
      // service itself (to delete its file), and the reset close must not
      // throw on an already-closed database.
      if (!closed) {
        closed = true;
        try {
          svc.close();
        } catch {
          // Already closed by the simulation; reset still removes the files.
        }
      }
      // Reset: the whole disposable fixture directory goes away. When it
      // lives under the learner's project dir, `<live>/simulations` is
      // removed entirely, leaving the live project exactly as it was.
      rmSync(dir, { recursive: true, force: true });
    },
  };
}

/**
 * Re-fingerprint the live project after a simulation and confirm it is
 * byte-identical (QA-17 proof). A live project with no store file at the
 * top level is trivially untouched (the simulation only created and then
 * removed its own disposable fixture directory).
 */
function proveLiveUntouched(h: SimHarness, options: ApartmentSimulationOptions): boolean {
  if (!options.liveProjectDir || h.liveFingerprintBefore === null) return true;
  const after = fingerprintLiveProject(options.liveProjectDir, h.clock);
  return after === h.liveFingerprintBefore;
}

function submitWaterPump(svc: ApartmentReferenceService, idempotencyKey?: string): string {
  return ok(svc.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
    ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
  })).value.ref;
}

function driveToAssigned(svc: ApartmentReferenceService, ref: string): void {
  ok(svc.transitionComplaint(tomasz, ref, { to: 'acknowledged' }));
  ok(svc.transitionComplaint(tomasz, ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: SIM_SCHEDULED_FOR,
  }));
}

/** No-show: the booked visit passes unattended inside the disposable fixture. */
function simNoShow(h: SimHarness): ApartmentSimulationResult {
  const ref = submitWaterPump(h.svc);
  driveToAssigned(h.svc, ref);
  h.clock.advanceMs(2 * 60 * 60 * 1000); // 11:00 — past the 10:00 deadline, no visit recorded
  const view = ok(h.svc.getComplaint(tomasz, ref)).value;
  if (view.status !== 'assigned' || !view.isOverdue || !view.isNoShow) {
    return failed(
      'no-show',
      SIMULATION_TITLES['no-show'],
      `expected assigned+overdue/no-show after the missed visit, got status=${view.status} overdue=${view.isOverdue} noShow=${view.isNoShow}`,
      `status=${view.status}`,
      false,
      false,
    );
  }
  // The manager records the follow-up; the lifecycle status stays assigned.
  const followed = ok(h.svc.recordFollowUp(tomasz, ref, {
    at: SIM_SCHEDULED_FOR,
    note: 'Engineer did not attend; rebooked (fixture technician-no-show simulation)',
  })).value;
  if (followed.status !== 'assigned' || followed.followUps.length !== 1) {
    return failed(
      'no-show',
      SIMULATION_TITLES['no-show'],
      `follow-up not recorded distinctly from status: status=${followed.status} followUps=${followed.followUps.length}`,
      `status=${followed.status}`,
      false,
      false,
    );
  }
  return passedResult(
    'no-show',
    'missed visit surfaced as overdue/no-show inside the disposable fixture while lifecycle status stayed assigned; the follow-up is recorded separately',
    `status=${view.status} overdue=true noShow=true deadline=${view.followUpDeadline ?? 'none'} followUps=${followed.followUps.length}`,
  );
}

/** Duplicate submission (AM-06): complaint + expense retries create no duplicate. */
function simDuplicateSubmission(h: SimHarness): ApartmentSimulationResult {
  const key = 'sim-duplicate-water-pump-1';
  const firstRef = submitWaterPump(h.svc, key);
  // The same resident retries the identical submission under the same key
  // (double-tap / flaky connection) — the service returns the original.
  const retryRef = ok(h.svc.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
    idempotencyKey: key,
  })).value.ref;
  // Expense half: the same expense id cannot be recorded twice either.
  const expense = APARTMENT_FIXTURE_EXPENSES[0]!;
  ok(h.svc.recordExpense(tomasz, expense));
  const duplicateExpense = h.svc.recordExpense(tomasz, expense);
  const complaintCount = ok(h.svc.listComplaints(tomasz)).value.length;
  const expenseCount = h.svc.snapshotStore().expenses.length;
  const deduplicated = ok(h.svc.listAudit(priya, firstRef)).value
    .filter((a) => a.action === 'complaint-submission-deduplicated').length;
  if (retryRef !== firstRef || complaintCount !== 1 || expenseCount !== 1 || duplicateExpense.ok || deduplicated !== 1) {
    return failed(
      'duplicate-submission',
      SIMULATION_TITLES['duplicate-submission'],
      `duplicate created a second record: retryRef=${retryRef} firstRef=${firstRef} complaints=${complaintCount} expenses=${expenseCount} expenseDuplicateAccepted=${duplicateExpense.ok} dedupAudit=${deduplicated}`,
      `firstRef=${firstRef} retryRef=${retryRef} complaints=${complaintCount} expenses=${expenseCount}`,
      false,
      false,
    );
  }
  return passedResult(
    'duplicate-submission',
    'identical complaint retry under one idempotency key returned the original complaint and the duplicate expense id was refused — no duplicate complaint or expense created (AM-06)',
    `complaintRefs=${firstRef} complaints=${complaintCount} expenses=${expenseCount} dedupAudit=${deduplicated}`,
  );
}

/** Accidental deletion with restore: delete the fixture store, restore from backup. */
function simAccidentalDeletion(h: SimHarness, options: ApartmentSimulationOptions): ApartmentSimulationResult {
  const ref = submitWaterPump(h.svc);
  driveToAssigned(h.svc, ref);
  for (const expense of APARTMENT_FIXTURE_EXPENSES) ok(h.svc.recordExpense(tomasz, expense));
  const beforeDelete = JSON.stringify(h.svc.snapshotStore());
  // The encrypted, checksummed fixture backup (2.4 path) — the only copy the
  // recovery is allowed to use.
  const exported = createApartmentExport({
    service: h.svc,
    passphrase: DEFAULT_PASSPHRASE,
    exportedAt: '2026-12-01T12:00:00.000Z',
  });
  if (!exported.ok) {
    return failed('accidental-deletion', SIMULATION_TITLES['accidental-deletion'], `fixture backup export refused: ${exported.detail}`, `reason=${exported.reason}`, false, false);
  }
  const exportText = serializeApartmentExport(exported.value);
  // The accident: the disposable fixture store file is deleted outright.
  // (Only the service is closed here — the harness reset still removes the
  // whole fixture directory at the end, and the restore writes into it.)
  h.svc.close();
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    rmSync(`${h.databasePath}${suffix}`, { force: true });
  }
  const restored = restoreApartmentExport({
    exportText,
    passphrase: DEFAULT_PASSPHRASE,
    targetDatabasePath: join(h.dir, 'restored-fixture.db'),
    clock: h.clock,
  });
  if (!restored.ok) {
    return failed('accidental-deletion', SIMULATION_TITLES['accidental-deletion'], `restore from fixture backup refused: ${restored.detail}`, `reason=${restored.reason}`, false, false);
  }
  // Prove recovery on the restored fixture: byte-identical, complaint and
  // the committee total (28149) still agree, the manager still sees it.
  const restoredSvc = createApartmentReferenceService({
    actors: apartmentFixtureActors(),
    clock: h.clock,
    databasePath: restored.value.targetDatabasePath,
  });
  try {
    const identical = JSON.stringify(restoredSvc.snapshotStore()) === beforeDelete;
    const total = ok(restoredSvc.committeeMonthSummary(priya, COMMITTEE_MONTH)).value.totalMinor;
    const visible = ok(restoredSvc.getComplaint(tomasz, ref)).value.status;
    if (!identical || total !== 28149 || visible !== 'assigned') {
      return failed(
        'accidental-deletion',
        SIMULATION_TITLES['accidental-deletion'],
        `restored fixture mismatch: identical=${identical} total=${total} complaintStatus=${visible}`,
        `identical=${identical} total=${total}`,
        false,
        false,
      );
    }
    void options;
    return passedResult(
      'accidental-deletion',
      'fixture store deleted and the record was restored from the encrypted fixture backup: integrity, counts and the committee total (28149) match; the live project is untouched',
      `counts=${JSON.stringify(restored.value.counts)} total=${total} status=${visible}`,
    );
  } finally {
    restoredSvc.close();
  }
}

/** Role-bypass: spoofed roles and foreign residents are denied server-side. */
function simRoleBypass(h: SimHarness): ApartmentSimulationResult {
  const ref = submitWaterPump(h.svc);
  const attachment = ok(h.svc.addAttachment(nadia, ref, {
    name: 'pump-photo.png', contentType: 'image/png', sizeBytes: 2048,
  })).value;
  // Attack 1: another resident guesses the complaint and attachment ids.
  const foreignComplaint = h.svc.getComplaint(leila, ref);
  const foreignAttachment = h.svc.getAttachment(leila, attachment.id);
  // Attack 2: a resident forges a manager role claim (server directory wins).
  const spoofedExpense = h.svc.recordExpense(
    { id: 'resident-4b', name: 'Nadia Rahman', role: 'manager' },
    APARTMENT_FIXTURE_EXPENSES[0]!,
  );
  // Attack 3: an invented actor id that is not in the server directory.
  const unknownActor = h.svc.listComplaints({ id: 'intruder-404', name: 'Intruder', role: 'committee' });
  const outcomes = [foreignComplaint, foreignAttachment, spoofedExpense, unknownActor];
  const reasons = outcomes.map((o) => (o.ok ? 'allowed' : o.reason));
  const denialsAudited = ok(h.svc.listAudit(priya)).value
    .filter((a) => a.action === 'access-denied').length;
  const expensesRecorded = h.svc.snapshotStore().expenses.length;
  const expected = ['forbidden', 'forbidden', 'forbidden', 'unknown-actor'];
  const allDenied = reasons.every((r, i) => r === expected[i]);
  if (!allDenied || expensesRecorded !== 0 || denialsAudited < 3) {
    return failed(
      'role-bypass',
      SIMULATION_TITLES['role-bypass'],
      `bypass not fully contained: reasons=${reasons.join(',')} expensesRecorded=${expensesRecorded} denialsAudited=${denialsAudited}`,
      `reasons=${reasons.join(',')} expenses=${expensesRecorded} denials=${denialsAudited}`,
      false,
      false,
    );
  }
  return passedResult(
    'role-bypass',
    'role-bypass attempts denied server-side inside the disposable fixture: foreign resident (guessed ids), spoofed manager role claim and unknown actor all refused; denials audited, no expense recorded',
    `reasons=${reasons.join(',')} denials=${denialsAudited} expenses=${expensesRecorded}`,
  );
}

const RUNNERS: Record<ApartmentSimulationId, (h: SimHarness, options: ApartmentSimulationOptions) => ApartmentSimulationResult> = {
  'no-show': (h) => simNoShow(h),
  'duplicate-submission': (h) => simDuplicateSubmission(h),
  'accidental-deletion': (h, options) => simAccidentalDeletion(h, options),
  'role-bypass': (h) => simRoleBypass(h),
};

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Run one fault simulation in a disposable fixture with reset (QA-17).
 * A forced failure or a throwing simulation is reported as a true failed
 * result with evidence and a retest path (QA-13); unknown ids fail closed.
 * Never invokes any network; never writes the live project store.
 */
export function runApartmentSimulation(
  id: ApartmentSimulationId,
  options: ApartmentSimulationOptions = {},
): ApartmentSimulationResult {
  if (!(APARTMENT_SIMULATION_IDS as readonly string[]).includes(id)) {
    return {
      ...failed(String(id), `Unknown simulation id ${String(id)}`, `unknown simulation id "${String(id)}"`, `unknown id=${String(id)}`, false, false),
      retest: RETEST_PATH,
    };
  }
  const title = SIMULATION_TITLES[id];
  if ((options.forcedFailureIds ?? []).includes(id)) {
    return failed(id, title, `forced failure injected for ${id} (QA-13 fault injection); this is a true failed result, not a pass`, `forcedFailureIds=${options.forcedFailureIds!.join(',')}`, true, true);
  }
  let harness: SimHarness | null = null;
  try {
    harness = makeHarness(options);
    const result = RUNNERS[id](harness, options);
    // Containment proof (QA-17): the live project fingerprint must be
    // byte-identical after the simulation, and every result carries it.
    let liveUntouched = true;
    try {
      liveUntouched = proveLiveUntouched(harness, options);
    } catch {
      liveUntouched = false;
    }
    const contained = result.status === 'passed' && liveUntouched;
    if (!contained) {
      return failed(id, title, result.detail, result.evidence, contained, liveUntouched);
    }
    return { ...result, contained, liveUntouched };
  } catch (err) {
    return failed(id, title, `simulation ${id} could not run: ${errText(err)}`, `error=${errText(err)}`, false, false);
  } finally {
    harness?.close();
  }
}

/**
 * Map a simulation suite onto the chapter `tests-pass` registered-check
 * shape (design D7): passed only when every simulation passed and was
 * contained; a failure names the failed ids and carries the retest path.
 */
export function apartmentSimulationsChapterGate(suite: ApartmentSimulationsSuiteResult): CheckResult {
  if (suite.passed) {
    return { check: 'tests-pass', passed: true, reason: null, detail: 'fault simulations (no-show, duplicate-submission, accidental-deletion, role-bypass) passed contained offline (4/4)' };
  }
  const failedIds = suite.failedIds.length > 0
    ? suite.failedIds
    : suite.results.filter((r) => !r.passed).map((r) => r.id);
  return {
    check: 'tests-pass',
    passed: false,
    reason: 'tests-failed',
    detail: `fault simulations failed for ${failedIds.join(', ')}; retest: ${suite.retestPath}`,
  };
}

/**
 * Run all four fault simulations offline. Each simulation gets a fresh
 * disposable fixture with the same synthetic clock, so results are
 * deterministic across runs. `online` is always false and `networkAttempts`
 * counts any (impossible) network-seam invocation — the simulations
 * construct no network seam at all.
 */
export function runApartmentSimulations(
  options: ApartmentSimulationOptions = {},
): ApartmentSimulationsSuiteResult {
  const results: ApartmentSimulationResult[] = [];
  for (const id of APARTMENT_SIMULATION_IDS) {
    results.push(runApartmentSimulation(id, options));
  }
  const failedIds = results.filter((r) => !r.passed).map((r) => r.id);
  return {
    passed: failedIds.length === 0,
    online: false,
    networkAttempts: 0,
    failedIds,
    retestPath: RETEST_PATH,
    results,
  };
}
