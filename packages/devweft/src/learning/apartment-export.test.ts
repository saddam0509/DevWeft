import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  APARTMENT_FIXTURE_EXPENSES,
  apartmentFixtureActors,
} from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createSyntheticClock,
  type ApartmentReferenceService,
  type ReferenceOutcome,
} from './apartment-reference.ts';
import {
  createApartmentExport,
  parseApartmentExport,
  restoreApartmentExport,
  serializeApartmentExport,
  type ApartmentExportOutcome,
} from './apartment-export.ts';

// Task 2.4 (apartment-maintenance-mission; DW-026, DW-023; design D6):
// the encrypted, checksummed export restore proof (AM-07). Scenarios:
// "Restore into a fresh environment (AM-07)" — integrity, record counts and
// the key complaint/expense workflows pass on the restored store — and
// "Corrupt export is refused" — checksum failure refuses the restore before
// any write, leaving both the would-be target and the live store untouched.

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const leila = { id: 'resident-7a', name: 'Leila Haddad', role: 'resident' as const, apartment: '7A' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };
const priya = { id: 'committee-chair', name: 'Priya Nair', role: 'committee' as const };
const PASSPHRASE = 'correct-horse-fixture-passphrase';
const EXPORTED_AT = '2026-12-01T12:00:00.000Z';

function ok<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  assert.equal(outcome.ok, true, outcome.ok === false ? outcome.detail : '');
  return outcome as Extract<ReferenceOutcome<T>, { ok: true }>;
}

function exportOk<T>(outcome: ApartmentExportOutcome<T>): Extract<ApartmentExportOutcome<T>, { ok: true }> {
  assert.equal(outcome.ok, true, outcome.ok === false ? outcome.detail : '');
  return outcome as Extract<ApartmentExportOutcome<T>, { ok: true }>;
}

function exportRefused(outcome: ApartmentExportOutcome<unknown>): { reason: string; detail: string } {
  assert.equal(outcome.ok, false, 'expected an export refusal');
  return outcome as Extract<ApartmentExportOutcome<never>, { ok: false }>;
}

interface SeededSource {
  dir: string;
  sourcePath: string;
  svc: ApartmentReferenceService;
  firstRef: string;
  secondRef: string;
}

function seedSource(): SeededSource {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-apartment-export-'));
  const sourcePath = join(dir, 'live.db');
  const clock = createSyntheticClock('2026-12-01T09:00:00.000Z');
  const svc = createApartmentReferenceService({ actors: apartmentFixtureActors(), clock, databasePath: sourcePath });
  const first = ok(svc.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
  })).value;
  ok(svc.transitionComplaint(tomasz, first.ref, { to: 'acknowledged' }));
  ok(svc.transitionComplaint(tomasz, first.ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-01T10:00:00.000Z',
  }));
  ok(svc.transitionComplaint(tomasz, first.ref, { to: 'in-progress', note: 'Visit recorded at pump room' }));
  ok(svc.addAttachment(nadia, first.ref, { name: 'pump-photo.png', contentType: 'image/png', sizeBytes: 2048 }));
  ok(svc.recordFollowUp(tomasz, first.ref, { at: '2026-12-01T11:00:00.000Z', note: 'Returned to finish the seal work' }));
  const second = ok(svc.submitComplaint(leila, {
    title: 'Lift stuck',
    description: 'Lift stopped between floors 6 and 7 (fixture lift-fault-7a).',
    apartment: '7A',
  })).value;
  for (const expense of APARTMENT_FIXTURE_EXPENSES) ok(svc.recordExpense(tomasz, expense));
  return { dir, sourcePath, svc, firstRef: first.ref, secondRef: second.ref };
}

function cleanup(seeded: SeededSource): void {
  seeded.svc.close();
  rmSync(seeded.dir, { recursive: true, force: true });
}

