// Milestone derivation (learning-retention-and-knowledge task 3.4 CORE,
// DW-026/DW-022; EDU-23; AC-42/AC-31; ADR-026/022/041; design D8): a
// milestone is a derived, read-only view over verified checkpoint
// evidence, rubric levels and contribution attribution. It names its
// linked evidence, carries a simulated/assisted/independent origin label
// derived from recorded provenance (never guessed), creates no evidence
// and raises no rubric level. The keyboard-only reduced-motion flow is
// fixed at this view-model seam (focus order + motion flags) for the Web
// UI and TUI to consume; full screens are a later presentation tail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import {
  MILESTONE_ORIGIN_KINDS,
  deriveMilestones,
  milestoneExportManifest,
  milestoneFocusOrder,
  milestonePlainLines,
  milestonePortfolioItem,
  nextMilestoneFocus,
  retentionFlowView,
} from './milestones.ts';
import type { MilestoneDerivationInput, MilestoneOrigin } from './milestones.ts';
import { createLearningAssessments } from './assessment.ts';
import { createLearningInstances } from './instances.ts';
import { attributeArtefact } from './attribution.ts';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

function input(over: Partial<MilestoneDerivationInput> = {}): MilestoneDerivationInput {
  return {
    instance: { instanceId: 'inst-1', assistanceMode: 'practice-with-hints' },
    primitives: [
      { primitiveId: 'git-commit', kind: 'checkpoint', isCheckpoint: true, isRequired: true, position: 0 },
      { primitiveId: 'git-reading', kind: 'content-block', isCheckpoint: false, isRequired: true, position: 1 },
    ],
    evidence: [
      { instanceId: 'inst-1', primitiveId: 'git-commit', verified: true, awaitingEvidence: false, evidenceRefs: ['validator:git-check', HASH_A], detail: null, updatedAt: 10 },
      { instanceId: 'inst-1', primitiveId: 'git-reading', verified: true, awaitingEvidence: false, evidenceRefs: [HASH_B], detail: null, updatedAt: 11 },
    ],
    attempts: [
      { id: 1, instanceId: 'inst-1', primitiveId: 'git-commit', assistanceMode: 'practice-with-hints', outcome: 'passed', evidenceRefs: ['validator:git-check'], detail: null, createdAt: 9 },
    ],
    assessments: [],
    attributions: [],
    ...over,
  };
}

test('milestone names its evidence and origin assisted (practice-with-hints), level unchanged (AC-42 scenario)', () => {
  const src = input();
  const before = JSON.stringify(src);
  const { milestones } = deriveMilestones(src);
  assert.equal(JSON.stringify(src), before, 'derivation mutates no input');
  assert.equal(milestones.length, 1, 'only the verified checkpoint derives a milestone; reading alone derives none');
  const m = milestones[0]!;
  assert.match(m.name, /git-commit/, 'milestone is evidence-linked by primitive id');
  assert.deepEqual([...m.evidenceRefs], ['validator:git-check', HASH_A]);
  assert.deepEqual(m.origin, { kind: 'assisted', assistanceLevel: 'practice-with-hints' } satisfies MilestoneOrigin);
  assert.equal(m.originLabel, 'assisted (practice-with-hints)');
  assert.equal(m.rubricLevel, null, 'no assessment linked: no level invented');
  assert.equal(m.raisesLevel, false);
  assert.deepEqual([...MILESTONE_ORIGIN_KINDS], ['simulated', 'assisted', 'independent', 'unattributed']);
});

test('a milestone alone never raises a rubric level and creates no evidence', () => {
  const assessments = [{
    assessmentId: 'assess-1', competencyId: 'competency.git', criterionId: 'git-commit',
    level: 'developing', evidenceHashes: [HASH_B], explainBackRef: null,
    learnerAuthoredChange: false, productCheckStatus: 'passed', gapReason: null,
    createdAt: 1, updatedAt: 1,
  }];
  const src = input({ assessments: assessments as never });
  const before = JSON.stringify(src.assessments);
  const { milestones } = deriveMilestones(src);
  const m = milestones[0]!;
  assert.equal(m.rubricLevel, 'developing', 'linked level copied verbatim, never raised');
  assert.deepEqual([...m.assessmentIds], ['assess-1']);
  assert.ok(m.evidenceRefs.includes(HASH_B), 'assessment evidence linked into the milestone');
  assert.equal(JSON.stringify(src.assessments), before, 'assessment records untouched by derivation');
  assert.equal('level' in m, false, 'milestone carries no writable level field');
});

