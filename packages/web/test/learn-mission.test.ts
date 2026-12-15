// Learn area + mission view (learning-paths task 5.1, DW-026; ADR-041
// amendment 1, ADR-017/021/028): pure view-model over the settled
// mission-progress seam (`GET/POST /v1/learning/projects/:projectId/
// missions/:missionId/...`), honest states for every answer the server
// can give, and the API client over a stubbed fetch (no network, no
// paid model). The flagship pack id is labelled as the known catalogue
// entry; the server stays the authority (unknown mission ⇒ 404).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';
import {
  FLAGSHIP_MISSION,
  chapterActions,
  chapterStateLabel,
  classifyMissionOutcome,
  missionProgressSummary,
  nextChapterTitle,
  nextFlowFocus,
  retentionFlowViewModel,
  type MissionMilestoneView,
  type MissionProgressSnapshotView,
} from '../src/learn-mission.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const CHAPTERS = [
  { chapterId: 'problem-discovery', state: 'completed', evidence: ['problem-statement'], detail: null },
  { chapterId: 'research', state: 'verified', evidence: ['research-summary'], detail: null },
  { chapterId: 'product-planning', state: 'in-progress', evidence: [], detail: null },
  { chapterId: 'specification', state: 'not-started', evidence: [], detail: null },
  { chapterId: 'design', state: 'needs-revision', evidence: [], detail: 'Product planning was reopened.' },
  { chapterId: 'operate', state: 'blocked', evidence: [], detail: 'Waiting on a local commit.' },
] as const;

const SNAPSHOT: MissionProgressSnapshotView = {
  enrolment: {
    projectId: 'p1',
    missionId: 'apartment-maintenance-001',
    missionVersion: '1.0.0',
    completionPath: 'local',
    decisions: { route: 'local' },
  },
  chapters: [...CHAPTERS].map((c) => ({ ...c })),
  nextChapterId: 'product-planning',
};

test('chapterStateLabel names every closed state in words, never colour alone', () => {
  assert.equal(chapterStateLabel('not-started'), 'Not started');
  assert.equal(chapterStateLabel('in-progress'), 'In progress');
  assert.equal(chapterStateLabel('needs-revision'), 'Needs revision');
  assert.equal(chapterStateLabel('blocked'), 'Blocked');
  assert.equal(chapterStateLabel('verified'), 'Verified');
  assert.equal(chapterStateLabel('completed'), 'Completed');
  // Unknown server values render verbatim, never guessed into a state.
  assert.equal(chapterStateLabel('some-future-state'), 'some-future-state');
});

test('chapterActions offers only the transitions the chapter state allows', () => {
  assert.deepEqual(chapterActions('not-started'), ['start']);
  assert.deepEqual(chapterActions('blocked'), ['start']);
  assert.deepEqual(chapterActions('needs-revision'), ['start']);
  assert.deepEqual(chapterActions('in-progress'), ['verify', 'block']);
  assert.deepEqual(chapterActions('verified'), ['complete', 'reopen']);
  assert.deepEqual(chapterActions('completed'), ['reopen']);
  assert.deepEqual(chapterActions('some-future-state'), []);
});

test('missionProgressSummary counts real chapter states and names the next chapter id', () => {
  const s = missionProgressSummary(SNAPSHOT);
  assert.equal(s.totalChapters, 6);
  assert.equal(s.completedCount, 1);
  assert.equal(s.verifiedCount, 1);
  assert.equal(s.doneCount, 2);
  assert.equal(s.nextChapterId, 'product-planning');
  assert.equal(s.completionPath, 'local');
  assert.equal(s.missionVersion, '1.0.0');
});

test('missionProgressSummary on an empty snapshot invents no progress', () => {
  const s = missionProgressSummary({
    enrolment: { projectId: 'p1', missionId: 'm', missionVersion: '2', completionPath: 'local', decisions: {} },
    chapters: [],
    nextChapterId: null,
  });
  assert.equal(s.totalChapters, 0);
  assert.equal(s.doneCount, 0);
  assert.equal(s.nextChapterId, null);
});

