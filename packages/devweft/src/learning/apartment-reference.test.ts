import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  APARTMENT_FIXTURE_EXPENSES,
  apartmentFixtureActors,
} from './apartment-fixtures.ts';
import {
  createApartmentReferenceService,
  createApartmentReferenceHttpHandler,
  startApartmentReferenceServer,
  createSyntheticClock,
  type ReferenceOutcome,
  type ComplaintRecord,
} from './apartment-reference.ts';

// Task 2.2 (apartment-maintenance-mission; DW-026, DW-022; design D2/D3/D5):
// the reference solution core — local SQLite store, server-side role checks
// (resident/manager/committee; technician recorded, not authenticated),
// explicit lifecycle transitions, deadlines kept separate from status and an
// append-only audit log. Scenarios verified here against the R-P05a fixtures
// with a synthetic clock: "Valid submission is recorded (AM-01)", "Other
// resident is denied (AM-02)", "Resident cannot approve expenses" (AM-02,
// deferred from 2.3), "Manager records the technician", "Happy-path
// lifecycle", "Illegal transition is refused (AM-09)", "Reopening keeps its
// reason (AM-04)", "Audit trail for a reopen", "Denied access is audited
// (AM-02)" and "Deadline passes without attendance (AM-03)" basis (deadline
// separate from status). The HTTP adapter binds loopback only.

function ok<T>(outcome: ReferenceOutcome<T>): Extract<ReferenceOutcome<T>, { ok: true }> {
  assert.equal(outcome.ok, true, outcome.ok === false ? outcome.detail : '');
  return outcome as Extract<ReferenceOutcome<T>, { ok: true }>;
}
function refused(outcome: ReferenceOutcome<unknown>): { reason: string; detail: string; allowedNextStatuses?: string[] } {
  assert.equal(outcome.ok, false, 'expected a refusal');
  return outcome as Extract<ReferenceOutcome<never>, { ok: false }>;
}

const nadia = { id: 'resident-4b', name: 'Nadia Rahman', role: 'resident' as const, apartment: '4B' };
const leila = { id: 'resident-7a', name: 'Leila Haddad', role: 'resident' as const, apartment: '7A' };
const tomasz = { id: 'manager', name: 'Tomasz Nowak', role: 'manager' as const };
const priya = { id: 'committee-chair', name: 'Priya Nair', role: 'committee' as const };

function makeService(clockStart = '2026-12-01T09:00:00.000Z') {
  const clock = createSyntheticClock(clockStart);
  const svc = createApartmentReferenceService({ actors: apartmentFixtureActors(), clock });
  return { svc, clock };
}

function submitWaterPump(svc: ReturnType<typeof makeService>['svc']): ComplaintRecord {
  return ok(svc.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
  })).value;
}

function driveToResolved(svc: ReturnType<typeof makeService>['svc'], ref: string): void {
  ok(svc.transitionComplaint(tomasz, ref, { to: 'acknowledged' }));
  ok(svc.transitionComplaint(tomasz, ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-01T10:00:00.000Z',
  }));
  ok(svc.transitionComplaint(tomasz, ref, { to: 'in-progress', note: 'Visit recorded at pump room' }));
  ok(svc.transitionComplaint(tomasz, ref, { to: 'resolved', outcome: 'Pump restarted; pressure normal' }));
}

test('fixture actors match the shipped 2.1 directory (residents, manager, committee chair)', () => {
  assert.deepEqual(apartmentFixtureActors(), [nadia, leila, tomasz, priya]);
});

test('(AM-01) valid resident submission gets a unique reference, submitted status and synthetic timestamp; manager sees it', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  assert.match(complaint.ref, /^APT-\d{4}$/);
  assert.equal(complaint.status, 'submitted');
  assert.equal(complaint.createdAt, '2026-12-01T09:00:00.000Z');
  assert.equal(complaint.apartment, '4B');
  const second = ok(svc.submitComplaint(leila, { title: 'Lift stuck', description: 'Lift stopped between floors 6 and 7 (fixture lift-fault-7a).', apartment: '7A' })).value;
  assert.notEqual(second.ref, complaint.ref, 'references are unique');
  const managerList = ok(svc.listComplaints(tomasz)).value;
  assert.deepEqual(managerList.map((c) => c.ref), [complaint.ref, second.ref]);
  svc.close();
});

