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
  playgroundSurfaceViewModel,
  playgroundActionForKey,
  nextPlaygroundFocus,
  PLAYGROUND_ACTION_KEYS,
  PLAYGROUND_ACTION_LABELS,
  retentionFlowViewModel,
  debugLabSurfaceViewModel,
  failureLabSurfaceViewModel,
  nextDebugSurfaceFocus,
  type MissionMilestoneView,
  type MissionPlaygroundView,
  type MissionDebugLabView,
  type MissionFailureLabView,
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
    assert.equal(calls[0]?.url, '/v1/learning/projects/p1/missions/apartment-maintenance-001/progress?optional=1');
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

test('verify keeps passed + results so the view shows the real outcome (was always "did not pass")', async () => {
  const mod = await import('../src/api.ts');
  const results = [{ check: 'file-exists', passed: true, reason: null, detail: 'found' }];
  await withFetch(() => ({ status: 200, body: { chapter: CHAPTERS[2], passed: true, results } }), async () => {
    const verified = await mod.postMissionChapterAction('p1', 'apartment-maintenance-001', 'product-planning', 'verify', { path: 'plan.md' });
    assert.equal(verified.ok, true);
    if (!verified.ok) return;
    assert.deepEqual(mod.missionVerifyOutcome(verified.value, 'product-planning'), { chapterId: 'product-planning', passed: true, results });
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

test('mission view shows lessons (current expanded), synthetic briefs, glossary and notes', { skip: available ? false : SKIP_MSG }, async () => {
  const props = {
    mission: FLAGSHIP_MISSION, snapshot: { ...SNAPSHOT, nextChapterId: 'research' }, loading: false, canWrite: true,
    content: {
      chapters: [
        { id: 'problem-discovery', title: 'Problem discovery', markdown: '# Lesson one', evidence: ['problem-statement'] },
        { id: 'research', title: 'R&D', markdown: '# Lesson two <script>x</script>', evidence: [] },
      ],
      briefs: [{ id: 'resident', title: 'Resident', markdown: 'I live here.' }],
      glossary: 'tenant: a resident',
    },
    notes: [{ at: '2026-12-24T00:00:00Z', text: 'found a thing' }],
    onAddNote: () => undefined, onInterview: () => undefined, onMentor: () => undefined,
  };
  const html = await renderView('MissionView', props);
  assert.match(html, /<details class="lm-doc" open=""><summary>Read lesson<\/summary>[^]*Lesson two/);
  assert.match(html, /<details class="lm-doc"><summary>Read lesson<\/summary>[^]*Lesson one/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /Resident \(synthetic\)/);
  assert.match(html, /Interview Resident/);
  assert.match(html, /Ask mentor about chapter research/);
  assert.match(html, /Glossary/);
  assert.match(html, /found a thing/);
  assert.match(html, /never sent to a model/);
  assert.doesNotMatch(html, /not connected/i);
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

// --- Playground surface presentation (learning-playgrounds 5.1/5.2) ---

const PLAYGROUND: MissionPlaygroundView = {
  playgroundId: 'api-flow-1',
  domainProfile: 'api-request-flow',
  seed: 42,
  initialTextEquivalent: 'A GET request to /items has not been sent yet.',
  steps: [
    { id: 'compose-request', textEquivalent: 'The request GET /items is composed and ready to send.' },
    { id: 'send-request', textEquivalent: 'The server responded 200 with one item.' },
  ],
};

test('playground surface view-model: settled focus order, text per stop, reduced motion instant, closed key map', () => {
  const reduced = playgroundSurfaceViewModel(PLAYGROUND, 0, true);
  assert.deepEqual([...reduced.focusOrder], ['initial', 'step:compose-request', 'step:send-request']);
  assert.equal(reduced.currentStepId, 'initial');
  assert.equal(reduced.motionDurationMs, 0, 'reduced motion collapses animation to instant');
  assert.equal(reduced.reducedMotion, true);
  for (const step of reduced.steps) {
    assert.ok(step.textEquivalent.trim() !== '', `${step.stepId} names its text equivalent`);
    assert.ok(step.stateLabel.trim() !== '', `${step.stepId} state in words, never colour alone`);
  }
  assert.equal(reduced.steps[1]!.textEquivalent, 'The request GET /items is composed and ready to send.');
  assert.match(reduced.announce, /not been sent yet/);
  assert.match(reduced.announce, /seed 42/);
  assert.equal(nextPlaygroundFocus(reduced.focusOrder, 'step:compose-request', 1), 'step:send-request');
  assert.equal(nextPlaygroundFocus(reduced.focusOrder, 'initial', -1), 'initial', 'clamped at the start');
  // Closed keyboard map: one stable key per action; unmapped keys refuse.
  assert.deepEqual([...PLAYGROUND_ACTION_KEYS], [
    { key: 's', action: 'step' },
    { key: 'p', action: 'predict' },
    { key: 'm', action: 'modify' },
    { key: 'r', action: 'reset' },
    { key: 'o', action: 'observe' },
  ]);
  assert.equal(playgroundActionForKey('s'), 'step');
  assert.equal(playgroundActionForKey('p'), 'predict');
  assert.equal(playgroundActionForKey('m'), 'modify');
  assert.equal(playgroundActionForKey('r'), 'reset');
  assert.equal(playgroundActionForKey('o'), 'observe');
  assert.equal(playgroundActionForKey('x'), null);
  assert.equal(playgroundActionForKey('S'), 'step', 'shift-tolerant');
  assert.deepEqual({ ...PLAYGROUND_ACTION_LABELS }, {
    step: 'Step', predict: 'Predict', modify: 'Modify', reset: 'Reset', observe: 'Observe',
  });
  // Full motion keeps the settled panel duration; stepIndex clamps.
  assert.equal(playgroundSurfaceViewModel(PLAYGROUND, 0, false).motionDurationMs, 240);
  const atEnd = playgroundSurfaceViewModel(PLAYGROUND, 99, true);
  assert.equal(atEnd.currentStepId, 'step:send-request');
  assert.match(atEnd.stateLabel, /responded 200/);
});

test('mission view renders the playground surface: focusable stops, text equivalents, live region, five-action controls, seeded + fallback labels', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView('MissionView', {
    mission: FLAGSHIP_MISSION,
    snapshot: SNAPSHOT,
    loading: false,
    canWrite: true,
    playground: PLAYGROUND,
    playgroundStepIndex: 1,
    reducedMotion: true,
    fallbackRuntime: 'Pyodide',
    onChapterAction: () => undefined,
    onReset: () => undefined,
    onBack: () => undefined,
    onRetry: () => undefined,
    onPlaygroundAction: () => undefined,
  });
  assert.match(html, /Playground/);
  assert.match(html, /Seeded state \(seed 42\)/);
  assert.match(html, /Pyodide/);
  assert.match(html, /deterministic text alternative/i);
  // Every visual step is a keyboard stop carrying its text equivalent.
  assert.match(html, /tabindex="0"/, 'playground stops are keyboard reachable');
  assert.match(html, /data-step-id="initial"/);
  assert.match(html, /data-step-id="step:compose-request"/);
  assert.match(html, /data-step-id="step:send-request"/);
  assert.match(html, /A GET request to \/items has not been sent yet/);
  assert.match(html, /composed and ready to send/);
  assert.match(html, /responded 200 with one item/);
  // Live region announces the current stop without moving focus.
  assert.match(html, /aria-live="polite"/, 'announced without moving focus');
  assert.match(html, /Playground currently at step:compose-request/);
  // Reduced motion is honoured at the seam; state is in words, not colour.
  assert.match(html, /data-reduced-motion="true"/);
  assert.match(html, /Authored step 1 of 2/);
  // Five-action controls carry their keyboard equivalents.
  assert.match(html, /Step \(s\)/);
  assert.match(html, /Predict \(p\)/);
  assert.match(html, /Modify \(m\)/);
  assert.match(html, /Reset \(r\)/);
  assert.match(html, /Observe \(o\)/);
  assert.match(html, /aria-label="Step playground/);
});

// --- Debug/Failure lab surface presentation (learning-debug-and-failure-labs 5.2) ---

const DEBUG_LAB: MissionDebugLabView = {
  instanceId: 'inst-1',
  defectId: 'duplicate-submit',
  step: 'reproduced',
  snapshotSha256: 'abc123',
  verified: false,
  isolatedRootCause: null,
  regression: { testId: 'reg-1', failedBefore: true, passedAfter: false },
  missingEvidence: ['root-cause-isolated', 'fix-applied', 'regression-passed-after'],
};

const FAILURE_LAB: MissionFailureLabView = {
  instanceId: 'inst-2',
  family: 'bad-release',
  status: 'recovered',
  snapshotSha256: 'def456',
  verified: false,
  recovery: null,
  leak: null,
  missingEvidence: ['rollback-verification hash check (recovered bytes must hash to the pinned snapshot)'],
};

test('debug lab surface view-model: seeded label from provenance, step in words, reset + recovery state, reduced motion', () => {
  const reduced = debugLabSurfaceViewModel(DEBUG_LAB, true);
  assert.equal(reduced.label, 'seeded defect (simulated)');
  assert.match(reduced.seededLabel, /seeded defect \(simulated\)/);
  assert.match(reduced.seededLabel, /snapshot abc123/);
  assert.equal(reduced.currentStepId, 'step:reproduced');
  assert.equal(reduced.stateLabel, 'Reproduced');
  assert.equal(reduced.reducedMotion, true);
  assert.equal(reduced.motionDurationMs, 0);
  assert.equal(reduced.reset.available, true);
  assert.match(reduced.reset.scope, /lab copy only/);
  assert.equal(reduced.recovery.verified, false);
  assert.match(reduced.recovery.label, /Not verified/);
  assert.deepEqual(reduced.recovery.missingEvidence, DEBUG_LAB.missingEvidence);
  assert.match(reduced.announce, /Debug Lab inst-1/);
  assert.match(reduced.announce, /seeded defect \(simulated\)/);
  assert.match(reduced.announce, /root-cause-isolated/);
  for (const step of reduced.steps) {
    assert.equal(step.keyboardReachable, true, `${step.stepId} keyboard reachable`);
    assert.ok(step.stateLabel.trim() !== '', `${step.stepId} state in words`);
    assert.ok(step.textEquivalent.trim() !== '', `${step.stepId} text equivalent`);
  }
  assert.equal(nextDebugSurfaceFocus(reduced.focusOrder, 'step:reproduced', 1), 'step:isolated');
  assert.equal(nextDebugSurfaceFocus(reduced.focusOrder, 'step:seeded', -1), 'step:seeded', 'clamped');
  // Verified lab names the failed-before/passed-after order; a forged
  // label never renders (standing provenance label wins).
  const verified = debugLabSurfaceViewModel(
    { ...DEBUG_LAB, step: 'regression-verified', verified: true, missingEvidence: [], label: 'real incident' as never },
    false,
  );
  assert.equal(verified.label, 'seeded defect (simulated)');
  assert.match(verified.recovery.label, /Verified/);
  assert.match(verified.recovery.label, /failed.*seeded.*passed after/);
  assert.equal(verified.motionDurationMs, 240);
});

test('failure lab surface view-model: simulated label, claimed recovery never verified, reset scope', () => {
  const view = failureLabSurfaceViewModel(FAILURE_LAB, true);
  assert.equal(view.label, 'simulated fault (Failure Academy)');
  assert.match(view.simulatedLabel, /simulated fault/);
  assert.match(view.simulatedLabel, /bad-release/);
  assert.equal(view.currentStatusId, 'status:recovered');
  assert.equal(view.stateLabel, 'Recovered — verification still to run');
  assert.equal(view.recovery.verified, false);
  assert.match(view.recovery.label, /Not verified/);
  assert.match(view.reset.scope, /lab copy only/);
  assert.match(view.announce, /Failure Academy inst-2/);
  assert.match(view.announce, /rollback-verification/);
  for (const stop of view.stops) {
    assert.equal(stop.keyboardReachable, true, `${stop.stopId} keyboard reachable`);
    assert.ok(stop.stateLabel.trim() !== '', `${stop.stopId} state in words`);
  }
  // Verified record names its recovery kind/check verbatim.
  const verified = failureLabSurfaceViewModel(
    { ...FAILURE_LAB, status: 'verified', verified: true, recovery: { kind: 'rollback', check: 'rollback verified by hash' }, missingEvidence: [] },
    false,
  );
  assert.equal(verified.recovery.verified, true);
  assert.match(verified.recovery.label, /Verified recovery \(rollback\)/);
  assert.match(verified.recovery.label, /rollback verified by hash/);
});

test('mission view renders labelled debug + failure lab surfaces: focusable stops, live region, reset state; absent renders none', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    mission: FLAGSHIP_MISSION, snapshot: SNAPSHOT, loading: false, canWrite: true,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  };
  const html = await renderView('MissionView', {
    ...base,
    debugLab: DEBUG_LAB,
    failureLab: FAILURE_LAB,
    reducedMotion: true,
    onLabReset: () => undefined,
  });
  assert.match(html, /Debug Lab inst-1/);
  assert.match(html, /seeded defect \(simulated\)/);
  assert.match(html, /data-step-id="step:reproduced"/);
  assert.match(html, /Reproduced/);
  assert.match(html, /Failure Academy inst-2/);
  assert.match(html, /simulated fault \(Failure Academy\)/);
  assert.match(html, /data-step-id="status:recovered"/);
  assert.match(html, /Recovered — verification still to run/);
  assert.match(html, /aria-live="polite"/, 'live regions announce without moving focus');
  assert.match(html, /tabindex="0"/, 'lab stops are keyboard reachable');
  assert.match(html, /data-reduced-motion="true"/);
  assert.match(html, /Reset lab snapshot/, 'snapshot reset offered in words');
  assert.match(html, /lab copy only/, 'reset scope named');
  assert.match(html, /Not verified/, 'claimed recovery shown unverified');
  // Absent labs render no lab surface.
  const absent = await renderView('MissionView', base);
  assert.doesNotMatch(absent, /Debug Lab inst-1/);
  assert.doesNotMatch(absent, /Failure Academy inst-2/);
});

test('mission view without a playground renders no playground surface; malicious playground text stays inert', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    mission: FLAGSHIP_MISSION, snapshot: SNAPSHOT, loading: false, canWrite: true,
    onChapterAction: () => undefined, onReset: () => undefined, onBack: () => undefined, onRetry: () => undefined,
  };
  const absent = await renderView('MissionView', base);
  assert.doesNotMatch(absent, /Playground currently at/);
  const evil = await renderView('MissionView', {
    ...base,
    playground: {
      ...PLAYGROUND,
      steps: [{ id: 'evil', textEquivalent: '<script>alert(1)</script>' }],
    },
    playgroundStepIndex: 0,
    onPlaygroundAction: () => undefined,
  });
  assert.doesNotMatch(evil, /<script>alert/);
  assert.match(evil, /&lt;script&gt;/);
});

// --- learn-verify-inputs: verify sends the learner's params ----------

test('learn-verify-inputs: checks map to inputs; git-has-commit needs none; testCommand is argv', async () => {
  const mod = await import('../src/learn-mission.ts');
  assert.deepEqual(mod.verifyInputFields(['learner-confirms']).map((f) => f.param), ['confirmed']);
  assert.deepEqual(mod.verifyInputFields(['file-exists']).map((f) => f.label), ['File to check (path inside the project)']);
  assert.deepEqual(mod.verifyInputFields(['git-has-commit']), []);
  const tests = mod.verifyInputFields(['tests-pass']);
  assert.deepEqual(mod.verifyRequestBody(tests, { testCommand: ' npm  test -- --x ' }), { testCommand: ['npm', 'test', '--', '--x'] });
  assert.equal(mod.verifyRequestBody(tests, { testCommand: '   ' }), null, 'empty command sends nothing');
  assert.equal(mod.verifyRequestBody(mod.verifyInputFields(['learner-confirms']), {}), null, 'unchecked box sends nothing');
  assert.deepEqual(mod.verifyRequestBody(mod.verifyInputFields(['learner-confirms']), { confirmed: true }), { confirmed: true });
  assert.deepEqual(mod.verifyRequestBody(mod.verifyInputFields(['url-responds']), { url: 'http://127.0.0.1:3000' }), { url: 'http://127.0.0.1:3000' });
});

function findForm(node: unknown): { props: Record<string, unknown> } | null {
  if (node === null || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) { const hit = findForm(n); if (hit) return hit; }
    return null;
  }
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (el.type === 'form' && el.props) return el as { props: Record<string, unknown> };
  return el.props ? findForm(el.props.children) : null;
}

test('learn-verify-inputs: the inline form appears for learner-confirms and file-exists and submits the params', { skip: available ? false : SKIP_MSG }, async () => {
  const mod = await import('../src/learn-view.ts');
  const base = { mission: FLAGSHIP_MISSION, snapshot: SNAPSHOT, loading: false, canWrite: true, onChapterAction: () => undefined };
  const confirm = await renderView('MissionView', { ...base, verifyDraft: { chapterId: 'problem-discovery', values: {} } });
  assert.match(confirm, /type="checkbox"/);
  assert.match(confirm, /I have finished this chapter/);
  assert.match(confirm, /aria-label="Verify inputs for Problem discovery"/);
  assert.match(confirm, /<button type="submit"[^>]*disabled=""[^>]*>Verify<\/button>/, 'Verify waits for the box');
  assert.match(confirm, />Cancel</);
  const path = await renderView('MissionView', { ...base, verifyDraft: { chapterId: 'product-planning', values: { path: 'plan.md' } } });
  assert.match(path, /<label for="lm-verify-product-planning-path"[^>]*>File to check \(path inside the project\)/);
  assert.match(path, /value="plan\.md"/);
  const tests = await renderView('MissionView', { ...base, verifyDraft: { chapterId: 'test-and-secure', values: { testCommand: 'npm test' } } });
  assert.match(tests, /never through a shell: \[&quot;npm&quot;,&quot;test&quot;\]/);
  const sent: Array<[string, Record<string, unknown>]> = [];
  const tree = mod.MissionView({ ...base, verifyDraft: { chapterId: 'product-planning', values: { path: ' plan.md ' } }, onVerifySubmit: (id, body) => sent.push([id, body]) });
  const form = findForm(tree);
  assert.ok(form, 'form rendered');
  (form.props.onSubmit as (e: { preventDefault: () => void }) => void)({ preventDefault: () => undefined });
  assert.deepEqual(sent, [['product-planning', { path: 'plan.md' }]]);
});
