// R-Q13a1 tasks 2.1+2.2 (learning-career-and-specialist; DW-026/DW-025/
// DW-022; EDU-04, EDU-20; AC-25; ADR-013/022/026/041; design D2): authored
// virtual-company playbook packs replayed through the settled instance seam,
// with in-simulation fences — change/defect events land only at safe
// checkpoints as authored persona events, never real actions; the simulated
// label is retained on every record and export, and real-employer exports
// refuse. Against a real temporary Store, deterministic and offline.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  SIMULATION_EVENT_KINDS,
  SIMULATED_EXPERIENCE_LABEL,
  createVirtualCompany,
  seededPlaybookSequence,
  validateVirtualCompanyPlaybook,
} from './virtual-company.ts';
import type { VirtualCompanyOutcome, VirtualCompanyPlaybook } from './virtual-company.ts';

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

function okValue<T>(outcome: VirtualCompanyOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: VirtualCompanyOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

/** The authored playbook: one sprint week, defect + change behind a checkpoint. */
function playbook(): VirtualCompanyPlaybook {
  return {
    playbookId: 'vc-sprint-1',
    title: 'Virtual company sprint week 1',
    packId: 'virtual-company',
    seed: 'sprint-week-1',
    personas: [
      { id: 'lead', role: 'tech lead' },
      { id: 'client', role: 'client' },
      { id: 'qa', role: 'QA engineer' },
      { id: 'reviewer', role: 'reviewer' },
    ],
    checkpoints: ['sprint-checkpoint'],
    events: [
      { id: 'ticket-1', kind: 'ticket-arrived', personaId: 'lead', summary: 'Ticket VC-1 arrives: export onboarding summary' },
      { id: 'sprint-plan', kind: 'sprint-planned', personaId: 'lead', summary: 'Sprint planned around ticket VC-1' },
      { id: 'standup-1', kind: 'stand-up', personaId: 'lead', summary: 'Stand-up: ticket VC-1 in progress' },
      { id: 'estimate-1', kind: 'estimate-recorded', personaId: 'lead', summary: 'Estimate recorded for ticket VC-1', options: ['2 story points', '3 story points', '5 story points'] },
      { id: 'defect-1', kind: 'defect-filed', personaId: 'qa', summary: 'QA defect on ticket VC-1: empty export crashes', requiresCheckpointId: 'sprint-checkpoint' },
      { id: 'change-1', kind: 'change-requested', personaId: 'client', summary: 'Client change: add CSV column', requiresCheckpointId: 'sprint-checkpoint' },
      { id: 'review-1', kind: 'review-completed', personaId: 'reviewer', summary: 'PR-style review of ticket VC-1 completed' },
      { id: 'retro-1', kind: 'retro-held', personaId: 'lead', summary: 'Retrospective held for sprint 1' },
      { id: 'release-1', kind: 'release-recorded', personaId: 'lead', summary: 'Simulated release recorded for sprint 1' },
    ],
  };
}

function startOptions(over: Record<string, unknown> = {}) {
  return {
    playbook: playbook(),
    instanceId: 'vc-inst-1',
    packVersion: '1.0.0',
    packDigest: 'sha256:vcplaybook',
    lockRef: 'lock-vc-1',
    locale: 'en',
    goals: ['virtual-company'],
    assistanceMode: 'practice-with-hints' as const,
    projectRef: 'proj-vc',
    branchRef: 'learner/sprint-1',
    rubricVersion: 'rubric-3',
    ...over,
  };
}

/** Hash every file under a directory (the learner's real project sentinel). */
function fingerprintDir(dir: string): string {
  const parts: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d).sort()) {
      const p = join(d, name);
      try {
        parts.push(`${name}:${createHash('sha256').update(readFileSync(p)).digest('hex')}`);
      } catch {
        walk(p);
      }
    }
  };
  walk(dir);
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

test('closed event kinds name the working-week shapes (scenario: playbook vocabulary)', () => {
  assert.deepEqual([...SIMULATION_EVENT_KINDS], [
    'ticket-arrived', 'sprint-planned', 'stand-up', 'estimate-recorded',
    'defect-filed', 'change-requested', 'review-completed', 'retro-held',
    'release-recorded',
  ]);
  assert.match(SIMULATED_EXPERIENCE_LABEL, /simulated experience/);
  assert.match(SIMULATED_EXPERIENCE_LABEL, /not employment or accreditation/);
});