test('nextChapterTitle resolves the next chapter from the catalogue, else null', () => {
  const chapters = [
    { id: 'problem-discovery', title: 'Problem discovery' },
    { id: 'research', title: 'R&D' },
  ];
  assert.equal(nextChapterTitle(chapters, 'research'), 'R&D');
  assert.equal(nextChapterTitle(chapters, null), null);
  assert.equal(nextChapterTitle(chapters, 'operate'), null);
});

test('classifyMissionOutcome: 404 no-enrolment is an honest empty state, never progress', () => {
  const o = classifyMissionOutcome({ ok: false, failure: { kind: 'error', message: 'no enrolment for project "p1" mission "apartment-maintenance-001"', retryable: false } }, 'no enrolment');
  assert.equal(o.kind, 'not-enrolled');
});

test('classifyMissionOutcome: 501/503 unwired seam is an explicit unavailable state', () => {
  for (const message of ['write handler not wired', 'mission progress view unavailable']) {
    const o = classifyMissionOutcome({ ok: false, failure: { kind: 'error', message, retryable: false } }, 'no enrolment');
    assert.equal(o.kind, 'unavailable', message);
    assert.equal(o.message, message);
  }
});

test('classifyMissionOutcome: network failure is unreachable with the failure message carried', () => {
  const o = classifyMissionOutcome({ ok: false, failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true } }, 'no enrolment');
  assert.equal(o.kind, 'unavailable');
});

test('classifyMissionOutcome: a generic 404 is unavailable (verbatim), not "not enrolled"', () => {
  const o = classifyMissionOutcome({ ok: false, failure: { kind: 'error', message: 'unknown mission "x"', retryable: false } }, 'no enrolment');
  assert.equal(o.kind, 'unavailable');
  assert.equal(o.message, 'unknown mission "x"');
});

test('classifyMissionOutcome: success passes the snapshot through untouched', () => {
  const o = classifyMissionOutcome({ ok: true, value: SNAPSHOT }, 'no enrolment');
  assert.deepEqual(o, { kind: 'enrolled', snapshot: SNAPSHOT });
});

test('FLAGSHIP_MISSION is labelled synthetic with zero incremental cost (spec scenario)', () => {
  assert.equal(FLAGSHIP_MISSION.id, 'apartment-maintenance-001');
  assert.equal(FLAGSHIP_MISSION.title, 'A Better Place to Live');
  assert.match(FLAGSHIP_MISSION.costLine, /synthetic/i);
  assert.match(FLAGSHIP_MISSION.costLine, /zero/i);
});

// --- API client over a stubbed fetch (mirrors learning.test.ts) -------

interface StubResponse { status: number; body: unknown }

function stubFetch(respond: (url: string, init?: RequestInit) => StubResponse, calls: Array<{ url: string; init?: RequestInit }>): typeof fetch {
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push({ url, init });
    const r = respond(url, init);
    return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function withFetch<T>(respond: (url: string, init?: RequestInit) => StubResponse, fn: (calls: Array<{ url: string; init?: RequestInit }>) => Promise<T>): Promise<T> {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = stubFetch(respond, calls);
  try {
    return await fn(calls);
  } finally {
    globalThis.fetch = original;
  }
}

test('getMissionProgress reads the settled progress route and unwraps {snapshot}', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { snapshot: SNAPSHOT } }), async (calls) => {
    const result = await mod.getMissionProgress('p1', 'apartment-maintenance-001');
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.value.enrolment.missionVersion, '1.0.0');
    assert.equal(calls[0]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/progress');
    assert.equal(calls[0]?.init?.method, undefined);
  });
});

test('getMissionProgress surfaces 501 unwired and 404 no-enrolment as failures, verbatim', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 501, body: { error: { code: 'not-implemented', message: 'write handler not wired' } } }), async () => {
    const result = await mod.getMissionProgress('p1', 'apartment-maintenance-001');
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.failure.message, 'write handler not wired');
  });
  await withFetch(() => ({ status: 404, body: { error: { code: 'not-found', message: 'no enrolment for project "p1" mission "apartment-maintenance-001"' } } }), async () => {
    const result = await mod.getMissionProgress('p1', 'apartment-maintenance-001');
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.failure.message, /no enrolment/);
  });
});