test('origin labels derive from provenance: simulated refs label simulated, never guessed from names', () => {
  const simulated = deriveMilestones(input({
    evidence: [
      { instanceId: 'inst-1', primitiveId: 'git-commit', verified: true, awaitingEvidence: false, evidenceRefs: ['simulated:lab-reset'], detail: null, updatedAt: 10 },
    ],
    attempts: [],
  })).milestones[0]!;
  assert.equal(simulated.originLabel, 'simulated');

  const independent = deriveMilestones(input({
    instance: { instanceId: 'inst-1', assistanceMode: 'independent' },
    attempts: [
      { id: 2, instanceId: 'inst-1', primitiveId: 'git-commit', assistanceMode: 'independent', outcome: 'passed', evidenceRefs: [], detail: null, createdAt: 9 },
    ],
  })).milestones[0]!;
  assert.equal(independent.originLabel, 'independent');
});

test('conflicting or missing provenance stays unattributed — never guessed as independent or assisted', () => {
  const aiAttribution = attributeArtefact('git-commit', [
    { source: 'tool record', actor: 'learner', tool: 'checker' },
  ]);
  // Attempt says independent, but attribution provenance conflicts
  // (learner actor with tool signal stays a part, ai part present):
  const conflicted = deriveMilestones(input({
    instance: { instanceId: 'inst-1', assistanceMode: 'independent' },
    attempts: [
      { id: 3, instanceId: 'inst-1', primitiveId: 'git-commit', assistanceMode: 'independent', outcome: 'passed', evidenceRefs: [], detail: null, createdAt: 9 },
    ],
    attributions: [{
      artefactId: 'git-commit', learnerContribution: 'none',
      learner: [], aiGenerated: [aiAttribution.unattributed[0]!], toolResult: [], unattributed: [],
    } as never],
  })).milestones[0]!;
  assert.equal(conflicted.origin.kind, 'unattributed');
  assert.equal(conflicted.originLabel, 'origin unattributed');

  const noProvenance = deriveMilestones(input({
    instance: null,
    attempts: [],
  })).milestones[0]!;
  assert.equal(noProvenance.origin.kind, 'unattributed', 'no attempt, no pin, no attribution: honest unknown');
});

test('unverified checkpoints and evidence-free checkpoints derive no milestone', () => {
  const unverified = deriveMilestones(input({
    evidence: [
      { instanceId: 'inst-1', primitiveId: 'git-commit', verified: false, awaitingEvidence: false, evidenceRefs: ['validator:git-check'], detail: 'failed', updatedAt: 10 },
    ],
  })).milestones;
  assert.equal(unverified.length, 0);

  const free = deriveMilestones(input({
    evidence: [
      { instanceId: 'inst-1', primitiveId: 'git-commit', verified: true, awaitingEvidence: false, evidenceRefs: [], detail: null, updatedAt: 10 },
    ],
  })).milestones;
  assert.equal(free.length, 0, 'verified with zero evidence refs is not evidence-linked: no milestone');
});

test('portfolio item reuses the settled export shape; manifest reuses settled attribution entries', () => {
  const attribution = attributeArtefact('git-commit', [
    { source: 'learner commit abc123', actor: 'learner' },
  ]);
  const m = deriveMilestones(input({ attributions: [attribution] })).milestones[0]!;
  const item = milestonePortfolioItem(m);
  assert.match(item.id, /^milestones\/.*\.md$/);
  assert.match(item.content, /git-commit/);
  assert.match(item.content, /assisted \(practice-with-hints\)/);
  assert.match(item.content, /validator:git-check/);
  assert.equal(item.attribution?.artefactId, 'git-commit');

  const manifest = milestoneExportManifest([m]);
  assert.deepEqual(manifest.attributions.length, 1);
  assert.equal(manifest.attributions[0]!.learner[0]!.source, 'learner commit abc123');
  // Detached copy: mutating the milestone copy cannot rewrite the source.
  (manifest.attributions[0]!.learner[0] as { source: string }).source = 'rewritten';
  assert.equal(m.attribution!.learner[0]!.source, 'learner commit abc123');
});

