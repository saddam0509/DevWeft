// Specialist tracks (learning-career-and-specialist tasks 4.1 + 4.2,
// DW-025/DW-026; EDU-21; OA-33 owner 2026-12-14; R-N19; ADR-013/026/028/041;
// design D4):
// - 4.1: one reviewed reference activity per approved specialty (IoT,
//   robotics, games, networking, GIS, CV, scientific computing, data
//   science, blockchain fundamentals, accessibility, media, green
//   computing, electronics) as data over shared packs — references only,
//   never duplicated pack bodies — on free simulators / synthetic data /
//   disclosed optional hardware, with no paid service. Unreviewed
//   candidate content cannot activate (missing review named); a reviewed
//   simulator activity runs offline (deterministic, no fetcher involved).
// - 4.2: OA-33 tool handling for specialty labs through the settled
//   runtime-admission seam: Group A optional packs fetched only on
//   profile need behind the R-N19 licence gate (clean install fetches
//   nothing), Group B detect-only with "install X to unlock" (nothing
//   installed silently; detected tools run only on explicit learner
//   action under the sandbox floor, below-floor refusal AC-19), Group C
//   sandbox-only, Group D refused by name. Counting fakes prove no fetch,
//   install or send in any branch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  APPROVED_SPECIALTIES,
  SPECIALTY_AUTOMATION_LEVELS,
  SPECIALTY_AUTOMATION_STAGES,
  createSpecialtyActivities,
  type SpecialtyActivitiesOutcome,
  type SpecialtyActivityInput,
} from './specialty-activities.ts';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';

function okValue<T>(outcome: SpecialtyActivitiesOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refused<T>(outcome: SpecialtyActivitiesOutcome<T>): { reason: string; detail: string } {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return outcome as { reason: string; detail: string };
}

function countingFetcher() {
  const calls: string[] = [];
  return {
    calls,
    fetcher: async (runtime: string) => {
      calls.push(runtime);
      return new TextEncoder().encode(`fake ${runtime} pack bytes`);
    },
  };
}

function countingProbe(result: boolean) {
  const calls: string[] = [];
  return {
    calls,
    probe: async (runtime: string) => {
      calls.push(runtime);
      return result;
    },
  };
}

function levelsProbe(available: SandboxLevel[]): { levels: () => Promise<LevelInfo[]>; calls: number } {
  const probe = {
    calls: 0,
    levels: async (): Promise<LevelInfo[]> => {
      probe.calls += 1;
      return (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: available.includes(level),
        ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
        label: level === 'L0' ? 'L0 (reduced isolation)' : level,
      }));
    },
  };
  return probe;
}

const VALID_AUTOMATION = {
  instruct: 'L1', simulate: 'L1', practice: 'L1', assess: 'L2', feedback: 'L1', report: 'L1',
} as const;

function candidateActivity(over: Partial<SpecialtyActivityInput> = {}): SpecialtyActivityInput {
  return {
    activityId: 'candidate-lab-1',
    specialty: 'iot',
    title: 'Candidate IoT lab',
    kind: 'lab',
    mode: 'simulator',
    packRefs: [{ packId: 'embedded-basics', version: '1.0.0' }],
    runtimes: [],
    optionalHardware: null,
    automation: { ...VALID_AUTOMATION },
    shortestPath: ['simulate', 'practice', 'assess', 'report'],
    review: null,
    ...over,
  };
}

// --- 4.1: the reviewed reference-activity catalogue ---

test('4.1 catalogue: one reviewed reference activity per approved specialty', () => {
  const specialties = createSpecialtyActivities();
  const listed = okValue(specialties.listSpecialties());
  assert.deepEqual(
    listed.map((s) => s.id).sort(),
    APPROVED_SPECIALTIES.map((s) => s.id).sort(),
    'the approved specialty list is the brief §8 / tasks.md union',
  );
  const activities = okValue(specialties.listActivities());
  for (const specialty of listed) {
    const forSpecialty = activities.filter((a) => a.specialty === specialty.id);
    assert.ok(forSpecialty.length >= 1, `${specialty.id} has a reference activity`);
    assert.ok(
      forSpecialty.some((a) => a.review !== null),
      `${specialty.id} has a REVIEWED reference activity`,
    );
  }
  // The task-named trio is present with its reviewer evidence.
  for (const id of ['iot', 'robotics', 'games']) {
    const activity = activities.find((a) => a.specialty === id && a.review !== null);
    assert.ok(activity, `${id} reviewed activity exists`);
    assert.ok(activity.review!.reviewer.length > 0 && activity.review!.evidenceRef.length > 0);
  }
});

