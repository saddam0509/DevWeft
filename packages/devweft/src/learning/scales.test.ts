// R-Q08a1 task 2.1 (learning-scales-and-comprehension; DW-026; EDU-02,
// AC-42; ADR-026/041; design D2): the three scales compose over one
// primitive set. Scale is declared on the primitive pack, validated
// fail-closed by the loader (unknown scale refused), and pinned on the
// instance record beside the pack version; the advisory time estimate is
// stored/displayed metadata only — no code path reads it into progress,
// lifecycle derivation or completion. One of each scale runs the same
// shared lifecycle (create -> attempt -> verify -> close) against a real
// temporary Store, each in its own instance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import {
  LEARNING_SCALES,
  scaleLabel,
  validatePrimitives,
  type LearningScale,
  type PrimitivePack,
} from './primitives.ts';
import { createLearningInstances } from './instances.ts';
import type {
  CreateInstancePin,
  LearningInstanceOutcome,
} from './instances.ts';
import { resolveValidatorRef } from './primitives-exec.ts';
import type { CheckRunContext, ValidatorRefBody } from './index.ts';

const PROJECT = '/learner/project';

function checkCtx(): CheckRunContext {
  return {
    projectDir: PROJECT,
    runCommand: () => ({ status: 0, stdout: '0123456789abcdef0123456789abcdef01234567\n', stderr: '' }),
    exists: () => true,
    fetchUrl: async () => ({ status: 200 }),
  };
}

/** One primitive-pack body reused verbatim at every scale (same content). */
function packAt(
  scale: LearningScale,
  estimateMinutes: number,
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    id: `scales.${scale}-pack`,
    scale,
    estimateMinutes,
    primitives: [
      { id: 'scales.intro', kind: 'content-block', body: { title: 'Intro', text: 'Welcome' } },
      { id: 'scales.check', kind: 'validator-ref', body: { ref: 'tests-pass' } },
      { id: 'scales.q1', kind: 'question', requires: ['scales.intro'], body: { responseType: 'choice', prompt: '?', validatorRef: 'scales.check' } },
      { id: 'scales.done', kind: 'checkpoint', prereq: ['scales.q1'], body: { title: 'Done' } },
    ],
  };
}

/** The instance pin a caller derives from a validated pack (scale carry-over). */
function pinFrom(pack: PrimitivePack, instanceId: string, over: Partial<CreateInstancePin> = {}): CreateInstancePin {
  return {
    instanceId,
    packId: pack.id,
    packVersion: '1.0.0',
    packDigest: 'sha256:abc123',
    lockRef: 'lock-7',
    locale: 'en',
    goals: ['learn-scales'],
    assistanceMode: 'practice-with-hints',
    projectRef: 'proj-1',
    branchRef: 'main',
    rubricVersion: 'rubric-3',
    scale: pack.scale,
    estimateMinutes: pack.estimateMinutes,
    requiredPrimitives: pack.primitives
      .filter((p) => p.kind !== 'validator-ref')
      .map((p) => ({ id: p.id, kind: p.kind, checkpoint: p.kind === 'checkpoint' })),
    checkpointPrimitiveIds: ['scales.done'],
    ...over,
  };
}

function loadedPack(scale: LearningScale, estimateMinutes: number): PrimitivePack {
  const result = validatePrimitives(packAt(scale, estimateMinutes));
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) throw new Error('fixture pack must validate');
  return result.pack;
}

function okValue<T>(outcome: LearningInstanceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refusalDetail<T>(outcome: LearningInstanceOutcome<T>): string {
  if (outcome.status !== 'refused') assert.fail('expected refused');
  return (outcome as { detail: string }).detail;
}

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-scales-'));
}

function cleanup(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}

test('closed scale set names exactly challenge, lab and mission (EDU-02)', () => {
  assert.deepEqual([...LEARNING_SCALES], ['challenge', 'lab', 'mission']);
  assert.match(scaleLabel('challenge'), /challenge/i);
  assert.match(scaleLabel('lab'), /lab/i);
  assert.match(scaleLabel('mission'), /mission/i);
});

test('valid pack at each scale carries its declared scale and advisory estimate verbatim', () => {
  for (const [scale, minutes] of [['challenge', 15], ['lab', 120], ['mission', 20160]] as const) {
    const pack = loadedPack(scale, minutes);
    assert.equal(pack.scale, scale, `${scale}: scale carried`);
    assert.equal(pack.estimateMinutes, minutes, `${scale}: estimate carried`);
    assert.equal(pack.primitives.length, 4);
  }
});

