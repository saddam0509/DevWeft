import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openStore, LATEST_SCHEMA_VERSION, MIGRATIONS } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  CHAPTER_STATES,
  createMissionProgress,
  type MissionProgressSnapshot,
  type ProgressOutcome,
} from './index.ts';
import type { Mission } from './index.ts';
import type { CheckRunContext } from './index.ts';
// Task 1.3 (DW-026; ADR-017; design D2): progress in the existing Store —
// states, pinned version, needs-revision propagation, restart resume and
// reset. QA-02 (restart restores project/version/evidence/next chapter, no
// repeated task side effect) and QA-03 (revising an earlier decision flags
// affected downstream chapters, unrelated evidence preserved) are the
// headline scenarios; the rest pin the state machine and refusals.

// --- fixtures ---------------------------------------------------------------

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

function tmpDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-learning-progress-'));
  dirs.push(dir);
  return dir;
}

function dbFile(): string {
  return join(tmpDir(), 'devweft.db');
}

/**
 * Five-chapter mission. Evidence sharing defines the feed graph:
 * planning -> specification (share "requirements"), specification ->
 * design (share "openspec-change"); portfolio shares nothing with the
 * planning chain and discovery is earlier than all of it.
 */
function testMission(version = '1.0.0'): Mission {
  return {
    schemaVersion: 1,
    id: 'test-mission-001',
    version,
    title: 'Test Mission',
    level: 'beginner',
    objectives: ['Learn the ropes'],
    completionPaths: ['local', 'hosted-optional'],
    constraints: {
      synthetic_data_default: true,
      incremental_budget: 0,
      external_actions_require_approval: true,
    },
    chapters: [
      { id: 'discovery', title: 'Discovery', content: 'chapters/discovery.md', evidence: ['problem-statement', 'stakeholder-map'], prerequisites: [], checks: ['learner-confirms'] },
      { id: 'planning', title: 'Planning', content: 'chapters/planning.md', evidence: ['requirements', 'role-matrix'], prerequisites: ['discovery'], checks: ['learner-confirms'] },
      { id: 'specification', title: 'Specification', content: 'chapters/specification.md', evidence: ['requirements', 'openspec-change'], prerequisites: ['planning'], checks: ['learner-confirms'] },
      { id: 'design', title: 'Design', content: 'chapters/design.md', evidence: ['openspec-change', 'design-doc'], prerequisites: ['specification'], checks: ['file-exists'] },
      { id: 'portfolio', title: 'Portfolio', content: 'chapters/portfolio.md', evidence: ['portfolio-export'], prerequisites: ['discovery'], checks: ['learner-confirms'] },
    ],
  };
}

/** Stub check context: learner-confirms needs no seam; file-exists is toggleable. */
function stubCtx(fileExistsStyled = true): CheckRunContext {
  return {
    projectDir: tmpDir(),
    runCommand: () => {
      throw new Error('stub: no command expected');
    },
    exists: () => fileExistsStyled,
    fetchUrl: () => Promise.reject(new Error('stub: no fetch expected')),
  };
}

function ok<T>(outcome: ProgressOutcome<T>): T {
  assert.equal(outcome.status, 'ok', outcome.status === 'refused' ? outcome.detail : '');
  return (outcome as Extract<ProgressOutcome<T>, { status: 'ok' }>).value;
}

function refused<T>(outcome: ProgressOutcome<T>, reason?: string): void {
  assert.equal(outcome.status, 'refused', 'expected refusal');
  if (outcome.status !== 'refused') return;
  if (reason !== undefined) assert.equal(outcome.reason, reason, outcome.detail);
  assert.ok(outcome.detail.length > 0, 'refusal carries a detail');
}

function stateOf(snapshot: MissionProgressSnapshot, chapterId: string): string {
  const chapter = snapshot.chapters.find((c) => c.chapterId === chapterId);
  assert.ok(chapter, `chapter ${chapterId} present`);
  return chapter.state;
}