test('(AM-07) encrypted checksummed export restores into a fresh isolated store: integrity, counts and key workflows pass', () => {
  const seeded = seedSource();
  let restoredSvc: ApartmentReferenceService | null = null;
  try {
    const exported = exportOk(createApartmentExport({
      service: seeded.svc,
      passphrase: PASSPHRASE,
      exportedAt: EXPORTED_AT,
    })).value;
    assert.equal(exported.kind, 'devweft-apartment-export');
    assert.equal(exported.version, 1);
    assert.equal(exported.exportedAt, EXPORTED_AT);
    assert.match(exported.checksum, /^[0-9a-f]{64}$/);
    assert.deepEqual(exported.counts, {
      complaints: 2,
      followUps: 1,
      attachments: 1,
      expenses: 3,
      auditEntries: 10,
    });
    const text = serializeApartmentExport(exported);
    // Encrypted at rest: no complaint story plaintext leaks into the export.
    assert.equal(text.includes('Water pump stopped'), false);
    assert.equal(text.includes('Fictional Fred'), false);
    assert.equal(text.includes(PASSPHRASE), false);
    assert.deepEqual(exportOk(parseApartmentExport(text)).value, exported);

    const targetPath = join(seeded.dir, 'restored.db');
    const restored = exportOk(restoreApartmentExport({
      exportText: text,
      passphrase: PASSPHRASE,
      targetDatabasePath: targetPath,
    })).value;
    assert.equal(restored.integrity, 'ok');
    assert.equal(restored.verified, true);
    assert.deepEqual(restored.counts, exported.counts);
    assert.equal(existsSync(targetPath), true);

    // The restored snapshot is byte-for-byte the live snapshot (integrity +
    // record counts), and the restored service runs the key workflows.
    const clock = createSyntheticClock('2026-12-01T13:00:00.000Z');
    restoredSvc = createApartmentReferenceService({
      actors: apartmentFixtureActors(),
      clock,
      databasePath: targetPath,
    });
    assert.deepEqual(restoredSvc.snapshotStore(), seeded.svc.snapshotStore());
    const complaints = ok(restoredSvc.listComplaints(priya)).value;
    assert.deepEqual(complaints.map((c) => c.ref), [seeded.firstRef, seeded.secondRef]);
    const first = complaints.find((c) => c.ref === seeded.firstRef)!;
    assert.equal(first.status, 'in-progress');
    assert.deepEqual(first.technician, { name: 'Fictional Fred', trade: 'Pump engineer' });
    assert.equal(first.followUps[0]?.note, 'Returned to finish the seal work');
    // Key workflow continues on the restored store: resolve, then reopen.
    const resolved = ok(restoredSvc.transitionComplaint(tomasz, seeded.firstRef, {
      to: 'resolved',
      outcome: 'Pump restarted; pressure normal',
    })).value;
    assert.equal(resolved.status, 'resolved');
    const reopened = ok(restoredSvc.transitionComplaint(nadia, seeded.firstRef, {
      to: 'reopened',
      reason: 'Pressure drops again after an hour (fixture unfinished-work)',
    })).value;
    assert.equal(reopened.status, 'reopened');
    // Expense workflow and audit history survive the round-trip (AM-05 total).
    const summary = ok(restoredSvc.committeeMonthSummary(priya, '2026-12')).value;
    assert.equal(summary.totalMinor, 28149);
    assert.deepEqual(summary.expenses.map((e) => e.id), ['EXP-001', 'EXP-002', 'EXP-003']);
    const audit = ok(restoredSvc.listAudit(priya)).value;
    assert.equal(audit.filter((a) => a.action === 'complaint-submitted').length, 2);
    assert.ok(audit.some((a) => a.action === 'complaint-reopened' && a.actorId === 'resident-4b'));
    // Server-side roles still enforced on the restored store (AM-02).
    assert.equal((restoredSvc.listComplaints(leila) as { ok: boolean }).ok, true);
    assert.deepEqual(ok(restoredSvc.listComplaints(leila)).value.map((c) => c.ref), [seeded.secondRef]);
  } finally {
    restoredSvc?.close();
    cleanup(seeded);
  }
});

test('each export uses fresh encryption randomness: two exports differ but both verify and restore', () => {
  const seeded = seedSource();
  try {
    const first = exportOk(createApartmentExport({ service: seeded.svc, passphrase: PASSPHRASE, exportedAt: EXPORTED_AT })).value;
    const second = exportOk(createApartmentExport({ service: seeded.svc, passphrase: PASSPHRASE, exportedAt: EXPORTED_AT })).value;
    assert.notEqual(first.ciphertext, second.ciphertext);
    assert.notEqual(first.checksum, second.checksum);
    for (const [index, envelope] of [first, second].entries()) {
      const targetPath = join(seeded.dir, `restored-${index}.db`);
      const restored = exportOk(restoreApartmentExport({
        exportText: serializeApartmentExport(envelope),
        passphrase: PASSPHRASE,
        targetDatabasePath: targetPath,
      })).value;
      assert.equal(restored.verified, true);
    }
  } finally {
    cleanup(seeded);
  }
});

