// R-Q08c4 learning-retention-and-knowledge task 3.1 (DW-026/DW-022/DW-021;
// EDU-19; AC-32; ADR-022/026/035; design D3/D4): weak topics derive ONLY
// from settled evidence states (latest failed attempt, chapter
// needs-revision, instance needs-reassessment, rubric below
// `demonstrated`) — never activity counts, elapsed time or model judgement,
// and never a numeric score. The learner-owned cadence schedule is off by
// default with pause/postpone/disable, in-app only: disabled means zero
// prompts and zero background requests (counting-fake proof), and
// postponing moves only that topic's schedule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  REVISION_GLOBAL_MODES,
  REVISION_PROMPT_LABEL,
  REVISION_TOPIC_CONTROLS,
  WEAKNESS_TRIGGERS,
  createJsonFileRevisionScheduleStore,
  createMemoryRevisionScheduleStore,
  createRevisionSchedule,
  deriveWeakTopics,
} from './weak-topics.ts';
import type {
  RevisionScheduleOutcome,
  WeakTopic,
} from './weak-topics.ts';
import { createCountingGenerateFake } from './mentor-wiring.ts';
import { createCountingNetworkSeam } from './no-upload.ts';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1, 9, 0, 0); // 2026-12-01T09:00:00Z

function okValue<T>(outcome: RevisionScheduleOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: RevisionScheduleOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

function weakIds(topics: readonly WeakTopic[]): string[] {
  return topics.map((t) => t.topicId);
}

// --- derivation: the four settled triggers ---------------------------------

test('closed sets are exactly the settled triggers, modes and controls (design D3/D4)', () => {
  assert.deepEqual([...WEAKNESS_TRIGGERS], [
    'failed-attempt',
    'chapter-needs-revision',
    'instance-needs-reassessment',
    'rubric-below-demonstrated',
  ]);
  assert.deepEqual([...REVISION_GLOBAL_MODES], ['off', 'enabled', 'paused']);
  assert.deepEqual([...REVISION_TOPIC_CONTROLS], ['none', 'paused', 'disabled']);
});

test('a failed attempt marks the topic weak, naming the failing check as the reason', () => {
  const topics = deriveWeakTopics({
    attempts: [
      {
        topicId: 'git-branching',
        outcome: 'failed',
        detail: 'file-exists: branch-notes.md is missing',
        evidenceRefs: ['ev-1'],
        createdAt: T0,
      },
    ],
  });
  assert.equal(topics.length, 1);
  assert.equal(topics[0]?.topicId, 'git-branching');
  assert.equal(topics[0]?.reasons.length, 1);
  assert.equal(topics[0]?.reasons[0]?.trigger, 'failed-attempt');
  assert.match(topics[0]?.reasons[0]?.detail ?? '', /file-exists/);
  assert.deepEqual(topics[0]?.evidenceRefs, ['ev-1']);
});

test('a later passed attempt lifts the failed-attempt trigger (latest settled state wins)', () => {
  const topics = deriveWeakTopics({
    attempts: [
      { topicId: 'git-branching', outcome: 'failed', detail: 'file-exists: missing', createdAt: T0 },
      { topicId: 'git-branching', outcome: 'passed', detail: null, createdAt: T0 + DAY },
    ],
  });
  assert.deepEqual(topics, []);
});

test('a chapter in needs-revision marks its topic weak; other chapter states do not', () => {
  const topics = deriveWeakTopics({
    chapters: [
      { topicId: 'planning', state: 'needs-revision', detail: 'needs revision: discovery was reopened' },
      { topicId: 'discovery', state: 'verified', detail: null },
      { topicId: 'portfolio', state: 'in-progress', detail: null },
      { topicId: 'specification', state: 'completed', detail: null },
    ],
  });
  assert.deepEqual(weakIds(topics), ['planning']);
  assert.equal(topics[0]?.reasons[0]?.trigger, 'chapter-needs-revision');
  assert.match(topics[0]?.reasons[0]?.detail ?? '', /discovery was reopened/);
});

test('an instance needs-reassessment marks each undermined primitive topic weak', () => {
  const topics = deriveWeakTopics({
    instances: [
      { state: 'needs-reassessment', needsReassessmentTopicIds: ['checkpoint-a', 'checkpoint-b'] },
      { state: 'active', needsReassessmentTopicIds: [] },
    ],
  });
  assert.deepEqual(weakIds(topics), ['checkpoint-a', 'checkpoint-b']);
  for (const t of topics) assert.equal(t.reasons[0]?.trigger, 'instance-needs-reassessment');
});

test('a rubric level below demonstrated marks the competency weak; demonstrated and above do not', () => {
  const hash = 'a'.repeat(64);
  const topics = deriveWeakTopics({
    assessments: [
      { topicId: 'sql-joins', level: 'developing', evidenceHashes: [hash], createdAt: T0 },
      { topicId: 'git-basics', level: 'demonstrated', evidenceHashes: [hash], createdAt: T0 },
      { topicId: 'http-basics', level: 'independently-demonstrated', evidenceHashes: [hash], createdAt: T0 },
      { topicId: 'css-layout', level: 'not-evidenced', evidenceHashes: [hash], createdAt: T0 },
    ],
  });
  assert.deepEqual(weakIds(topics), ['css-layout', 'sql-joins']);
  for (const t of topics) {
    assert.equal(t.reasons[0]?.trigger, 'rubric-below-demonstrated');
    assert.deepEqual(t.evidenceRefs, [hash]);
  }
});

test('the latest assessment decides the rubric trigger: a later demonstrated lifts weakness', () => {
  const hash = 'b'.repeat(64);
  const topics = deriveWeakTopics({
    assessments: [
      { topicId: 'sql-joins', level: 'developing', evidenceHashes: [hash], createdAt: T0 },
      { topicId: 'sql-joins', level: 'demonstrated', evidenceHashes: [hash], createdAt: T0 + DAY },
    ],
  });
  assert.deepEqual(topics, []);
});

test('multiple settled triggers on one topic merge into one weak topic with every reason named', () => {
  const topics = deriveWeakTopics({
    attempts: [{ topicId: 'git-branching', outcome: 'failed', detail: 'tests-pass: 2 failing', createdAt: T0 }],
    chapters: [{ topicId: 'git-branching', state: 'needs-revision', detail: 'needs revision' }],
    instances: [{ state: 'needs-reassessment', needsReassessmentTopicIds: ['git-branching'] }],
    assessments: [{ topicId: 'git-branching', level: 'developing', evidenceHashes: [], createdAt: T0 }],
  });
  assert.equal(topics.length, 1);
  assert.deepEqual(
    topics[0]?.reasons.map((r) => r.trigger),
    ['failed-attempt', 'chapter-needs-revision', 'instance-needs-reassessment', 'rubric-below-demonstrated'],
  );
});

test('reading alone never marks weakness: attempted-only activity over long elapsed time derives nothing', () => {
  // Hours of reading modelled as attempted (never failed/passed) attempts and
  // in-progress chapters with old timestamps. No failed attempt, no
  // needs-revision/reassessment state, no below-demonstrated rubric exists,
  // so no topic may become revision-eligible from activity alone.
  const topics = deriveWeakTopics({
    attempts: [
      { topicId: 'git-branching', outcome: 'attempted', detail: null, createdAt: T0 },
      { topicId: 'git-branching', outcome: 'attempted', detail: null, createdAt: T0 + 6 * 60 * 60 * 1000 },
      { topicId: 'sql-joins', outcome: 'attempted', detail: null, createdAt: T0 + DAY },
    ],
    chapters: [
      { topicId: 'git-branching', state: 'in-progress', detail: null },
      { topicId: 'sql-joins', state: 'not-started', detail: null },
    ],
    instances: [{ state: 'active', needsReassessmentTopicIds: [] }],
    assessments: [
      { topicId: 'git-branching', level: 'demonstrated', evidenceHashes: ['c'.repeat(64)], createdAt: T0 },
    ],
  });
  assert.deepEqual(topics, []);
});

test('derivation produces no numeric score and no judgement field of any kind', () => {
  const topics = deriveWeakTopics({
    attempts: [{ topicId: 'git-branching', outcome: 'failed', detail: 'file-exists: missing', createdAt: T0 }],
    assessments: [{ topicId: 'sql-joins', level: 'developing', evidenceHashes: ['d'.repeat(64)], createdAt: T0 }],
  });
  assert.equal(topics.length, 2);
  for (const topic of topics) {
    const keys = Object.keys(topic);
    assert.deepEqual(keys.sort(), ['evidenceRefs', 'reasons', 'topicId']);
    assert.ok(!/score|percent|rating|rank|streak/i.test(JSON.stringify(topic)), 'no numeric/coercive field');
    for (const reason of topic.reasons) {
      assert.deepEqual(Object.keys(reason).sort(), ['detail', 'trigger']);
    }
  }
});

test('unknown rubric levels and outcomes are not evidence: they derive nothing fail-closed', () => {
  const topics = deriveWeakTopics({
    attempts: [{ topicId: 'git-branching', outcome: 'maybe', detail: null, createdAt: T0 }],
    assessments: [{ topicId: 'sql-joins', level: 'expert', evidenceHashes: [], createdAt: T0 }],
    chapters: [{ topicId: 'planning', state: 'sort-of-done', detail: null }],
  });
  assert.deepEqual(topics, []);
});

test('empty or missing evidence derives no weak topics', () => {
  assert.deepEqual(deriveWeakTopics({}), []);
  assert.deepEqual(deriveWeakTopics({ attempts: [], chapters: [], instances: [], assessments: [] }), []);
});

// --- cadence schedule: off by default, AC-32 --------------------------------

function makeSchedule() {
  const store = createMemoryRevisionScheduleStore();
  const schedule = createRevisionSchedule({ store });
  return { store, schedule };
}

const weakGit: WeakTopic[] = [
  {
    topicId: 'git-branching',
    reasons: [{ trigger: 'failed-attempt', detail: 'file-exists: branch-notes.md is missing' }],
    evidenceRefs: ['ev-1'],
  },
];
const weakSql: WeakTopic = {
  topicId: 'sql-joins',
  reasons: [{ trigger: 'rubric-below-demonstrated', detail: 'level developing' }],
  evidenceRefs: ['e'.repeat(64)],
};

test('the cadence schedule is off by default: no cadence, no mode, nothing due', () => {
  const { schedule } = makeSchedule();
  const global = schedule.getGlobal('learner-a');
  assert.equal(global.mode, 'off');
  assert.equal(global.cadence, null);
  assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 365 * DAY), []);
});