async function verifyOk(
  progress: ReturnType<typeof createMissionProgress>,
  mission: Mission,
  chapterId: string,
  projectId = 'proj-1',
): Promise<void> {
  const chapter = mission.chapters.find((c) => c.id === chapterId);
  assert.ok(chapter, `mission chapter ${chapterId}`);
  if (chapter.checks.includes('file-exists')) {
    const outcome = await progress.verifyChapter(projectId, mission, chapterId, { path: 'design/wireframe.md' }, stubCtx(true));
    assert.equal(outcome.status, 'ok', outcome.status === 'refused' ? outcome.detail : '');
    if (outcome.status === 'ok') assert.equal(outcome.value.passed, true, outcome.value.results.map((r) => r.detail).join('; '));
    return;
  }
  const outcome = await progress.verifyChapter(projectId, mission, chapterId, { confirmed: true }, stubCtx());
  assert.equal(outcome.status, 'ok', outcome.status === 'refused' ? outcome.detail : '');
  if (outcome.status === 'ok') assert.equal(outcome.value.passed, true);
}

async function startAndVerify(
  progress: ReturnType<typeof createMissionProgress>,
  mission: Mission,
  chapterId: string,
  projectId = 'proj-1',
): Promise<void> {
  ok(progress.startChapter(projectId, mission.id, chapterId));
  await verifyOk(progress, mission, chapterId, projectId);
}

// --- enrolment and version pin ----------------------------------------------

test('enrol pins the mission version and seeds every chapter not-started in pack order', () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const snapshot = ok(progress.enrol('proj-1', testMission()));
    assert.equal(snapshot.enrolment.projectId, 'proj-1');
    assert.equal(snapshot.enrolment.missionId, 'test-mission-001');
    assert.equal(snapshot.enrolment.missionVersion, '1.0.0', 'pinned version');
    assert.equal(snapshot.enrolment.completionPath, 'local');
    assert.deepEqual(snapshot.enrolment.decisions, {});
    assert.deepEqual(
      snapshot.chapters.map((c) => c.chapterId),
      ['discovery', 'planning', 'specification', 'design', 'portfolio'],
    );
    assert.ok(snapshot.chapters.every((c) => c.state === 'not-started'));
    assert.equal(snapshot.nextChapterId, 'discovery');
    assert.deepEqual(progress.getProgress('proj-1', 'test-mission-001'), snapshot);
    assert.equal(progress.getProgress('proj-1', 'no-such-mission'), null);
    assert.equal(progress.getProgress('no-such-project', 'test-mission-001'), null);
  } finally {
    store.close();
  }
});

test('re-enrolling the same version is idempotent and keeps progress', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    await startAndVerify(progress, mission, 'discovery');
    const again = ok(progress.enrol('proj-1', mission));
    assert.equal(stateOf(again, 'discovery'), 'verified', 're-enrol must not reset progress');
    assert.equal(again.nextChapterId, 'planning');
  } finally {
    store.close();
  }
});

test('enrolling a different version against an existing pin is refused and the pin survives', () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    ok(progress.enrol('proj-1', testMission('1.0.0')));
    refused(progress.enrol('proj-1', testMission('2.0.0')), 'version-conflict');
    const snapshot = progress.getProgress('proj-1', 'test-mission-001');
    assert.ok(snapshot);
    assert.equal(snapshot.enrolment.missionVersion, '1.0.0', 'original pin intact');
  } finally {
    store.close();
  }
});

test('invalid enrolment inputs fail closed', () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    refused(progress.enrol('', testMission()), 'invalid-input');
    refused(progress.enrol('   ', testMission()), 'invalid-input');
    refused(progress.enrol('proj-1', testMission(), { completionPath: 'cloud' } as never), 'invalid-input');
    assert.equal(progress.getProgress('proj-1', 'test-mission-001'), null, 'a refusal enrols nothing');
  } finally {
    store.close();
  }
});

test('completion path is pinned at enrol and decisions are recorded durably', () => {
  const file = dbFile();
  const store = openStore(file);
  const progress = createMissionProgress(store);
  const snapshot = ok(progress.enrol('proj-1', testMission(), { completionPath: 'hosted-optional' }));
  assert.equal(snapshot.enrolment.completionPath, 'hosted-optional');
  const updated = ok(progress.recordDecision('proj-1', 'test-mission-001', 'route', 'local-first'));
  assert.equal(updated.route, 'local-first');
  ok(progress.recordDecision('proj-1', 'test-mission-001', 'route', 'hosted-pilot'));
  store.close();

  const reopened = openStore(file);
  try {
    const restored = createMissionProgress(reopened).getProgress('proj-1', 'test-mission-001');
    assert.ok(restored);
    assert.equal(restored.enrolment.completionPath, 'hosted-optional');
    assert.equal(restored.enrolment.decisions.route, 'hosted-pilot', 'decision survives restart');
  } finally {
    reopened.close();
  }
});