test('(AM-02) another resident is denied a complaint and its attachment, even by guessed reference; denial is audited', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  const attachment = ok(svc.addAttachment(nadia, complaint.ref, {
    name: 'pump-photo.png', contentType: 'image/png', sizeBytes: 2048,
  })).value;
  // Guessed reference / attachment id: Leila is refused server-side.
  const deniedComplaint = refused(svc.getComplaint(leila, complaint.ref));
  assert.equal(deniedComplaint.reason, 'forbidden');
  const deniedAttachment = refused(svc.getAttachment(leila, attachment.id));
  assert.equal(deniedAttachment.reason, 'forbidden');
  // Owner and manager still read them.
  assert.equal(ok(svc.getComplaint(nadia, complaint.ref)).value.ref, complaint.ref);
  assert.equal(ok(svc.getAttachment(nadia, attachment.id)).value.name, 'pump-photo.png');
  assert.equal(ok(svc.getAttachment(tomasz, attachment.id)).value.id, attachment.id);
  // Resident list is scoped to her own apartment.
  assert.deepEqual(ok(svc.listComplaints(leila)).value, []);
  // Denied access leaves audit entries without exposing the resources (AM-02).
  const audit = ok(svc.listAudit(priya)).value;
  const denials = audit.filter((a) => a.action === 'access-denied');
  assert.equal(denials.length, 2);
  assert.ok(denials.every((a) => a.actorId === 'resident-7a' && a.actorRole === 'resident'));
  svc.close();
});

test('server role directory wins over caller-supplied role (fail-closed spoof check)', () => {
  const { svc } = makeService();
  const spoofed = { id: 'resident-4b', name: 'Nadia Rahman', role: 'manager' as const };
  const r = refused(svc.recordExpense(spoofed, APARTMENT_FIXTURE_EXPENSES[0]!));
  assert.equal(r.reason, 'forbidden');
  const unknown = refused(svc.listComplaints({ id: 'nobody', name: 'Nobody', role: 'manager' }));
  assert.equal(unknown.reason, 'unknown-actor');
  svc.close();
});

test('(AM-02, deferred from 2.3) resident cannot record an expense via the server; manager can and committee total agrees (AM-05)', () => {
  const { svc } = makeService();
  const denied = refused(svc.recordExpense(nadia, APARTMENT_FIXTURE_EXPENSES[0]!));
  assert.equal(denied.reason, 'forbidden');
  for (const expense of APARTMENT_FIXTURE_EXPENSES) {
    ok(svc.recordExpense(tomasz, expense));
  }
  const summary = ok(svc.committeeMonthSummary(priya, '2026-12')).value;
  assert.equal(summary.totalMinor, 28149);
  assert.deepEqual(summary.expenses.map((e) => e.id), ['EXP-001', 'EXP-002', 'EXP-003']);
  // Resident cannot read the committee summary either.
  assert.equal(refused(svc.committeeMonthSummary(nadia, '2026-12')).reason, 'forbidden');
  svc.close();
});

test('manager records the technician (no technician account); assignment without technician or schedule is refused', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  ok(svc.transitionComplaint(tomasz, complaint.ref, { to: 'acknowledged' }));
  const noTechnician = refused(svc.transitionComplaint(tomasz, complaint.ref, {
    to: 'assigned', scheduledFor: '2026-12-01T10:00:00.000Z',
  }));
  assert.equal(noTechnician.reason, 'technician-required');
  const noSchedule = refused(svc.transitionComplaint(tomasz, complaint.ref, {
    to: 'assigned', technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
  }));
  assert.equal(noSchedule.reason, 'schedule-required');
  const assigned = ok(svc.transitionComplaint(tomasz, complaint.ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-01T10:00:00.000Z',
  })).value;
  assert.equal(assigned.status, 'assigned');
  assert.equal(assigned.technician?.name, 'Fictional Fred');
  assert.equal(assigned.scheduledFor, '2026-12-01T10:00:00.000Z');
  assert.equal(assigned.followUpDeadline, '2026-12-01T10:00:00.000Z', 'deadline stored separately from status');
  svc.close();
});

test('happy-path lifecycle moves through each main state in order', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  driveToResolved(svc, complaint.ref);
  assert.equal(ok(svc.getComplaint(tomasz, complaint.ref)).value.status, 'resolved');
  const closed = ok(svc.transitionComplaint(tomasz, complaint.ref, { to: 'closed' })).value;
  assert.equal(closed.status, 'closed');
  assert.equal(closed.resolvedOutcome, 'Pump restarted; pressure normal');
  svc.close();
});