test('omitting scale/estimate keeps legacy packs loading (scale/estimate are null, never invented)', () => {
  const result = validatePrimitives({
    schemaVersion: 1,
    id: 'legacy.pack',
    primitives: [{ id: 'legacy.intro', kind: 'story', body: { title: 'Intro' } }],
  });
  assert.equal(result.ok, true, JSON.stringify(result));
  if (!result.ok) return;
  assert.equal(result.pack.scale, null);
  assert.equal(result.pack.estimateMinutes, null);
});

test('unknown scale is refused fail-closed at its field path, nothing partially loads', () => {
  const unknown = packAt('challenge', 30);
  for (const bad of ['bootcamp', 'Challenge', 'episode', 3, true]) {
    const input = packAt('challenge', 30);
    input['scale'] = bad;
    const result = validatePrimitives(input);
    assert.equal(result.ok, false, `scale ${String(bad)} must refuse`);
    if (result.ok) continue;
    assert.ok(result.issues.some((i) => i.path === 'scale'), `scale ${String(bad)}: ${JSON.stringify(result.issues)}`);
  }
  unknown['scale'] = 'bootcamp';
  const refused = validatePrimitives(unknown);
  assert.equal(refused.ok, false);
  if (refused.ok) return;
  const issue = refused.issues.find((i) => i.path === 'scale');
  assert.ok(issue !== undefined, JSON.stringify(refused.issues));
  assert.match(issue?.reason ?? '', /scale/i);
});

test('malformed estimates are refused fail-closed at their field path', () => {
  for (const bad of [-5, 0, 1.5, '30', null, Number.MAX_SAFE_INTEGER + 1]) {
    const input = packAt('challenge', 30);
    input['estimateMinutes'] = bad;
    const result = validatePrimitives(input);
    assert.equal(result.ok, false, `estimate ${String(bad)} must refuse`);
    if (result.ok) continue;
    assert.ok(result.issues.some((i) => i.path === 'estimateMinutes'), `estimate ${String(bad)}: ${JSON.stringify(result.issues)}`);
  }
});

test('an estimate with no declared scale is refused (advisory metadata needs its scale)', () => {
  const input = packAt('lab', 90);
  delete input['scale'];
  const result = validatePrimitives(input);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.ok(result.issues.some((i) => i.path === 'estimateMinutes'), JSON.stringify(result.issues));
});

test('scale changes composition only: the same content validates identically at each scale except the declaration', () => {
  const packs = (['challenge', 'lab', 'mission'] as const).map((s) => loadedPack(s, 45));
  const shape = (p: PrimitivePack) => p.primitives.map((x) => ({ id: x.id, kind: x.kind, requires: x.requires, prereq: x.prereq, body: x.body }));
  assert.deepEqual(shape(packs[0] as PrimitivePack), shape(packs[1] as PrimitivePack));
  assert.deepEqual(shape(packs[1] as PrimitivePack), shape(packs[2] as PrimitivePack));
  assert.deepEqual(packs.map((p) => p.scale), ['challenge', 'lab', 'mission']);
  assert.deepEqual(packs.map((p) => p.estimateMinutes), [45, 45, 45]);
});

// --- shared lifecycle: one of each scale ------------------------------------