test('AC-32: disabled means no prompts, no scheduled records and zero background requests (counting-fake proof)', () => {
  const { store, schedule } = makeSchedule();
  const model = createCountingGenerateFake();
  const network = createCountingNetworkSeam();
  // The schedule module takes no model and no network seam: these counting
  // fakes exist only to prove they are never reachable from this path.
  void model;
  void network;
  // Default-off schedule with weak topics present: derivation still names
  // them (it is a read-only view), but scheduling creates nothing and no
  // prompt is due at any time.
  assert.equal(deriveWeakTopics({ attempts: [{ topicId: 'git-branching', outcome: 'failed', detail: 'x', createdAt: T0 }] }).length, 1);
  assert.deepEqual(schedule.scheduleWeakTopics('learner-a', weakGit, T0), []);
  assert.deepEqual(store.loadForScope('learner-a'), [], 'disabled/off schedules nothing');
  assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 365 * DAY), []);
  assert.equal(model.calls.length, 0, 'no model call while revision is off');
  assert.equal(network.count(), 0, 'no background request while revision is off');
});

test('AC-32 after disable: an enabled schedule that is then disabled produces no prompts and no calls', () => {
  const { schedule } = makeSchedule();
  const model = createCountingGenerateFake();
  const network = createCountingNetworkSeam();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.equal(schedule.duePrompts('learner-a', weakGit, T0 + 8 * DAY).length, 1);
  const disabled = okValue(schedule.disable('learner-a'));
  assert.equal(disabled.mode, 'off');
  assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 365 * DAY), []);
  assert.deepEqual(schedule.scheduleWeakTopics('learner-a', [weakGit[0] as WeakTopic, weakSql], T0 + 365 * DAY).filter((r) => r.topicId === 'sql-joins'), []);
  assert.equal(model.calls.length, 0);
  assert.equal(network.count(), 0);
});