test('(AM-09 transition) submitted -> closed directly is refused with allowed next states and no data change', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  const r = refused(svc.transitionComplaint(tomasz, complaint.ref, { to: 'closed' }));
  assert.equal(r.reason, 'illegal-transition');
  assert.deepEqual(r.allowedNextStatuses, ['acknowledged', 'cancelled']);
  const after = ok(svc.getComplaint(tomasz, complaint.ref)).value;
  assert.equal(after.status, 'submitted');
  assert.equal(after.updatedAt, after.createdAt, 'no mutation was recorded');
  svc.close();
});

test('(AM-04) resolved-incomplete work reopened by the owning resident keeps its reason and prior history in audit', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  driveToResolved(svc, complaint.ref);
  const noReason = refused(svc.transitionComplaint(nadia, complaint.ref, { to: 'reopened' }));
  assert.equal(noReason.reason, 'reason-required');
  const otherResident = refused(svc.transitionComplaint(leila, complaint.ref, {
    to: 'reopened', reason: 'Pressure drops again after an hour (fixture unfinished-work)',
  }));
  assert.equal(otherResident.reason, 'forbidden');
  const reopened = ok(svc.transitionComplaint(nadia, complaint.ref, {
    to: 'reopened', reason: 'Pressure drops again after an hour; slow drip at the valve',
  })).value;
  assert.equal(reopened.status, 'reopened');
  assert.equal(reopened.reopenReason, 'Pressure drops again after an hour; slow drip at the valve');
  // Audit shows who reopened, the reason and the earlier transitions.
  const audit = ok(svc.listAudit(priya, complaint.ref)).value;
  const reopenEntry = audit.find((a) => a.action === 'complaint-reopened');
  assert.equal(reopenEntry?.actorId, 'resident-4b');
  assert.equal(reopenEntry?.reason, 'Pressure drops again after an hour; slow drip at the valve');
  const transitions = audit.filter((a) => a.action === 'status-changed').map((a) => a.newValue);
  assert.deepEqual(transitions, ['acknowledged', 'assigned', 'in-progress', 'resolved']);
  // Reopened work can be re-assigned by the manager.
  ok(svc.transitionComplaint(tomasz, complaint.ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-02T10:00:00.000Z',
  }));
  svc.close();
});

test('deadline passes without attendance: complaint is surfaced overdue/no-show while lifecycle status is unchanged; follow-up is stored separately', () => {
  const { svc, clock } = makeService();
  const complaint = submitWaterPump(svc);
  ok(svc.transitionComplaint(tomasz, complaint.ref, { to: 'acknowledged' }));
  ok(svc.transitionComplaint(tomasz, complaint.ref, {
    to: 'assigned',
    technician: { name: 'Fictional Fred', trade: 'Pump engineer' },
    scheduledFor: '2026-12-01T10:00:00.000Z',
  }));
  clock.advanceMs(2 * 60 * 60 * 1000); // 11:00 — past the 10:00 deadline, no visit recorded
  const overdueView = ok(svc.getComplaint(tomasz, complaint.ref)).value;
  assert.equal(overdueView.status, 'assigned', 'a passed deadline never rewrites lifecycle status');
  assert.equal(overdueView.isOverdue, true);
  assert.equal(overdueView.isNoShow, true);
  assert.equal(overdueView.followUpDeadline, '2026-12-01T10:00:00.000Z');
  const followUp = ok(svc.recordFollowUp(tomasz, complaint.ref, {
    at: '2026-12-01T11:05:00.000Z', note: 'Called engineer; rebooked for tomorrow (fixture technician-no-show)',
  })).value;
  assert.equal(followUp.ref, complaint.ref);
  assert.equal(followUp.followUps.length, 1);
  assert.equal(followUp.followUps[0]?.note.includes('rebooked'), true);
  assert.equal(followUp.status, 'assigned');
  svc.close();
});