test('playbook validation refuses a fence event with no safe checkpoint (task 2.2 fence-by-authoring)', () => {
  const bad = playbook();
  bad.events = bad.events.map((e): VirtualCompanyPlaybook['events'][number] => {
    if (e.id !== 'defect-1') return e;
    return e.personaId
      ? { id: e.id, kind: e.kind, personaId: e.personaId, summary: e.summary }
      : { id: e.id, kind: e.kind, summary: e.summary };
  });
  const outcome = validateVirtualCompanyPlaybook(bad);
  assert.equal(refusedReason(outcome), 'invalid-playbook');
});

test('playbook validation refuses unknown kinds, unknown personas and duplicate ids', () => {
  const unknownKind = { ...playbook(), events: [{ id: 'x', kind: 'deploy-to-prod', summary: 'nope' }] };
  assert.equal(refusedReason(validateVirtualCompanyPlaybook(unknownKind)), 'invalid-playbook');
  const unknownPersona = playbook();
  unknownPersona.events = [{ id: 't', kind: 'ticket-arrived', personaId: 'ghost', summary: 'ticket' }];
  assert.equal(refusedReason(validateVirtualCompanyPlaybook(unknownPersona)), 'invalid-playbook');
  const dup = playbook();
  dup.events = [dup.events[0]!, dup.events[0]!];
  assert.equal(refusedReason(validateVirtualCompanyPlaybook(dup)), 'invalid-playbook');
});

test('seeded sequence is deterministic and the seed selects authored variants (task 2.1)', () => {
  const pb = playbook();
  const a = seededPlaybookSequence(pb, 'sprint-week-1');
  const b = seededPlaybookSequence(pb, 'sprint-week-1');
  assert.deepEqual(a, b);
  // Authored order is preserved in the replayed sequence.
  assert.deepEqual(a.map((e) => e.eventId), pb.events.map((e) => e.id));
  // The estimate variant is one of the authored options, chosen by the seed.
  assert.ok(pb.events[3]!.options?.includes(a[3]!.payload));
  // A different seed still replays deterministically within itself.
  const c = seededPlaybookSequence(pb, 'another-week');
  const d = seededPlaybookSequence(pb, 'another-week');
  assert.deepEqual(c, d);
  assert.ok(pb.events[3]!.options?.includes(c[3]!.payload));
});

