// Career/subject paths (learning-career-and-specialist task 5.3, DW-026/
// DW-025; EDU-21, EDU-26; AC-21; ADR-013; design D6): paths are reference
// graphs over shared packs and skills — one immutable pack version serves
// two paths, a single unfamiliar topic is usable without enrolment, and a
// goal change edits only the learner-owned selection record, deleting no
// progress, evidence or pinned instance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createLearningInstances } from './instances.ts';
import { createCareerPaths } from './career-paths.ts';
import type { CareerPathsOutcome } from './career-paths.ts';

function tmpDir(prefix: string): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

function okValue<T>(outcome: CareerPathsOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusedReason<T>(outcome: CareerPathsOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { reason: string }).reason;
}

function digestOf(text: string): string {
  return `sha256:${createHash('sha256').update(text).digest('hex')}`;
}

const SHARED_PACK = {
  packId: 'shared-core',
  version: '2.1.0',
  digest: digestOf('shared-core-2.1.0'),
  skills: ['git', 'testing'],
};
const GIT_PACK = {
  packId: 'git-fundamentals',
  version: '1.0.0',
  digest: digestOf('git-fundamentals-1.0.0'),
  skills: ['git'],
};
const WEB_PACK = {
  packId: 'web-foundations',
  version: '3.0.0',
  digest: digestOf('web-foundations-3.0.0'),
  skills: ['http', 'testing'],
};

function setup() {
  const dir = tmpDir('devweft-career-paths-');
  const store: Store = openStore(join(dir, 'devweft.db'));
  const instances = createLearningInstances(store);
  // A pre-existing learner instance (the progress that must survive): one
  // verified required primitive over the shared pack.
  const created = instances.createInstance({
    instanceId: 'inst-shared',
    packId: SHARED_PACK.packId,
    packVersion: SHARED_PACK.version,
    packDigest: SHARED_PACK.digest,
    lockRef: 'lock-shared',
    locale: 'en',
    goals: ['career:web-developer'],
    assistanceMode: 'practice-with-hints',
    projectRef: 'proj-1',
    branchRef: 'learner/main',
    rubricVersion: 'rubric-3',
    requiredPrimitives: [
      { id: 'basics', kind: 'story', required: true },
      { id: 'practice', kind: 'challenge', required: true },
    ],
  });
  if (created.status !== 'ok') assert.fail(`setup failed: ${created.detail}`);
  const verified = instances.recordPrimitiveVerification({
    instanceId: 'inst-shared', primitiveId: 'basics', verified: true,
    evidenceRefs: ['artefact:basics-done'], detail: 'basics recorded',
  });
  if (verified.status !== 'ok') assert.fail(`setup failed: ${verified.detail}`);

  const paths = createCareerPaths({ instances });
  okValue(paths.registerPack(SHARED_PACK));
  okValue(paths.registerPack(GIT_PACK));
  okValue(paths.registerPack(WEB_PACK));
  okValue(paths.definePath({
    pathId: 'web-developer',
    title: 'Web developer',
    references: [
      { packId: 'shared-core', version: '2.1.0' },
      { packId: 'web-foundations', version: '3.0.0' },
      { packId: 'git-fundamentals', version: '1.0.0', skillId: 'git' },
    ],
  }));
  okValue(paths.definePath({
    pathId: 'devops-basics',
    title: 'DevOps basics',
    references: [
      { packId: 'shared-core', version: '2.1.0' },
      { packId: 'git-fundamentals', version: '1.0.0' },
    ],
  }));
  const cleanup = () => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { paths, instances, cleanup };
}

test('scenario: two paths share one pack version (AC-21) — one immutable version serves both', () => {
  const { paths, cleanup } = setup();
  try {
    const web = okValue(paths.resolvePath({ pathId: 'web-developer' }));
    const devops = okValue(paths.resolvePath({ pathId: 'devops-basics' }));
    const sharedInWeb = web.packs.find((p) => p.packId === 'shared-core');
    const sharedInDevops = devops.packs.find((p) => p.packId === 'shared-core');
    assert.ok(sharedInWeb && sharedInDevops);
    assert.equal(sharedInWeb.version, '2.1.0');
    assert.equal(sharedInDevops.version, '2.1.0');
    // One immutable record: same registry entry, same lock digest — the
    // paths reference one version, they do not carry copies.
    assert.equal(sharedInWeb.digest, SHARED_PACK.digest);
    assert.equal(sharedInDevops.digest, SHARED_PACK.digest);
    assert.equal(web.skillGraph.includes('testing'), true);
  } finally {
    cleanup();
  }
});