test('mission chapter commands POST to the settled routes with the chapter id', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { chapter: CHAPTERS[2] } }), async (calls) => {
    const started = await mod.postMissionChapterAction('p1', 'apartment-maintenance-001', 'product-planning', 'start');
    assert.equal(started.ok, true);
    assert.equal(calls[0]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/chapters/product-planning/start');
    assert.equal(calls[0]?.init?.method, 'POST');
    const verified = await mod.postMissionChapterAction('p1', 'apartment-maintenance-001', 'product-planning', 'verify', { path: 'requirements.md' });
    assert.equal(verified.ok, true);
    assert.equal(calls[1]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/chapters/product-planning/verify');
    assert.deepEqual(JSON.parse(String(calls[1]?.init?.body)), { path: 'requirements.md' });
  });
});

test('enrolMission POSTs the completion path; resetMission POSTs reset', async () => {
  const mod = await import('../src/api.ts');
  await withFetch((_url, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
    return body.completionPath !== undefined
      ? { status: 200, body: { snapshot: SNAPSHOT } }
      : { status: 200, body: { reset: true } };
  }, async (calls) => {
    const enrolled = await mod.enrolMission('p1', 'apartment-maintenance-001', 'local');
    assert.equal(enrolled.ok, true);
    if (enrolled.ok) assert.equal(enrolled.value.enrolment.missionVersion, '1.0.0');
    assert.equal(calls[0]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/enrol');
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), { completionPath: 'local' });
    const reset = await mod.resetMission('p1', 'apartment-maintenance-001');
    assert.equal(reset.ok, true);
    assert.equal(calls[1]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/reset');
  });
});

test('empty project id never sends a request (local failure instead)', async () => {
  const mod = await import('../src/api.ts');
  await withFetch(() => ({ status: 200, body: { snapshot: SNAPSHOT } }), async (calls) => {
    const result = await mod.getMissionProgress('', 'apartment-maintenance-001');
    assert.equal(result.ok, false);
    assert.equal(calls.length, 0);
  });
});

// --- Server-rendered surfaces ----------------------------------------

async function renderView(name: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/learn-view.ts');
  return renderToStaticMarkup(React.createElement((mod as Record<string, never>)[name] as never, props));
}

test('Learn view (catalogue) renders the flagship first, synthetic + zero-cost, with honest enrol state', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION,
    outcome: { kind: 'enrolled', snapshot: SNAPSHOT },
    loading: false,
    canWrite: true,
    onEnrol: () => undefined,
    onOpenMission: () => undefined,
    onRetry: () => undefined,
  });
  assert.match(html, /A Better Place to Live/);
  assert.match(html, /apartment-maintenance-001/);
  assert.match(html, /Synthetic data/);
  assert.match(html, /Zero incremental cost/);
  // Real progress counts from the snapshot — never invented.
  assert.match(html, /2 of 6 chapters/);
  assert.match(html, /Next: Product planning/);
});

test('Learn view with no enrolment offers enrol on the local route — no fabricated progress', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION,
    outcome: { kind: 'not-enrolled' },
    loading: false,
    canWrite: true,
    onEnrol: () => undefined,
    onOpenMission: () => undefined,
    onRetry: () => undefined,
  });
  assert.match(html, /Not enrolled yet/);
  assert.match(html, /Enrol/);
  assert.match(html, /local route/i);
  assert.doesNotMatch(html, /of \d+ chapters (complete|done)/);
  assert.doesNotMatch(html, /Verified/);
});