test('one of each scale runs the shared lifecycle in its own instance (EDU-02, AC-42)', async () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const packs = (['challenge', 'lab', 'mission'] as const).map((s) => loadedPack(s, 30));
    for (const pack of packs) {
      const scale = pack.scale as LearningScale;
      const instanceId = `inst-${scale}`;
      const created = okValue(instances.createInstance(pinFrom(pack, instanceId)));
      // The pin recorded the declared scale + advisory estimate beside the
      // pack version, and the derived view surfaces both labelled advisory.
      assert.equal(created.instance.packId, pack.id);
      assert.equal(created.instance.scale, scale);
      assert.equal(created.instance.estimateMinutes, 30);
      assert.equal(created.derived.scale, scale);
      assert.deepEqual(created.derived.estimate, { minutes: 30, advisory: true });
      assert.equal(created.derived.state, 'not-started');
      assert.equal(created.derived.progress.percent, 0);

      // The identical shared lifecycle at every scale: attempt, then verify
      // each required primitive on evidence, then learner-close.
      okValue(instances.recordAttempt({
        instanceId, primitiveId: 'scales.intro', outcome: 'attempted',
      }));
      let snapshot = okValue(instances.getInstance(instanceId));
      assert.equal(snapshot.derived.state, 'active', `${scale}: attempt activates`);
      assert.equal(snapshot.derived.progress.verifiedRequired, 0, `${scale}: attempt alone never advances`);

      for (const id of ['scales.intro', 'scales.q1', 'scales.done']) {
        okValue(instances.recordPrimitiveVerification({
          instanceId, primitiveId: id, evidenceRefs: [`ev-${id}`], verified: true,
        }));
      }
      snapshot = okValue(instances.getInstance(instanceId));
      assert.equal(snapshot.derived.progress.percent, 100, `${scale}: evidence completes progress`);
      assert.equal(snapshot.derived.progress.verifiedRequired, 3);
      assert.equal(snapshot.derived.nextEligiblePrimitiveId, null);

      const closed = okValue(instances.closeInstance(instanceId));
      assert.equal(closed.derived.state, 'complete', `${scale}: shared lifecycle completes`);
      // The estimate is still advisory display data, never completion input.
      assert.deepEqual(closed.derived.estimate, { minutes: 30, advisory: true });
    }

    // Each instance kept its own evidence trail (AC-42): verifying one scale
    // never verified another's rows.
    for (const scale of ['challenge', 'lab', 'mission'] as const) {
      const snapshot = okValue(instances.getInstance(`inst-${scale}`));
      assert.ok(snapshot.evidence.every((e) => e.instanceId === `inst-${scale}`));
      assert.equal(snapshot.attempts.length, 1);
      assert.equal(snapshot.derived.scale, scale);
    }

    // The host-only execution seam sees identical bodies at every scale:
    // scale metadata rides beside the pack, never inside a runnable body.
    const checkBody = (packs[0] as PrimitivePack).primitives.find((p) => p.kind === 'validator-ref')?.body as ValidatorRefBody;
    const outcome = await resolveValidatorRef(checkBody, { checkContext: checkCtx(), params: { testCommand: ['npm', 'test'] } });
    assert.equal(outcome.ok, true);
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('scale is pinned: re-creating the same instance id under another scale refuses as a version conflict', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const challenge = loadedPack('challenge', 20);
    const lab = loadedPack('lab', 20);
    okValue(instances.createInstance(pinFrom(challenge, 'inst-1')));
    // Identical re-create (same scale + estimate) is idempotent, as before.
    const again = okValue(instances.createInstance(pinFrom(challenge, 'inst-1')));
    assert.equal(again.instance.scale, 'challenge');
    // A different declared scale for the same instance id is a different pin.
    const refusedOutcome = instances.createInstance(pinFrom(lab, 'inst-1', { packId: challenge.id }));
    assert.equal(refusedOutcome.status, 'refused');
    assert.match(refusalDetail(refusedOutcome), /already pinned/);
    // And the recorded pin is untouched.
    assert.equal(okValue(instances.getInstance('inst-1')).instance.scale, 'challenge');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('unknown scale on an instance pin is refused fail-closed, nothing written', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const pack = loadedPack('challenge', 20);
    const refusedOutcome = instances.createInstance(pinFrom(pack, 'inst-bad', { scale: 'bootcamp' as never }));
    assert.equal(refusedOutcome.status, 'refused');
    assert.match(refusalDetail(refusedOutcome), /scale/);
    assert.equal(instances.getInstance('inst-bad').status, 'refused');
  } finally {
    store.close();
    cleanup(dir);
  }
});

// --- estimates never move progress ------------------------------------------