test('scenario: switching path keeps all prior progress and evidence intact (AC-21)', () => {
  const { paths, instances, cleanup } = setup();
  try {
    const before = instances.getInstance('inst-shared');
    if (before.status !== 'ok') assert.fail('setup snapshot missing');
    okValue(paths.setGoal({ pathId: 'web-developer' }));
    okValue(paths.setGoal({ pathId: 'devops-basics' }));

    const after = instances.getInstance('inst-shared');
    if (after.status !== 'ok') assert.fail('instance vanished after goal change');
    assert.equal(after.value.evidence.length, before.value.evidence.length);
    assert.deepEqual(
      after.value.evidence.map((e) => [e.primitiveId, e.verified]),
      before.value.evidence.map((e) => [e.primitiveId, e.verified]),
    );
    assert.equal(after.value.derived.progress.verifiedRequired, 1);
    // The selection record moved; the instance pin did not.
    assert.equal(after.value.instance.packVersion, '2.1.0');
  } finally {
    cleanup();
  }
});

test('scenario: single topic without enrolment — only that pack is used, no enrolment created', () => {
  const { paths, cleanup } = setup();
  try {
    const topic = okValue(paths.openTopic({ packId: 'git-fundamentals', version: '1.0.0' }));
    assert.equal(topic.enrolled, false);
    assert.equal(topic.pack.packId, 'git-fundamentals');
    assert.equal(topic.pack.version, '1.0.0');
    assert.equal(topic.pack.digest, GIT_PACK.digest);
    // No goal/selection was created by opening the topic.
    const goal = okValue(paths.getGoal());
    assert.equal(goal, null);
  } finally {
    cleanup();
  }
});

test('reference graphs only: paths store references, never pack bodies', () => {
  const { paths, cleanup } = setup();
  try {
    const resolved = okValue(paths.resolvePath({ pathId: 'web-developer' }));
    const reference = resolved.references.find((r) => r.packId === 'shared-core');
    assert.ok(reference);
    // A reference is {packId, version, skillId?} — no body/content fields.
    assert.deepEqual(Object.keys(reference).sort(), ['packId', 'version']);
    const narrowed = resolved.references.find((r) => r.packId === 'git-fundamentals');
    assert.ok(narrowed);
    assert.equal(narrowed.skillId, 'git');
    assert.deepEqual(Object.keys(narrowed).sort(), ['packId', 'skillId', 'version']);
    // The resolved pack view carries identity + digest only, no body.
    assert.deepEqual(Object.keys(resolved.packs[0]!).sort(), ['digest', 'packId', 'version']);
  } finally {
    cleanup();
  }
});

test('incompatible versions refuse: a path cannot pin a pack version the registry does not serve', () => {
  const { paths, cleanup } = setup();
  try {
    const outcome = paths.definePath({
      pathId: 'ghost-path',
      title: 'Ghost',
      references: [{ packId: 'shared-core', version: '9.9.9' }],
    });
    assert.equal(refusedReason(outcome), 'unknown-pack-version');
    if (outcome.status !== 'refused') return;
    assert.match(outcome.detail, /shared-core@9\.9\.9/);
  } finally {
    cleanup();
  }
});

test('unknown path and unknown topic refuse naming the missing record', () => {
  const { paths, cleanup } = setup();
  try {
    assert.equal(refusedReason(paths.resolvePath({ pathId: 'nope' })), 'no-path');
    assert.equal(refusedReason(paths.setGoal({ pathId: 'nope' })), 'no-path');
    assert.equal(
      refusedReason(paths.openTopic({ packId: 'ghost', version: '1.0.0' })),
      'no-pack',
    );
  } finally {
    cleanup();
  }
});

test('removing a path reference deletes no shared pack another path pins', () => {
  const { paths, cleanup } = setup();
  try {
    okValue(paths.removePathReference({ pathId: 'devops-basics', packId: 'shared-core', version: '2.1.0' }));
    // The registry still serves the one immutable version to the other path.
    const topic = okValue(paths.openTopic({ packId: 'shared-core', version: '2.1.0' }));
    assert.equal(topic.pack.digest, SHARED_PACK.digest);
    const web = okValue(paths.resolvePath({ pathId: 'web-developer' }));
    assert.ok(web.packs.some((p) => p.packId === 'shared-core' && p.version === '2.1.0'));
  } finally {
    cleanup();
  }
});

test('duplicate pack registration with a different digest refuses (immutable versions)', () => {
  const { paths, cleanup } = setup();
  try {
    const impostor = { packId: 'shared-core', version: '2.1.0', digest: digestOf('impostor'), skills: [] };
    assert.equal(refusedReason(paths.registerPack(impostor)), 'version-conflict');
  } finally {
    cleanup();
  }
});