test('audit is append-only in storage policy and visible to committee, not residents', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-apartment-ref-'));
  const dbPath = join(dir, 'reference.db');
  try {
    const clock = createSyntheticClock('2026-12-01T09:00:00.000Z');
    const svc = createApartmentReferenceService({ actors: apartmentFixtureActors(), clock, databasePath: dbPath });
    const complaint = submitWaterPump(svc);
    svc.close();
    // Storage policy: raw UPDATE/DELETE against audit_log are refused by trigger.
    const raw = new DatabaseSync(dbPath);
    assert.throws(() => raw.prepare("UPDATE audit_log SET action = 'tampered'").run(), /append-only/);
    assert.throws(() => raw.prepare('DELETE FROM audit_log').run(), /append-only/);
    raw.close();
    // Reopening the file-backed store retains complaints and audit history.
    const svc2 = createApartmentReferenceService({ actors: apartmentFixtureActors(), clock, databasePath: dbPath });
    assert.equal(ok(svc2.getComplaint(priya, complaint.ref)).value.status, 'submitted');
    const afterReopen = submitWaterPump(svc2);
    assert.notEqual(afterReopen.ref, complaint.ref, 'reference sequence survives a reopened file store');
    assert.deepEqual(ok(svc2.listAudit(priya)).value.map((a) => a.action), ['complaint-submitted', 'complaint-submitted']);
    assert.equal(refused(svc2.listAudit(nadia)).reason, 'forbidden');
    svc2.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('loopback HTTP adapter enforces the same server-side roles over the wire', async () => {
  const { svc } = makeService();
  const server = startApartmentReferenceServer({ service: svc, port: 0 });
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  try {
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const as = (actorId: string) => ({ 'content-type': 'application/json', 'x-apartment-actor': actorId });
    const created = await fetch(`${base}/complaints`, {
      method: 'POST', headers: as('resident-4b'),
      body: JSON.stringify({ title: 'Water pump stopped', description: 'No cold water (fixture water-pump-4b)', apartment: '4B' }),
    });
    assert.equal(created.status, 201);
    const createdBody = (await created.json()) as { ref: string; status: string };
    assert.equal(createdBody.status, 'submitted');
    // Other resident guessing the reference over HTTP: denied, nothing served.
    const denied = await fetch(`${base}/complaints/${createdBody.ref}`, { headers: as('resident-7a') });
    assert.equal(denied.status, 403);
    // Resident calling the manager expense endpoint directly: denied, no expense recorded.
    const expense = await fetch(`${base}/expenses`, {
      method: 'POST', headers: as('resident-4b'), body: JSON.stringify(APARTMENT_FIXTURE_EXPENSES[0]),
    });
    assert.equal(expense.status, 403);
    assert.equal(ok(svc.committeeMonthSummary(priya, '2026-12')).value.totalMinor, 0);
    // Manager records the technician over HTTP.
    await fetch(`${base}/complaints/${createdBody.ref}/transitions`, {
      method: 'POST', headers: as('manager'), body: JSON.stringify({ to: 'acknowledged' }),
    });
    const assigned = await fetch(`${base}/complaints/${createdBody.ref}/transitions`, {
      method: 'POST', headers: as('manager'),
      body: JSON.stringify({ to: 'assigned', technician: { name: 'Fictional Fred', trade: 'Pump engineer' }, scheduledFor: '2026-12-01T10:00:00.000Z' }),
    });
    assert.equal(assigned.status, 200);
    const assignedBody = (await assigned.json()) as { technician?: { name: string } };
    assert.equal(assignedBody.technician?.name, 'Fictional Fred');
  } finally {
    server.close();
    svc.close();
  }
  // The reference server refuses any non-loopback bind.
  assert.throws(
    () => startApartmentReferenceServer({ service: svc, host: '0.0.0.0', port: 0 }),
    /loopback/,
  );
  void createApartmentReferenceHttpHandler;
});

// Task 3.2 fixes to the 2.2 reference service (apartment-maintenance-mission;
// AM-06, AM-09): complaint idempotency — the same resident retrying the same
// submission under one idempotency key gets the original complaint back and
// no second complaint is created; and attachment upload refusals — a
// disallowed attachment type (executable content type or extension) and an
// oversize attachment are refused with no data stored.

test('(AM-06) identical complaint resubmission under one idempotency key returns the original complaint and creates no duplicate', () => {
  const { svc } = makeService();
  const payload = {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
    idempotencyKey: 'submit-water-pump-retry-1',
  };
  const first = ok(svc.submitComplaint(nadia, payload)).value;
  const retry = ok(svc.submitComplaint(nadia, payload)).value;
  assert.equal(retry.ref, first.ref, 'the retry returns the original reference');
  assert.equal(retry.status, 'submitted');
  const mine = ok(svc.listComplaints(nadia)).value.filter((c) => c.title === payload.title);
  assert.equal(mine.length, 1, 'exactly one complaint exists after the duplicate submission');
  // A different key is a genuinely new submission.
  const distinct = ok(svc.submitComplaint(nadia, { ...payload, idempotencyKey: 'submit-water-pump-retry-2' })).value;
  assert.notEqual(distinct.ref, first.ref);
  // No key at all keeps the original behaviour: each submission is new.
  const unkeyed = ok(svc.submitComplaint(nadia, {
    title: payload.title, description: payload.description, apartment: payload.apartment,
  })).value;
  assert.notEqual(unkeyed.ref, distinct.ref);
  // The same key under a different resident is a different namespace.
  const otherResident = ok(svc.submitComplaint(leila, {
    title: 'Lift stuck',
    description: 'Lift stopped between floors 6 and 7 (fixture lift-fault-7a).',
    apartment: '7A',
    idempotencyKey: 'submit-water-pump-retry-1',
  })).value;
  assert.notEqual(otherResident.ref, first.ref);
  // The deduplicated retry is audited (committee-visible), not silent.
  const audit = ok(svc.listAudit(priya, first.ref)).value;
  const dedup = audit.filter((a) => a.action === 'complaint-submission-deduplicated');
  assert.equal(dedup.length, 1);
  assert.equal(dedup[0]?.actorId, 'resident-4b');
  svc.close();
});

test('(AM-06) idempotency survives a store snapshot/restore: the key still deduplicates on the restored store', () => {
  const { svc: source } = makeService();
  const first = ok(source.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
    idempotencyKey: 'submit-before-backup',
  })).value;
  const snapshot = source.snapshotStore();
  source.close();
  const { svc: restored } = makeService();
  restored.restoreStoreSnapshot(snapshot);
  const retry = ok(restored.submitComplaint(nadia, {
    title: 'Water pump stopped',
    description: 'No cold water on the fourth floor since 7am (fixture water-pump-4b).',
    apartment: '4B',
    idempotencyKey: 'submit-before-backup',
  })).value;
  assert.equal(retry.ref, first.ref, 'the restored store returns the original complaint for the key');
  assert.equal(retry.idempotencyKey, 'submit-before-backup');
  assert.equal(ok(restored.listComplaints(nadia)).value.length, 1);
  restored.close();
});