test('ticket travels discovery to reviewed delivery with labelled simulated evidence (AC-25, task 2.1)', () => {
  const dir = tmpDir('devweft-vc-store-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const vc = createVirtualCompany(store);
    const started = okValue(vc.startPlaybook(startOptions()));
    assert.equal(started.instanceId, 'vc-inst-1');
    // Every playbook event is pinned as an instance primitive plus the checkpoint.
    assert.ok(started.primitives.includes('ev:defect-1'));
    assert.ok(started.primitives.includes('sprint-checkpoint'));

    for (const ev of ['ticket-1', 'sprint-plan', 'standup-1', 'estimate-1']) {
      const landed = okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: ev }));
      assert.equal(landed.simulated, true);
      assert.match(landed.label, /simulated/);
    }

    // Fence: the defect cannot land before its safe checkpoint is verified,
    // and the refusal records nothing.
    const tooEarly = vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'defect-1' });
    assert.equal(refusedReason(tooEarly), 'outside-safe-checkpoint');
    const mid = okValue(vc.getRecordedEvents({ instanceId: 'vc-inst-1' }));
    assert.deepEqual(mid, ['ticket-1', 'sprint-plan', 'standup-1', 'estimate-1']);

    // The learner verifies the safe checkpoint on their own branch, then the
    // authored persona events land as simulation records.
    okValue(vc.verifyCheckpoint({ instanceId: 'vc-inst-1', primitiveId: 'sprint-checkpoint', evidenceRef: 'learner-branch:sprint-1-check' }));
    const defect = okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'defect-1' }));
    assert.match(defect.label, /not employment or accreditation/);
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'change-1' }));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'review-1' }));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'retro-1' }));
    const release = okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'release-1' }));
    assert.equal(release.simulated, true);

    // Recorded evidence stays labelled simulated on every row.
    const snapshot = okValue(vc.getRecordedEvents({ instanceId: 'vc-inst-1' }));
    assert.deepEqual(snapshot, playbook().events.map((e) => e.id));
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('events land only in authored order and duplicates refuse (task 2.1 determinism)', () => {
  const dir = tmpDir('devweft-vc-order-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const vc = createVirtualCompany(store);
    okValue(vc.startPlaybook(startOptions()));
    assert.equal(
      refusedReason(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'standup-1' })),
      'invalid-transition',
    );
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'ticket-1' }));
    assert.equal(
      refusedReason(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'ticket-1' })),
      'duplicate-event',
    );
    assert.equal(
      refusedReason(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'nope-1' })),
      'unknown-event',
    );
    assert.equal(
      refusedReason(vc.landEvent({ instanceId: 'missing', playbook: playbook(), eventId: 'sprint-plan' })),
      'no-instance',
    );
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('simulation events never touch the real project: hash-asserted before/after (task 2.2 fence)', () => {
  const dir = tmpDir('devweft-vc-store2-');
  const projectDir = tmpDir('devweft-vc-project-');
  writeFileSync(join(projectDir, 'app.ts'), 'export const answer = 42;\n');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const before = fingerprintDir(projectDir);
    const vc = createVirtualCompany(store, {
      projectSentinel: { fingerprint: () => fingerprintDir(projectDir) },
    });
    okValue(vc.startPlaybook(startOptions()));
    for (const ev of ['ticket-1', 'sprint-plan', 'standup-1', 'estimate-1']) {
      const landed = okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: ev }));
      assert.equal(landed.projectUntouched, true);
    }
    okValue(vc.verifyCheckpoint({ instanceId: 'vc-inst-1', primitiveId: 'sprint-checkpoint', evidenceRef: 'learner-branch:sprint-1-check' }));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'defect-1' }));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'change-1' }));
    assert.equal(fingerprintDir(projectDir), before);
  } finally {
    store.close();
    cleanup(dir);
    cleanup(projectDir);
  }
});

test('refused real-employer export: naming an employer or credential refuses (scenario: simulated label cannot be dropped)', () => {
  const dir = tmpDir('devweft-vc-export-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const vc = createVirtualCompany(store);
    okValue(vc.startPlaybook(startOptions()));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: playbook(), eventId: 'ticket-1' }));

    assert.equal(
      refusedReason(vc.exportSimulatedRecord({ instanceId: 'vc-inst-1', employerName: 'Acme Corp' })),
      'real-employer-export',
    );
    assert.equal(
      refusedReason(vc.exportSimulatedRecord({ instanceId: 'vc-inst-1', credentialName: 'Certified Professional' })),
      'real-employer-export',
    );

    const exported = okValue(vc.exportSimulatedRecord({ instanceId: 'vc-inst-1' }));
    assert.equal(exported.simulated, true);
    assert.match(exported.label, /simulated experience/);
    assert.match(exported.label, /not employment or accreditation/);
    assert.deepEqual(exported.landedEventIds, ['ticket-1']);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('replay of recorded events matches the seeded authored sequence (task 2.1)', () => {
  const dir = tmpDir('devweft-vc-replay-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const pb = playbook();
    const vc = createVirtualCompany(store);
    okValue(vc.startPlaybook(startOptions({ playbook: pb })));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: pb, eventId: 'ticket-1' }));
    okValue(vc.landEvent({ instanceId: 'vc-inst-1', playbook: pb, eventId: 'sprint-plan' }));

    const replay = okValue(vc.replayRecorded({ instanceId: 'vc-inst-1', playbook: pb, seed: 'sprint-week-1' }));
    assert.equal(replay.matchesRecorded, true);
    assert.deepEqual(replay.recordedEventIds, ['ticket-1', 'sprint-plan']);
    assert.deepEqual(replay.sequence.map((e) => e.eventId), seededPlaybookSequence(pb, 'sprint-week-1').map((e) => e.eventId));

    // A snapshot whose recorded order diverges does not match.
    const diverged = okValue(vc.replayRecorded({ instanceId: 'vc-inst-1', playbook: pb, seed: 'sprint-week-1', recordedOverride: ['sprint-plan', 'ticket-1'] }));
    assert.equal(diverged.matchesRecorded, false);
  } finally {
    store.close();
    cleanup(dir);
  }
});