// --- state machine ------------------------------------------------------------

test('chapter states are exactly the design D2 set', () => {
  assert.deepEqual([...CHAPTER_STATES], [
    'not-started',
    'in-progress',
    'needs-revision',
    'blocked',
    'verified',
    'completed',
  ]);
});

test('start, verify, complete walk in-progress -> verified -> completed', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    const started = ok(progress.startChapter('proj-1', mission.id, 'discovery'));
    assert.equal(started.state, 'in-progress');
    await verifyOk(progress, mission, 'discovery');
    let snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(stateOf(snapshot, 'discovery'), 'verified');
    assert.deepEqual(
      snapshot.chapters.find((c) => c.chapterId === 'discovery')?.evidence,
      ['problem-statement', 'stakeholder-map'],
      'verified chapters record their pack evidence refs',
    );
    const completed = ok(progress.completeChapter('proj-1', mission.id, 'discovery'));
    assert.equal(completed.state, 'completed');
    snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(snapshot.nextChapterId, 'planning');
  } finally {
    store.close();
  }
});

test('invalid transitions are refused without changing state', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));

    // Cannot complete before verification, cannot verify before starting.
    refused(progress.completeChapter('proj-1', mission.id, 'discovery'), 'invalid-transition');
    refused(await progress.verifyChapter('proj-1', mission, 'discovery', { confirmed: true }, stubCtx()), 'invalid-transition');

    await startAndVerify(progress, mission, 'discovery');
    // Cannot start a verified chapter (reopen first) or complete-then-start.
    refused(progress.startChapter('proj-1', mission.id, 'discovery'), 'invalid-transition');
    ok(progress.completeChapter('proj-1', mission.id, 'discovery'));
    refused(progress.startChapter('proj-1', mission.id, 'discovery'), 'invalid-transition');

    const snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(stateOf(snapshot, 'discovery'), 'completed', 'refusals never move state');
  } finally {
    store.close();
  }
});

test('a verified chapter cannot be blocked; a blocked chapter can restart', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    refused(progress.blockChapter('proj-1', mission.id, 'discovery'), 'invalid-transition');
    ok(progress.startChapter('proj-1', mission.id, 'discovery'));
    assert.equal(ok(progress.blockChapter('proj-1', mission.id, 'discovery')).state, 'blocked');
    assert.equal(ok(progress.startChapter('proj-1', mission.id, 'discovery')).state, 'in-progress');
    await verifyOk(progress, mission, 'discovery');
    refused(progress.blockChapter('proj-1', mission.id, 'discovery'), 'invalid-transition');
    assert.equal(stateOf(progress.getProgress('proj-1', mission.id) as MissionProgressSnapshot, 'discovery'), 'verified');
  } finally {
    store.close();
  }
});

test('unknown chapters and missing enrolments are refused', () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    refused(progress.startChapter('proj-1', mission.id, 'discovery'), 'no-enrolment');
    ok(progress.enrol('proj-1', mission));
    refused(progress.startChapter('proj-1', mission.id, 'ghost'), 'unknown-chapter');
    refused(progress.completeChapter('proj-1', mission.id, 'ghost'), 'unknown-chapter');
    refused(progress.reopenChapter('proj-1', mission, 'ghost'), 'unknown-chapter');
    refused(progress.recordDecision('proj-1', 'no-such-mission', 'k', 'v'), 'no-enrolment');
  } finally {
    store.close();
  }
});

test('a failing check leaves the chapter open and shows what failed', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    ok(progress.startChapter('proj-1', mission.id, 'design'));
    const outcome = await progress.verifyChapter('proj-1', mission, 'design', { path: 'design/wireframe.md' }, stubCtx(false));
    assert.equal(outcome.status, 'ok');
    if (outcome.status !== 'ok') return;
    assert.equal(outcome.value.passed, false);
    assert.equal(outcome.value.chapter.state, 'in-progress', 'failing checks never verify');
    assert.ok(outcome.value.results.some((r) => !r.passed && r.detail.includes('wireframe')));
    const snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    const design = snapshot.chapters.find((c) => c.chapterId === 'design');
    assert.ok(design);
    assert.ok(design.detail !== null && design.detail.includes('wireframe'), 'failure reason is stored for resume');
  } finally {
    store.close();
  }
});