test('corrupt export (tampered ciphertext) is refused on checksum before any write; live store untouched', () => {
  const seeded = seedSource();
  try {
    const before = seeded.svc.snapshotStore();
    const envelope = exportOk(createApartmentExport({
      service: seeded.svc,
      passphrase: PASSPHRASE,
      exportedAt: EXPORTED_AT,
    })).value;
    const mid = Math.floor(envelope.ciphertext.length / 2);
    const replacement = envelope.ciphertext[mid] === 'A' ? 'B' : 'A';
    const tampered = {
      ...envelope,
      ciphertext: envelope.ciphertext.slice(0, mid) + replacement + envelope.ciphertext.slice(mid + 1),
    };
    const targetPath = join(seeded.dir, 'should-not-exist.db');
    const refusedRestore = exportRefused(restoreApartmentExport({
      exportText: serializeApartmentExport(tampered),
      passphrase: PASSPHRASE,
      targetDatabasePath: targetPath,
    }));
    assert.equal(refusedRestore.reason, 'checksum-mismatch');
    assert.equal(existsSync(targetPath), false, 'no target store was created');
    // Checksum is verified before decryption: even with a wrong passphrase the
    // refusal reason stays checksum-mismatch, never a decryption attempt.
    const refusedWithWrongPassphrase = exportRefused(restoreApartmentExport({
      exportText: serializeApartmentExport(tampered),
      passphrase: 'wrong-passphrase',
      targetDatabasePath: targetPath,
    }));
    assert.equal(refusedWithWrongPassphrase.reason, 'checksum-mismatch');
    assert.equal(existsSync(targetPath), false);
    // Live store untouched by either refused restore.
    assert.deepEqual(seeded.svc.snapshotStore(), before);
  } finally {
    cleanup(seeded);
  }
});

test('tampered checksum, tampered counts, wrong passphrase and malformed exports are all refused fail-closed', () => {
  const seeded = seedSource();
  try {
    const envelope = exportOk(createApartmentExport({
      service: seeded.svc,
      passphrase: PASSPHRASE,
      exportedAt: EXPORTED_AT,
    })).value;
    const targetPath = join(seeded.dir, 'target.db');
    const attempt = (exportText: string, passphrase: string): { reason: string } =>
      exportRefused(restoreApartmentExport({ exportText, passphrase, targetDatabasePath: targetPath }));

    const badChecksum = (envelope.checksum[0] === '0' ? '1' : '0') + envelope.checksum.slice(1);
    assert.equal(attempt(serializeApartmentExport({ ...envelope, checksum: badChecksum }), PASSPHRASE).reason, 'checksum-mismatch');
    assert.equal(
      attempt(serializeApartmentExport({ ...envelope, counts: { ...envelope.counts, complaints: envelope.counts.complaints + 1 } }), PASSPHRASE).reason,
      'counts-mismatch',
    );
    assert.equal(attempt(serializeApartmentExport(envelope), 'wrong-passphrase').reason, 'decrypt-failed');
    assert.equal(attempt('this is not json', PASSPHRASE).reason, 'malformed-export');
    assert.equal(
      attempt(serializeApartmentExport({ ...envelope, kind: 'something-else' } as unknown as typeof envelope), PASSPHRASE).reason,
      'malformed-export',
    );
    assert.equal(
      attempt(serializeApartmentExport({ ...envelope, version: 99 } as unknown as typeof envelope), PASSPHRASE).reason,
      'malformed-export',
    );
    assert.equal(attempt(serializeApartmentExport(envelope), '').reason, 'passphrase-required');
    assert.equal(existsSync(targetPath), false, 'no refused attempt created a target store');
  } finally {
    cleanup(seeded);
  }
});

test('restore refuses a non-empty target and leaves its contents untouched; empty passphrase refuses export', () => {
  const seeded = seedSource();
  try {
    assert.equal(
      exportRefused(createApartmentExport({ service: seeded.svc, passphrase: '', exportedAt: EXPORTED_AT })).reason,
      'passphrase-required',
    );
    assert.equal(
      exportRefused(createApartmentExport({ service: seeded.svc, passphrase: PASSPHRASE, exportedAt: '' })).reason,
      'exported-at-required',
    );
    const envelope = exportOk(createApartmentExport({
      service: seeded.svc,
      passphrase: PASSPHRASE,
      exportedAt: EXPORTED_AT,
    })).value;
    const targetPath = join(seeded.dir, 'occupied.db');
    writeFileSync(targetPath, 'sentinel: pre-existing live store bytes\n');
    const refusedRestore = exportRefused(restoreApartmentExport({
      exportText: serializeApartmentExport(envelope),
      passphrase: PASSPHRASE,
      targetDatabasePath: targetPath,
    }));
    assert.equal(refusedRestore.reason, 'target-not-empty');
    assert.equal(readFileSync(targetPath, 'utf8'), 'sentinel: pre-existing live store bytes\n');
  } finally {
    cleanup(seeded);
  }
});