test('4.1 activities are data over shared packs: references only, no duplicated bodies', () => {
  const specialties = createSpecialtyActivities();
  const activities = okValue(specialties.listActivities());
  for (const activity of activities) {
    assert.ok(activity.packRefs.length >= 1, `${activity.activityId} references shared packs`);
    for (const ref of activity.packRefs) {
      assert.deepEqual(
        Object.keys(ref).filter((k) => k !== 'skillId').sort(),
        ['packId', 'version'],
        `${activity.activityId} reference carries identity only, never a pack body`,
      );
    }
    // Fully automated ladder: every stage automated at a named level.
    assert.deepEqual(Object.keys(activity.automation).sort(), [...SPECIALTY_AUTOMATION_STAGES].sort());
    for (const level of Object.values(activity.automation)) {
      assert.ok((SPECIALTY_AUTOMATION_LEVELS as readonly string[]).includes(level));
    }
    // Shortest path: non-empty, valid stages, ends at report.
    assert.ok(activity.shortestPath.length >= 1 && activity.shortestPath.at(-1) === 'report');
    for (const stage of activity.shortestPath) {
      assert.ok((SPECIALTY_AUTOMATION_STAGES as readonly string[]).includes(stage));
    }
  }
  // No duplicated bodies: two specialties pin the SAME immutable pack
  // version — one registry record (same digest) serves both.
  const iot = okValue(specialties.activateActivity({ activityId: 'iot-sensor-simulation' }));
  const robotics = okValue(specialties.activateActivity({ activityId: 'robotics-path-simulation' }));
  const iotEmbedded = iot.packs.find((p) => p.packId === 'embedded-basics');
  const roboticsEmbedded = robotics.packs.find((p) => p.packId === 'embedded-basics');
  assert.ok(iotEmbedded && roboticsEmbedded, 'both reference the shared embedded pack');
  assert.equal(iotEmbedded.version, roboticsEmbedded.version);
  assert.equal(iotEmbedded.digest, roboticsEmbedded.digest, 'one immutable version, shared — not copied');
  assert.deepEqual(Object.keys(iotEmbedded).sort(), ['digest', 'packId', 'version']);
});

test('scenario (4.1): specialty activity runs without paid hardware — offline simulator/synthetic path', () => {
  const specialties = createSpecialtyActivities();
  // Networking with no special hardware installed: the reviewed simulator
  // activity activates over shared packs and runs deterministically
  // offline (no fetcher/probe exists in this path at all).
  const networking = okValue(specialties.activateActivity({ activityId: 'networking-topology-simulation' }));
  assert.equal(networking.mode, 'simulator');
  assert.ok(networking.packs.length >= 1);
  const run = okValue(specialties.runSimulator({ activityId: 'networking-topology-simulation', seed: 7 }));
  assert.equal(run.steps.length, SPECIALTY_AUTOMATION_STAGES.length);
  assert.deepEqual(run.steps.map((s) => s.stage), [...SPECIALTY_AUTOMATION_STAGES]);
  // Deterministic: the same seed replays the same run; a different seed differs.
  const replay = okValue(specialties.runSimulator({ activityId: 'networking-topology-simulation', seed: 7 }));
  assert.deepEqual(replay, run);
  const other = okValue(specialties.runSimulator({ activityId: 'networking-topology-simulation', seed: 8 }));
  assert.notDeepEqual(other.steps.map((s) => s.reading), run.steps.map((s) => s.reading));
  // Optional hardware, when offered, is disclosed separately before use.
  const iot = okValue(specialties.activateActivity({ activityId: 'iot-sensor-simulation' }));
  assert.ok(iot.optionalHardware && iot.optionalHardware.length > 0, 'IoT optional hardware is disclosed');
  assert.match(iot.optionalHardware, /optional/i);
});