// --- QA-03: needs-revision propagation -----------------------------------------

test('reopening a chapter flags downstream evidence consumers needs-revision (scenario: Revising an earlier decision)', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    await startAndVerify(progress, mission, 'discovery');
    ok(progress.completeChapter('proj-1', mission.id, 'discovery'));
    await startAndVerify(progress, mission, 'planning');
    await startAndVerify(progress, mission, 'specification');
    await startAndVerify(progress, mission, 'design');
    await startAndVerify(progress, mission, 'portfolio');
    ok(progress.completeChapter('proj-1', mission.id, 'portfolio'));

    // Learner reopens Product planning after Specification verified.
    const reopened = ok(progress.reopenChapter('proj-1', mission, 'planning'));
    assert.equal(reopened.chapter.state, 'in-progress');
    assert.deepEqual([...reopened.needsRevision].sort(), ['design', 'specification']);

    const snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(stateOf(snapshot, 'planning'), 'in-progress');
    assert.equal(stateOf(snapshot, 'specification'), 'needs-revision', 'direct evidence consumer flagged');
    assert.equal(stateOf(snapshot, 'design'), 'needs-revision', 'transitive consumer flagged');
    assert.equal(stateOf(snapshot, 'discovery'), 'completed', 'earlier chapter stays verified/completed');
    assert.equal(stateOf(snapshot, 'portfolio'), 'completed', 'unrelated evidence preserved');
    assert.equal(snapshot.nextChapterId, 'planning', 'resume returns to the reopened chapter');
    // Flagged chapters keep their evidence refs and carry the reason.
    const spec = snapshot.chapters.find((c) => c.chapterId === 'specification');
    assert.ok(spec);
    assert.deepEqual(spec.evidence.sort(), ['openspec-change', 'requirements']);
    assert.ok(spec.detail !== null && spec.detail.includes('planning'), 'flag names its source');
    // No task is re-run: progress never creates tasks.
    assert.deepEqual(store.listTasks('proj-1'), []);
  } finally {
    store.close();
  }
});

test('re-verifying a needs-revision chapter clears it; propagation only flips verified/completed', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    await startAndVerify(progress, mission, 'discovery');
    await startAndVerify(progress, mission, 'planning');
    await startAndVerify(progress, mission, 'specification');
    // design stays not-started: reopening planning must leave it untouched.
    ok(progress.reopenChapter('proj-1', mission, 'planning'));
    let snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(stateOf(snapshot, 'specification'), 'needs-revision');
    assert.equal(stateOf(snapshot, 'design'), 'not-started', 'not-started downstream is untouched');

    // Rework: start from needs-revision, verify again.
    assert.equal(ok(progress.startChapter('proj-1', mission.id, 'specification')).state, 'in-progress');
    await verifyOk(progress, mission, 'specification');
    snapshot = progress.getProgress('proj-1', mission.id);
    assert.ok(snapshot);
    assert.equal(stateOf(snapshot, 'specification'), 'verified');
  } finally {
    store.close();
  }
});

test('reopening a not-started or in-progress chapter is refused', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    ok(progress.enrol('proj-1', mission));
    refused(progress.reopenChapter('proj-1', mission, 'planning'), 'invalid-transition');
    ok(progress.startChapter('proj-1', mission.id, 'planning'));
    refused(progress.reopenChapter('proj-1', mission, 'planning'), 'invalid-transition');
  } finally {
    store.close();
  }
});

// --- QA-02: restart resume ------------------------------------------------------