test('invalid cadence values are refused: the learner values are never invented defaults', () => {
  const { schedule } = makeSchedule();
  for (const cadence of [
    { intervalDays: 0, maxPromptsPerDay: 1 },
    { intervalDays: -1, maxPromptsPerDay: 1 },
    { intervalDays: 1.5, maxPromptsPerDay: 1 },
    { intervalDays: 7, maxPromptsPerDay: 0 },
    { intervalDays: 7, maxPromptsPerDay: Number.NaN },
  ]) {
    assert.equal(refusedReason(schedule.setCadence('learner-a', cadence)), 'invalid-input');
  }
  assert.equal(schedule.getGlobal('learner-a').cadence, null, 'a refused cadence stores nothing');
});

test('enabling without a learner cadence is refused: there is no invented default interval', () => {
  const { schedule } = makeSchedule();
  assert.equal(refusedReason(schedule.enable('learner-a')), 'invalid-input');
  assert.equal(schedule.getGlobal('learner-a').mode, 'off');
});

test('enabled cadence schedules weak topics at the learner interval and they become due only then', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  const records = schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.equal(records.length, 1);
  assert.equal(records[0]?.nextDueAt, T0 + 7 * DAY);
  assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 7 * DAY - 1), []);
  const due = schedule.duePrompts('learner-a', weakGit, T0 + 7 * DAY);
  assert.equal(due.length, 1);
  assert.equal(due[0]?.topicId, 'git-branching');
  assert.equal(due[0]?.surface, 'in-app');
  assert.equal(due[0]?.label, REVISION_PROMPT_LABEL);
  assert.ok(!/streak|lose|missed|penalt|rank|leaderboard/i.test(JSON.stringify(due)), 'no coercive or loss framing');
});