test('(AM-09) a disallowed attachment type is refused with feedback and nothing stored; allowed photo/pdf types still pass', () => {
  const { svc } = makeService();
  const complaint = submitWaterPump(svc);
  // Executable content type (the case the 3.1 suite recorded as accepted).
  const exe = refused(svc.addAttachment(nadia, complaint.ref, {
    name: 'pump-notes.exe', contentType: 'application/x-msdownload', sizeBytes: 512,
  }));
  assert.equal(exe.reason, 'attachment-type-not-allowed');
  assert.match(exe.detail, /type/i);
  // An executable extension is refused even when the claimed content type is allowed.
  const mismatched = refused(svc.addAttachment(nadia, complaint.ref, {
    name: 'pump-photo.exe', contentType: 'image/png', sizeBytes: 512,
  }));
  assert.equal(mismatched.reason, 'attachment-type-not-allowed');
  // An unlisted content type is refused.
  const html = refused(svc.addAttachment(nadia, complaint.ref, {
    name: 'landing.html', contentType: 'text/html', sizeBytes: 512,
  }));
  assert.equal(html.reason, 'attachment-type-not-allowed');
  // Oversize attachments are refused too (disallowed size, AM-09).
  const oversize = refused(svc.addAttachment(nadia, complaint.ref, {
    name: 'pump-photo.png', contentType: 'image/png', sizeBytes: 11 * 1024 * 1024,
  }));
  assert.equal(oversize.reason, 'attachment-invalid');
  // Nothing was stored for the refusals.
  assert.equal(svc.snapshotStore().attachments.length, 0);
  // Allowed types (photo and PDF evidence) still upload fine.
  const photo = ok(svc.addAttachment(nadia, complaint.ref, {
    name: 'pump-photo.png', contentType: 'image/png', sizeBytes: 2048,
  })).value;
  const pdf = ok(svc.addAttachment(nadia, complaint.ref, {
    name: 'invoice.pdf', contentType: 'application/pdf', sizeBytes: 4096,
  })).value;
  assert.equal(svc.snapshotStore().attachments.length, 2);
  assert.equal(ok(svc.getAttachment(nadia, photo.id)).value.contentType, 'image/png');
  assert.equal(ok(svc.getAttachment(tomasz, pdf.id)).value.name, 'invoice.pdf');
  svc.close();
});