test('scenario (4.1): unreviewed specialty content stays unactivated until reviewed', () => {
  const specialties = createSpecialtyActivities();
  const defined = okValue(specialties.defineActivity(candidateActivity()));
  assert.equal(defined.review, null);

  const refusedActivation = specialties.activateActivity({ activityId: 'candidate-lab-1' });
  const refusal = refused(refusedActivation);
  assert.equal(refusal.reason, 'unreviewed');
  assert.match(refusal.detail, /review/i, 'the missing review is named');
  assert.match(refusal.detail, /candidate-lab-1/);

  // No simulator runs for unreviewed content either.
  const refusedRun = refused(specialties.runSimulator({ activityId: 'candidate-lab-1' }));
  assert.equal(refusedRun.reason, 'unreviewed');

  // Recording the review record activates it (R-Q03 admission unchanged).
  okValue(specialties.reviewActivity({
    activityId: 'candidate-lab-1',
    reviewer: 'content-reviewer-1',
    reviewedAt: '2026-12-15',
    evidenceRef: 'artefact:review-candidate-lab-1',
  }));
  const activated = okValue(specialties.activateActivity({ activityId: 'candidate-lab-1' }));
  assert.equal(activated.review?.reviewer, 'content-reviewer-1');
  okValue(specialties.runSimulator({ activityId: 'candidate-lab-1' }));
});

test('4.1 define refusals: unknown specialty, unknown pack version, invalid automation/shortest path', () => {
  const specialties = createSpecialtyActivities();
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({ specialty: 'astrology' }))).reason,
    'unknown-specialty',
  );
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({
      packRefs: [{ packId: 'embedded-basics', version: '9.9.9' }],
    }))).reason,
    'unknown-pack-version',
  );
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({
      automation: { ...VALID_AUTOMATION, assess: 'L9' } as unknown as typeof VALID_AUTOMATION,
    }))).reason,
    'invalid-automation',
  );
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({
      automation: { instruct: 'L1' } as unknown as typeof VALID_AUTOMATION,
    }))).reason,
    'invalid-automation',
  );
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({ shortestPath: ['simulate', 'practice'] }))).reason,
    'invalid-shortest-path',
  );
  assert.equal(
    refused(specialties.defineActivity(candidateActivity({ shortestPath: [] }))).reason,
    'invalid-shortest-path',
  );
  assert.equal(refused(specialties.activateActivity({ activityId: 'nope' })).reason, 'unknown-activity');
  assert.equal(refused(specialties.activateActivity(null as unknown as { activityId: string })).reason, 'invalid-input');
});

// --- 4.2: OA-33 tool handling for specialty labs ---

test('4.2 Group A: data-science pack fetched only on profile need behind the R-N19 gate; clean install fetches nothing', async () => {
  const specialties = createSpecialtyActivities();
  const { fetcher, calls } = countingFetcher();

  // Clean install: no profile need → not-needed, nothing fetched.
  const clean = await specialties.adjudicateLabTools(
    { activityId: 'datascience-synthetic-dataset' },
    { fetchPackBytes: fetcher, licenceGatePassed: true },
  );
  const cleanValue = okValue(clean);
  assert.equal(cleanValue.length, 1);
  assert.equal(cleanValue[0]!.group, 'A');
  assert.equal(cleanValue[0]!.status, 'not-needed');
  assert.deepEqual(calls, [], 'nothing is fetched on a clean Essential install');

  // Profile need without the licence gate: refused before any fetch.
  const gated = await specialties.adjudicateLabTools(
    { activityId: 'datascience-synthetic-dataset', profileNeedsRuntime: true },
    { fetchPackBytes: fetcher },
  );
  const gatedRefusal = refused(gated);
  assert.equal(gatedRefusal.reason, 'runtime-refused');
  assert.match(gatedRefusal.detail, /R-N19/);
  assert.deepEqual(calls, [], 'no fetch without the licence gate');

  // Profile need + gate pass: admitted for fetch for that profile only;
  // admission decides only — the fetcher is still never invoked here.
  const admitted = await specialties.adjudicateLabTools(
    { activityId: 'datascience-synthetic-dataset', profileNeedsRuntime: true },
    { fetchPackBytes: fetcher, licenceGatePassed: true },
  );
  const admittedValue = okValue(admitted);
  assert.equal(admittedValue[0]!.status, 'admitted');
  assert.equal(admittedValue[0]!.group, 'A');
  assert.deepEqual(calls, [], 'admission decides only: nothing fetched in this slice');
});