test('restart resumes project, pinned version, evidence and next chapter (scenario: Resume after restart)', async () => {
  const file = dbFile();
  const mission = testMission();
  let before: MissionProgressSnapshot | null = null;
  {
    const store = openStore(file);
    const progress = createMissionProgress(store);
    ok(progress.enrol('proj-1', mission));
    await startAndVerify(progress, mission, 'discovery');
    ok(progress.completeChapter('proj-1', mission.id, 'discovery'));
    ok(progress.startChapter('proj-1', mission.id, 'planning'));
    ok(progress.recordDecision('proj-1', mission.id, 'availability', 'evenings'));
    before = progress.getProgress('proj-1', mission.id);
    store.close();
  }
  assert.ok(before);
  const store: Store = openStore(file);
  try {
    const progress = createMissionProgress(store);
    const after = progress.getProgress('proj-1', mission.id);
    assert.ok(after);
    assert.equal(after.enrolment.projectId, 'proj-1', 'same project');
    assert.equal(after.enrolment.missionVersion, '1.0.0', 'same pinned version');
    assert.equal(after.enrolment.decisions.availability, 'evenings');
    assert.deepEqual(
      after.chapters.filter((c) => c.chapterId === 'discovery')[0]?.evidence,
      ['problem-statement', 'stakeholder-map'],
      'same evidence',
    );
    assert.equal(after.nextChapterId, 'planning', 'same next chapter');
    assert.deepEqual(after.chapters.map((c) => [c.chapterId, c.state]), before.chapters.map((c) => [c.chapterId, c.state]));
    assert.equal(after.nextChapterId, before.nextChapterId);
    // No repeated task side effect: enrolment/resume created no tasks.
    assert.deepEqual(store.listTasks('proj-1'), []);
    // Version pin still enforced after restart.
    refused(progress.enrol('proj-1', testMission('9.9.9')), 'version-conflict');
  } finally {
    store.close();
  }
});

// --- reset ----------------------------------------------------------------------

test('reset removes stored progress and leaves project files untouched (scenario: Reset a mission)', async () => {
  const store = openStore(dbFile());
  try {
    const progress = createMissionProgress(store);
    const mission = testMission();
    const projectDir = tmpDir();
    const sentinel = join(projectDir, 'keep.txt');
    writeFileSync(sentinel, 'learner work\n');
    ok(progress.enrol('proj-1', mission));
    ok(progress.enrol('proj-2', mission));
    await startAndVerify(progress, mission, 'discovery', 'proj-1');

    assert.equal(ok(progress.resetMission('proj-1', mission.id)), true);
    assert.equal(progress.getProgress('proj-1', mission.id), null, 'progress gone');
    assert.equal(readFileSync(sentinel, 'utf8'), 'learner work\n', 'project files untouched');
    assert.ok(progress.getProgress('proj-2', mission.id), 'other project enrolment preserved');
    assert.equal(ok(progress.resetMission('proj-1', mission.id)), false, 'second reset is a no-op');
  } finally {
    store.close();
  }
});

// --- store migration (v21) -------------------------------------------------------

test('mission progress tables ship in migration 21 and v20 databases migrate forward', () => {
  assert.equal(LATEST_SCHEMA_VERSION, 31);
  const dir = tmpDir();
  const file = join(dir, 'devweft.db');

  // A v20 database carrying a resource record migrates forward intact.
  const v20 = openStore(file, { migrations: MIGRATIONS.slice(0, 20) });
  assert.equal(v20.schemaVersion(), 20);
  v20.insertResourceRecord({
    resource_id: 'res-1',
    category: 'hosting',
    provider: 'Example',
    plan: 'Free',
    license_or_terms: 'terms',
    cost_class: 'free tier',
    currency: null,
    known_limits: null,
    usage_status: null,
    requires_card: null,
    regions: null,
    commercial_use: null,
    data_policy: null,
    expires_at: null,
    last_verified_at: 1,
    source_urls: ['https://example.invalid/'],
    trust_state: 'verified',
    alternatives: null,
    approval_scope: null,
  });
  v20.close();

  const store = openStore(file);
  try {
    assert.equal(store.schemaVersion(), 31);
    assert.ok(store.getResourceRecord('res-1'), 'v20 rows survive the v21 migration');
    assert.deepEqual(store.listMissionEnrolments('proj-1'), []);
    const raw = new DatabaseSync(file, { readOnly: true });
    try {
      const tables = raw
        .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
        .all()
        .map((r) => r.name);
      assert.ok(tables.includes('mission_enrolments'));
      assert.ok(tables.includes('mission_chapters'));
    } finally {
      raw.close();
    }
  } finally {
    store.close();
  }
});