test('Learn view loading and unavailable states are explicit — never a fabricated catalogue', { skip: available ? false : SKIP_MSG }, async () => {
  const loading = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION, outcome: null, loading: true, canWrite: true,
    onEnrol: () => undefined, onOpenMission: () => undefined, onRetry: () => undefined,
  });
  assert.match(loading, /Checking mission progress/);

  const unavailable = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION,
    outcome: { kind: 'unavailable', message: 'write handler not wired' },
    loading: false, canWrite: true,
    onEnrol: () => undefined, onOpenMission: () => undefined, onRetry: () => undefined,
  });
  assert.match(unavailable, /Mission progress unavailable/);
  assert.match(unavailable, /write handler not wired/);
  assert.doesNotMatch(unavailable, /Enrol/);
});

test('Learn view with no project selected says so plainly and sends nothing', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION, outcome: null, loading: false, canWrite: false,
    projectId: '',
    onEnrol: () => undefined, onOpenMission: () => undefined, onRetry: () => undefined,
  });
  assert.match(html, /Select a project/);
  assert.doesNotMatch(html, /classified|Enrol/);
});

test('Learn view names the unwired interview/mentor/import seams honestly (no fake actions)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('LearnView', {
    mission: FLAGSHIP_MISSION,
    outcome: { kind: 'enrolled', snapshot: SNAPSHOT },
    loading: false, canWrite: true,
    onEnrol: () => undefined, onOpenMission: () => undefined, onRetry: () => undefined,
  });
  assert.match(html, /Interviews are not connected/i);
  assert.match(html, /Mentor hints are not connected/i);
  assert.match(html, /Research imports are not connected/i);
  // No buttons for those seams (the only buttons are enrol/open/retry).
  assert.doesNotMatch(html, /Start interview|Ask the mentor|Import notes/);
});

test('mission view renders chapter states in words with the actions each state allows', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('MissionView', {
    mission: { ...FLAGSHIP_MISSION, chapters: [...CHAPTERS].map((c, i) => ({ id: c.chapterId, title: `Chapter ${i + 1}`, checks: ['learner-confirms'] })) },
    snapshot: SNAPSHOT,
    loading: false,
    canWrite: true,
    onChapterAction: () => undefined,
    onReset: () => undefined,
    onBack: () => undefined,
    onRetry: () => undefined,
  });
  assert.match(html, /Completed/);
  assert.match(html, /Verified/);
  assert.match(html, /In progress/);
  assert.match(html, /Not started/);
  assert.match(html, /Needs revision/);
  assert.match(html, /Blocked/);
  // Failure detail verbatim (spec: a failing check shows what/why).
  assert.match(html, /Product planning was reopened/);
  assert.match(html, /Waiting on a local commit/);
  // Action buttons carry the settled verbs for each chapter's state.
  assert.match(html, /aria-label="Start chapter specification"/);
  assert.match(html, /aria-label="Verify checks chapter product-planning"/);
  assert.match(html, /aria-label="Complete chapter research"/);
  assert.match(html, /aria-label="Reopen chapter problem-discovery"/);
});

test('mission view without local scope disables the actions but still shows state', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('MissionView', {
    mission: { ...FLAGSHIP_MISSION, chapters: [{ id: 'research', title: 'R&D', checks: ['learner-confirms'] }] },
    snapshot: SNAPSHOT,
    loading: false, canWrite: false,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  });
  assert.match(html, /Verified/);
  assert.match(html, /disabled/);
});

test('mission view verify results and refusal text render verbatim; malicious text stays inert', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('MissionView', {
    mission: { ...FLAGSHIP_MISSION, chapters: [{ id: 'research', title: '<script>alert(1)</script>', checks: ['learner-confirms'] }] },
    snapshot: SNAPSHOT,
    loading: false, canWrite: true,
    verifyResult: {
      chapterId: 'research',
      passed: false,
      results: [{ check: 'learner-confirms', passed: false, reason: 'not-confirmed', detail: '<img src=x onerror=alert(1)>' }],
    },
    actionFailure: 'invalid transition: chapter "research" is verified',
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  });
  assert.match(html, /learner-confirms/);
  assert.match(html, /not-confirmed/);
  assert.match(html, /invalid transition/);
  assert.doesNotMatch(html, /<script>alert/);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;script&gt;/);
});