test('scenario (4.2): missing Group B tool (Renode) unlocks nothing automatically — "install renode to unlock", simulator stays usable', async () => {
  const specialties = createSpecialtyActivities();
  const { fetcher, calls } = countingFetcher();
  const absent = countingProbe(false);

  const outcome = okValue(await specialties.adjudicateLabTools(
    { activityId: 'iot-sensor-simulation' },
    { fetchPackBytes: fetcher, runtimePresent: absent.probe },
  ));
  const renode = outcome.find((a) => a.runtime === 'renode');
  assert.ok(renode);
  assert.equal(renode.group, 'B');
  assert.equal(renode.status, 'locked');
  assert.equal(renode.unlockHint, 'install renode to unlock');
  assert.match(renode.detail, /install renode to unlock/);
  assert.match(renode.detail, /installs nothing/i);
  assert.deepEqual(absent.calls, ['renode'], 'presence is probed (detection only)');
  assert.deepEqual(calls, [], 'DevWeft installs/fetches no Group B tool, ever');

  // The simulator-based activity stays usable without the tool.
  const run = okValue(specialties.runSimulator({ activityId: 'iot-sensor-simulation', seed: 3 }));
  assert.equal(run.steps.length, SPECIALTY_AUTOMATION_STAGES.length);
});