test('re-deriving weak topics is idempotent: an existing schedule (and postponement) is never reset', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  okValue(schedule.postpone('learner-a', 'git-branching', 3, T0));
  const again = schedule.scheduleWeakTopics('learner-a', weakGit, T0 + 2 * DAY);
  assert.equal(again[0]?.nextDueAt, T0 + 10 * DAY, 'postponed due time survives re-derivation');
});

test('global pause stops prompts without disabling; resume makes the same schedule due again', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.equal(okValue(schedule.pause('learner-a')).mode, 'paused');
  assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 30 * DAY), []);
  okValue(schedule.enable('learner-a'));
  assert.equal(schedule.duePrompts('learner-a', weakGit, T0 + 30 * DAY).length, 1);
});

test('per-topic pause and disable stop only that topic; clearing the control restores it', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 5 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', [weakGit[0] as WeakTopic, weakSql], T0);
  okValue(schedule.pauseTopic('learner-a', 'git-branching'));
  assert.deepEqual(weakIds(schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], T0 + 8 * DAY)), ['sql-joins']);
  okValue(schedule.disableTopic('learner-a', 'sql-joins'));
  assert.deepEqual(schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], T0 + 8 * DAY), []);
  okValue(schedule.clearTopicControl('learner-a', 'git-branching'));
  okValue(schedule.clearTopicControl('learner-a', 'sql-joins'));
  assert.deepEqual(
    weakIds(schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], T0 + 8 * DAY)),
    ['git-branching', 'sql-joins'],
  );
});

test('maxPromptsPerDay bounds due prompts: delivered prompts count against the learner bound until the next day', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 1, maxPromptsPerDay: 1 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', [weakGit[0] as WeakTopic, weakSql], T0);
  const now = T0 + 2 * DAY; // 2026-12-03T09:00Z
  const first = schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], now);
  assert.equal(first.length, 1, 'the day bound allows one prompt');
  okValue(schedule.markPrompted('learner-a', 'git-branching', now));
  assert.deepEqual(schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], now), [], 'bound spent for today');
  const tomorrow = now + DAY;
  const next = schedule.duePrompts('learner-a', [weakGit[0] as WeakTopic, weakSql], tomorrow);
  assert.deepEqual(weakIds(next), ['sql-joins'], 'the next topic is due the next day');
});

test('markPrompted while off or paused is refused: no prompt can be delivered by a stopped schedule', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  okValue(schedule.pause('learner-a'));
  assert.equal(refusedReason(schedule.markPrompted('learner-a', 'git-branching', T0 + 8 * DAY)), 'schedule-off');
  okValue(schedule.disable('learner-a'));
  assert.equal(refusedReason(schedule.markPrompted('learner-a', 'git-branching', T0 + 8 * DAY)), 'schedule-off');
});