test('estimates never move progress: finishing instantly, on estimate, or far past it derives identically (AC-42)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    // Three instances, same pack, wildly different declared estimates — and
    // the same evidence sequence. Derivation must be identical: the estimate
    // is display metadata, never a progress input. "Instant" vs "past the
    // estimate" makes no difference because no elapsed/elapsed-derived value
    // feeds `derive()` at all.
    const pack = loadedPack('challenge', 30);
    const ids = ['inst-instant', 'inst-on-estimate', 'inst-past-estimate'] as const;
    const estimates = [1, 30, 100000] as const;
    ids.forEach((id, i) => {
      okValue(instances.createInstance(pinFrom(pack, id, { estimateMinutes: estimates[i] as number })));
    });

    const progressOf = (id: string) => {
      const d = okValue(instances.getInstance(id)).derived;
      return { state: d.state, percent: d.progress.percent, verified: d.progress.verifiedRequired, next: d.nextEligiblePrimitiveId };
    };

    // Creation alone: no bonus for a small estimate, no penalty for a large one.
    assert.deepEqual(progressOf('inst-instant'), progressOf('inst-on-estimate'));
    assert.deepEqual(progressOf('inst-on-estimate'), progressOf('inst-past-estimate'));
    assert.equal(progressOf('inst-instant').percent, 0);

    // One verified primitive: exactly one-third at every estimate.
    for (const id of ids) {
      okValue(instances.recordPrimitiveVerification({
        instanceId: id, primitiveId: 'scales.intro', evidenceRefs: ['ev-intro'], verified: true,
      }));
    }
    assert.equal(progressOf('inst-instant').percent, 33);
    assert.deepEqual(progressOf('inst-instant'), progressOf('inst-on-estimate'));
    assert.deepEqual(progressOf('inst-on-estimate'), progressOf('inst-past-estimate'));

    // A failed attempt (time spent, nothing verified) moves nothing.
    for (const id of ids) {
      okValue(instances.recordAttempt({
        instanceId: id, primitiveId: 'scales.q1', outcome: 'failed', detail: 'checker disagreed',
      }));
    }
    assert.equal(progressOf('inst-instant').percent, 33);
    assert.deepEqual(progressOf('inst-instant'), progressOf('inst-on-estimate'));

    // Verifying the rest completes all three identically — no estimate bonus
    // for finishing "well past" 1 minute, no penalty for beating 100000.
    for (const id of ids) {
      okValue(instances.recordPrimitiveVerification({
        instanceId: id, primitiveId: 'scales.q1', evidenceRefs: ['ev-q1'], verified: true,
      }));
      okValue(instances.recordPrimitiveVerification({
        instanceId: id, primitiveId: 'scales.done', evidenceRefs: ['ev-done'], verified: true,
      }));
      const closed = okValue(instances.closeInstance(id));
      assert.equal(closed.derived.state, 'complete');
    }
    assert.deepEqual(progressOf('inst-instant'), progressOf('inst-on-estimate'));
    assert.deepEqual(progressOf('inst-on-estimate'), progressOf('inst-past-estimate'));
    assert.equal(progressOf('inst-past-estimate').percent, 100);

    // The estimates themselves remain visible, labelled advisory, untouched
    // by the learner's actual pace.
    assert.deepEqual(okValue(instances.getInstance('inst-instant')).derived.estimate, { minutes: 1, advisory: true });
    assert.deepEqual(okValue(instances.getInstance('inst-past-estimate')).derived.estimate, { minutes: 100000, advisory: true });
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('a scale with no estimate derives estimate null (advisory absent, never invented)', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const pack = loadedPack('lab', 90);
    const snapshot = okValue(instances.createInstance(pinFrom(pack, 'inst-no-estimate', { estimateMinutes: null })));
    assert.equal(snapshot.instance.scale, 'lab');
    assert.equal(snapshot.instance.estimateMinutes, null);
    assert.equal(snapshot.derived.estimate, null);
    assert.equal(snapshot.derived.scale, 'lab');
  } finally {
    store.close();
    cleanup(dir);
  }
});

test('legacy instances (no scale ever pinned) derive scale null and estimate null', () => {
  const dir = tmpDir();
  const store: Store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const snapshot = okValue(instances.createInstance({
      instanceId: 'inst-legacy',
      packId: 'legacy.pack',
      packVersion: '1.0.0',
      packDigest: 'sha256:abc123',
      lockRef: 'lock-7',
      locale: 'en',
      goals: [],
      assistanceMode: 'full-guidance',
      projectRef: 'proj-1',
      rubricVersion: 'rubric-3',
      requiredPrimitives: [{ id: 'legacy.intro', kind: 'story' }],
    }));
    assert.equal(snapshot.instance.scale, null);
    assert.equal(snapshot.instance.estimateMinutes, null);
    assert.equal(snapshot.derived.scale, null);
    assert.equal(snapshot.derived.estimate, null);
    assert.equal(snapshot.derived.state, 'not-started');
  } finally {
    store.close();
    cleanup(dir);
  }
});