const MILESTONES: MissionMilestoneView[] = [
  {
    milestoneId: 'inst-1::git-commit',
    name: 'Checkpoint verified: git-commit',
    evidenceRefs: ['validator:git-check'],
    originLabel: 'assisted (practice-with-hints)',
    rubricLevel: 'developing',
    textAlternative: 'Milestone Checkpoint verified: git-commit with evidence validator:git-check; origin assisted (practice-with-hints); rubric level developing (the milestone does not change the level).',
  },
];

test('retention flow view-model: settled keyboard focus order, reduced motion instant, state in words', () => {
  const reduced = retentionFlowViewModel(MILESTONES, true);
  assert.deepEqual([...reduced.focusOrder], [
    'save-note', 'retrieve-note', 'answer-variation', 'export-knowledge', 'milestone:inst-1::git-commit',
  ]);
  assert.equal(reduced.motionDurationMs, 0, 'reduced motion collapses animation to instant');
  assert.equal(nextFlowFocus(reduced.focusOrder, 'save-note', 1), 'retrieve-note');
  assert.equal(nextFlowFocus(reduced.focusOrder, 'save-note', -1), 'save-note', 'clamped at the start');
  assert.equal(nextFlowFocus(reduced.focusOrder, 'milestone:inst-1::git-commit', 1), 'milestone:inst-1::git-commit', 'clamped at the end');
  assert.equal(nextFlowFocus(reduced.focusOrder, 'nope', 1), 'save-note');
  for (const step of reduced.steps) {
    assert.ok(step.textAlternative.trim() !== '', `${step.stepId} has a text alternative`);
  }
  assert.match(reduced.announce, /assisted \(practice-with-hints\)/);
  const animated = retentionFlowViewModel(MILESTONES, false);
  assert.ok(animated.motionDurationMs > 0);
});

test('mission view renders derived milestones labelled in words — evidence, origin, level verbatim, no colour-only state', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('MissionView', {
    mission: FLAGSHIP_MISSION,
    snapshot: SNAPSHOT,
    loading: false,
    canWrite: true,
    milestones: MILESTONES,
    reducedMotion: true,
    onChapterAction: () => undefined,
    onReset: () => undefined,
    onBack: () => undefined,
    onRetry: () => undefined,
  });
  assert.match(html, /Checkpoint verified: git-commit/);
  assert.match(html, /assisted \(practice-with-hints\)/);
  assert.match(html, /validator:git-check/);
  assert.match(html, /Rubric level: developing \(a milestone does not change the level\)/);
  assert.match(html, /data-reduced-motion="true"/, 'reduced motion honoured at the seam');
  assert.match(html, /tabindex="0"/, 'milestone stop is keyboard reachable');
  assert.match(html, /aria-live="polite"/, 'announced without moving focus');
  assert.doesNotMatch(html, /leaderboard|streak|certif/i);
});

test('mission view with no milestones supplied renders no milestone surface; empty list says so honestly', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    mission: FLAGSHIP_MISSION, snapshot: SNAPSHOT, loading: false, canWrite: true,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  };
  const absent = await renderView('MissionView', base);
  assert.doesNotMatch(absent, /Milestones from verified evidence/);
  const empty = await renderView('MissionView', { ...base, milestones: [] });
  assert.match(empty, /No milestones yet: no verified checkpoint evidence is linked/);
});

test('mission view loading / not-enrolled / unavailable states are explicit', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    mission: FLAGSHIP_MISSION, loading: false, canWrite: true,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  };
  const loadingHtml = await renderView('MissionView', { ...base, snapshot: null, loading: true });
  assert.match(loadingHtml, /Checking mission progress/);
  const emptyHtml = await renderView('MissionView', { ...base, snapshot: null, loading: false });
  assert.match(emptyHtml, /Not enrolled yet/);
  const downHtml = await renderView('MissionView', { ...base, snapshot: null, loading: false, outcome: { kind: 'unavailable', message: 'mission progress view unavailable' } });
  assert.match(downHtml, /Mission progress unavailable/);
  assert.doesNotMatch(downHtml, /Start chapter/);
});