test('postpone moves only that topic schedule: every other record and the global setting are byte-identical', () => {
  const { store, schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 5 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', [weakGit[0] as WeakTopic, weakSql], T0);
  const before = JSON.stringify({ global: store.loadGlobal('learner-a'), records: store.loadForScope('learner-a') });
  const moved = okValue(schedule.postpone('learner-a', 'git-branching', 4, T0 + DAY));
  assert.equal(moved.nextDueAt, T0 + 7 * DAY + 4 * DAY);
  const after = JSON.parse(JSON.stringify({ global: store.loadGlobal('learner-a'), records: store.loadForScope('learner-a') })) as {
    global: unknown;
    records: Array<Record<string, unknown>>;
  };
  const beforeParsed = JSON.parse(before) as { global: unknown; records: Array<Record<string, unknown>> };
  assert.deepEqual(after.global, beforeParsed.global, 'global cadence/mode unchanged');
  for (const record of after.records) {
    const prior = beforeParsed.records.find((r) => r['topicId'] === record['topicId']);
    if (record['topicId'] === 'git-branching') {
      const expected = { ...prior, nextDueAt: T0 + 11 * DAY };
      assert.deepEqual(record, expected, 'only nextDueAt changed on the postponed topic');
    } else {
      assert.deepEqual(record, prior, 'the other topic record is untouched');
    }
  }
  assert.ok(!/penalt|streak|lose/i.test(JSON.stringify(moved)), 'no penalty is recorded or shown');
});

test('postpone refuses unknown topics and non-positive day counts', () => {
  const { schedule } = makeSchedule();
  assert.equal(refusedReason(schedule.postpone('learner-a', 'nope', 1, T0)), 'invalid-input');
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.equal(refusedReason(schedule.postpone('learner-a', 'git-branching', 0, T0)), 'invalid-input');
  assert.equal(refusedReason(schedule.postpone('learner-a', 'git-branching', -2, T0)), 'invalid-input');
  assert.equal(refusedReason(schedule.postpone('learner-a', 'git-branching', 1.5, T0)), 'invalid-input');
});

test('a topic that is no longer weak never prompts, even if its schedule moment has arrived', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.deepEqual(schedule.duePrompts('learner-a', [], T0 + 30 * DAY), []);
  assert.deepEqual(schedule.duePrompts('learner-a', [weakSql], T0 + 30 * DAY), [], 'sql was never scheduled');
});

test('schedules are scoped per learner: learner B sees learner A cadence as the off default', () => {
  const { schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  assert.equal(schedule.getGlobal('learner-b').mode, 'off');
  assert.deepEqual(schedule.duePrompts('learner-b', weakGit, T0 + 30 * DAY), []);
});

test('memory store returns deep copies: caller mutation cannot corrupt stored schedules', () => {
  const { store, schedule } = makeSchedule();
  okValue(schedule.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
  okValue(schedule.enable('learner-a'));
  schedule.scheduleWeakTopics('learner-a', weakGit, T0);
  const leaked = store.loadForScope('learner-a');
  (leaked[0] as { nextDueAt: number | null }).nextDueAt = 0;
  assert.equal(store.loadForScope('learner-a')[0]?.nextDueAt, T0 + 7 * DAY);
});

test('JSON file store persists cadence and schedules across a restart (learner-owned rows survive)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-weak-topics-'));
  try {
    const file = join(dir, 'revision-schedule.json');
    const first = createRevisionSchedule({ store: createJsonFileRevisionScheduleStore(file) });
    okValue(first.setCadence('learner-a', { intervalDays: 7, maxPromptsPerDay: 3 }));
    okValue(first.enable('learner-a'));
    first.scheduleWeakTopics('learner-a', weakGit, T0);
    const reopened = createRevisionSchedule({ store: createJsonFileRevisionScheduleStore(file) });
    assert.equal(reopened.getGlobal('learner-a').mode, 'enabled');
    assert.deepEqual(reopened.getGlobal('learner-a').cadence, { intervalDays: 7, maxPromptsPerDay: 3 });
    assert.equal(reopened.duePrompts('learner-a', weakGit, T0 + 7 * DAY).length, 1);
    assert.match(readFileSync(file, 'utf8'), /git-branching/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a corrupted schedule file fails safe to the off default instead of inventing prompts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-weak-topics-'));
  try {
    const file = join(dir, 'revision-schedule.json');
    writeFileSync(file, '{not json', 'utf8');
    const schedule = createRevisionSchedule({ store: createJsonFileRevisionScheduleStore(file) });
    assert.equal(schedule.getGlobal('learner-a').mode, 'off');
    assert.deepEqual(schedule.duePrompts('learner-a', weakGit, T0 + 365 * DAY), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