test('scenario (4.2): installed Group B tool runs only on explicit learner action under the sandbox floor (AC-19)', async () => {
  const specialties = createSpecialtyActivities();
  const { fetcher, calls } = countingFetcher();
  const present = countingProbe(true);

  // No learner action: the detected tool never auto-runs.
  const passive = await specialties.startLabRun(
    { activityId: 'iot-sensor-simulation', runtime: 'renode', learnerInitiated: false },
    { fetchPackBytes: fetcher, runtimePresent: present.probe, levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  const passiveRefusal = refused(passive);
  assert.equal(passiveRefusal.reason, 'learner-action-required');
  assert.match(passiveRefusal.detail, /learner/i);

  // Learner action + detected tool + floor available: admitted to run at
  // the lowest level at/above the floor; still nothing fetched/installed.
  const run = await specialties.startLabRun(
    { activityId: 'iot-sensor-simulation', runtime: 'renode', learnerInitiated: true },
    { fetchPackBytes: fetcher, runtimePresent: present.probe, levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  const runValue = okValue(run);
  assert.equal(runValue.status, 'running');
  assert.equal(runValue.runtime, 'renode');
  assert.equal(runValue.level, 'L1');
  assert.deepEqual(calls, [], 'Group B is never fetched by DevWeft');

  // Below the floor (L0-only host): refused naming L1 — no L0 fallback.
  const below = await specialties.startLabRun(
    { activityId: 'iot-sensor-simulation', runtime: 'renode', learnerInitiated: true },
    { fetchPackBytes: fetcher, runtimePresent: present.probe, levels: levelsProbe(['L0']) },
  );
  const belowRefusal = refused(below);
  assert.equal(belowRefusal.reason, 'below-sandbox-floor');
  assert.match(belowRefusal.detail, /L1/);
});

test('4.2 Group C: sandbox-only for specialty labs — admitted at L1, refused below the floor naming L1', async () => {
  const specialties = createSpecialtyActivities();
  okValue(specialties.defineActivity(candidateActivity({
    activityId: 'candidate-security-lab',
    specialty: 'networking',
    runtimes: ['juice-shop'],
    review: { reviewer: 'content-reviewer-1', reviewedAt: '2026-12-15', evidenceRef: 'artefact:review-candidate-security-lab' },
  })));
  const { fetcher, calls } = countingFetcher();

  const admitted = okValue(await specialties.adjudicateLabTools(
    { activityId: 'candidate-security-lab', intentionallyVulnerable: true },
    { fetchPackBytes: fetcher, levels: levelsProbe(['L0', 'L1', 'L2']) },
  ));
  assert.equal(admitted[0]!.group, 'C');
  assert.equal(admitted[0]!.status, 'admitted');
  assert.deepEqual(calls, []);

  const below = await specialties.adjudicateLabTools(
    { activityId: 'candidate-security-lab', intentionallyVulnerable: true },
    { fetchPackBytes: fetcher, levels: levelsProbe(['L0']) },
  );
  const belowRefusal = refused(below);
  assert.equal(belowRefusal.reason, 'runtime-refused');
  assert.match(belowRefusal.detail, /L1/);

  // Not intentionally vulnerable: refused before the probe.
  const notVulnerable = await specialties.adjudicateLabTools(
    { activityId: 'candidate-security-lab' },
    { fetchPackBytes: fetcher, levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.match(refused(notVulnerable).detail, /intentionally vulnerable/i);
  assert.deepEqual(calls, []);
});

test('4.2 Group D: hosted references refused by name before any probe, gate or fetch', async () => {
  const specialties = createSpecialtyActivities();
  okValue(specialties.defineActivity(candidateActivity({
    activityId: 'candidate-hosted-lab',
    runtimes: ['wokwi'],
    review: { reviewer: 'content-reviewer-1', reviewedAt: '2026-12-15', evidenceRef: 'artefact:review-candidate-hosted-lab' },
  })));
  const { fetcher, calls } = countingFetcher();
  const present = countingProbe(true);
  const gate = countingProbe(true);
  const levels = levelsProbe(['L0', 'L1', 'L2']);

  const outcome = await specialties.adjudicateLabTools(
    { activityId: 'candidate-hosted-lab', profileNeedsRuntime: true, intentionallyVulnerable: true },
    {
      fetchPackBytes: fetcher,
      runtimePresent: present.probe,
      licenceGate: gate.probe,
      licenceGatePassed: true,
      levels,
    },
  );
  const refusal = refused(outcome);
  assert.equal(refusal.reason, 'runtime-refused');
  assert.match(refusal.detail, /wokwi/i, 'refused by name');
  assert.match(refusal.detail, /Group D/);
  assert.match(refusal.detail, /nothing is sent|nothing sent/i);
  assert.deepEqual(calls, []);
  assert.deepEqual(present.calls, [], 'Group D is refused before any probe');
  assert.deepEqual(gate.calls, [], 'Group D is refused before the licence gate');
  assert.equal(levels.calls, 0, 'Group D is refused before the levels probe');
});

test('4.2 clean install: listing/rendering the catalogue fetches and probes nothing', async () => {
  const specialties = createSpecialtyActivities();
  const { calls } = countingFetcher();
  const present = countingProbe(true);
  okValue(specialties.listActivities());
  const canvas = specialties.renderSpecialtyCanvas();
  assert.match(canvas, /Internet of Things/);
  assert.match(canvas, /renode/);
  assert.match(canvas, /install .* to unlock/, 'the canvas names the Group B unlock rule without probing');
  assert.deepEqual(calls, [], 'rendering fetches nothing');
  assert.deepEqual(present.calls, [], 'rendering probes nothing — detection happens only when a lab is opened');
});

test('4.2 canvas card: automation ladder, shortest path and honest tool status in one view', async () => {
  const specialties = createSpecialtyActivities();
  const card = okValue(specialties.renderActivityCard({ activityId: 'iot-sensor-simulation' }));
  assert.match(card, /iot-sensor-simulation/);
  assert.match(card, /instruct/);
  assert.match(card, /shortest path/i);
  assert.match(card, /report/);
  const adjudications = okValue(await specialties.adjudicateLabTools(
    { activityId: 'iot-sensor-simulation' },
    { runtimePresent: countingProbe(false).probe },
  ));
  const liveCard = okValue(specialties.renderActivityCard({ activityId: 'iot-sensor-simulation', adjudications }));
  assert.match(liveCard, /install renode to unlock/);
  assert.equal(refused(specialties.renderActivityCard({ activityId: 'nope' })).reason, 'unknown-activity');
});