test('keyboard-only retention flow seam: focus order covers every step, reduced motion collapses motion, state in words', () => {
  const milestones = deriveMilestones(input()).milestones;
  const reduced = retentionFlowView(milestones, { reducedMotion: true });
  assert.deepEqual(milestoneFocusOrder(milestones), milestones.map((m) => `milestone:${m.milestoneId}`));
  assert.equal(reduced.reducedMotion, true);
  assert.equal(reduced.motionDurationMs, 0, 'reduced motion: instant, no animation state');
  assert.deepEqual(reduced.focusOrder, [
    'save-note', 'retrieve-note', 'answer-variation', 'export-knowledge',
    ...milestones.map((m) => `milestone:${m.milestoneId}`),
  ]);
  assert.equal(nextMilestoneFocus(reduced.focusOrder, 'save-note', 1), 'retrieve-note');
  assert.equal(nextMilestoneFocus(reduced.focusOrder, 'save-note', -1), 'save-note', 'clamps at the start');
  assert.equal(nextMilestoneFocus(reduced.focusOrder, 'nope', 1), 'save-note', 'unknown current resets to first');
  for (const step of reduced.steps) {
    assert.equal(step.keyboardReachable, true, `${step.stepId} keyboard reachable`);
    assert.ok(step.textAlternative.trim() !== '', `${step.stepId} has a text alternative`);
  }
  assert.equal(reduced.announce.includes('assisted (practice-with-hints)'), true);
  assert.doesNotMatch(JSON.stringify(reduced), /leaderboard|streak|rank|certificat/i, 'no gamified framing anywhere');

  const animated = retentionFlowView(milestones, { reducedMotion: false });
  assert.ok(animated.motionDurationMs > 0);
});

test('plain lines carry label + origin + evidence in words (TUI-consumable, no colour-only state)', () => {
  const lines = milestonePlainLines(deriveMilestones(input()).milestones);
  const text = lines.join('\n');
  assert.match(text, /git-commit/);
  assert.match(text, /origin: assisted \(practice-with-hints\)/);
  assert.match(text, /validator:git-check/);
  assert.doesNotMatch(text, /\x1b\[/, 'no ANSI escapes in plain lines');
});

test('derivation over a real store leaves stored assessment levels byte-identical', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-milestones-'));
  const store = openStore(join(dir, 'devweft.db'));
  try {
    const instances = createLearningInstances(store);
    const created = instances.createInstance({
      instanceId: 'inst-store', packId: 'pack-1', packVersion: '1.0.0', packDigest: 'd'.repeat(64),
      lockRef: 'lock-1', locale: 'en', goals: [], assistanceMode: 'practice-with-hints',
      projectRef: 'proj-1', rubricVersion: '1', checkpointPrimitiveIds: ['cp-1'],
      requiredPrimitives: [
        { id: 'cp-1', kind: 'checkpoint', required: true },
        { id: 'rd-1', kind: 'content-block', required: true },
      ],
    });
    assert.equal(created.status, 'ok');
    if (created.status !== 'ok') return;
    const verified = instances.recordPrimitiveVerification({
      instanceId: 'inst-store', primitiveId: 'cp-1', verified: true,
      evidenceRefs: ['validator:store-check', HASH_A],
    });
    assert.equal(verified.status, 'ok');
    if (verified.status !== 'ok') return;

    const assessments = createLearningAssessments(store);
    const recorded = assessments.record({
      assessmentId: 'assess-store', competencyId: 'competency.store', criterionId: 'cp-1',
      level: 'developing', evidenceHashes: [HASH_B], productCheckStatus: 'passed',
    });
    assert.equal(recorded.status, 'ok');
    const levelBefore = assessments.get('assess-store');
    assert.equal(levelBefore.status, 'ok');

    const snap = verified.value;
    const { milestones } = deriveMilestones({
      instance: { instanceId: snap.instance.instanceId, assistanceMode: snap.instance.assistanceMode },
      primitives: snap.primitives.map((p) => ({
        primitiveId: p.primitiveId, kind: p.kind, isCheckpoint: p.isCheckpoint,
        isRequired: p.isRequired, position: p.position,
      })),
      evidence: snap.evidence,
      attempts: snap.attempts,
      assessments: levelBefore.status === 'ok' && levelBefore.value ? [levelBefore.value] : [],
      attributions: [],
    });
    assert.equal(milestones.length, 1);
    assert.equal(milestones[0]!.rubricLevel, 'developing');
    assert.equal(milestones[0]!.originLabel, 'assisted (practice-with-hints)');

    const levelAfter = assessments.get('assess-store');
    assert.equal(levelAfter.status, 'ok');
    if (levelBefore.status === 'ok' && levelAfter.status === 'ok') {
      assert.deepEqual(levelAfter.value, levelBefore.value, 'stored level unchanged by derivation');
    }
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
